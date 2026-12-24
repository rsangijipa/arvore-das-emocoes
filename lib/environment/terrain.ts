import * as THREE from "three";

import { branchDistance, buildingGap, CABIN, GREENHOUSE, greenhouseGap, padGap, PADS, POOL, STREAM, streamDistance } from "@/lib/environment/landmarks";
import { fbm2, ridged2, smoothstep } from "@/lib/environment/random";

/**
 * O vale.
 *
 * `terrainHeight` e a fonte unica do relevo: a malha, a grama, as pedras, as
 * flores e a floresta perguntam a altura para a MESMA funcao, entao nada flutua
 * nem afunda. A arvore fica no topo de uma colina suave (y = 0 no tronco); o
 * chao desce para um lago, sobe em morros arborizados e montanhas; atras delas,
 * ja azulada pelo ar, corre uma cordilheira mais alta.
 */

export const WATER_LEVEL = -1.72;
export const LAKE_CENTER = new THREE.Vector2(16.5, -37);
export const LAKE_RADIUS = 17.5;
export const TERRAIN_RADIUS = 1150;

/** 0 no centro do lago, 1 na margem, com contorno irregular */
export function lakeDistance(x: number, z: number) {
  const dx = (x - LAKE_CENTER.x) * 0.82;
  const dz = z - LAKE_CENTER.y;
  const angle = Math.atan2(dz, dx);
  const wobble =
    1 + Math.sin(angle * 2 + 0.6) * 0.13 + Math.sin(angle * 3 - 1.1) * 0.09 + Math.sin(angle * 5 + 2.4) * 0.045;
  return Math.hypot(dx, dz) / (LAKE_RADIUS * wobble);
}

/** nivel da agua do riacho: desce devagar ate a cota do lago */
export function streamLevel(x: number, z: number) {
  const [first, last] = [STREAM[0], STREAM[STREAM.length - 1]];
  const dx = last[0] - first[0];
  const dz = last[1] - first[1];
  const t = ((x - first[0]) * dx + (z - first[1]) * dz) / (dx * dx + dz * dz);
  return WATER_LEVEL + 0.34 * (1 - smoothstep(0, 1, t));
}

export function terrainHeight(x: number, z: number) {
  const r = Math.hypot(x, z);

  // colina da arvore + ondulacao suave
  let height = -1.05 * (1 - Math.exp(-(r * r) / 200));
  height += smoothstep(2.4, 15, r) * (fbm2(x * 0.09, z * 0.09, 4, 11) - 0.5) * 0.95;

  if (r > 34) {
    height += smoothstep(38, 150, r) * Math.pow(fbm2(x * 0.0135, z * 0.0135, 5, 23), 1.35) * 30;
  }

  if (r > 120) {
    // o lado do lago fica mais baixo: e por ali que o sol se poe
    const toLake = (x * LAKE_CENTER.x + z * LAKE_CENTER.y) / (r * LAKE_CENTER.length());
    const opening = 1 - 0.66 * smoothstep(0.86, 0.99, toLake);
    height += smoothstep(130, 330, r) * ridged2(x * 0.0062, z * 0.0062, 6, 41) * 150 * opening;
  }

  if (r > 380) {
    // cordilheira do fundo: so aparece nas aberturas da primeira, e e isso que
    // da a leitura de distancia
    height += smoothstep(470, 980, r) * (0.16 + 0.84 * ridged2(x * 0.0026 + 5.3, z * 0.0026 - 2.1, 6, 97)) * 300;
  }

  const lake = lakeDistance(x, z);
  if (lake < 1.7) {
    const basin = WATER_LEVEL - 2.2 * smoothstep(1, 0.35, lake);
    const shore = smoothstep(1.62, 0.98, lake);
    height += (basin - 0.02 - height) * shore;
  }

  // chao aplainado sob a estufa e poco cavado na ponta do tablado
  const gap = greenhouseGap(x, z);
  if (gap < 3) height += (GREENHOUSE.floor - height) * smoothstep(3, 0.2, gap);
  const pool = Math.hypot(x - POOL.x, z - POOL.z);
  if (pool < POOL.radius + 1.2)
    height = Math.min(height, height + (WATER_LEVEL - 1 - height) * smoothstep(POOL.radius + 1.2, POOL.radius - 1, pool));

  if (r < 62) {
    for (const pad of PADS) {
      const edge = padGap(pad, x, z);
      if (edge < 4) height += (pad.floor - 0.12 - height) * smoothstep(4, 0.3, edge);
    }
    // leito do riacho: fundo de seixos e barrancos baixos
    const bank = streamDistance(x, z);
    if (bank < 4.2) {
      const level = streamLevel(x, z);
      height += (Math.min(height, level + 0.3) - height) * smoothstep(4.2, 2.2, bank);
      height = Math.min(height, height + (level - 0.42 - height) * smoothstep(2.1, 0.5, bank));
    }
  }

  return height;
}

