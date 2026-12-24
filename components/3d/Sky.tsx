"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";

import { useGpuResource } from "@/hooks/useGpuResource";
import { REFLECTED_MASK } from "@/lib/environment/waterReflection";
import { ATMOSPHERE, ATMOSPHERE_GLSL, CLOUDY_SKY_GLSL, directionFromAngles } from "@/lib/graphics/atmosphere";
import { CloudBaker } from "@/lib/graphics/cloudBaker";
import { NOISE_GLSL } from "@/lib/graphics/noise.glsl";
import { SCENE_VARIANT_TOKENS, type SceneVariant } from "@/lib/theme/scene-variant";
import type { QualityConfig } from "@/types/performance";

/**
 * Ceu fisico: gradiente atmosferico, disco solar/lua com fase, estrelas, Via
 * Lactea e nuvens volumetricas. O mesmo ceu e filtrado para virar a luz
 * ambiente da cena (IBL): casca, pedra e folha recebem azul de cima e verde de
 * baixo, como ao ar livre.
 */

const VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = clip.xyww;
}
`;

const FRAGMENT = /* glsl */ `
precision highp int;
varying vec3 vDir;
uniform float uTwinkle;
uniform float uProbe;
${NOISE_GLSL}
${ATMOSPHERE_GLSL}
${CLOUDY_SKY_GLSL}

float valueNoise3(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n = 0.0;
  for (int z = 0; z <= 1; z += 1)
  for (int y = 0; y <= 1; y += 1)
  for (int x = 0; x <= 1; x += 1) {
    vec3 o = vec3(x, y, z);
    vec3 w = mix(1.0 - f, f, o);
    n += hash33(i + ivec3(x, y, z)).x * w.x * w.y * w.z;
  }
  return n;
}

vec3 starLayer(vec3 dir, float scale, float rarity) {
  vec3 q = dir * scale;
  ivec3 id = ivec3(floor(q));
  vec3 h = hash33(id + ivec3(4096));
  if (h.x < rarity) return vec3(0.0);
  vec3 h2 = hash33(id + ivec3(8192));
  float d = length(fract(q) - 0.5 - (h2 - 0.5) * 0.55);
  float glow = smoothstep(0.17, 0.0, d);
  float twinkle = 0.78 + 0.22 * sin(uTwinkle * (1.2 + h2.x * 2.4) + h2.y * 40.0);
  vec3 tint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.86, 0.68), h2.z * h2.z);
  return tint * glow * glow * twinkle * (0.25 + 1.9 * pow(h.y, 4.0));
}

vec3 moon(vec3 dir, inout float cover) {
  vec3 side = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(side, uSunDir);
  const float RADIUS = 0.026;
  vec2 p = vec2(dot(dir, side), dot(dir, up)) / RADIUS;
  float r = length(p);
  if (dot(dir, uSunDir) < 0.0 || r > 1.06) return vec3(0.0);
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec3 n = vec3(p, z);
  float phase = smoothstep(-0.08, 0.35, dot(n, normalize(vec3(0.72, 0.25, 0.62))));
  float maria = valueNoise3(n * 2.3 + 5.0) * 0.6 + valueNoise3(n * 5.1 + 9.0) * 0.4;
  float crater = valueNoise3(n * 13.0) * 0.5 + valueNoise3(n * 27.0) * 0.5;
  float albedo = mix(0.55, 1.0, smoothstep(0.35, 0.62, maria)) * (0.84 + crater * 0.3);
  cover = smoothstep(1.04, 0.97, r);
  return vec3(1.0, 0.97, 0.90) * albedo * (0.035 + phase * 1.75);
}

/**
 * Sol: disco com borda mais escura e avermelhada (a fotosfera vista de lado e
 * mais fria), aureola em duas escalas e raios finos que giram devagar, como a
 * difracao nos cilios de quem olha para a luz.
 */
