import * as THREE from "three";

import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { withTranslucentLights } from "@/lib/graphics/translucency";
import { WIND_FIELD_GLSL } from "@/lib/tree/windSway";

/**
 * Material de folha.
 *
 * 1. VENTO NA GPU, ancorado no peciolo, com fase por instancia e tremor por folha.
 * 2. TRANSLUCIDEZ DE VERDADE. Folha acende quando o sol vem por tras. O termo
 *    entra DENTRO do laco de luzes do three, ja multiplicado pela sombra: folha
 *    encoberta por outra nao brilha, e e isso que da profundidade a copa.
 * 3. NORMAL DE COPA. A luz de cada folha e misturada com a de uma esfera em volta
 *    da copa, para a arvore ler como volume e nao como confete.
 */

export type LeafMaterialUniforms = {
  uTime: { value: number };
  uWind: { value: number };
  uWindSpeed: { value: number };
  uSubColor: { value: THREE.Color };
  uSubIntensity: { value: number };
  uLeafLength: { value: number };
  uSway: { value: number };
  uCrownCenter: { value: THREE.Vector3 };
  uCrownBlend: { value: number };
  /** raio da copa para a oclusao do miolo; 0 desliga (arbusto, folha solta) */
  uCrownRadius: { value: number };
};

export type LeafMaterialResult = {
  material: THREE.MeshStandardMaterial;
  depthMaterial: THREE.MeshDepthMaterial;
  uniforms: LeafMaterialUniforms;
};

const WIND_PARS = /* glsl */ `
uniform float uWind;
uniform float uWindSpeed;
uniform float uLeafLength;
${WIND_FIELD_GLSL}
#ifdef USE_INSTANCING
  attribute float aPhase;
  attribute float aStiffness;
#endif
#ifdef LEAF_SPRIG
  /** x = distancia ao peciolo (0-1), y = fase propria da folha no raminho */
  attribute vec2 aFlutter;
#endif
`;

const WIND_MAIN = /* glsl */ `
#ifdef USE_INSTANCING
  float leafPhase = aPhase;
  float leafStiffness = aStiffness;
#else
  float leafPhase = 0.0;
  float leafStiffness = 1.0;
#endif

float windSpan = clamp(transformed.y / uLeafLength, 0.0, 1.6);
float windAmount = uWind * pow(windSpan, 1.7) * leafStiffness;
float leafTime = uTime * uWindSpeed;
#ifdef USE_INSTANCING
  float leafGust = windGust(instanceMatrix[3].xz, leafTime);
#else
  float leafGust = 0.8;
#endif
float leafSway = sin(leafTime * 1.35 + leafPhase) + 0.45 * sin(leafTime * 3.1 + leafPhase * 2.3);

transformed.x += leafSway * windAmount * leafGust;
transformed.z += cos(leafTime * 2.4 + leafPhase * 1.7) * windAmount * 0.7 * leafGust;
transformed.y -= abs(leafSway) * windAmount * 0.18;

#ifdef LEAF_SPRIG
  // tremor individual: cada folha gira no proprio peciolo
  // so ergue voo na rajada; no intervalo, quase para
  float shiverPhase = aFlutter.y * 9.0 + leafPhase * 3.0;
  float shiver = sin(leafTime * 4.6 + shiverPhase) + 0.45 * sin(leafTime * 8.3 + shiverPhase * 1.7);
  transformed += normal * shiver * aFlutter.x * uWind * (0.18 + 1.05 * leafGust * leafGust);
#endif

#ifdef USE_INSTANCING
  vec3 leafWorldAnchor = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  transformed += inverse(mat3(instanceMatrix)) * windField(leafWorldAnchor);
#endif
`;

const LEAF_PARS = /* glsl */ `
uniform vec3 uSubColor;
uniform float uSubIntensity;
uniform float uCrownBlend;
varying vec3 vCrownNormal;
varying float vCrownShade;
varying vec2 vLeafUv;
float leafThin = 1.0;
float leafRough = 1.0;
`;

/**
 * Dentes da borda, inclinados para a ponta. Somem quando cada dente passa a caber
 * em um pixel: dali em diante so produziriam cintilacao.
 */
const SERRATION = /* glsl */ `
        float toothRow = vLeafUv.y * 19.0 - abs(vLeafUv.x * 2.0 - 1.0) * 0.8;
        float tooth = fract(toothRow);
        tooth = tooth < 0.76 ? tooth / 0.76 : (1.0 - tooth) / 0.24;
        float toothSize = 0.13 * smoothstep(0.45, 0.16, fwidth(vLeafUv.y * 19.0)) * smoothstep(0.14, 0.24, vLeafUv.y);
        if (abs(vLeafUv.x * 2.0 - 1.0) > 1.0 - toothSize * (1.0 - tooth)) discard;`;

