import * as THREE from "three";

import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { LIVE_NOISE_GLSL } from "@/lib/graphics/noise.glsl";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import { BARK_RELIEF_GLSL } from "@/lib/tree/barkRelief.glsl";
import { WIND_FIELD_GLSL } from "@/lib/tree/windSway";

export type BarkUniforms = { uTime: { value: number }; uSway: { value: number } };

/**
 * Casca PBR: albedo e relevo assados na GPU, musgo que cresce onde ha umidade
 * (pe do tronco, face de cima dos galhos) e sombra de cavidade nas fissuras.
 *
 * `reliefSteps` liga a paralaxe (ver `barkRelief.glsl`); `grounded` escurece o
 * contato com o solo, que so faz sentido para o tronco de pe.
 */
export function createBarkMaterial(
  surfaces: SurfaceTextures,
  uniforms: BarkUniforms,
  { reliefSteps = 0, grounded = true }: { reliefSteps?: number; grounded?: boolean } = {},
) {
  const material = new THREE.MeshStandardMaterial({
    map: surfaces.barkColor,
    normalMap: surfaces.barkNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    vertexColors: true,
    roughness: 0.92,
    metalness: 0,
  });

  material.defines = { ...material.defines, BARK_STEPS: reliefSteps };

  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute float aFlex;
        attribute float aMoss;
        attribute float aGirth;
        varying float vMoss;
        varying float vGirth;
        uniform sampler2D map;
        ${WIND_FIELD_GLSL}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vMoss = aMoss;
        vGirth = aGirth;
        // a crista tambem sai da malha: a silhueta do tronco deixa de ser lisa
        #if BARK_STEPS > 0
          transformed += objectNormal * (textureLod(map, vMapUv, 3.0).a - 0.62) * min(0.05, aGirth * 0.26) * smoothstep(0.03, 0.12, aGirth);
        #endif
        transformed += windFieldBoosted(transformed, aFlex);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying float vMoss;
        varying float vGirth;
        float barkRough = 0.92;
        ${LIVE_NOISE_GLSL}`,
      )
      // as funcoes do relevo leem \`map\`: entram depois da declaracao dele
      .replace("#include <map_pars_fragment>", `#include <map_pars_fragment>\n${BARK_RELIEF_GLSL}`)
      .replace(
        "#include <map_fragment>",
        `barkUv = vMapUv;
        barkDx = dFdx(vMapUv);
        barkDy = dFdy(vMapUv);
        #if BARK_STEPS > 0
          vec3 barkSun = vec3(0.0, 0.0, 1.0);
          #if NUM_DIR_LIGHTS > 0
            barkSun = directionalLights[0].direction;
          #endif
          traceBark(normalize(vNormal), barkSun);
        #endif
        vec4 sampledDiffuseColor = textureGrad(map, barkUv, barkDx, barkDy);
        diffuseColor *= sampledDiffuseColor;`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec3 barkBump = textureGrad(normalMap, barkUv, barkDx, barkDy).xyz * 2.0 - 1.0;
        barkBump.xy *= normalScale;
        normal = normalize(tbn * barkBump);`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= barkShadow;
        reflectedLight.directSpecular *= barkShadow;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float barkHeight = sampledDiffuseColor.a;
        // o fundo da fissura quase nao ve o ceu
        diffuseColor.rgb *= mix(0.34, 1.1, smoothstep(0.03, 0.68, barkHeight));

        vec2 mossUv = vec2(atan(vAtmosphereWorld.z, vAtmosphereWorld.x) * 2.6, vAtmosphereWorld.y * 3.4);
        float mossPatch = liveFbm(mossUv * 1.6) * 0.75 + liveFbm(mossUv * 7.0) * 0.35;
        float moss = smoothstep(0.42, 0.78, vMoss * 0.85 + mossPatch * 0.62 - 0.22 - (barkHeight - 0.5) * 0.18);
        vec3 mossColor = mix(vec3(0.040, 0.066, 0.012), vec3(0.150, 0.190, 0.038), liveNoise(mossUv * 38.0) * 0.6 + mossPatch * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, mossColor, moss * 0.88);
        barkRough = mix(mix(0.98, 0.80, barkHeight), 1.0, moss);

        // contato com o solo
        ${grounded ? "diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(-0.05, 0.34, vAtmosphereWorld.y));" : ""}`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = barkRough;");
  };
  material.customProgramCacheKey = () => `tree-bark-pbr-v4-${reliefSteps}-${grounded}`;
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
