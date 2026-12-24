import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";

/**
 * Cordyline: tres hastes com rosetas de folhas largas, arqueadas, de margem rosa.
 * Cores e desenho vem da cena "63 - Folha de Cordyline Pos-Chuva".
 * `aSway` = (posicao ao longo da folha, fase): o shader balanca mais a ponta.
 */

export type Drop = { position: THREE.Vector3; size: number; sway: [number, number] };

const PALETTES = [
  ["#3d2a17", "#7a5528", "#c23f66"],
  ["#3c5420", "#7f9638", "#d4587c"],
  ["#1c3216", "#47682c", "#c2456b"],
  ["#2f1519", "#5e2a30", "#d8517c"],
];
const CANES = [
  { x: 0, z: 0, height: 0.95, leaves: 14 },
  { x: 0.28, z: 0.1, height: 0.7, leaves: 10 },
  { x: -0.2, z: 0.22, height: 0.45, leaves: 8 },
];
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** largura ao longo da folha, a mesma curva da folha protagonista da cena */
const widthAt = (u: number) =>
  Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.78))), 0.72) * (0.18 + 0.82 * smooth(0, 0.16, u)) * (0.3 + 0.7 * smooth(0, 0.17, u));

export function createCordyline(detail: "low" | "high") {
  const high = detail === "high";
  const along = high ? 28 : 6;
  const across = high ? 14 : 2;
  const random = createRandom(20261223);
  const positions: number[] = [];
  const colors: number[] = [];
  const sway: number[] = [];
  const indices: number[] = [];
  const drops: Drop[] = [];

  const push = (p: THREE.Vector3, c: THREE.Color, u: number, phase: number) => {
    positions.push(p.x, p.y, p.z);
    colors.push(c.r, c.g, c.b);
    sway.push(u, phase);
    return positions.length / 3 - 1;
  };

  const point = new THREE.Vector3();
  const color = new THREE.Color();
  CANES.forEach((cane, caneIndex) => {
    // haste
    const sides = high ? 14 : 6;
    const rings = high ? 24 : 4;
    const start = positions.length / 3;
    for (let i = 0; i <= rings; i += 1) {
      const t = i / rings;
      const radius = 0.032 * (1.15 - 0.3 * t) * (high ? 1 + 0.1 * Math.sin(t * 70) : 1);
      for (let j = 0; j <= sides; j += 1) {
        const a = (j / sides) * Math.PI * 2;
        point.set(cane.x + Math.cos(a) * radius, t * cane.height, cane.z + Math.sin(a) * radius);
        color.set("#5b4a2c").multiplyScalar(high ? 0.85 + 0.3 * Math.abs(Math.sin(t * 45 + j)) : 1);
        push(point, color, 0, 0);
      }
    }
    for (let i = 0; i < rings; i += 1) {
      for (let j = 0; j < sides; j += 1) {
        const a = start + i * (sides + 1) + j;
        indices.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2);
      }
    }

    for (let leaf = 0; leaf < cane.leaves; leaf += 1) {
      const age = leaf / cane.leaves;
      const azimuth = leaf * 2.39996 + caneIndex + random() * 0.3;
      // as novas sobem quase de pe; as velhas abrem e caem
      const lift = 1.35 - age * 1.15 + random() * 0.15;
      const length = 0.42 + random() * 0.28 + age * 0.14;
      const half = 0.055 + random() * 0.03;
      const droop = 0.15 + age * 0.55;
      const phase = random() * Math.PI * 2;
      const [deep, light, margin] = PALETTES[Math.floor(random() * PALETTES.length)].map((hex) => new THREE.Color(hex));
      const out = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth));
      const side = new THREE.Vector3(-out.z, 0, out.x);
      const origin = new THREE.Vector3(cane.x, cane.height - age * 0.2, cane.z);
      const surface = (u: number, v: number, target: THREE.Vector3) => {
        const reach = length * u * Math.cos(lift);
        const rise = length * (u * Math.sin(lift) - droop * u * u);
        const hw = half * widthAt(u);
        // canal na nervura, bordas erguidas e onda miuda na margem
        const cup = v * v * hw * 0.45 + Math.sin(u * 31 + v * 2.2) * 0.006 * v * v;
        return target.copy(origin).addScaledVector(out, reach).addScaledVector(side, v * hw).setY(origin.y + rise + cup);
      };
      const first = positions.length / 3;
      for (let i = 0; i <= along; i += 1) {
        const u = i / along;
        for (let j = 0; j <= across; j += 1) {
          const v = (j / across) * 2 - 1;
          color.copy(deep).lerp(light, smooth(0.1, 0.9, u) * (0.6 + 0.4 * (1 - Math.abs(v))));
          color.lerp(margin, smooth(0.68, 0.98, Math.abs(v)));
          // nervura central clara e veias paralelas
          if (Math.abs(v) < 0.01) color.lerp(new THREE.Color("#c9b377"), 0.55 * (1 - u * 0.6));
          else if (high && j % 2 === 0) color.multiplyScalar(1.16);
          push(surface(u, v, point), color, u, phase);
        }
      }
      for (let i = 0; i < along; i += 1) {
        for (let j = 0; j < across; j += 1) {
          const a = first + i * (across + 1) + j;
          const b = a + across + 1;
          indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
      if (high) {
        for (let d = 0; d < 9; d += 1) {
          const u = 0.15 + random() * 0.75;
          const size = 0.003 + Math.pow(random(), 2) * 0.008;
          const position = surface(u, (random() - 0.5) * 1.5, new THREE.Vector3());
          position.y += size * 0.45;
          drops.push({ position, size, sway: [u, phase] });
        }
      }
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("aSway", new THREE.Float32BufferAttribute(sway, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, drops };
}