const EPS = 0.12;

export function terrainNormal(x: number, z: number, target = new THREE.Vector3(), eps = EPS) {
  return target
    .set(
      terrainHeight(x - eps, z) - terrainHeight(x + eps, z),
      2 * eps,
      terrainHeight(x, z - eps) - terrainHeight(x, z + eps),
    )
    .normalize();
}

/** densidade de floresta em 0..1: morros fechados, clareira em volta da arvore e do lago */
export function forestDensity(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r < 27) return 0;
  // clareira da cabana, com a vista aberta para o lago
  if (Math.hypot(x - CABIN.x, (z - CABIN.z) * 0.8) < 9.5) return 0;
  // arvores planas so longe de quem anda: perto da trilha entram as de verdade
  if (r < 70 && (branchDistance(x, z) < 8 || buildingGap(x, z) < 7 || streamDistance(x, z) < 4)) return 0;
  const lake = lakeDistance(x, z);
  if (lake < 1.28) return 0;
  const patches = smoothstep(0.4, 0.62, fbm2(x * 0.021 + 3.1, z * 0.021 - 7.7, 4, 71));
  const ring = smoothstep(27, 62, r);
  return Math.min(1, patches * (0.35 + 0.65 * ring) + ring * 0.22) * smoothstep(1.28, 1.6, lake);
}

export type TerrainOptions = {
  segments: number;
  /** crescimento entre aneis; menor = malha mais fina */
  growth: number;
};

/** grade polar com aneis exponenciais: detalhe perto, economia longe */
const FINE_STEP = 0.55;

export function buildTerrainGeometry({ segments, growth }: TerrainOptions) {
  const start = 2;
  // aneis exponenciais; onde se caminha o passo nao passa de meio metro, senao o
  // leito do riacho cai entre dois aneis
  const radii: number[] = [];
  for (let radius = 0; radius < TERRAIN_RADIUS; ) {
    const step = (radius + start) * (Math.exp(growth) - 1);
    radius += radius < 50 ? Math.min(step, FINE_STEP) : Math.min(step, FINE_STEP + (radius - 50) * 0.12);
    radii.push(radius);
  }
  const rings = radii.length;
  const count = 1 + rings * segments;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const forest = new Float32Array(count);
  const indices = new Uint32Array(segments * 3 + (rings - 1) * segments * 6);
  const normal = new THREE.Vector3();

  positions[1] = terrainHeight(0, 0);
  normals[1] = 1;

  let cursor = 1;
  for (let ring = 1; ring <= rings; ring += 1) {
    const radius = radii[ring - 1];
    const eps = Math.max(EPS, radius * growth * 0.5);
    for (let j = 0; j < segments; j += 1) {
      const angle = (j / segments) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      terrainNormal(x, z, normal, eps);
      positions.set([x, terrainHeight(x, z), z], cursor * 3);
      normals.set([normal.x, normal.y, normal.z], cursor * 3);
      forest[cursor] = forestDensity(x, z);
      cursor += 1;
    }
  }

  // ordem dos vertices virada para CIMA (+Y); invertida, o chao some no culling
  let write = 0;
  for (let j = 0; j < segments; j += 1) {
    indices.set([0, 1 + ((j + 1) % segments), 1 + j], write);
    write += 3;
  }
  for (let ring = 0; ring < rings - 1; ring += 1) {
    const inner = 1 + ring * segments;
    const outer = inner + segments;
    for (let j = 0; j < segments; j += 1) {
      const next = (j + 1) % segments;
      indices.set([inner + j, inner + next, outer + next, inner + j, outer + next, outer + j], write);
      write += 6;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("aForest", new THREE.BufferAttribute(forest, 1));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** espelho d'agua: disco com a profundidade gravada por vertice */
export function buildLakeGeometry(segments: number) {
  const rings = 22;
  const positions: number[] = [];
  const depths: number[] = [];
  const indices: number[] = [];
  const reach = LAKE_RADIUS * 1.75;

  for (let ring = 0; ring <= rings; ring += 1) {
    const radius = (ring / rings) * reach;
    for (let j = 0; j < segments; j += 1) {
      const angle = (j / segments) * Math.PI * 2;
      const x = LAKE_CENTER.x + Math.cos(angle) * radius;
      const z = LAKE_CENTER.y + Math.sin(angle) * radius;
      positions.push(x, WATER_LEVEL, z);
      depths.push(WATER_LEVEL - terrainHeight(x, z));
    }
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = ring * segments + j;
      const b = ring * segments + ((j + 1) % segments);
      indices.push(a, b, b + segments, a, b + segments, a + segments);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("aDepth", new THREE.Float32BufferAttribute(depths, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
