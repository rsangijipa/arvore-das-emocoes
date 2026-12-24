import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";

/**
 * Conifera para os impostores da floresta: verticilos de ramos que pendem com o
 * peso, cada ramo com fileiras de raminhos. So e desenhada uma vez, dentro do
 * atlas, entao pode ter dezenas de milhares de triangulos.
 */
export function createConiferGeometry(seed: number, height = 8) {
  const random = createRandom(seed);
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const push = (p: THREE.Vector3, n: THREE.Vector3, r: number, g: number, b: number) => {
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    colors.push(r, g, b);
    return positions.length / 3 - 1;
  };

  // tronco
  const axisNormal = new THREE.Vector3();
  const point = new THREE.Vector3();
  for (let ring = 0; ring <= 8; ring += 1) {
    const t = ring / 8;
    for (let side = 0; side <= 7; side += 1) {
      const angle = (side / 7) * Math.PI * 2;
      axisNormal.set(Math.cos(angle), 0.1, Math.sin(angle));
      const radius = height * 0.018 * (1 - t * 0.94);
      push(point.set(axisNormal.x * radius, t * height, axisNormal.z * radius), axisNormal, 0.1, 0.066, 0.045);
    }
  }
  for (let ring = 0; ring < 8; ring += 1) {
    for (let side = 0; side < 7; side += 1) {
      const a = ring * 8 + side;
      indices.push(a, a + 8, a + 1, a + 1, a + 8, a + 9);
    }
  }

  const forward = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const base = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const wing = new THREE.Vector3();
  const whorls = 52;

  for (let w = 0; w < whorls; w += 1) {
    const t = w / (whorls - 1);
    const level = height * (0.09 + t * 0.89);
    const reach = height * 0.27 * Math.pow(1 - t, 0.86) * (0.7 + random() * 0.44) + 0.05;
    const branches = Math.round(9 - t * 4);
    const start = random() * Math.PI * 2;

    for (let b = 0; b < branches; b += 1) {
      const angle = start + (b / branches) * Math.PI * 2 + (random() - 0.5) * 0.4;
      const length = reach * (0.62 + random() * 0.5);
      const y = level + (random() - 0.5) * height * 0.03;
      forward.set(Math.cos(angle), 0, Math.sin(angle));
      side.set(-forward.z, 0, forward.x);
      const twigs = Math.max(4, Math.round(length * 13));
      const droop = 0.46 - t * 0.6 + (random() - 0.5) * 0.3;

      for (let k = 0; k < twigs; k += 1) {
        const s = (k + 0.4) / twigs;
        const spread = length * 0.34 * (1 - s * 0.72);
        base.copy(forward).multiplyScalar(s * length);
        base.y = y - droop * length * s * s + 0.05 * length * s;
        for (const hand of [-1, 1]) {
          tip.copy(base)
            .addScaledVector(side, hand * spread * (0.8 + random() * 0.4))
            .addScaledVector(forward, spread * (0.55 + random() * 0.4));
          // raminhos pendentes: e o que da corpo ao andar da conifera
          tip.y -= spread * (0.35 + random() * 0.75);
          wing.copy(forward).multiplyScalar(length * 0.05 + 0.02);
          normal.set(forward.x * 0.5 + side.x * hand * 0.3, 0.85, forward.z * 0.5 + side.z * hand * 0.3).normalize();
          // ponta nova e clara, miolo velho e escuro
          const shade = (0.45 + s * 0.55) * (0.8 + random() * 0.4);
          const r = 0.05 * shade;
          const g = 0.098 * shade;
          const bl = 0.042 * shade;
          const one = push(point.copy(base).sub(wing), normal, r, g, bl);
          push(point.copy(base).add(wing), normal, r, g, bl);
          push(point.copy(tip), normal, r * 1.7, g * 1.6, bl * 1.35);
          indices.push(one, one + 1, one + 2);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}
