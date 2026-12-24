"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";
import { terrainHeight } from "@/lib/environment/terrain";
import { ATMOSPHERE } from "@/lib/graphics/atmosphere";
import { GLOW_BLENDING } from "@/lib/graphics/glow";
import type { SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import { createLeafGeometry } from "@/lib/tree/leafGeometry";
import { createLeafMaterial } from "@/lib/tree/leafMaterial";
import { composePlantMatrix, withPlantAttributes } from "@/lib/tree/sprigs";

/**
 * O que flutua no ar: polen e sementes de dia, vagalumes de noite, folhas que se
 * soltam.
 *
 * Polen e vagalumes andam inteiramente no vertex shader (nenhum buffer reenviado
 * por quadro). O pulso do vagalume e lento e dessincronizado, bem abaixo do
 * limite de tres lampejos por segundo da WCAG 2.3.1.
 */

const BOX = new THREE.Vector3(26, 7.5, 22);

const MOTE_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uPixels;
uniform vec3 uBox;
uniform vec3 uSunDir;
varying float vGlow;

void main() {
  vec3 p = aSeed.xyz * uBox;
  float drift = 0.35 + aSeed.w * 0.6;
  p += vec3(-1.0, 0.05, 0.34) * uTime * drift;
  p.x = mod(p.x, uBox.x) - uBox.x * 0.5;
  p.y = mod(p.y, uBox.y);
  p.z = mod(p.z, uBox.z) - uBox.z * 0.5;
  // turbulencia propria: o ar ondula, nao cai em linha reta
  p += vec3(
    sin(uTime * 0.6 + aSeed.w * 40.0) * 0.3,
    sin(uTime * 0.83 + aSeed.x * 50.0) * 0.24,
    cos(uTime * 0.51 + aSeed.y * 60.0) * 0.3
  );
  p.y += -0.8;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vec3 away = normalize(p - cameraPosition);
  // polen so aparece contra a luz, como poeira num raio de sol
  float against = pow(max(dot(away, uSunDir), 0.0), 5.0);
  vec3 edge = smoothstep(vec3(0.5), vec3(0.4), abs(p / uBox - vec3(0.0, 0.4, 0.0)));
  vGlow = (0.16 + 1.5 * against) * edge.x * edge.z * smoothstep(1.2, 3.0, -mv.z);
  gl_PointSize = uPixels * (0.018 + aSeed.w * 0.022) / -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const FIREFLY_VERTEX = /* glsl */ `
attribute vec4 aSeed;
attribute vec3 aHome;
uniform float uTime;
uniform float uPixels;
varying float vGlow;

void main() {
  float t = uTime * (0.16 + aSeed.w * 0.14);
  vec3 p = aHome + vec3(
    sin(t * 1.7 + aSeed.x * 40.0) * 1.1 + sin(t * 4.1 + aSeed.y * 30.0) * 0.25,
    sin(t * 2.3 + aSeed.z * 50.0) * 0.32 + 0.1,
    cos(t * 1.3 + aSeed.w * 60.0) * 1.1 + cos(t * 3.7 + aSeed.x * 20.0) * 0.25
  );
  vec4 mv = viewMatrix * vec4(p, 1.0);
  // acende devagar, apaga mais devagar ainda: um pulso a cada 5-9 segundos
  float cycle = fract(uTime / (5.0 + aSeed.x * 4.0) + aSeed.y);
  vGlow = smoothstep(0.0, 0.18, cycle) * (1.0 - smoothstep(0.24, 0.62, cycle));
  gl_PointSize = min(uPixels * 0.2 / -mv.z, 64.0);
  gl_Position = projectionMatrix * mv;
}
`;

/** sementes de dente-de-leao: planam devagar, girando, a altura dos olhos */
const SEED_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uPixels;
uniform vec3 uBox;
uniform vec3 uSunDir;
varying float vGlow;
varying float vTurn;

void main() {
  vec3 box = uBox * vec3(0.75, 0.62, 0.75);
  vec3 p = aSeed.xyz * box;
  p += vec3(-1.0, 0.11, 0.34) * uTime * (0.22 + aSeed.w * 0.2);
  p.x = mod(p.x, box.x) - box.x * 0.5;
  p.y = mod(p.y, box.y);
  p.z = mod(p.z, box.z) - box.z * 0.5;
  p += vec3(sin(uTime * 0.37 + aSeed.w * 40.0) * 0.5, sin(uTime * 0.52 + aSeed.x * 50.0) * 0.35, cos(uTime * 0.31 + aSeed.y * 60.0) * 0.5);
  p.y -= 0.4;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vec3 edge = smoothstep(vec3(0.5), vec3(0.36), abs(p / box - vec3(0.0, 0.42, 0.0)));
  float against = pow(max(dot(normalize(p - cameraPosition), uSunDir), 0.0), 3.0);
  vGlow = (0.62 + 0.8 * against) * edge.x * edge.y * edge.z * smoothstep(0.9, 2.2, -mv.z);
  vTurn = sin(uTime * 0.45 + aSeed.z * 30.0) * 0.5;
  gl_PointSize = min(uPixels * (0.075 + aSeed.w * 0.03) / -mv.z, 72.0);
  gl_Position = projectionMatrix * mv;
}
`;

const SEED_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vGlow;
varying float vTurn;

void main() {
  vec2 p = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
  p = mat2(cos(vTurn), -sin(vTurn), sin(vTurn), cos(vTurn)) * p;
  // guarda-chuva de filamentos em leque, haste e a semente na ponta
  vec2 q = p - vec2(0.0, 0.02);
  float r = length(q);
  float fan = pow(abs(cos(atan(q.x, q.y) * 7.0)), 14.0);
  float tuft = fan * step(-0.06, q.y) * smoothstep(0.92, 0.7, r) * (0.35 + 0.65 * smoothstep(0.1, 0.8, r));
  float fluff = smoothstep(0.95, 0.5, r) * smoothstep(-0.1, 0.3, q.y) * 0.16;
  float stalk = smoothstep(0.045, 0.0, abs(p.x)) * step(-0.82, p.y) * step(p.y, 0.05) * 0.7;
  float grain = smoothstep(0.1, 0.05, length((p - vec2(0.0, -0.82)) * vec2(1.5, 0.7)));
  float a = clamp(tuft + fluff + stalk + grain, 0.0, 1.0) * clamp(vGlow, 0.0, 1.0) * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uColor * max(vGlow, 0.6), vec3(0.16, 0.10, 0.05), grain), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const POINT_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uCore;
varying float vGlow;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float halo = pow(max(0.0, 1.0 - d), 2.6);
  float core = smoothstep(uCore, uCore * 0.4, d);
  float a = (halo * 0.55 + core) * vGlow * uOpacity;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function createPointMaterial(vertexShader: string, core: number, fragmentShader = POINT_FRAGMENT) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uPixels: { value: 1 },
      uBox: { value: BOX },
      uSunDir: ATMOSPHERE.uniforms.uSunDir,
      uColor: { value: new THREE.Color("#ffffff") },
      uOpacity: { value: 0 },
      uCore: { value: core },
    },
    transparent: true,
    depthWrite: false,
    ...(fragmentShader === POINT_FRAGMENT ? GLOW_BLENDING : {}),
  });
}

function pointCloud(count: number, material: THREE.Material, random: () => number, home: boolean) {
  const seeds = new Float32Array(count * 4).map(() => random());
  const homes = new Float32Array(count * 3);
  if (home) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const reach = 1.6 + Math.pow(random(), 0.7) * 11;
      const x = Math.cos(angle) * reach;
      const z = Math.sin(angle) * reach;
      homes.set([x, terrainHeight(x, z) + 0.45 + random() * 1.3, z], i * 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(homes, 3));
  geometry.setAttribute("aHome", new THREE.BufferAttribute(homes, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  points.raycast = () => null;
  return points;
}

type AirLifeProps = {
  surfaces: SurfaceTextures;
  motes: number;
  fireflies: number;
  seeds: number;
  fallingLeaves: number;
  crownRadius: number;
  crownHeight: number;
  seed: number;
  dimmed: boolean;
};

type Falling = { x: number; z: number; delay: number; pace: number; spin: number; top: number; size: number };

const FALL_TINTS = ["#C9A23C", "#A9B64A", "#B9772E", "#8FA63F"];

export function AirLife(props: AirLifeProps) {
  const { surfaces, motes, fireflies, seeds, fallingLeaves, crownRadius, crownHeight, seed, dimmed } = props;
  const { size, gl } = useThree();
  const presence = useRef(0);

  const [materials] = useState(() => ({
    mote: createPointMaterial(MOTE_VERTEX, 0.45),
    firefly: createPointMaterial(FIREFLY_VERTEX, 0.16),
    seed: createPointMaterial(SEED_VERTEX, 1, SEED_FRAGMENT),
    leaf: createLeafMaterial({
      color: "#ffffff",
      subsurfaceColor: "#F0D060",
      subsurfaceIntensity: 1.2,
      roughness: 0.65,
      windStrength: 0,
      leafColor: surfaces.leafColor,
      leafNormal: surfaces.leafNormal,
    }),
  }));

  const clouds = useMemo(() => {
    const random = createRandom(seed ^ 0x5f3a7c1d);
    return {
      motes: pointCloud(Math.max(1, motes), materials.mote, random, false),
      fireflies: pointCloud(Math.max(1, fireflies), materials.firefly, random, true),
      seeds: pointCloud(Math.max(1, seeds), materials.seed, random, false),
    };
  }, [fireflies, materials, motes, seed, seeds]);

  const falling = useMemo(() => {
    const random = createRandom(seed ^ 0x1f123bb5);
    const leaves: Falling[] = Array.from({ length: fallingLeaves }, () => {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random()) * crownRadius * 0.85;
      return {
        x: Math.cos(angle) * reach,
        z: Math.sin(angle) * reach,
        delay: random() * 60,
        pace: 0.34 + random() * 0.2,
        spin: 0.7 + random() * 0.9,
        top: crownHeight * (0.42 + random() * 0.35),
        size: 0.3 + random() * 0.14,
      };
    });
    const mould = createLeafGeometry({
      length: 0.34,
      width: 0.17,
      segmentsU: 4,
      segmentsV: 6,
      cup: 0.06,
      midrib: 0.02,
      twist: 0.4,
      droop: 0.06,
      waves: 0.06,
    });
    const geometry = withPlantAttributes(mould, leaves.length, () => ({ phase: 0, stiffness: 0 }));
    mould.dispose();
    const mesh = new THREE.InstancedMesh(geometry, materials.leaf.material, Math.max(1, leaves.length));
    mesh.count = leaves.length;
    const color = new THREE.Color();
    leaves.forEach((_, index) => mesh.setColorAt(index, color.set(FALL_TINTS[index % FALL_TINTS.length])));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.customDepthMaterial = materials.leaf.depthMaterial;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => null;
    return { leaves, mesh };
  }, [crownHeight, crownRadius, fallingLeaves, materials, seed]);

  useEffect(
    () => () => {
      clouds.motes.geometry.dispose();
      clouds.fireflies.geometry.dispose();
      clouds.seeds.geometry.dispose();
    },
    [clouds],
  );
  useEffect(
    () => () => {
      falling.mesh.geometry.dispose();
      falling.mesh.dispose();
    },
    [falling],
  );
  useEffect(
    () => () => {
      materials.mote.dispose();
      materials.firefly.dispose();
      materials.seed.dispose();
      materials.leaf.material.dispose();
      materials.leaf.depthMaterial.dispose();
    },
    [materials],
  );

  const [scratch] = useState(() => ({
    matrix: new THREE.Matrix4(),
    sky: new THREE.Color(),
    node: { position: new THREE.Vector3(), direction: new THREE.Vector3(), normal: new THREE.Vector3(), scale: 1 },
  }));

  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime;
    // nada aparece nem some de estalo quando a mensagem abre
    presence.current += ((dimmed ? 0.18 : 1) - presence.current) * Math.min(1, delta * 2.2);
    const pixels = size.height * gl.getPixelRatio() * 1.5;

    const mote = materials.mote.uniforms;
    mote.uTime.value = time;
    mote.uPixels.value = pixels;
    mote.uOpacity.value = presence.current * (1 - ATMOSPHERE.night) * 0.9;
    mote.uColor.value.copy(ATMOSPHERE.uniforms.uSunColor.value).multiplyScalar(0.32);
    clouds.motes.visible = mote.uOpacity.value > 0.01;

    const firefly = materials.firefly.uniforms;
    firefly.uTime.value = time;
    firefly.uPixels.value = pixels;
    firefly.uOpacity.value = presence.current * ATMOSPHERE.night;
    firefly.uColor.value.setRGB(3.2, 3.6, 0.8);
    clouds.fireflies.visible = firefly.uOpacity.value > 0.01;

    const seedling = materials.seed.uniforms;
    seedling.uTime.value = time;
    seedling.uPixels.value = pixels;
    seedling.uOpacity.value = presence.current * (0.85 - ATMOSPHERE.night * 0.6);
    // penugem branca: a cor e a da luz que chega, sol mais ceu
    seedling.uColor.value
      .copy(ATMOSPHERE.uniforms.uSunColor.value)
      .multiplyScalar(0.13)
      .add(scratch.sky.copy(ATMOSPHERE.uniforms.uSkyMid.value).multiplyScalar(0.55));

    const { node, matrix } = scratch;
    falling.leaves.forEach((leaf, index) => {
      const ground = terrainHeight(leaf.x, leaf.z) + 0.02;
      const drop = leaf.top - ground;
      const duration = drop / leaf.pace;
      // cai, repousa um pouco no chao e recomeca la em cima
      const t = (time + leaf.delay) % (duration + 7);
      const fall = Math.min(1, t / duration);
      const rock = Math.sin(t * leaf.spin * 2.1 + leaf.delay) * (1 - fall * fall);
      const yaw = leaf.delay + t * leaf.spin * 0.6 * (fall < 1 ? 1 : 0) + (fall === 1 ? duration * leaf.spin * 0.6 : 0);
      node.position.set(
        leaf.x - fall * drop * 0.22 + rock * 0.3,
        ground + (1 - fall) * drop + Math.abs(rock) * 0.08,
        leaf.z + fall * drop * 0.09 + Math.cos(t * leaf.spin + leaf.delay) * 0.18 * (1 - fall),
      );
      node.direction.set(Math.cos(yaw), rock * 0.7, Math.sin(yaw));
      node.normal.set(rock * 0.8, 1, 0.25 * (1 - fall));
      const grow = Math.min(1, t * 1.5) * Math.min(1, (duration + 7 - t) * 0.6);
      node.scale = Math.max(1e-4, leaf.size * grow * presence.current);
      falling.mesh.setMatrixAt(index, composePlantMatrix(node, 1, matrix));
    });
    falling.mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <primitive object={clouds.motes} dispose={null} />
      <primitive object={clouds.fireflies} dispose={null} />
      <primitive object={clouds.seeds} dispose={null} />
      <primitive object={falling.mesh} dispose={null} />
    </>
  );
}
