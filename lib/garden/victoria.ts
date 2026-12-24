import * as THREE from "three";

import { DECK, PIER } from "@/lib/environment/landmarks";
import { MeshSink } from "@/lib/environment/meadowGeometry";
import { createRandom } from "@/lib/environment/random";
import { pierPoint } from "@/lib/environment/shoreGeometry";
import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";

/** Vitorias-regias na agua rasa, entre quem caminha e a volta dos cisnes. */

export type VictoriaPad = { x: number; z: number; radius: number; turn: number };

function afloat(x: number, z: number, radius: number) {
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    if (terrainHeight(x + Math.cos(a) * radius, z + Math.sin(a) * radius) > WATER_LEVEL - 0.05) return false;
  }
  return true;
}

function clearOfPier(x: number, z: number, radius: number) {
  for (let s = 0; s <= PIER.length; s += 0.25) {
    const p = pierPoint(s, 0, 0);
    if (Math.hypot(x - p.x, z - p.z) <= radius + PIER.width / 2 + 0.3) return false;
  }
  return true;
}

export function scatterVictorias(count: number, seed: number): VictoriaPad[] {
  const random = createRandom(seed ^ 0x51ed270b);
  const pads: VictoriaPad[] = [];
  for (let attempt = 0; attempt < 4000 && pads.length < count; attempt += 1) {
    const x = 3 + random() * 9;
    const z = -34 + random() * 11;
    const radius = 0.45 + random() * 0.35;
    const turn = random() * Math.PI * 2;
    if (!afloat(x, z, radius) || !clearOfPier(x, z, radius)) continue;
    if (x - radius < DECK.x1 + 0.4 && x + radius > DECK.x0 - 0.4) continue;
    if (pads.some((p) => Math.hypot(x - p.x, z - p.z) <= radius + p.radius + 0.08)) continue;
    pads.push({ x, z, radius, turn });
  }
  return pads;
}

/** folha redonda de raio 1: nervuras em raio e a borda erguida como uma bandeja */
export function createVictoriaPad() {
  const sink = new MeshSink();
  const SPOKES = 48;
  const green = new THREE.Color("#4B7A2A");
  const vein = new THREE.Color("#8FAE52");
  const wall = new THREE.Color("#8A3A34");
  const lip = new THREE.Color("#B7C070");
  const point = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const hub = sink.vertex(point.set(0, 0.012, 0), up, vein);
  let previous: number[] = [];
  for (let i = 0; i <= SPOKES; i += 1) {
    const angle = (i / SPOKES) * Math.PI * 2;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const rib = i % 4 === 0;
    // o talho por onde a chuva escoa: a borda quase some em dois pontos opostos
    const height = i % (SPOKES / 2) < 2 ? 0.03 : 0.13;
    const ring = [
      sink.vertex(point.set(c * 0.45, rib ? 0.022 : 0.008, s * 0.45), up, rib ? vein : green),
      sink.vertex(point.set(c * 0.93, rib ? 0.026 : 0.012, s * 0.93), up, rib ? vein : green),
      sink.vertex(point.set(c, 0.03, s), up, green),
      sink.vertex(point.set(c * 1.04, height, s * 1.04), up, wall),
      sink.vertex(point.set(c * 1.055, height + 0.008, s * 1.055), up, lip),
    ];
    if (i > 0) {
      sink.indices.push(hub, ring[0], previous[0]);
      for (let k = 0; k < ring.length - 1; k += 1) {
        sink.indices.push(previous[k], ring[k], previous[k + 1], ring[k], ring[k + 1], previous[k + 1]);
      }
    }
    previous = ring;
  }
  return sink.build();
}
