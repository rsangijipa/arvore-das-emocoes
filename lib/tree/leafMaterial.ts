import * as THREE from "three";

import { ATMOSPHERE, attachAtmosphere } from "@/lib/graphics/atmosphere";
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
float leafGust = 0.65 + 0.35 * sin(leafTime * 0.23 + leafPhase * 0.31);
float leafSway = sin(leafTime * 1.35 + leafPhase) + 0.45 * sin(leafTime * 3.1 + leafPhase * 2.3);

transformed.x += leafSway * windAmount * leafGust;
transformed.z += cos(leafTime * 2.4 + leafPhase * 1.7) * windAmount * 0.7 * leafGust;
transformed.y -= abs(leafSway) * windAmount * 0.18;

#ifdef LEAF_SPRIG
  // tremor individual: cada folha gira no proprio peciolo
  float shiver = sin(leafTime * 4.6 + aFlutter.y * 9.0 + leafPhase * 3.0) * aFlutter.x * uWind * 0.85 * leafGust;
  transformed += normal * shiver;
#endif

#ifdef USE_INSTANCING
  vec3 leafWorldAnchor = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  transformed += inverse(mat3(instanceMatrix)) * windField(leafWorldAnchor);
#endif
`;

const TRANSMISSION = /* glsl */ `
uniform vec3 uSubColor;
uniform float uSubIntensity;
uniform float uCrownBlend;
varying vec3 vCrownNormal;
float leafThin = 1.0;

void leafTransmission(const in IncidentLight light, const in vec3 n, const in vec3 v, const in vec3 albedo, inout ReflectedLight reflected) {
  float behind = saturate(dot(-n, light.direction) * 0.8 + 0.2);
  float through = pow(saturate(dot(v, -light.direction)), 5.0);
  vec3 glow = albedo * uSubColor * uSubIntensity * leafThin;
  reflected.directDiffuse += light.color * glow * behind * (0.55 + 1.5 * through) * RECIPROCAL_PI;
}
`;

export function createLeafMaterial(options: {
  color: THREE.ColorRepresentation;
  subsurfaceColor: THREE.ColorRepresentation;
  subsurfaceIntensity: number;
  roughness: number;
  windStrength: number;
  /** geometria de raminho (varias folhas por instancia) */
  sprig?: boolean;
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
    normalScale: new THREE.Vector2(0.75, 0.75),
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
  };
  const define = options.sprig ? "#define LEAF_SPRIG\n" : "";
  const textured = Boolean(options.leafColor);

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
        varying vec3 vCrownNormal;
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
        vCrownNormal = normalize((viewMatrix * vec4(vAtmosphereWorld - uCrownCenter, 0.0)).xyz);`,
      );

    const lights = THREE.ShaderChunk.lights_fragment_begin.replaceAll(
      "RE_Direct( directLight,",
      "leafTransmission( directLight, geometryNormal, geometryViewDir, diffuseColor.rgb, reflectedLight );\n\t\tRE_Direct( directLight,",
    );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vLeafUv;
        ${textured ? "uniform sampler2D uLeafMap;" : ""}`,
      )
      .replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>\n${TRANSMISSION}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        ${
          textured
            ? `vec4 leafTexel = texture2D(uLeafMap, vLeafUv);
        diffuseColor.rgb *= leafTexel.rgb * 2.0;
        leafThin = leafTexel.a;
        // o verso da folha e mais palido e azulado
        if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.98, 1.04, 1.16) + 0.012, 0.6);`
            : ""
        }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        normal = normalize(mix(normal, normalize(vCrownNormal), uCrownBlend));`,
      )
      .replace("#include <lights_fragment_begin>", lights);
  };
  material.customProgramCacheKey = () => `leaf-v4-${options.sprig ? "sprig" : "single"}-${textured}`;

  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${define}\n${WIND_PARS}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${WIND_MAIN}`);
  };
  depthMaterial.customProgramCacheKey = () => `leaf-depth-v2-${options.sprig ? "sprig" : "single"}`;

  return { material, depthMaterial, uniforms };
}

/** reexporta para quem so precisa saber de onde vem o sol */
export const SUN_DIRECTION = ATMOSPHERE.uniforms.uSunDir.value;
