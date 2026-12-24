import * as THREE from "three";

import { Carpentry } from "@/lib/environment/carpentry";
import { GREENHOUSE, HOUSE, ORCHID_HOUSE, PAVILION } from "@/lib/environment/landmarks";
import { terrainHeight } from "@/lib/environment/terrain";
import { BENCHES, BENCH_TOP } from "@/lib/garden/places/indoors";
import { PLANTERS } from "@/lib/garden/places/planters";
import { FALLEN_TRUNK, PINE_TRUNK } from "@/lib/garden/places/forest";

/** Construcoes de madeira do jardim: casa, pavilhao, ripado e mesas. */

const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const POST = { color: "#4A3524", spread: 0.12 };
const BOARD = { color: "#8B6A46", spread: 0.16 };
const FLOOR = { color: "#9A774F", spread: 0.14 };
const ROOF = { color: "#5B4636", spread: 0.24 };
const SIDE = at(0, 0, 1);

type Frame = { x: number; z: number; halfX: number; halfZ: number };

/** telhado de duas aguas em ripas sobrepostas; a cumeeira corre no eixo x */
function gable(wood: Carpentry, { x, z, halfX, halfZ }: Frame, eave: number, rise: number, over: number) {
  const run = halfZ + over;
  const slope = Math.hypot(run, rise);
  const rows = Math.ceil(slope / 0.24);
  for (const side of [-1, 1]) {
    const up = at(0, run, side * rise).normalize();
    for (let i = 0; i < rows; i += 1) {
      const t = (i + 0.5) / rows;
      const y = eave + rise * t + 0.035;
      const pz = z + side * run * (1 - t);
      // tabuas com emenda alternada: nenhuma corre o telhado inteiro
      const cut = x - halfX + ((i % 3) + 1) * (halfX / 2);
      wood.beam(at(x - halfX - over, y, pz), at(cut, y, pz), 0.29, 0.03, ROOF, up);
      wood.beam(at(cut, y + 0.004, pz), at(x + halfX + over, y + 0.004, pz), 0.29, 0.03, ROOF, up);
    }
    for (let px = x - halfX; px <= x + halfX + 0.01; px += halfX / 2)
      wood.beam(at(px, eave - 0.06, z + side * run), at(px, eave + rise - 0.06, z), 0.1, 0.12, POST, up);
  }
  wood.beam(at(x - halfX - over - 0.05, eave + rise + 0.07, z), at(x + halfX + over + 0.05, eave + rise + 0.07, z), 0.24, 0.07, POST);
}

function planks(wood: Carpentry, { x, z, halfX, halfZ }: Frame, floor: number) {
  for (let pz = z - halfZ + 0.1; pz < z + halfZ; pz += 0.2)
    wood.beam(at(x - halfX, floor - 0.02, pz), at(x + halfX, floor - 0.02, pz), 0.19, 0.04, FLOOR);
  // baldrame: nao se ve vao entre o piso e a terra
  for (const side of [-1, 1]) {
    wood.beam(at(x - halfX, floor - 0.2, z + side * halfZ), at(x + halfX, floor - 0.2, z + side * halfZ), 0.12, 0.38, POST);
    wood.beam(at(x + side * halfX, floor - 0.2, z - halfZ), at(x + side * halfX, floor - 0.2, z + halfZ), 0.12, 0.38, POST);
  }
}

export const DOOR = { half: 0.75, height: 2.25 };
export const HOUSE_EAVE = HOUSE.floor + 2.95;
/** janelas da casa: centro, meia largura e rumo da parede */
export const WINDOWS = [
  { x: HOUSE.x - 2.3, z: HOUSE.z - HOUSE.halfZ, front: true },
  { x: HOUSE.x + 2.3, z: HOUSE.z - HOUSE.halfZ, front: true },
  { x: HOUSE.x - HOUSE.halfX, z: HOUSE.z - 1.9, front: false },
  { x: HOUSE.x - HOUSE.halfX, z: HOUSE.z + 1.9, front: false },
] as const;
const PANE = { half: 0.75, sill: 0.85, top: 2.1 };

