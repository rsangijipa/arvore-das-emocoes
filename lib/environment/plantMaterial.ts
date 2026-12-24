import * as THREE from "three";

import { MEADOW_GLSL } from "@/lib/environment/meadow.glsl";
import { WALKER } from "@/lib/garden/walker";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { withTranslucentLights } from "@/lib/graphics/translucency";
import { WIND_GUST_GLSL } from "@/lib/tree/windSway";

/**
 * Plantas rasteiras: capim, flores e samambaias.
 *
 * Vento proprio: rajadas que CORREM pelo campo (ondas de ruido viajando na
 * direcao do vento) e dobram a planta pela ponta. O capim tira a cor da mesma
 * funcao que pinta o chao, entao a raiz some no solo sem emenda.
 *
 * Geometria: +Y para cima, base em y = 0. Atributo por instancia `aPlant`:
 * x = fase, y = viço (0 seco, 1 fresco), z = quanto dobra ao vento.
 */

export type PlantUniforms = {
  uTime: { value: number };
  uGust: { value: number };
  uReach: { value: number };
  /** raio em que a planta comeca a aparecer: o capim de longe entra onde o de perto acaba */
  uInner: { value: number };
  /** (x, z, raio) de quem caminha; raio 0 = ninguem */
  uWalker: { value: THREE.Vector3 };
  /** 1 = o alcance e medido a partir de quem caminha, nao do tronco */
  uFollow: { value: number };
};

const VERTEX_PARS = /* glsl */ `
attribute vec3 aPlant;
uniform float uTime;
uniform float uGust;
uniform float uReach;
uniform float uInner;
uniform vec3 uWalker;
uniform float uFollow;
varying vec3 vPlantColor;
varying float vPlantLift;
${WIND_GUST_GLSL}
`;

const VERTEX_MAIN = /* glsl */ `
vec3 plantRoot = instanceMatrix[3].xyz;
float plantHeight = max(transformed.y, 0.0);

// some aos poucos na borda do campo: ninguem ve onde o capim termina
float plantRange = length(plantRoot.xz - uWalker.xy * uFollow) + (fract(aPlant.x * 7.3) - 0.5) * uReach * 0.3;
float plantEdge = 1.0 - smoothstep(uReach * 0.72, uReach, plantRange);
plantEdge *= uInner > 0.0 ? smoothstep(uInner * 0.6, uInner * 0.95, length(plantRoot.xz)) : 1.0;
transformed *= plantEdge;

vec2 windDir = normalize(vec2(-1.0, 0.34));
float wave = liveNoise(plantRoot.xz * 0.21 - windDir * uTime * 1.15) * 0.75
  + liveNoise(plantRoot.xz * 0.62 - windDir * uTime * 1.9) * 0.35;
float flutter = sin(uTime * 3.4 + aPlant.x * 6.28 + position.x * 9.0) * 0.12;
// a mesma rajada que balanca a copa: o campo deita antes de a arvore responder
float gust = windGust(plantRoot.xz, uTime);
float lean = (wave * wave * (0.55 + 1.05 * gust) + flutter * (0.5 + gust)) * uGust * aPlant.z;
vec3 push = inverse(mat3(instanceMatrix)) * vec3(windDir.x, 0.0, windDir.y);
push = normalize(push) * lean * pow(plantHeight, 1.6);
// quem passa abre caminho: a planta deita para longe, mais na ponta
if (uWalker.z > 0.0) {
  vec2 away = plantRoot.xz - uWalker.xy;
  float press = 1.0 - smoothstep(0.0, uWalker.z, length(away));
  vec3 aside = inverse(mat3(instanceMatrix)) * vec3(away.x, 0.0, away.y);
  push += normalize(aside + vec3(0.0001, 0.0, 0.0)) * press * 0.7 * plantHeight;
}
transformed += push;
transformed.y -= dot(push, push) * 0.45;
vPlantLift = plantHeight;
`;

export function createPlantMaterial(options: { meadow: boolean; glow: THREE.ColorRepresentation; roughness: number }) {
  const uniforms: PlantUniforms = { uTime: { value: 0 }, uGust: { value: 0 }, uReach: { value: 20 }, uInner: { value: 0 }, uWalker: WALKER.uWalker, uFollow: { value: 0 } };
  const glow = new THREE.Color(options.glow);
  const material = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    vertexColors: true,
    roughness: options.roughness,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    Object.assign(shader.uniforms, uniforms, { uGlow: { value: glow } });

    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${MEADOW_GLSL}\n${VERTEX_PARS}`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${VERTEX_MAIN}
        ${
          options.meadow
            ? `vec3 ground = meadowTint(plantRoot.xz);
        vec3 fresh = ground * mix(vec3(0.92, 0.95, 0.9), vec3(1.30, 1.52, 1.02), aPlant.y);
        vec3 straw = vec3(0.34, 0.285, 0.125);
        vPlantColor = mix(fresh, straw, step(0.94, fract(aPlant.x * 3.17)) * 0.55);`
            : "vPlantColor = vec3(1.0);"
        }`,
      );

    shader.fragmentShader = withTranslucentLights(shader.fragmentShader)
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uGlow;\nvarying vec3 vPlantColor;\nvarying float vPlantLift;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb *= vPlantColor;
        glowTint = uGlow;`,
      )
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        // lamina fina: os dois lados recebem a luz do ceu
        vec3 plantUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        normal = normalize(mix(normal, plantUp, ${options.meadow ? "0.62" : "0.35"}));`,
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        // quem esta no pe da touceira quase nao ve o ceu
        float rootShade = ${options.meadow ? "mix(0.34, 1.0, smoothstep(0.0, 0.17, vPlantLift))" : "mix(0.6, 1.0, smoothstep(0.0, 0.12, vPlantLift))"};
        reflectedLight.indirectDiffuse *= rootShade;
        reflectedLight.directDiffuse *= mix(1.0, rootShade, 0.75);`,
      );
  };
  material.customProgramCacheKey = () => `plant-v4-${options.meadow}`;
  return { material, uniforms };
}
