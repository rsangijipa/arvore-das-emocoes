import * as THREE from "three";

import { CABIN, trailDistance } from "@/lib/environment/landmarks";
import { createRandom, smoothstep } from "@/lib/environment/random";
import { bedAt } from "@/lib/garden/beds";
import { exhibitAt } from "@/lib/garden/exhibits";
import { lakeDistance, terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";

/**
 * Onde cada coisa nasce.
 *
 * As funcoes de ruido abaixo sao a contraparte em JavaScript de
 * `LIVE_NOISE_GLSL`: o shader do chao e a plantacao precisam concordar sobre onde
 * ha terra nua, senao brota capim no meio da trilha.
 */

function liveHash(x: number, y: number) {
  const n = Math.imul(Math.imul(x, 1597334673) ^ Math.imul(y, 3812015801), 1597334673);
  return (n >>> 0) / 4294967295;
}

function liveNoise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const bottom = liveHash(ix, iy) * (1 - ux) + liveHash(ix + 1, iy) * ux;
  const top = liveHash(ix, iy + 1) * (1 - ux) + liveHash(ix + 1, iy + 1) * ux;
  return bottom * (1 - uy) + top * uy;
}

export function liveFbm(x: number, y: number) {
  return (
    liveNoise(x, y) * 0.55 +
    liveNoise(x * 2.17 + 11.3, y * 2.17 + 11.3) * 0.28 +
    liveNoise(x * 4.41 + 37.1, y * 4.41 + 37.1) * 0.17
  );
}

/** mesma formula de `bareEarth` em meadow.glsl.ts */
export function bareEarth(x: number, z: number) {
  const r = Math.hypot(x, z);
  const ragged = liveFbm(x * 1.35, z * 1.35) * 1.15 + liveFbm(x * 4.2, z * 4.2) * 0.35;
  const foot = 1 - smoothstep(0.75, 1.95, r + ragged - 0.65);
  const gaps = smoothstep(0.7, 0.82, liveFbm(x * 0.52 + 41, z * 0.52 + 41)) * (1 - smoothstep(5, 14, r)) * 0.65;
  return Math.min(1, foot + gaps);
}

export type Spot = { x: number; y: number; z: number; r: number };

/** ponto do terreno num anel; `focus` > 0.5 concentra perto do centro */
export function pickSpot(random: () => number, inner: number, outer: number, focus = 0.5): Spot {
  const r = inner + (outer - inner) * Math.pow(random(), focus);
  const angle = random() * Math.PI * 2;
  const x = Math.cos(angle) * r;
  const z = Math.sin(angle) * r;
  return { x, y: terrainHeight(x, z), z, r };
}

export function isDry(spot: Spot, margin = 0.35) {
  return spot.y > WATER_LEVEL + margin || lakeDistance(spot.x, spot.z) > 1.7;
}

export type PlantInstances = {
  matrices: THREE.Matrix4[];
  /** fase, vico, flexibilidade */
  traits: Float32Array;
};

const UP = new THREE.Vector3(0, 1, 0);

function plantMatrix(spot: Spot, turn: number, scale: number, stretch: number) {
  const quaternion = new THREE.Quaternion().setFromAxisAngle(UP, turn);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(spot.x, spot.y, spot.z),
    quaternion,
    new THREE.Vector3(scale, scale * stretch, scale),
  );
}

