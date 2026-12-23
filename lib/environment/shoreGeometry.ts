import * as THREE from "three";

import { Carpentry, type WoodTone } from "@/lib/environment/carpentry";
import { BENCH, CABIN, LANTERN_HEIGHT, PIER } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";
import { terrainHeight } from "@/lib/environment/terrain";

/** O que gente construiu no vale: pier, lampiao, barco, banco e cabana. */

const PLANK: WoodTone = { color: "#7A6650", spread: 0.26 };
const TIMBER: WoodTone = { color: "#5C4631", spread: 0.16 };
const LOG: WoodTone = { color: "#6B4C30", spread: 0.16 };

const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// -------------------------------------------------------------------- pier

/** eixo do pier: `s` metros ao longo, `side` metros para o lado */
export function pierPoint(s: number, side: number, y: number) {
  const dx = Math.sin(PIER.heading);
  const dz = -Math.cos(PIER.heading);
  return at(PIER.x + dx * s - dz * side, y, PIER.z + dz * s + dx * side);
}

export function createPierGeometry() {
  const kit = new Carpentry(4711);
  const random = createRandom(90);
  const { length, width, deck } = PIER;
  const half = width / 2;
  const start = -1.1;

  // tabuas do piso: nenhuma do mesmo comprimento, com fresta entre elas
  const pitch = 0.148;
  for (let s = start; s < length; s += pitch) {
    const skew = (random() - 0.5) * 0.035;
    const over = 0.03 + random() * 0.06;
    const y = deck + (random() - 0.5) * 0.012;
    kit.beam(pierPoint(s + skew, -half - over, y), pierPoint(s - skew, half + over, y), pitch - 0.018, 0.045, PLANK);
  }
  for (const side of [-half + 0.1, half - 0.1]) {
    kit.beam(pierPoint(start, side, deck - 0.09), pierPoint(length, side, deck - 0.09), 0.09, 0.13, TIMBER);
  }
  // estacas em pares; as da ponta sobem para amarrar o barco
  for (let s = 0.2; s <= length + 0.01; s += (length - 0.35) / 3) {
    for (const side of [-half - 0.02, half + 0.02]) {
      const tall = s > length - 1 || s < 1;
      const top = deck + (tall ? 0.52 + random() * 0.08 : 0.07);
      const foot = pierPoint(s, side, deck - 1.7);
      const head = pierPoint(s + (random() - 0.5) * 0.05, side + (random() - 0.5) * 0.04, top);
      kit.log(foot, head, 0.075, 0.066, TIMBER, 9);
    }
    kit.beam(pierPoint(s, -half, deck - 0.2), pierPoint(s, half, deck - 0.2), 0.08, 0.1, TIMBER);
  }
  // poste do lampiao, no canto que olha para a arvore
  const post = pierPoint(length - 0.2, half + 0.02, 0);
  kit.log(at(post.x, deck - 0.1, post.z), at(post.x, deck + LANTERN_HEIGHT, post.z), 0.055, 0.045, TIMBER, 9);
  const arm = pierPoint(length - 0.52, half + 0.02, deck + LANTERN_HEIGHT - 0.08);
  kit.beam(at(post.x, deck + LANTERN_HEIGHT - 0.08, post.z), arm, 0.05, 0.05, TIMBER);
  return kit.build();
}

/** onde fica a chama do lampiao do pier */
export function lanternPosition() {
  return pierPoint(PIER.length - 0.5, PIER.width / 2 + 0.02, PIER.deck + LANTERN_HEIGHT - 0.3);
}

/** armacao de ferro do lampiao, centrada na chama */
export function createLanternFrame() {
  const kit = new Carpentry(12);
  const iron: WoodTone = { color: "#2A2622", spread: 0 };
  const h = 0.115;
  const w = 0.062;
  for (const [x, z] of [
    [-w, -w],
    [w, -w],
    [w, w],
    [-w, w],
  ]) {
    kit.beam(at(x, -h, z), at(x, h, z), 0.012, 0.012, iron);
  }
  kit.log(at(0, -h - 0.02, 0), at(0, -h, 0), 0.1, 0.1, iron, 8);
  kit.log(at(0, h, 0), at(0, h + 0.075, 0), 0.115, 0.03, iron, 8);
  kit.log(at(0, h + 0.075, 0), at(0, h + 0.19, 0), 0.008, 0.008, iron, 5);
  return kit.build();
}

