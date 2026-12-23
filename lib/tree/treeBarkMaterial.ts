import * as THREE from "three";

import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { LIVE_NOISE_GLSL } from "@/lib/graphics/noise.glsl";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import { WIND_FIELD_GLSL } from "@/lib/tree/windSway";

export type BarkUniforms = { uTime: { value: number }; uSway: { value: number } };

/**
 * Casca PBR: albedo e relevo assados na GPU, musgo que cresce onde ha umidade
 * (pe do tronco, face de cima dos galhos) e sombra de cavidade nas fissuras.
 */
export function createBarkMaterial(surfaces: SurfaceTextures, uniforms: BarkUniforms) {
  const material = new THREE.MeshStandardMaterial({
    map: surfaces.barkColor,
    normalMap: surfaces.barkNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    vertexColors: true,
    roughness: 0.92,
    metalness: 0,
  });

  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute float aFlex;
        attribute float aMoss;
        varying float vMoss;
        ${WIND_FIELD_GLSL}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vMoss = aMoss;
        transformed += windFieldBoosted(transformed, aFlex);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying float vMoss;\nfloat barkRough = 0.92;\n${LIVE_NOISE_GLSL}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float barkHeight = sampledDiffuseColor.a;
        // o fundo da fissura quase nao ve o ceu
        diffuseColor.rgb *= mix(0.42, 1.12, smoothstep(0.08, 0.72, barkHeight));

        vec2 mossUv = vec2(atan(vAtmosphereWorld.z, vAtmosphereWorld.x) * 2.6, vAtmosphereWorld.y * 3.4);
        float mossPatch = liveFbm(mossUv * 1.6) * 0.75 + liveFbm(mossUv * 7.0) * 0.35;
        float moss = smoothstep(0.42, 0.78, vMoss * 0.85 + mossPatch * 0.62 - 0.22 - (barkHeight - 0.5) * 0.18);
        vec3 mossColor = mix(vec3(0.040, 0.066, 0.012), vec3(0.150, 0.190, 0.038), liveNoise(mossUv * 38.0) * 0.6 + mossPatch * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, mossColor, moss * 0.88);
        barkRough = mix(mix(0.98, 0.80, barkHeight), 1.0, moss);

        // contato com o solo
        diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(-0.05, 0.34, vAtmosphereWorld.y));`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = barkRough;");
  };
  material.customProgramCacheKey = () => "tree-bark-pbr-v3";
  return material;
}

/** sombra projetada com o mesmo vento da casca */
export function createBarkDepthMaterial(uniforms: BarkUniforms) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float aFlex;\n${WIND_FIELD_GLSL}`)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += windFieldBoosted(transformed, aFlex);");
  };
  material.customProgramCacheKey = () => "tree-bark-depth-v1";
  return material;
}