vec3 sun(vec3 dir, float mu) {
  if (mu < 0.80) return vec3(0.0);
  vec3 side = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(side, uSunDir);
  vec2 p = vec2(dot(dir, side), dot(dir, up));
  float r = length(p);
  const float RADIUS = 0.0125;

  float inside = clamp(1.0 - (r * r) / (RADIUS * RADIUS), 0.0, 1.0);
  vec3 limb = pow(vec3(sqrt(inside)), vec3(0.42, 0.62, 0.95));
  vec3 disc = limb * smoothstep(RADIUS, RADIUS * 0.94, r) * 9.0;

  float aureole = 1.15 * exp(-r * 46.0) + 0.26 * exp(-r * 13.0);
  float turn = atan(p.y, p.x) + uTwinkle * 0.006;
  float spokes = pow(0.5 + 0.5 * sin(turn * 9.0 + sin(turn * 4.0) * 1.7), 6.0) * 0.6
    + pow(0.5 + 0.5 * sin(turn * 17.0 + sin(turn * 5.0 + 1.0) * 2.1), 10.0) * 0.5;
  float rays = spokes * exp(-r * 17.0) * smoothstep(RADIUS * 0.8, RADIUS * 2.6, r) * 0.55;
  return uSunColor * (disc + aureole + rays);
}