export function createLeafMaterial(options: {
  color: THREE.ColorRepresentation;
  subsurfaceColor: THREE.ColorRepresentation;
  subsurfaceIntensity: number;
  roughness: number;
  windStrength: number;
  /** geometria de raminho (varias folhas por instancia) */
  sprig?: boolean;
  /** recorta dentes na borda: so vale o custo do descarte no perfil alto */
  serrated?: boolean;
  /** textura de cor em meia escala com translucidez no alpha (ver surfaceTextures) */
  leafColor?: THREE.Texture;
  leafNormal?: THREE.Texture;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
}): LeafMaterialResult {
  const material = new THREE.MeshStandardMaterial({
    color: options.color,
    roughness: options.roughness,
    metalness: 0,
    side: THREE.DoubleSide,
    vertexColors: true,
    normalMap: options.leafNormal ?? null,
    normalScale: new THREE.Vector2(0.9, 0.9),
    emissive: new THREE.Color(options.emissive ?? "#000000"),
    emissiveIntensity: options.emissiveIntensity ?? 1,
    envMapIntensity: 0.85,
  });
  material.shadowSide = THREE.DoubleSide;

  const uniforms: LeafMaterialUniforms = {
    uTime: { value: 0 },
    uWind: { value: options.windStrength },
    uWindSpeed: { value: 1 },
    uSubColor: { value: new THREE.Color(options.subsurfaceColor) },
    uSubIntensity: { value: options.subsurfaceIntensity },
    uLeafLength: { value: 0.34 },
    uSway: { value: 0 },
    uCrownCenter: { value: new THREE.Vector3(0, 3, 0) },
    uCrownBlend: { value: 0 },
    uCrownRadius: { value: 0 },
  };
  const define = options.sprig ? "#define LEAF_SPRIG\n" : "";
  const textured = Boolean(options.leafColor);
  const serrated = Boolean(options.serrated);

  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    Object.assign(shader.uniforms, uniforms, { uLeafMap: { value: options.leafColor ?? null } });

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        ${define}
        uniform vec3 uCrownCenter;
        uniform vec3 uSunDir;
        uniform float uCrownRadius;
        varying vec3 vCrownNormal;
        varying float vCrownShade;
        varying vec2 vLeafUv;
        ${WIND_PARS}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${WIND_MAIN}
        vLeafUv = uv;`,
      )
      .replace(
        "#include <shadowmap_vertex>",
        `#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          // a folha nao pode sombrear a si mesma, senao a translucidez morre
          worldPosition.xyz += uSunDir * 0.075;
        #endif
        #include <shadowmap_vertex>`,
      )
      .replace(
        "#include <fog_vertex>",
        `#include <fog_vertex>
        vCrownNormal = normalize((viewMatrix * vec4(vAtmosphereWorld - uCrownCenter, 0.0)).xyz);
        // o miolo e a barriga da copa veem pouco ceu; a casca de fora ve quase tudo
        vec3 crownAt = (vAtmosphereWorld - uCrownCenter) / max(uCrownRadius, 0.001);
        float crownOpen = smoothstep(0.18, 0.95, length(crownAt * vec3(1.0, 1.35, 1.0)));
        vCrownShade = uCrownRadius > 0.0 ? mix(0.36, 1.0, crownOpen) * mix(0.72, 1.0, smoothstep(-0.75, 0.25, crownAt.y)) : 1.0;`,
      );

    shader.fragmentShader = withTranslucentLights(shader.fragmentShader)
      .replace(
        "#include <common>",
        `#include <common>
        ${LEAF_PARS}
        ${textured ? "uniform sampler2D uLeafMap;" : ""}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        ${
          textured
            ? `${serrated ? SERRATION : ""}
        vec4 leafTexel = texture2D(uLeafMap, vLeafUv);
        diffuseColor.rgb *= leafTexel.rgb * 2.0;
        leafThin = leafTexel.a;
        // cuticula: a lamina entre as nervuras e lisa e devolve o ceu; a nervura nao
        leafRough = mix(1.22, 0.74, smoothstep(0.35, 0.95, leafThin)) * (gl_FrontFacing ? 1.0 : 1.45);
        // o verso da folha e mais palido e azulado
        if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.98, 1.04, 1.16) + 0.012, 0.6);`
            : ""
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * leafRough, 0.2, 1.0);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        normal = normalize(mix(normal, normalize(vCrownNormal), uCrownBlend));
        glowTint = uSubColor * uSubIntensity * leafThin;`,
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= vCrownShade;
        reflectedLight.indirectSpecular *= vCrownShade;
        reflectedLight.directDiffuse *= mix(1.0, vCrownShade, 0.25);`,
      );
  };
  material.customProgramCacheKey = () => `leaf-v8-${options.sprig ? "sprig" : "single"}-${textured}-${serrated}`;

  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${define}\n${WIND_PARS}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${WIND_MAIN}`);
  };
  depthMaterial.customProgramCacheKey = () => `leaf-depth-v3-${options.sprig ? "sprig" : "single"}`;

  return { material, depthMaterial, uniforms };
}