// ------------------------------------------------------------------- barco

/** bote a remo; proa em +Z, y = 0 na linha d'agua */
export function createBoatGeometry() {
  const kit = new Carpentry(77);
  const L = 2.7;
  const STATIONS = 22;
  const STRAKES = 8;
  const paint = new THREE.Color("#8E2F24");
  const keel = new THREE.Color("#E3D8C2");
  const inside = new THREE.Color("#8A6A48");

  const beamAt = (t: number) => 0.5 * Math.pow(Math.sin(Math.PI * Math.min(0.9995, t * 0.87 + 0.13)), 0.72);
  const sheer = (t: number) => 0.24 + 0.17 * Math.pow(Math.abs(t - 0.42) / 0.58, 2.2);
  const hull = (inset: number) =>
    Array.from({ length: STATIONS + 1 }, (_, i) => {
      const t = i / STATIONS;
      return Array.from({ length: STRAKES * 2 + 1 }, (_, j) => {
        const k = (j / (STRAKES * 2)) * 2 - 1;
        const a = Math.abs(k);
        const width = Math.max(0.002, beamAt(t) - inset);
        const floor = -0.13 + 0.1 * Math.pow(t, 6) + inset;
        // costado em U: fundo chato, bochecha redonda, borda aberta
        const x = Math.sign(k) * width * Math.pow(Math.sin(Math.min(1, a * 1.08) * Math.PI * 0.5), 0.8) * (0.86 + 0.14 * a);
        const y = floor + (sheer(t) - floor) * Math.pow(a, 1.9);
        return at(x, y, (t - 0.46) * L);
      });
    });

  const shaded = (color: THREE.Color, lap: number) => color.clone().multiplyScalar(lap);
  // cada tabua do casco cobre a de baixo: a sobreposicao vira um fio de sombra
  kit.sheet(hull(0), (_, j) => {
    const a = Math.abs(j / STRAKES - 1);
    return shaded(a < 0.42 ? keel : paint, j % 2 === 0 ? 1 : 0.72);
  }, true);
  kit.sheet(hull(0.022), (i) => shaded(inside, i % 4 === 0 ? 0.55 : 0.95));

  // borda, bancos e remos
  for (const side of [-1, 1]) {
    for (let i = 0; i < STATIONS; i += 1) {
      const a = i / STATIONS;
      const b = (i + 1) / STATIONS;
      kit.beam(
        at(side * beamAt(a), sheer(a) + 0.008, (a - 0.46) * L),
        at(side * beamAt(b), sheer(b) + 0.008, (b - 0.46) * L),
        0.05,
        0.032,
        { color: "#C9B48E", spread: 0.04 },
      );
    }
    kit.log(at(side * 0.2, 0.2, -0.95), at(side * 0.3, 0.25, 0.75), 0.018, 0.016, { color: "#B08C58", spread: 0.05 }, 7);
    kit.beam(at(side * 0.3, 0.25, 0.72), at(side * 0.32, 0.262, 1.06), 0.12, 0.018, { color: "#B08C58", spread: 0.05 });
  }
  for (const t of [0.16, 0.44, 0.7]) {
    const w = beamAt(t) * 0.93;
    kit.beam(at(-w, 0.12, (t - 0.46) * L), at(w, 0.12, (t - 0.46) * L), 0.2, 0.026, { color: "#A07B4E", spread: 0.08 });
  }
  return kit.build();
}

// ------------------------------------------------------------------- banco