void main() {
  vec3 dir = normalize(vDir);

  if (uProbe > 0.5 && dir.y < 0.0) {
    // hemisferio de baixo da sonda de luz: rebatimento da relva iluminada
    float lit = max(uSunDir.y, 0.05) * 0.32;
    vec3 bounce = vec3(0.115, 0.165, 0.055) * (uSunColor * lit + (uSkyMid + uSkyHorizon) * 0.42);
    gl_FragColor = vec4(mix(skyRadiance(vec3(dir.x, 0.0, dir.z)), bounce, smoothstep(0.0, -0.14, dir.y)), 1.0);
    return;
  }

  vec3 color = skyRadiance(dir);
  float mu = dot(dir, uSunDir);

  if (uNight > 0.01) {
    vec3 stars = starLayer(dir, 130.0, 0.965) + starLayer(dir.zxy, 74.0, 0.985) * 1.7;
    // Via Lactea: faixa inclinada com poeira escura
    vec3 pole = normalize(vec3(0.42, 0.46, 0.78));
    float band = exp(-pow(dot(dir, pole) * 3.3, 2.0));
    float dust = valueNoise3(dir * 6.0) * 0.55 + valueNoise3(dir * 15.0) * 0.3 + valueNoise3(dir * 34.0) * 0.15;
    vec3 galaxy = mix(vec3(0.055, 0.075, 0.15), vec3(0.16, 0.13, 0.17), dust) * band * smoothstep(0.28, 0.72, dust);
    stars += starLayer(dir.yzx, 210.0, 0.93) * band * 0.8;
    float extinction = smoothstep(0.0, 0.28, dir.y);
    color += (stars * 1.4 + galaxy * 1.5) * uNight * extinction;

    float cover = 0.0;
    vec3 disc = moon(dir, cover);
    color = mix(color, disc + color * 0.25, cover * uNight * step(uProbe, 0.5));
  }

  if (uNight < 0.99 && uProbe < 0.5) {
    color += sun(dir, mu) * (1.0 - uNight);
  }

  color = withClouds(color, dir);

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // ruido de meio nivel: gradiente de ceu em 8 bits faz degraus visiveis. So na
  // saida direta para a tela; com pos-processamento quem faz isso e o ultimo passe
  #ifdef TONE_MAPPING
    if (uProbe < 0.5) gl_FragColor.rgb += (hash33(ivec3(gl_FragCoord.xy, 3)).x - 0.5) / 255.0;
  #endif
}
`;

type SkyProps = {
  sceneVariant: SceneVariant;
  clouds: QualityConfig["clouds"];
  /** nuvens derivam e estrelas cintilam; desligado em movimento reduzido */
  animate: boolean;
};

function createSkyAssets(gl: THREE.WebGLRenderer, quality: QualityConfig["clouds"], variant: SceneVariant) {
  const tokens = SCENE_VARIANT_TOKENS[variant];
  const clouds = new CloudBaker(gl, {
    width: quality.resolution,
    height: quality.resolution / 4,
    steps: quality.steps,
  });
  clouds.prime(directionFromAngles(tokens.sunAzimuth, tokens.sunElevation), tokens.cloudCover);

  const makeMaterial = (probe: number) =>
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: probe === 0,
      uniforms: {
        ...ATMOSPHERE.uniforms,
        ...ATMOSPHERE.clouds,
        uTwinkle: { value: 0 },
        uProbe: { value: probe },
      },
    });

  const geometry = new THREE.SphereGeometry(1, 48, 32);
  const dome = makeMaterial(0);
  const probe = makeMaterial(1);
  const probeScene = new THREE.Scene();
  const probeMesh = new THREE.Mesh(geometry, probe);
  probeMesh.frustumCulled = false;
  probeScene.add(probeMesh);
  const pmrem = new THREE.PMREMGenerator(gl);

  return {
    clouds,
    geometry,
    dome,
    probe,
    probeScene,
    pmrem,
    litVariant: variant,
    dispose() {
      [clouds, geometry, dome, probe, pmrem].forEach((item) => item.dispose());
    },
  };
}

export function Sky({ sceneVariant, clouds, animate }: SkyProps) {
  const { gl, scene } = useThree();
  const variantRef = useRef(sceneVariant);
  const captureRef = useRef<{ elapsed: number; pending: boolean; target: THREE.WebGLRenderTarget | null }>({
    elapsed: 0,
    pending: true,
    target: null,
  });

  const assets = useGpuResource(
    useCallback(() => createSkyAssets(gl, clouds, variantRef.current), [clouds, gl]),
  );

  useEffect(() => {
    if (!assets) return;
    const capture = captureRef.current;
    capture.pending = true;
    return () => {
      scene.environment = null;
      capture.target?.dispose();
      capture.target = null;
    };
  }, [assets, scene]);

  // trocar de periodo muda o lado iluminado das nuvens
  useEffect(() => {
    variantRef.current = sceneVariant;
    if (!assets || assets.litVariant === sceneVariant) return;
    assets.litVariant = sceneVariant;
    const tokens = SCENE_VARIANT_TOKENS[sceneVariant];
    assets.clouds.relight(directionFromAngles(tokens.sunAzimuth, tokens.sunElevation), tokens.cloudCover);
    captureRef.current.pending = true;
  }, [assets, sceneVariant]);

  useFrame((state, delta) => {
    if (!assets) return;

    assets.clouds.update(Math.min(delta, 0.1), animate);
    ATMOSPHERE.clouds.uCloudA.value = assets.clouds.textureA;
    ATMOSPHERE.clouds.uCloudB.value = assets.clouds.textureB;
    ATMOSPHERE.clouds.uCloudMix.value = assets.clouds.blend;

    for (const material of [assets.dome, assets.probe]) {
      if (animate) material.uniforms.uTwinkle.value = state.clock.elapsedTime;
    }

    // luz ambiente recapturada durante a transicao de hora, depois congela
    const capture = captureRef.current;
    capture.elapsed += delta;
    if (capture.pending && (!capture.target || capture.elapsed > 0.3)) {
      capture.elapsed = 0;
      const next = assets.pmrem.fromScene(assets.probeScene, 0, 0.1, 10);
      scene.environment = next.texture;
      capture.target?.dispose();
      capture.target = next;
      if (ATMOSPHERE.settled === 1) capture.pending = false;
    }
  });

  if (!assets) return null;

  return (
    <mesh
      geometry={assets.geometry}
      material={assets.dome}
      frustumCulled={false}
      renderOrder={-1000}
      layers-mask={REFLECTED_MASK}
      raycast={() => null}
    />
  );
}
