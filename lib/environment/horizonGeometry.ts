import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { CASCADE } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";
import { terrainHeight } from "@/lib/environment/terrain";
import { ATMOSPHERE, ATMOSPHERE_GLSL } from "@/lib/graphics/atmosphere";
import { LIVE_NOISE_GLSL } from "@/lib/graphics/noise.glsl";

/** O que chama o olhar para longe: a cachoeira no penhasco e os baloes. */

const DEG = Math.PI / 180;

/** ponto no leito da cachoeira, `r` metros da arvore e `side` metros para o lado */
export function cascadePoint(r: number, side: number, lift: number) {
  const a = CASCADE.azimuth * DEG;
  const x = Math.sin(a) * r + Math.cos(a) * side;
  const z = -Math.cos(a) * r + Math.sin(a) * side;
  return new THREE.Vector3(x, terrainHeight(x, z) + lift, z);
}

/** fita de agua que segue o relevo: estreita no alto, larga e espraiada no pe */
export function createCascadeGeometry() {
  const ROWS = 46;
  const COLUMNS = 6;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  let run = 0;
  let last: THREE.Vector3 | null = null;
  for (let i = 0; i <= ROWS; i += 1) {
    const t = i / ROWS;
    const r = CASCADE.top + (CASCADE.foot - CASCADE.top) * t;
    const bend = Math.sin(t * 5.2) * 1.3 + Math.sin(t * 11) * 0.4;
    const width = 2.4 + 4.4 * Math.pow(t, 0.8);
    const middle = cascadePoint(r, bend, 0.5);
    if (last) run += middle.distanceTo(last);
    last = middle;
    for (let j = 0; j <= COLUMNS; j += 1) {
      const k = j / COLUMNS;
      const p = cascadePoint(r, bend + (k - 0.5) * width, 0.5);
      // a agua faz o proprio leito: nao sobe e desce com cada pedra da borda
      position.push(p.x, THREE.MathUtils.lerp(p.y, middle.y, 0.7), p.z);
      uv.push(k, run);
    }
  }
  const stride = COLUMNS + 1;
  for (let i = 0; i < ROWS; i += 1) {
    for (let j = 0; j < COLUMNS; j += 1) {
      const a = i * stride + j;
      index.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return { geometry, length: run };
}

export function createCascadeMaterial(length: number) {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vFall;
      varying vec3 vWorld;
      void main() {
        vFall = uv;
        vWorld = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLength;
      varying vec2 vFall;
      varying vec3 vWorld;
      ${LIVE_NOISE_GLSL}
      ${ATMOSPHERE_GLSL}
      void main() {
        float down = vFall.y / uLength;
        // fios de agua: muito mais compridos que largos, em duas velocidades
        float strands = liveNoise(vec2(vFall.x * 13.0, vFall.y * 0.16 - uTime * 0.85)) * 0.6
          + liveNoise(vec2(vFall.x * 31.0 + 7.0, vFall.y * 0.34 - uTime * 1.3)) * 0.4;
        float body = smoothstep(0.18, 0.72, strands + 0.18);
        float ragged = 0.16 * liveNoise(vec2(vFall.y * 0.22, vFall.x > 0.5 ? 3.0 : 9.0));
        float side = min(vFall.x, 1.0 - vFall.x) * 2.0;
        float alpha = smoothstep(ragged, ragged + 0.4, side) * mix(0.5, 1.0, body);
        alpha *= smoothstep(0.0, 0.05, down) * (1.0 - smoothstep(0.9, 1.0, down));
        // espuma: agua branca devolve o ceu inteiro e um pouco do sol
        vec3 light = uSkyMid * 0.62 + uSkyHorizon * 0.35 + uSunColor * 0.085;
        vec3 color = light * mix(vec3(0.46, 0.58, 0.64), vec3(0.96), body);
        gl_FragColor = vec4(applyAtmosphere(color, vWorld, cameraPosition), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    uniforms: { ...ATMOSPHERE.uniforms, uTime: { value: 0 }, uLength: { value: length } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // a malha do terreno e grossa a 200 m; sem o recuo ela engole a agua
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -260,
  });
}

// ------------------------------------------------------------------ baloes

/**
 * Balao de ar quente: gomos estufados entre as costuras, saia, cabos e cesto.
 * O tom de cada gomo vem de duas cores; `glow` marca o que a chama ilumina.
 */
export function createBalloonGeometry(primary: string, accent: string, seed: number) {
  const random = createRandom(seed);
  const GORES = 16;
  const PER_GORE = 4;
  const AROUND = GORES * PER_GORE;
  const profile: Array<[number, number]> = [
    [0.16, -1.32],
    [0.2, -1.2],
    [0.46, -0.86],
    [0.75, -0.48],
    [0.94, -0.08],
    [1.0, 0.28],
    [0.95, 0.6],
    [0.78, 0.89],
    [0.48, 1.09],
    [0.2, 1.17],
    [0.001, 1.185],
  ];
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const UP = 30;
  const a = new THREE.Color(primary);
  const b = new THREE.Color(accent);
  const cream = new THREE.Color("#F6EBD6");
  const color = new THREE.Color();
  const point = new THREE.Vector2();
  const shift = Math.floor(random() * 3);
  const position: number[] = [];
  const index: number[] = [];

  for (let i = 0; i <= UP; i += 1) {
    const t = i / UP;
    curve.getPoint(t, point);
    for (let j = 0; j <= AROUND; j += 1) {
      const angle = (j / AROUND) * Math.PI * 2;
      const across = (j % PER_GORE) / PER_GORE;
      const puff = 1 + 0.035 * Math.sin(Math.PI * across) * Math.sin(Math.PI * Math.min(1, t * 1.1));
      position.push(Math.cos(angle) * point.x * puff, point.y, Math.sin(angle) * point.x * puff);
    }
  }
  const stride = AROUND + 1;
  for (let i = 0; i < UP; i += 1) {
    for (let j = 0; j < AROUND; j += 1) {
      const p = i * stride + j;
      index.push(p, p + stride, p + 1, p + 1, p + stride, p + stride + 1);
    }
  }
  const smooth = new THREE.BufferGeometry();
  smooth.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  smooth.setIndex(index);
  smooth.computeVertexNormals();
  // normais suaves, cor por retalho: a costura entre dois panos e uma linha nitida
  const envelope = smooth.toNonIndexed();
  smooth.dispose();
  const colors: number[] = [];
  const glow: number[] = [];
  for (let vertex = 0; vertex < envelope.attributes.position.count; vertex += 1) {
    const quad = Math.floor(vertex / 6);
    const t = (Math.floor(quad / AROUND) + 0.5) / UP;
    const j = quad % AROUND;
    const striped = (Math.floor(j / PER_GORE) + shift) % 2 === 0;
    const band = t > 0.44 && t < 0.62;
    color.copy(striped ? a : band ? cream : b);
    if (j % PER_GORE === 0) color.multiplyScalar(0.88);
    colors.push(color.r, color.g, color.b);
    // a chama fica embaixo: o pano acende mais perto da boca
    glow.push(1 - 0.75 * THREE.MathUtils.smoothstep(envelope.attributes.position.getY(vertex), -1, 1.1));
  }
  envelope.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  envelope.setAttribute("aGlow", new THREE.Float32BufferAttribute(glow, 1));

  const box = (x: number, y: number, z: number, w: number, h: number, d: number, hex: string) => {
    const part = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
    part.deleteAttribute("uv");
    const tone = new THREE.Color(hex);
    const count = part.attributes.position.count;
    part.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => tone.toArray()).flat(), 3));
    part.setAttribute("aGlow", new THREE.Float32BufferAttribute(new Array(count).fill(0.12), 1));
    return part;
  };
  const parts = [
    envelope,
    box(0, -1.86, 0, 0.27, 0.2, 0.27, "#7B4F2A"),
    box(0, -1.75, 0, 0.3, 0.03, 0.3, "#4B2E19"),
    ...[
      [-0.125, -0.125],
      [0.125, -0.125],
      [0.125, 0.125],
      [-0.125, 0.125],
    ].map(([x, z]) => box(x, -1.54, z, 0.012, 0.44, 0.012, "#3A2A1E")),
  ];
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

/** pano fino: deixa passar um pouco de sol e, a noite, acende por dentro */
export function createBalloonMaterial(attach: (shader: THREE.WebGLProgramParametersWithUniforms) => void) {
  const uniforms = { uFlame: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    attach(shader);
    shader.uniforms.uFlame = uniforms.uFlame;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aGlow;\nvarying float vFlameGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFlameGlow = aGlow;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vFlameGlow;\nuniform float uFlame;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 cloth = diffuseColor.rgb;
        float through = max(dot(normalize(vAtmosphereWorld - cameraPosition), uSunDir), 0.0);
        totalEmissiveRadiance += cloth * uSunColor * 0.05 * (0.4 + through) * step(0.2, vFlameGlow);
        totalEmissiveRadiance += cloth * vec3(1.0, 0.62, 0.28) * uFlame * vFlameGlow * vFlameGlow;`,
      );
  };
  material.customProgramCacheKey = () => "balloon-v1";
  return { material, uniforms };
}
