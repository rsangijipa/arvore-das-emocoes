import * as THREE from "three";

import { SCENE_VARIANT_TOKENS, type SceneVariant } from "@/lib/theme/scene-variant";

/**
 * Atmosfera compartilhada.
 *
 * Um unico conjunto de uniforms descreve a hora do dia. Ceu, neblina, agua,
 * folhas e grama apontam para ESTES objetos: trocar de periodo e interpolar os
 * numeros aqui, sem re-render do React e sem recriar material.
 */

export type AtmosphereUniforms = {
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyZenith: { value: THREE.Color };
  uSkyMid: { value: THREE.Color };
  uSkyHorizon: { value: THREE.Color };
  uSkyGlow: { value: THREE.Color };
  uFogDensity: { value: number };
  uFogFalloff: { value: number };
  /** bruma parada no fundo do vale, 0..1 */
  uMist: { value: number };
  /** 0 = dia, 1 = noite */
  uNight: { value: number };
};

/** nuvens assadas pelo `CloudBaker`; o domo do ceu e o reflexo do lago leem daqui */
export type CloudUniforms = {
  uCloudA: { value: THREE.Texture | null };
  uCloudB: { value: THREE.Texture | null };
  uCloudMix: { value: number };
  uCloudLight: { value: THREE.Color };
  uCloudShade: { value: THREE.Color };
};

export type Atmosphere = {
  uniforms: AtmosphereUniforms;
  clouds: CloudUniforms;
  cloudCover: number;
  night: number;
  sunIntensity: number;
  sunTint: THREE.Color;
  ambientIntensity: number;
  fillIntensity: number;
  leafEmissiveBoost: number;
  exposure: number;
  azimuth: number;
  elevation: number;
  /** 0 = ainda viajando para o periodo alvo, 1 = chegou */
  settled: number;
};

export function directionFromAngles(azimuthDeg: number, elevationDeg: number, target = new THREE.Vector3()) {
  const azimuth = THREE.MathUtils.degToRad(azimuthDeg);
  const elevation = THREE.MathUtils.degToRad(elevationDeg);
  const horizontal = Math.cos(elevation);
  return target.set(horizontal * Math.cos(azimuth), Math.sin(elevation), horizontal * Math.sin(azimuth));
}

/** a cena tem um ceu so; o objeto e mutavel por design e escrito no loop */
export const ATMOSPHERE: Atmosphere = {
  uniforms: {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color() },
    uSkyZenith: { value: new THREE.Color() },
    uSkyMid: { value: new THREE.Color() },
    uSkyHorizon: { value: new THREE.Color() },
    uSkyGlow: { value: new THREE.Color() },
    uFogDensity: { value: 0.004 },
    uFogFalloff: { value: 0.03 },
    uMist: { value: 0 },
    uNight: { value: 0 },
  },
  clouds: {
    uCloudA: { value: null },
    uCloudB: { value: null },
    uCloudMix: { value: 0 },
    uCloudLight: { value: new THREE.Color() },
    uCloudShade: { value: new THREE.Color() },
  },
  cloudCover: 0.5,
  night: 0,
  sunIntensity: 1,
  sunTint: new THREE.Color(),
  ambientIntensity: 1,
  fillIntensity: 0.5,
  leafEmissiveBoost: 0,
  exposure: 1,
  azimuth: 0,
  elevation: 45,
  settled: 0,
};

const scratch = new THREE.Color();

/** aproxima a atmosfera do periodo pedido; `rate` = 1 salta direto */
export function stepAtmosphere(variant: SceneVariant, rate: number, target: Atmosphere = ATMOSPHERE) {
  const tokens = SCENE_VARIANT_TOKENS[variant];
  const { uniforms } = target;
  const mix = (from: number, to: number) => from + (to - from) * rate;

  uniforms.uSkyZenith.value.lerp(scratch.set(tokens.skyZenith).multiplyScalar(tokens.skyIntensity), rate);
  uniforms.uSkyMid.value.lerp(scratch.set(tokens.skyMid).multiplyScalar(tokens.skyIntensity), rate);
  uniforms.uSkyHorizon.value.lerp(scratch.set(tokens.skyHorizon).multiplyScalar(tokens.skyIntensity), rate);
  uniforms.uSkyGlow.value.lerp(scratch.set(tokens.glowColor).multiplyScalar(tokens.glowIntensity), rate);
  uniforms.uFogDensity.value = mix(uniforms.uFogDensity.value, tokens.fogDensity);
  uniforms.uFogFalloff.value = mix(uniforms.uFogFalloff.value, tokens.fogFalloff);
  uniforms.uMist.value = mix(uniforms.uMist.value, tokens.valleyMist);

  target.clouds.uCloudLight.value.lerp(scratch.set(tokens.cloudLight), rate);
  target.clouds.uCloudShade.value.lerp(scratch.set(tokens.cloudShade), rate);
  target.sunTint.lerp(scratch.set(tokens.sunColor), rate);
  target.cloudCover = mix(target.cloudCover, tokens.cloudCover);
  target.night = mix(target.night, tokens.night);
  uniforms.uNight.value = target.night;
  target.sunIntensity = mix(target.sunIntensity, tokens.sunIntensity);
  target.ambientIntensity = mix(target.ambientIntensity, tokens.ambientIntensity);
  target.fillIntensity = mix(target.fillIntensity, tokens.fillIntensity);
  target.leafEmissiveBoost = mix(target.leafEmissiveBoost, tokens.leafEmissiveBoost);
  target.exposure = mix(target.exposure, tokens.toneMappingExposure);
  target.azimuth = mix(target.azimuth, tokens.sunAzimuth);
  target.elevation = mix(target.elevation, tokens.sunElevation);

  directionFromAngles(target.azimuth, target.elevation, uniforms.uSunDir.value);
  uniforms.uSunColor.value.copy(target.sunTint).multiplyScalar(target.sunIntensity);

  target.settled =
    Math.abs(target.azimuth - tokens.sunAzimuth) < 0.2 && Math.abs(target.exposure - tokens.toneMappingExposure) < 0.002
      ? 1
      : 0;
}