/** banco de troncos ao lado da trilha, virado para o lago */
export function createBenchGeometry() {
  const kit = new Carpentry(501);
  const { x, z, yaw } = BENCH;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const ground = terrainHeight(x, z);
  const place = (u: number, y: number, v: number) => at(x + u * c + v * s, ground + y, z - u * s + v * c);

  for (const u of [-0.5, 0.5]) {
    kit.log(place(u, -0.1, 0.02), place(u, 0.36, 0.02), 0.115, 0.105, TIMBER, 11);
    kit.beam(place(u, 0.3, 0.19), place(u, 0.86, 0.3), 0.07, 0.055, TIMBER, place(0, 0, 1).sub(place(0, 0, 0)));
  }
  for (const v of [-0.13, 0.02, 0.17]) {
    kit.beam(place(-0.74, 0.385, v), place(0.74, 0.385, v), 0.138, 0.05, { color: "#8A6B48", spread: 0.14 });
  }
  const lean = place(0, 0, -1).sub(place(0, 0, 0)).setY(0.22);
  for (const [y, v] of [
    [0.6, 0.215],
    [0.77, 0.25],
  ]) {
    kit.beam(place(-0.72, y, v), place(0.72, y, v), 0.125, 0.036, { color: "#8A6B48", spread: 0.14 }, lean);
  }
  return kit.build();
}

// ------------------------------------------------------------------ cabana

export type CabinPlan = { wood: THREE.BufferGeometry; panes: THREE.BufferGeometry };

/** meia largura e altura da cumeeira, em metros */
const CABIN_HALF_WIDTH = 2.9;
const CABIN_RIDGE = 4.25;
const CHIMNEY = { u: CABIN_HALF_WIDTH - 0.75, v: -0.75 };

/** u = largura (fachada em +v, virada para a arvore), v = profundidade */
export function cabinPoint(u: number, y: number, v: number) {
  const { x, z, yaw } = CABIN;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return at(x + u * c + v * s, terrainHeight(x, z) + 0.28 + y, z - u * s + v * c);
}

/** boca da chamine, de onde sai a fumaca */
export function chimneyTop() {
  return cabinPoint(CHIMNEY.u, CABIN_RIDGE + 1, CHIMNEY.v);
}