export function buildHouse() {
  const wood = new Carpentry(41);
  const { x, z, halfX, halfZ, floor } = HOUSE;
  planks(wood, HOUSE, floor - 0.01);
  /** parede de tabuas deitadas; `holes` sao os vaos (centro, meia largura, base, topo) */
  const wall = (point: (t: number, y: number) => THREE.Vector3, half: number, holes: [number, number, number, number][], top = 2.95) => {
    for (let y = 0.1; y < top; y += 0.2) {
      let from = -half;
      for (const [center, width] of holes.filter((hole) => y > hole[2] && y < hole[3])) {
        wood.beam(point(from, floor + y), point(center - width, floor + y), 0.05, 0.195, BOARD);
        from = center + width;
      }
      wood.beam(point(from, floor + y), point(half, floor + y), 0.05, 0.195, BOARD);
    }
    for (const [center, width, low, high] of holes) {
      for (const side of [-1, 1]) wood.beam(point(center + side * width, floor + low), point(center + side * width, floor + high), 0.1, 0.12, POST, SIDE);
      wood.beam(point(center - width - 0.08, floor + high), point(center + width + 0.08, floor + high), 0.13, 0.1, POST);
      if (low > 0) wood.beam(point(center - width - 0.08, floor + low), point(center + width + 0.08, floor + low), 0.16, 0.07, POST);
    }
  };
  const pane = (center: number): [number, number, number, number] => [center, PANE.half, PANE.sill, PANE.top];
  wall((t, y) => at(x + t, y, z - halfZ), halfX, [pane(-2.3), [0, DOOR.half, 0, DOOR.height], pane(2.3)], 3.2);
  wall((t, y) => at(x + t, y, z + halfZ), halfX, [], 3.2);
  wall((t, y) => at(x - halfX, y, z + t), halfZ, [pane(-1.9), pane(1.9)]);
  wall((t, y) => at(x + halfX, y, z + t), halfZ, []);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) wood.beam(at(x + sx * halfX, floor - 0.3, z + sz * halfZ), at(x + sx * halfX, floor + 3, z + sz * halfZ), 0.16, 0.16, POST, SIDE);
  // caixilhos em cruz
  for (const { x: wx, z: wz, front } of WINDOWS) {
    const mid = floor + (PANE.sill + PANE.top) / 2;
    const along = front ? at(PANE.half, 0, 0) : at(0, 0, PANE.half);
    wood.beam(at(wx, mid, wz).sub(along), at(wx, mid, wz).add(along), 0.04, 0.04, POST);
    wood.beam(at(wx, floor + PANE.sill, wz), at(wx, floor + PANE.top, wz), 0.04, 0.04, POST, SIDE);
  }
  // folha da porta, aberta para dentro
  for (let i = 0; i < 5; i += 1)
    wood.beam(at(x + DOOR.half - 0.03, floor + 0.03, z - halfZ + 0.12 + i * 0.27), at(x + DOOR.half - 0.03, floor + DOOR.height - 0.04, z - halfZ + 0.12 + i * 0.27), 0.05, 0.265, BOARD, SIDE);
  // empenas de tabuas em pe
  const rise = 1.75;
  const run = halfZ + 0.9;
  for (const side of [-1, 1])
    for (let pz = -halfZ; pz <= halfZ; pz += 0.2) {
      const top = rise * (1 - Math.abs(pz) / run) - 0.06;
      if (top > 0.05) wood.beam(at(x + side * halfX, HOUSE_EAVE, z + pz), at(x + side * halfX, HOUSE_EAVE + top, z + pz), 0.05, 0.195, BOARD, SIDE);
    }
  gable(wood, HOUSE, HOUSE_EAVE, rise, 0.9);
  // alpendre: dois esteios seguram o beiral da entrada
  for (const sx of [-1.35, 1.35]) wood.beam(at(x + sx, floor - 0.4, z - halfZ - 0.8), at(x + sx, HOUSE_EAVE + 0.1, z - halfZ - 0.8), 0.14, 0.14, POST, SIDE);
  return wood.build();
}

/** mesa de tabuas com quatro pes */
function table(wood: Carpentry, x: number, z: number, floor: number, halfX: number, halfZ: number, top: number) {
  const count = Math.max(2, Math.round((halfZ * 2) / 0.2));
  for (let i = 0; i < count; i += 1) {
    const pz = z - halfZ + ((i + 0.5) / count) * halfZ * 2;
    wood.beam(at(x - halfX, floor + top - 0.02, pz), at(x + halfX, floor + top - 0.02, pz), (halfZ * 2) / count - 0.008, 0.04, BOARD);
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) wood.beam(at(x + sx * (halfX - 0.08), floor, z + sz * (halfZ - 0.08)), at(x + sx * (halfX - 0.08), floor + top - 0.04, z + sz * (halfZ - 0.08)), 0.07, 0.07, POST, SIDE);
}

