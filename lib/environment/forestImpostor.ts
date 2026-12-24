import * as THREE from "three";

import { createConiferGeometry } from "@/lib/environment/coniferGeometry";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { withRenderState } from "@/lib/graphics/bakeTexture";
import { buildBarkGeometry } from "@/lib/tree/barkGeometry";
import { sprigTone } from "@/lib/tree/foliageTone";
import { generateTree } from "@/lib/tree/generateTree";
import { composePlantMatrix, createSprigVariants, SPRIG_VARIANTS } from "@/lib/tree/sprigs";

/**
 * Floresta por impostores.
 *
 * Arvores de verdade (o mesmo gerador da arvore central e uma conifera) sao
 * desenhadas UMA vez num atlas com cor, recorte e normal. Cada arvore distante e
 * um unico retangulo iluminado em tempo real por essa normal: mil arvores custam
 * dois mil triangulos e continuam respondendo ao sol, a nevoa e a noite.
 */

/** 0-1 folhosas, 2-3 coniferas: dois angulos de cada modelo */
export const FOREST_SPECIES = 4;

export type ForestAtlas = {
  color: THREE.Texture;
  normal: THREE.Texture;
  /** lado do quadrado de cada celula, em metros */
  spans: number[];
  dispose: () => void;
};

const VERTEX = /* glsl */ `
varying vec3 vTone;
varying vec3 vFacing;
varying vec3 vSpot;
void main() {
  mat4 local = modelMatrix;
  #ifdef USE_INSTANCING
    local = modelMatrix * instanceMatrix;
  #endif
  vec4 spot = local * vec4(position, 1.0);
  vSpot = spot.xyz;
  vFacing = normalize(mat3(local) * normal);
  vTone = color;
  #ifdef USE_INSTANCING_COLOR
    vTone *= instanceColor;
  #endif
  gl_Position = projectionMatrix * viewMatrix * spot;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uCenter;
uniform float uRadius;
uniform float uCrown;
uniform bool uWriteNormal;
varying vec3 vTone;
varying vec3 vFacing;
varying vec3 vSpot;
void main() {
  vec3 out3 = (vSpot - uCenter) / uRadius;
  if (uWriteNormal) {
    vec3 n = normalize(vFacing);
    if (n.z < 0.0) n = -n;
    // a massa da copa manda na luz; a folha so quebra a superficie
    // (+z evita que a silhueta inteira pegue sol rasante e vire um contorno claro)
    n = normalize(mix(n, normalize(out3 * vec3(1.0, uCrown, 1.0) + vec3(0.0, 0.12, 0.45)), 0.62));
    gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
  } else {
    // miolo escuro: a luz nao chega la dentro
    float depth = smoothstep(0.25, 1.0, length(out3 * vec3(1.0, uCrown, 1.0)));
    gl_FragColor = vec4(vTone * mix(0.36, 1.0, depth), 1.0);
  }
}
`;

type Model = {
  group: THREE.Group;
  span: number;
  center: THREE.Vector3;
  radius: number;
  crown: number;
  dispose: () => void;
};

function broadleaf(material: THREE.Material): Model {
  const tree = generateTree({
    seed: 4242,
    maxOrder: 3,
    trunkHeight: 2.35,
    trunkRadius: 0.27,
    leafTarget: 2600,
    messageLeafCount: 0,
    leafDensity: 1.4,
  });
  const group = new THREE.Group();
  const owned: Array<{ dispose: () => void }> = [];

  const bark = buildBarkGeometry([...tree.branches, ...tree.roots], { detail: 0.45 });
  if (bark) {
    const tone = bark.getAttribute("color") as THREE.BufferAttribute;
    for (let i = 0; i < tone.count; i += 1) tone.setXYZ(i, 0.13, 0.095, 0.068);
    group.add(new THREE.Mesh(bark, material));
    owned.push(bark);
  }

  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  createSprigVariants({ leaves: 6, segmentsU: 1, segmentsV: 2 }).forEach((mould, variant) => {
    const mine = tree.leaves.filter((leaf) => leaf.variant % SPRIG_VARIANTS === variant);
    const mesh = new THREE.InstancedMesh(mould, material, Math.max(1, mine.length));
    mesh.count = mine.length;
    mine.forEach((leaf, index) => {
      mesh.setMatrixAt(index, composePlantMatrix(leaf, 1.25, matrix));
      mesh.setColorAt(index, sprigTone(leaf, color));
    });
    group.add(mesh);
    owned.push(mould, mesh);
  });

  const span = Math.max(tree.height, tree.crownRadius * 2) * 1.1;
  return {
    group,
    span,
    center: tree.crownCenter.clone(),
    radius: tree.crownRadius,
    crown: 1.25,
    dispose: () => owned.forEach((item) => item.dispose()),
  };
}

function conifer(material: THREE.Material): Model {
  const geometry = createConiferGeometry(77, 8);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, material));
  return {
    group,
    span: 8.5,
    center: new THREE.Vector3(0, 2.6, 0),
    radius: 1.9,
    crown: 0.3,
    dispose: () => geometry.dispose(),
  };
}