/** casa de toras com varanda, telhado de tabuinhas e chamine de pedra */
export function createCabin(): CabinPlan {
  const kit = new Carpentry(902);
  const random = createRandom(31);
  const place = cabinPoint;
  const { yaw } = CABIN;

  const W = CABIN_HALF_WIDTH;
  const D = 2.1;
  const H = 2.35;
  const RIDGE = CABIN_RIDGE;

  // baldrame de pedra
  for (const [u0, v0, u1, v1] of [
    [-W, D, W, D],
    [-W, -D, W, -D],
    [-W, -D, -W, D],
    [W, -D, W, D],
  ]) {
    kit.beam(place(u0, -0.25, v0), place(u1, -0.25, v1), 0.42, 0.7, { color: "#6F6A61", spread: 0.1 });
  }
  // paredes de tora, com os cantos cruzados
  const course = 0.235;
  for (let i = 0; i < H / course; i += 1) {
    const y = 0.12 + i * course;
    const cross = i % 2 === 0 ? 0.24 : 0.12;
    for (const v of [-D, D]) kit.log(place(-W - cross, y, v), place(W + cross, y, v), 0.128, 0.122, LOG, 8);
    for (const u of [-W, W]) kit.log(place(u, y + course / 2, -D - cross), place(u, y + course / 2, D + cross), 0.128, 0.122, LOG, 8);
  }
  // empenas: triangulo de tabuas sob o telhado
  for (const u of [-W, W]) {
    for (let v = -D + 0.12; v < D; v += 0.24) {
      const top = RIDGE - 0.1 - (Math.abs(v) / (D + 0.55)) * (RIDGE - H + 0.45);
      kit.beam(place(u, H - 0.05, v), place(u, top, v), 0.22, 0.09, { color: "#7A5A3A" }, place(0, 0, 1).sub(place(0, 0, 0)));
    }
  }
  // telhado: fiadas de tabuinhas sobrepostas, uma agua de cada lado
  const slope = Math.atan2(RIDGE - H + 0.45, D + 0.55);
  for (const side of [-1, 1]) {
    const out = place(0, 0, side).sub(place(0, 0, 0));
    const normal = out.clone().multiplyScalar(Math.sin(slope)).setY(Math.cos(slope)).normalize();
    for (let row = 0; row < 9; row += 1) {
      const t0 = row / 9;
      const t1 = (row + 1.25) / 9;
      for (let u = -W - 0.6; u < W + 0.5; u += 0.42) {
        const jitter = (random() - 0.5) * 0.06;
        const lift = 0.03;
        const v0 = side * (D + 0.62) * t0;
        const v1 = side * (D + 0.62) * Math.min(1.02, t1 + jitter * 0.2);
        const y0 = RIDGE - (RIDGE - H + 0.5) * t0 + lift;
        const y1 = RIDGE - (RIDGE - H + 0.5) * Math.min(1.02, t1) + lift + 0.05;
        kit.beam(place(u + 0.21, y0, v0), place(u + 0.21, y1, v1), 0.4, 0.045, { color: "#5A4A3C", spread: 0.3 }, normal);
      }
    }
  }
  kit.log(place(-W - 0.62, RIDGE + 0.08, 0), place(W + 0.62, RIDGE + 0.08, 0), 0.1, 0.1, TIMBER, 8);

  // varanda
  kit.beam(place(-W, 0.02, D + 0.7), place(W, 0.02, D + 0.7), 1.3, 0.12, PLANK);
  for (const u of [-W + 0.1, -0.95, 0.95, W - 0.1]) {
    kit.log(place(u, 0, D + 1.25), place(u, H - 0.12, D + 1.25), 0.085, 0.075, LOG, 8);
  }
  kit.log(place(-W - 0.2, H - 0.08, D + 1.25), place(W + 0.2, H - 0.08, D + 1.25), 0.09, 0.09, LOG, 8);
  for (let u = -W - 0.4; u < W + 0.4; u += 0.42) {
    kit.beam(place(u + 0.21, H + 0.42, D + 0.45), place(u + 0.21, H - 0.02, D + 1.6), 0.4, 0.05, { color: "#54463A", spread: 0.3 });
  }

  // porta e caixilhos
  kit.beam(place(0, 0.05, D + 0.13), place(0, 1.95, D + 0.13), 0.92, 0.07, { color: "#3F5B52", spread: 0.02 }, place(0, 0, 1).sub(place(0, 0, 0)));
  const panes: THREE.BufferGeometry[] = [];
  const windows = [
    { u: -1.75, v: D + 0.15 },
    { u: 1.75, v: D + 0.15 },
  ];
  const frame: WoodTone = { color: "#D8CDB6", spread: 0.03 };
  for (const { u, v } of windows) {
    const w = 0.46;
    const y0 = 0.85;
    const y1 = 1.72;
    for (const y of [y0, (y0 + y1) / 2, y1]) kit.beam(place(u - w, y, v), place(u + w, y, v), 0.08, 0.07, frame);
    for (const du of [-w, 0, w]) kit.beam(place(u + du, y0, v), place(u + du, y1, v), 0.07, 0.07, frame);
    const pane = new THREE.PlaneGeometry(w * 2, y1 - y0);
    pane.rotateY(yaw);
    const middle = place(u, (y0 + y1) / 2, v);
    pane.translate(middle.x, middle.y, middle.z);
    panes.push(pane);
  }

  // chamine
  const { u: stackU, v: stackV } = CHIMNEY;
  kit.beam(place(stackU, H - 0.2, stackV), place(stackU, RIDGE + 0.75, stackV), 0.72, 0.62, { color: "#7B756B", spread: 0.05 });
  kit.beam(place(stackU, RIDGE + 0.75, stackV), place(stackU, RIDGE + 0.88, stackV), 0.86, 0.76, { color: "#5F5A52", spread: 0.05 });

  const merged = new THREE.BufferGeometry();
  const position: number[] = [];
  const index: number[] = [];
  panes.forEach((pane, i) => {
    position.push(...pane.attributes.position.array);
    index.push(...Array.from(pane.index!.array, (value) => value + i * 4));
    pane.dispose();
  });
  merged.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  merged.setIndex(index);
  merged.computeVertexNormals();
  merged.computeBoundingSphere();

  return { wood: kit.build(), panes: merged };
}