export function scatterGrass(count: number, radius: number, seed: number): PlantInstances {
  const random = createRandom(seed ^ 0x3c6ef372);
  const matrices: THREE.Matrix4[] = [];
  const traits: number[] = [];
  // com poucas touceiras cada uma engorda: o campo fecha em qualquer perfil
  const bulk = Math.min(1.75, Math.max(1.12, Math.sqrt((11 * Math.PI * radius * radius) / count) * 0.92));

  for (let attempt = 0; matrices.length < count && attempt < count * 3; attempt += 1) {
    const spot = pickSpot(random, 0.45, radius, 0.6);
    if (!isDry(spot) || bedAt(spot.x, spot.z) || exhibitAt(spot.x, spot.z)) continue;
    const bare = bareEarth(spot.x, spot.z);
    if (random() < bare * 1.35 - 0.12) continue;
    // na trilha so resta um fio ou outro, e a beirada e mais baixa
    const path = trailDistance(spot.x, spot.z);
    if (path < 0.34 || random() > smoothstep(0.3, 0.72, path)) continue;

    // manchas: capim alto e viçoso aqui, ralo e baixo ali
    const lush = liveFbm(spot.x * 0.33 + 7, spot.z * 0.33 + 7);
    const vigor = 0.55 + lush * 0.85;
    const scale = bulk * (0.72 + random() * 0.5) * (1 - bare * 0.5) * (0.62 + 0.38 * smoothstep(0.4, 1.1, path)) * (1 + smoothstep(4, 18, spot.r) * 0.35);
    matrices.push(plantMatrix(spot, random() * Math.PI * 2, scale, vigor / Math.sqrt(bulk)));
    traits.push(random(), 0.25 + lush * 0.6 + random() * 0.25, 0.7 + random() * 0.6);
  }
  return { matrices, traits: new Float32Array(traits) };
}

/**
 * Capim do meio do campo: moitas maiores e mais ralas entre a borda do gramado e o
 * bosque. Sem elas o chao vira uma mancha lisa a trinta metros da arvore.
 */
export function scatterFarGrass(count: number, inner: number, outer: number, seed: number): PlantInstances {
  const random = createRandom(seed ^ 0x2545f491);
  const matrices: THREE.Matrix4[] = [];
  const traits: number[] = [];
  const bulk = Math.min(2.6, Math.max(1.7, Math.sqrt((1.7 * Math.PI * (outer * outer - inner * inner)) / count)));

  for (let attempt = 0; matrices.length < count && attempt < count * 3; attempt += 1) {
    const spot = pickSpot(random, inner * 0.6, outer, 0.78);
    if (!isDry(spot, 0.45) || trailDistance(spot.x, spot.z) < 0.7) continue;
    if (Math.hypot(spot.x - CABIN.x, spot.z - CABIN.z) < 4.6) continue;
    // moitas agrupadas: o campo tem falhas e ilhas, nao um tapete
    const clump = liveFbm(spot.x * 0.19 + 23, spot.z * 0.19 + 23);
    if (random() > 0.25 + smoothstep(0.34, 0.6, clump)) continue;
    const scale = bulk * (0.62 + random() * 0.55) * (0.75 + clump * 0.6);
    matrices.push(plantMatrix(spot, random() * Math.PI * 2, scale, 0.72 + clump * 0.5));
    traits.push(random(), 0.15 + clump * 0.7 + random() * 0.2, 0.45 + random() * 0.4);
  }
  return { matrices, traits: new Float32Array(traits) };
}

/** flores nascem em colonias, nunca espalhadas por igual */
export function scatterFlowers(count: number, radius: number, species: number, seed: number): PlantInstances[] {
  const random = createRandom(seed ^ 0x1b873593);
  const result = Array.from({ length: species }, () => ({ matrices: [] as THREE.Matrix4[], traits: [] as number[] }));
  let planted = 0;

  for (let colony = 0; planted < count && colony < 200; colony += 1) {
    const center = pickSpot(random, 2.1, radius, 0.7);
    const kind = Math.floor(random() * species);
    const size = 5 + Math.floor(random() * 14);
    const spread = 0.35 + random() * 0.95;
    for (let i = 0; i < size && planted < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const distance = spread * Math.sqrt(-Math.log(1 - random() * 0.98)) * 0.8;
      const x = center.x + Math.cos(angle) * distance;
      const z = center.z + Math.sin(angle) * distance;
      const spot = { x, y: terrainHeight(x, z), z, r: Math.hypot(x, z) };
      if (!isDry(spot) || spot.r < 0.9 || trailDistance(x, z) < 0.6 || bedAt(x, z) || exhibitAt(x, z)) continue;
      result[kind].matrices.push(plantMatrix(spot, random() * Math.PI * 2, 0.8 + random() * 0.6, 0.85 + random() * 0.45));
      result[kind].traits.push(random(), random(), 0.5 + random() * 0.4);
      planted += 1;
    }
  }
  return result.map(({ matrices, traits }) => ({ matrices, traits: new Float32Array(traits) }));
}