export function createForestAtlas(renderer: THREE.WebGLRenderer, cell: number): ForestAtlas {
  const make = (srgb: boolean) =>
    new THREE.WebGLRenderTarget(cell * FOREST_SPECIES, cell, {
      samples: 4,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
      anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    });
  const colorTarget = make(true);
  const normalTarget = make(false);

  const uniforms = {
    uCenter: { value: new THREE.Vector3() },
    uRadius: { value: 1 },
    uCrown: { value: 1 },
    uWriteNormal: { value: false },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms,
    vertexColors: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const models = [broadleaf(material), conifer(material)];
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 1, 0, 0.1, 80);
  camera.position.z = 40;
  const spans: number[] = [];

  withRenderState(renderer, () => {
    renderer.autoClear = false;
    for (const [target, writeNormal] of [
      [colorTarget, false],
      [normalTarget, true],
    ] as const) {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      uniforms.uWriteNormal.value = writeNormal;

      models.forEach((model, index) => {
        const scene = new THREE.Scene();
        scene.add(model.group);
        camera.left = -model.span / 2;
        camera.right = model.span / 2;
        camera.top = model.span;
        camera.bottom = 0;
        camera.updateProjectionMatrix();

        for (let view = 0; view < 2; view += 1) {
          const slot = index * 2 + view;
          model.group.rotation.y = view * 1.9;
          model.group.updateMatrixWorld(true);
          uniforms.uCenter.value.copy(model.center).applyAxisAngle(new THREE.Vector3(0, 1, 0), view * 1.9);
          uniforms.uRadius.value = model.radius;
          uniforms.uCrown.value = model.crown;
          material.uniformsNeedUpdate = true;
          target.viewport.set(slot * cell, 0, cell, cell);
          target.scissor.set(slot * cell, 0, cell, cell);
          target.scissorTest = true;
          renderer.setRenderTarget(target);
          renderer.render(scene, camera);
          spans[slot] = model.span;
        }
      });
      target.scissorTest = false;
    }
  });

  models.forEach((model) => model.dispose());
  material.dispose();

  return {
    color: colorTarget.texture,
    normal: normalTarget.texture,
    spans,
    dispose() {
      colorTarget.dispose();
      normalTarget.dispose();
    },
  };
}

/** retangulo que gira so no eixo vertical, iluminado pela normal do atlas */
export function createForestMaterial(atlas: ForestAtlas) {
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    metalness: 0,
    side: THREE.DoubleSide,
    alphaTest: 0.4,
    // a borda da copa se dissolve nas amostras do MSAA em vez de serrilhar
    alphaToCoverage: true,
    envMapIntensity: 0.8,
  });

  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    Object.assign(shader.uniforms, { uAtlas: { value: atlas.color }, uAtlasNormal: { value: atlas.normal } });

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 aCell;
        varying vec2 vCell;
        varying vec3 vRight;
        varying float vTreeLift;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 treeRoot = instanceMatrix[3].xyz;
        vec2 toCamera = normalize(cameraPosition.xz - treeRoot.xz);
        vRight = vec3(toCamera.y, 0.0, -toCamera.x);
        transformed = vRight * position.x + vec3(0.0, position.y, 0.0);
        vCell = vec2((aCell.x + 0.5 + position.x * aCell.y) / ${FOREST_SPECIES.toFixed(1)}, position.y);
        vRight *= aCell.y;
        vTreeLift = position.y;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D uAtlas;
        uniform sampler2D uAtlasNormal;
        varying vec2 vCell;
        varying vec3 vRight;
        varying float vTreeLift;`,
      )
      .replace(
        "#include <map_fragment>",
        `vec4 treeTexel = texture2D(uAtlas, vCell);
        // de longe o mipmap dilui o recorte: devolve a cobertura para a copa nao sumir
        vec2 treeStep = fwidth(vCell) * vec2(textureSize(uAtlas, 0));
        float treeMip = max(0.0, 0.5 * log2(max(dot(treeStep, treeStep), 1e-6)));
        // o fundo do atlas e zero: dividir pela cobertura devolve a cor sem borda escura
        diffuseColor.rgb *= treeTexel.rgb / max(treeTexel.a, 0.02);
        diffuseColor.a = treeTexel.a * (1.0 + treeMip * 0.28);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec4 treeRelief = texture2D(uAtlasNormal, vCell);
        vec3 treeNormal = treeRelief.xyz / max(treeRelief.a, 0.02) * 2.0 - 1.0;
        vec3 treeFront = normalize(vec3(-vRight.z, 0.0, vRight.x) * sign(dot(vec3(-vRight.z, 0.0, vRight.x), cameraPosition - vAtmosphereWorld)));
        vec3 treeWorld = normalize(vRight * treeNormal.x + vec3(0.0, treeNormal.y, 0.0) + treeFront * treeNormal.z);
        normal = normalize((viewMatrix * vec4(treeWorld, 0.0)).xyz);`,
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        float treeFoot = mix(0.42, 1.0, smoothstep(0.02, 0.34, vTreeLift));
        reflectedLight.indirectDiffuse *= treeFoot;
        reflectedLight.directDiffuse *= treeFoot;`,
      );
  };
  material.customProgramCacheKey = () => "forest-v3";
  return material;
}