export function buildPavilion() {
  const wood = new Carpentry(57);
  const { x, z, halfX, halfZ, floor } = PAVILION;
  const eave = floor + 2.7;
  planks(wood, PAVILION, floor);
  for (const px of [-1, -1 / 3, 1 / 3, 1])
    for (const side of [-1, 1]) {
      const post = at(x + px * (halfX - 0.1), floor - 0.3, z + side * (halfZ - 0.1));
      wood.beam(post, at(post.x, eave, post.z), 0.17, 0.17, POST, SIDE);
      // maos-francesas
      wood.beam(at(post.x, eave - 0.65, post.z), at(post.x - Math.sign(px) * 0.6, eave - 0.06, post.z), 0.08, 0.09, POST, SIDE);
    }
  for (const side of [-1, 1]) {
    wood.beam(at(x - halfX - 0.3, eave, z + side * (halfZ - 0.1)), at(x + halfX + 0.3, eave, z + side * (halfZ - 0.1)), 0.15, 0.2, POST);
    wood.beam(at(x + side * (halfX - 0.1), eave, z - halfZ), at(x + side * (halfX - 0.1), eave, z + halfZ), 0.13, 0.17, POST);
  }
  // parede do fundo: e nela que ficam o quadro e as prateleiras da sala
  for (let y = 0.1; y < 2.7; y += 0.2) wood.beam(at(x + halfX - 0.05, floor + y, z - halfZ), at(x + halfX - 0.05, floor + y, z + halfZ), 0.05, 0.195, BOARD);
  gable(wood, PAVILION, eave, 1.6, 0.7);
  table(wood, x - 3, z + 2.7, floor, 0.95, 0.42, 0.76);
  table(wood, x - 0.7, z + 2.7, floor, 0.52, 0.45, 0.76);
  return wood.build();
}

/** ripado: sombra riscada, o abrigo de quem cultiva orquideas */
export function buildOrchidHouse() {
  const wood = new Carpentry(73);
  const { x, z, halfX, halfZ, floor } = ORCHID_HOUSE;
  const top = floor + 2.75;
  for (const px of [-1, 0, 1])
    for (const side of [-1, 1]) wood.log(at(x + px * halfX, floor - 0.4, z + side * halfZ), at(x + px * halfX, top, z + side * halfZ), 0.08, 0.07, POST, 9);
  for (const side of [-1, 1]) wood.beam(at(x - halfX - 0.3, top, z + side * halfZ), at(x + halfX + 0.3, top, z + side * halfZ), 0.1, 0.14, POST);
  for (let px = x - halfX - 0.2; px <= x + halfX + 0.2; px += 0.17) wood.beam(at(px, top + 0.09, z - halfZ - 0.35), at(px, top + 0.09, z + halfZ + 0.35), 0.07, 0.03, BOARD);
  return wood.build();
}

/** tabuas em volta da terra dos canteiros altos */
export function buildPlanters() {
  const wood = new Carpentry(101);
  for (const { x, z, halfX, halfZ, height } of Object.values(PLANTERS)) {
    const ground = terrainHeight(x, z);
    const rows = Math.max(1, Math.round(height / 0.18));
    const board = height / rows;
    for (let i = -1; i < rows; i += 1) {
      const y = ground + board * (i + 0.5);
      for (const side of [-1, 1]) {
        wood.beam(at(x - halfX, y, z + side * halfZ), at(x + halfX, y, z + side * halfZ), 0.045, board - 0.006, BOARD);
        wood.beam(at(x + side * halfX, y, z - halfZ), at(x + side * halfX, y, z + halfZ), 0.045, board - 0.006, BOARD);
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) wood.beam(at(x + sx * halfX, ground - 0.2, z + sz * halfZ), at(x + sx * halfX, ground + height + 0.04, z + sz * halfZ), 0.09, 0.09, POST, SIDE);
  }
  return wood.build();
}

/** mesas da estufa, o tronco do pinheiro e o cerne do tronco caido */
export function buildCarpentryBits() {
  const wood = new Carpentry(89);
  for (const bench of BENCHES) table(wood, bench.x, bench.z, GREENHOUSE.floor, 0.5, 0.38, BENCH_TOP);
  // a casca com musgo e so a face de cima: por dentro vai uma tora inteira, com os topos serrados
  const { x, z, yaw } = FALLEN_TRUNK;
  const [dx, dz] = [Math.sin(yaw) * 1.95, Math.cos(yaw) * 1.95];
  wood.log(at(x - dx, terrainHeight(x - dx, z - dz) - 0.06, z - dz), at(x + dx, terrainHeight(x + dx, z + dz) - 0.06, z + dz), 0.47, 0.44, { color: "#4B3021", spread: 0.08 }, 28);
  const ground = terrainHeight(PINE_TRUNK.x, PINE_TRUNK.z);
  wood.log(at(PINE_TRUNK.x, ground - 0.4, PINE_TRUNK.z), at(PINE_TRUNK.x, ground + 5, PINE_TRUNK.z), 0.13, 0.03, { color: "#5C4431", spread: 0.1 }, 14);
  return wood.build();
}