/** gradiente do ceu; a neblina usa a mesma funcao e por isso some no horizonte */
export const ATMOSPHERE_GLSL = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyMid;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyGlow;
uniform float uFogDensity;
uniform float uFogFalloff;
uniform float uMist;
uniform float uNight;

vec3 skyRadiance(vec3 dir) {
  float up = clamp(dir.y, 0.0, 1.0);
  float low = 1.0 - up;
  vec3 color = mix(uSkyZenith, uSkyMid, pow(low, 2.6));
  color = mix(color, uSkyHorizon, pow(low, 9.0));

  // espalhamento de Mie: halo largo colado no horizonte + halo justo no astro
  float mu = clamp(dot(dir, uSunDir), -1.0, 1.0);
  float wide = pow(mu * 0.5 + 0.5, 5.0) * (0.12 + 0.55 * pow(low, 5.0));
  float tight = pow(max(mu, 0.0), 40.0) * 0.55 + pow(max(mu, 0.0), 420.0) * 1.4;
  return color + uSkyGlow * (wide + tight);
}

vec3 applyAtmosphere(vec3 color, vec3 worldPos, vec3 eye) {
  // efeito Purkinje: na penumbra o olho perde a cor e puxa para o azul; o que
  // brilha de verdade (folhas com mensagem, vagalumes) continua colorido
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(color, luma * vec3(0.86, 1.02, 1.42), uNight * 0.62 * (1.0 - smoothstep(0.06, 0.4, luma)));

  vec3 ray = worldPos - eye;
  float dist = length(ray);
  vec3 dir = ray / max(dist, 1e-4);

  // neblina exponencial com queda por altura, integrada ao longo do raio
  float k = uFogFalloff;
  float slope = dir.y * k;
  float base = exp(-max(eye.y + 3.0, 0.0) * k);
  float path = abs(slope) < 1e-4 ? dist : (1.0 - exp(-dist * slope)) / slope;
  float amount = 1.0 - exp(-uFogDensity * base * max(path, 0.0));

  // bruma do vale: o pe da floresta some, a copa fica de fora; ondula devagar no
  // espaco para nao virar uma faixa reta
  float level = 3.4 + 2.6 * sin(worldPos.x * 0.031 + 1.0) * sin(worldPos.z * 0.027) + 1.4 * sin(worldPos.x * 0.083 - worldPos.z * 0.061);
  float valley = uMist * smoothstep(46.0, 150.0, dist) * exp(-pow(max(worldPos.y + 1.7, 0.0) / max(level, 0.6), 1.5));
  amount += (1.0 - amount) * valley;

  vec3 haze = skyRadiance(normalize(vec3(dir.x, max(dir.y, 0.015), dir.z)));
  return mix(color, haze, clamp(amount, 0.0, 0.985));
}
`;

/** ceu com as nuvens por cima; exige as uniforms de `ATMOSPHERE.clouds` */
export const CLOUDY_SKY_GLSL = /* glsl */ `
uniform sampler2D uCloudA;
uniform sampler2D uCloudB;
uniform float uCloudMix;
uniform vec3 uCloudLight;
uniform vec3 uCloudShade;

vec3 withClouds(vec3 color, vec3 dir) {
  if (dir.y <= 0.0) return color;
  vec2 uv = vec2(atan(dir.z, dir.x) / 6.2831853, sqrt(dir.y));
  vec4 cloud = mix(texture2D(uCloudA, uv), texture2D(uCloudB, uv), uCloudMix);
  if (cloud.a <= 0.002) return color;
  vec3 lit = cloud.rgb / cloud.a;
  // espalhamento para a frente: contorno prateado perto do astro
  float mu = dot(dir, uSunDir);
  float g = 0.62;
  float forward = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
  float phase = 0.62 + 0.30 * min(forward, 6.0);
  vec3 body = uCloudShade * (0.42 + 0.72 * lit.g) + uCloudLight * lit.r * phase;
  body = mix(body, skyRadiance(vec3(dir.x, max(dir.y, 0.02), dir.z)), clamp(lit.b, 0.0, 1.0) * 0.82);
  return mix(color, body, cloud.a);
}
`;

/**
 * Injeta a perspectiva aerea num material padrao do three.
 *
 * Entra ANTES do tone mapping (o `fog` nativo entra depois, em espaco de tela, e
 * por isso lava as cores em vez de velar a luz).
 */
export function attachAtmosphere(shader: THREE.WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, ATMOSPHERE.uniforms);

  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vAtmosphereWorld;")
    .replace(
      "#include <fog_vertex>",
      `vec4 atmosphereWorld = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        atmosphereWorld = instanceMatrix * atmosphereWorld;
      #endif
      vAtmosphereWorld = (modelMatrix * atmosphereWorld).xyz;
      #include <fog_vertex>`,
    );

  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec3 vAtmosphereWorld;\n${ATMOSPHERE_GLSL}`)
    .replace(
      "#include <tonemapping_fragment>",
      `gl_FragColor.rgb = applyAtmosphere(gl_FragColor.rgb, vAtmosphereWorld, cameraPosition);
      #include <tonemapping_fragment>`,
    );
}
