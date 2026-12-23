import * as THREE from "three";

import { attachAtmosphere } from "@/lib/graphics/atmosphere";
import { LIVE_NOISE_GLSL } from "@/lib/graphics/noise.glsl";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";

/** Rocha triplanar (sem UV, sem esticar) com musgo onde a agua para. */
export function createRockMaterial(surfaces: SurfaceTextures) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });

  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    Object.assign(shader.uniforms, { uRock: { value: surfaces.rockColor }, uRockSlope: { value: surfaces.rockSlope } });

    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRockNormal;")
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        vec3 rockWorld = objectNormal;
        #ifdef USE_INSTANCING
          mat3 rockTurn = mat3(instanceMatrix);
          rockWorld /= vec3(dot(rockTurn[0], rockTurn[0]), dot(rockTurn[1], rockTurn[1]), dot(rockTurn[2], rockTurn[2]));
          rockWorld = rockTurn * rockWorld;
        #endif
        vRockNormal = normalize(mat3(modelMatrix) * rockWorld);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRockNormal;
        uniform sampler2D uRock;
        uniform sampler2D uRockSlope;
        ${LIVE_NOISE_GLSL}
        vec3 rockBump = vec3(0.0);
        float rockMoss = 0.0;`,
      )
      .replace(
        "#include <map_fragment>",
        `
        vec3 rockN = normalize(vRockNormal);
        vec3 weight = pow(abs(rockN), vec3(5.0));
        weight /= weight.x + weight.y + weight.z;
        vec3 q = vAtmosphereWorld * 0.62;
        vec4 rock = texture2D(uRock, q.zy) * weight.x + texture2D(uRock, q.xz) * weight.y + texture2D(uRock, q.xy) * weight.z;
        vec2 sx = texture2D(uRockSlope, q.zy).rg * 2.0 - 1.0;
        vec2 sy = texture2D(uRockSlope, q.xz).rg * 2.0 - 1.0;
        vec2 sz = texture2D(uRockSlope, q.xy).rg * 2.0 - 1.0;
        rockBump = vec3(0.0, sx.y, sx.x) * weight.x + vec3(sy.x, 0.0, sy.y) * weight.y + vec3(sz.x, sz.y, 0.0) * weight.z;

        float patches = liveFbm(vAtmosphereWorld.xz * 2.4 + vAtmosphereWorld.y * 1.7);
        rockMoss = smoothstep(0.52, 0.82, rockN.y * 0.62 + patches * 0.62 - (rock.a - 0.5) * 0.35);
        vec3 mossColor = mix(vec3(0.050, 0.082, 0.014), vec3(0.150, 0.195, 0.040), liveNoise(vAtmosphereWorld.xz * 46.0) * 0.6 + patches * 0.35);
        diffuseColor.rgb = mix(rock.rgb * 0.92, mossColor, rockMoss * 0.92);`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.84, 1.0, rockMoss);")
      .replace(
        "#include <normal_fragment_maps>",
        `vec3 bumped = normalize(rockN + rockBump * mix(1.1, 0.45, rockMoss));
        normal = normalize((viewMatrix * vec4(bumped, 0.0)).xyz);`,
      );
  };
  material.customProgramCacheKey = () => "rock-v1";
  return material;
}
