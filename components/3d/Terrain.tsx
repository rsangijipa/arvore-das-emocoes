"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

import { MEADOW_GLSL } from "@/lib/environment/meadow.glsl";
import { buildLakeGeometry, buildTerrainGeometry, WATER_LEVEL } from "@/lib/environment/terrain";
import { ATMOSPHERE, ATMOSPHERE_GLSL, attachAtmosphere, CLOUDY_SKY_GLSL } from "@/lib/graphics/atmosphere";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import type { QualityConfig } from "@/types/performance";

type TerrainProps = {
  surfaces: SurfaceTextures;
  terrain: QualityConfig["terrain"];
  receiveShadow: boolean;
  crownRadius: number;
};

/**
 * Chao, morros e montanhas numa malha so. O material mistura quatro superficies
 * (relva, terra, rocha, neve) por inclinacao, altitude e umidade, com amostras em
 * duas escalas para nao denunciar a repeticao da textura.
 */
export function Terrain({ surfaces, terrain, receiveShadow, crownRadius }: TerrainProps) {
  const geometry = useMemo(() => buildTerrainGeometry(terrain), [terrain]);
  const uniforms = useMemo(() => ({ uCrown: { value: 2.5 } }), []);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });

    mat.onBeforeCompile = (shader) => {
      attachAtmosphere(shader);
      Object.assign(shader.uniforms, uniforms, {
        uMeadow: { value: surfaces.meadowColor },
        uSoil: { value: surfaces.soilColor },
        uSlope: { value: surfaces.groundSlope },
        uRock: { value: surfaces.rockColor },
        uRockSlope: { value: surfaces.rockSlope },
      });

      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aForest;\nvarying float vForest;\nvarying vec3 vGroundNormal;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvForest = aForest;\nvGroundNormal = normal;");

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying float vForest;
          varying vec3 vGroundNormal;
          uniform sampler2D uMeadow;
          uniform sampler2D uSoil;
          uniform sampler2D uSlope;
          uniform sampler2D uRock;
          uniform sampler2D uRockSlope;
          uniform float uCrown;
          ${MEADOW_GLSL}
          float cragHeight(vec3 p) {
            vec2 q = p.xz * 0.075 + p.y * vec2(0.021, -0.017);
            float a = 1.0 - abs(liveNoise(q) * 2.0 - 1.0);
            float b = 1.0 - abs(liveNoise(q * 2.3 + 7.0) * 2.0 - 1.0);
            float c = 1.0 - abs(liveNoise(q * 5.1 + 19.0) * 2.0 - 1.0);
            return a * 0.52 + b * 0.31 + c * 0.17;
          }
          vec2 groundTilt = vec2(0.0);
          float groundRough = 1.0;`,
        )
        .replace(
          "#include <map_fragment>",
          `
          vec2 xz = vAtmosphereWorld.xz;
          float altitude = vAtmosphereWorld.y;
          float eyeDistance = length(vAtmosphereWorld - cameraPosition);
          float radius = length(xz);
          float farBlend = smoothstep(9.0, 42.0, eyeDistance);
          vec2 turned = mat2(0.809, 0.588, -0.588, 0.809) * xz;

          // relva
          vec4 blades = mix(texture2D(uMeadow, xz * 0.42), texture2D(uMeadow, turned * 0.131), 0.28 + farBlend * 0.5);
          vec3 tint = meadowTint(xz);
          vec3 relief = blades.rgb / vec3(0.088, 0.142, 0.033);
          vec3 ground = tint * mix(relief, vec3(1.0), 0.25 + farBlend * 0.45) * (0.86 + 0.14 * farBlend);
          vec2 tilt = (texture2D(uSlope, xz * 0.42).rg * 2.0 - 1.0) * 0.9 * (1.0 - farBlend * 0.75);

          // terra, raizes e folhas secas ao pe da arvore
          vec4 soil = texture2D(uSoil, xz * 0.55);
          float earth = bareEarth(xz);
          float earthMask = smoothstep(0.32, 0.68, earth + (soil.a - blades.a) * 0.45);
          // musgo invade a sombra entre a terra e o capim
          float moss = smoothstep(0.35, 0.7, liveFbm(xz * 2.1 + 9.0)) * earth;
          vec3 soilColor = mix(soil.rgb * 1.15, vec3(0.072, 0.105, 0.022) * (0.55 + soil.a), moss * 0.7);
          ground = mix(ground, soilColor, earthMask);
          tilt = mix(tilt, (texture2D(uSlope, xz * 0.55).ba * 2.0 - 1.0) * 0.75, earthMask);

          // margem do lago: areia molhada escurece e brilha
          float above = altitude - (${WATER_LEVEL.toFixed(2)});
          float shoreNoise = liveFbm(xz * 0.8) * 0.28;
          float sand = smoothstep(0.42 + shoreNoise, 0.10 + shoreNoise * 0.5, above) * smoothstep(80.0, 60.0, radius);
          float wet = smoothstep(0.16, 0.0, above) * sand;
          vec3 sandColor = mix(vec3(0.33, 0.275, 0.19), vec3(0.21, 0.19, 0.15), soil.a) * (0.75 + 0.5 * soil.a);
          ground = mix(ground, sandColor * mix(1.0, 0.42, wet), sand);
          groundRough = mix(1.0, 0.38, wet);

          // bosque: o chao sob as copas distantes e escuro e quase continuo
          vec3 canopy = vec3(0.030, 0.062, 0.018) * (0.65 + 0.8 * liveFbm(xz * 0.22));
          ground = mix(ground, canopy, vForest * smoothstep(24.0, 60.0, radius) * 0.86);

          // rocha e neve
          float steep = 1.0 - normalize(vGroundNormal).y;
          float ragged = liveFbm(xz * 0.055);
          float rockMask = smoothstep(0.16, 0.36, steep + (ragged - 0.5) * 0.24) * smoothstep(16.0, 40.0, altitude + ragged * 14.0);
          vec4 rock = mix(texture2D(uRock, xz * 0.083), texture2D(uRock, vec2(turned.x * 0.052, altitude * 0.07)), 0.5);
          float crag = 0.5;
          if (rockMask > 0.002) {
            // escarpas: cristas de ruido dao o relevo grande que a malha nao tem
            crag = cragHeight(vAtmosphereWorld);
            vec2 cragTilt = vec2(
              crag - cragHeight(vAtmosphereWorld + vec3(1.4, 0.0, 0.0)),
              crag - cragHeight(vAtmosphereWorld + vec3(0.0, 0.0, 1.4))
            );
            tilt = mix(tilt, cragTilt * 2.1, rockMask);
          }
          vec3 stone = mix(rock.rgb, vec3(0.185, 0.178, 0.168), 0.5) * vec3(0.88, 0.94, 1.05) * (0.62 + 0.76 * crag);
          ground = mix(ground, stone, rockMask);
          float snow = smoothstep(62.0, 84.0, altitude + ragged * 34.0 - 8.0) * smoothstep(0.62, 0.30, steep + (rock.a - 0.5) * 0.35);
          ground = mix(ground, vec3(0.78, 0.83, 0.90), snow);
          tilt *= 1.0 - snow * 0.6;

          // oclusao larga sob a copa: a sombra projetada cuida do detalhe
          ground *= mix(0.7, 1.0, smoothstep(0.15, uCrown * 0.7, radius));

          diffuseColor.rgb = ground;
          groundTilt = tilt;`,
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = groundRough;")
        .replace(
          "#include <normal_fragment_maps>",
          `vec3 tiltedNormal = normalize(normalize(vGroundNormal) + vec3(groundTilt.x, 0.0, groundTilt.y));
          normal = normalize((viewMatrix * vec4(tiltedNormal, 0.0)).xyz);`,
        );
    };
    mat.customProgramCacheKey = () => "terrain-v3";
    return mat;
  }, [surfaces, uniforms]);

  useEffect(() => {
    uniforms.uCrown.value = crownRadius;
  }, [crownRadius, uniforms]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  return <mesh geometry={geometry} material={material} receiveShadow={receiveShadow} raycast={() => null} />;
}

const LAKE_VERTEX = /* glsl */ `
attribute float aDepth;
varying float vDepth;
varying vec3 vWorld;
void main() {
  vDepth = aDepth;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const LAKE_FRAGMENT = /* glsl */ `
varying float vDepth;
varying vec3 vWorld;
uniform float uTime;
uniform float uRipple;
${MEADOW_GLSL}
${ATMOSPHERE_GLSL}
${CLOUDY_SKY_GLSL}

float waves(vec2 p) {
  return liveNoise(p * vec2(0.9, 1.5) + uTime * vec2(0.22, 0.16)) * 0.55
    + liveNoise(mat2(0.8, 0.6, -0.6, 0.8) * p * vec2(1.9, 3.1) - uTime * vec2(0.31, 0.24)) * 0.24
    + liveNoise(mat2(0.6, -0.8, 0.8, 0.6) * p * vec2(5.1, 6.7) + uTime * vec2(0.45, -0.38)) * 0.08;
}

void main() {
  vec3 view = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  const float E = 0.05;
  float h = waves(vWorld.xz);
  float hx = waves(vWorld.xz + vec2(E, 0.0));
  float hz = waves(vWorld.xz + vec2(0.0, E));
  // brisa em faixas: parte do lago espelha, parte arrepia
  float breeze = smoothstep(0.35, 0.7, liveFbm(vWorld.xz * 0.09 + uTime * 0.03));
  float strength = uRipple * mix(0.012, 0.05, breeze) / (1.0 + dist * 0.03);
  vec3 normal = normalize(vec3((h - hx) / E * strength, 1.0, (h - hz) / E * strength));

  vec3 mirrored = reflect(-view, normal);
  mirrored.y = abs(mirrored.y);
  vec3 sky = withClouds(skyRadiance(mirrored), mirrored);

  // reflexo dos morros arborizados da outra margem
  float azimuth = atan(mirrored.z, mirrored.x);
  float ridge = 0.1 + 0.05 * liveNoise(vec2(azimuth * 9.0, 2.0)) + 0.02 * liveNoise(vec2(azimuth * 60.0, 5.0));
  vec3 bank = vec3(0.018, 0.034, 0.014) * (uSkyMid * 1.2 + uSunColor * 0.16);
  bank = mix(bank, skyRadiance(vec3(mirrored.x, 0.02, mirrored.z)), 0.24);
  sky = mix(bank, sky, smoothstep(ridge - 0.07, ridge + 0.06, mirrored.y));

  float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(view, normal), 0.0), 5.0);
  float shallow = exp(-max(vDepth, 0.0) * 1.7);
  vec3 body = mix(vec3(0.006, 0.026, 0.028), vec3(0.075, 0.098, 0.062), shallow) * (uSkyMid + uSunColor * 0.22);
  vec3 color = mix(body, sky, clamp(fresnel * 1.15, 0.0, 1.0));

  // trilha de brilho do sol/lua
  float glint = pow(max(dot(mirrored, uSunDir), 0.0), 900.0) * 3.2 + pow(max(dot(mirrored, uSunDir), 0.0), 90.0) * 0.10;
  color += uSunColor * glint;

  color = applyAtmosphere(color, vWorld, cameraPosition);
  gl_FragColor = vec4(color, smoothstep(-0.01, 0.16, vDepth));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function Lake({ animate }: { animate: boolean }) {
  const geometry = useMemo(() => buildLakeGeometry(72), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: LAKE_VERTEX,
        fragmentShader: LAKE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        uniforms: {
          ...ATMOSPHERE.uniforms,
          ...ATMOSPHERE.clouds,
          uTime: { value: 0 },
          uRipple: { value: 1 },
        },
      }),
    [],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(({ clock }) => {
    if (animate) material.uniforms.uTime.value = clock.elapsedTime;
  });

  return <mesh geometry={geometry} material={material} raycast={() => null} />;
}
