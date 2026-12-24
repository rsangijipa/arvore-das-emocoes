import * as THREE from "three";

import { createRandom } from "@/lib/environment/random";

/** Moldes das plantas rasteiras. Tudo cresce em +Y a partir da origem. */

export class MeshSink {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];

  vertex(point: THREE.Vector3, normal: THREE.Vector3, color: THREE.Color, shade = 1) {
    this.positions.push(point.x, point.y, point.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.colors.push(color.r * shade, color.g * shade, color.b * shade);
    return this.positions.length / 3 - 1;
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

type Ribbon = {
  base: THREE.Vector3;
  /** direcao horizontal para onde a lamina tomba */
  angle: number;
  height: number;
  lean: number;
  width: number;
  segments: number;
  color: THREE.Color;
  tip: THREE.Color;
  /** largura ao longo do comprimento, 0..1 */
  profile: (t: number) => number;
};

/** fita curva: serve para fio de capim, folha de samambaia e petala */
export function addRibbon(sink: MeshSink, ribbon: Ribbon) {
  const { base, angle, height, lean, width, segments, profile } = ribbon;
  const forward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const side = new THREE.Vector3(-forward.z, 0, forward.x);
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const color = new THREE.Color();
  let previous = -1;

  for (let step = 0; step <= segments; step += 1) {
    const t = step / segments;
    tangent.copy(forward).multiplyScalar(2 * lean * t);
    tangent.y = height * (1 - 0.45 * t * t);
    normal.crossVectors(side, tangent).normalize();
    color.copy(ribbon.color).lerp(ribbon.tip, t);
    const x = base.x + forward.x * lean * t * t;
    const z = base.z + forward.z * lean * t * t;
    const y = base.y + height * (t - 0.15 * t * t * t);
    const half = width * 0.5 * profile(t);

    if (step === segments) {
      const tip = sink.vertex(point.set(x, y, z), normal, color);
      sink.indices.push(previous, previous + 1, tip);
      break;
    }
    const left = sink.vertex(point.set(x - side.x * half, y, z - side.z * half), normal, color);
    sink.vertex(point.set(x + side.x * half, y, z + side.z * half), normal, color);
    if (previous >= 0) {
      sink.indices.push(previous, previous + 1, left, previous + 1, left + 1, left);
    }
    previous = left;
  }
}

const WHITE = new THREE.Color("#ffffff");

/**
 * Touceira de capim: laminas de alturas diferentes abrindo do mesmo pe. `coarse` e a
 * versao vista de longe: menos segmentos e lamina larga, que ainda ocupa um pixel.
 */
export function createGrassTuft(blades: number, seed: number, coarse = false) {
  const random = createRandom(seed);
  const sink = new MeshSink();
  for (let i = 0; i < blades; i += 1) {
    const angle = (i / blades) * Math.PI * 2 + random() * 1.3;
    const spread = 0.02 + random() * 0.15;
    const height = 0.15 + random() * 0.17;
    const shade = 0.78 + random() * 0.4;
    addRibbon(sink, {
      base: new THREE.Vector3(Math.cos(angle) * spread, -0.02, Math.sin(angle) * spread),
      angle: angle + (random() - 0.5) * 1.4,
      height,
      lean: 0.04 + random() * 0.15,
      width: (0.011 + random() * 0.009) * (coarse ? 2.1 : 1),
      segments: coarse ? 2 : 3,
      color: WHITE.clone().multiplyScalar(shade * 0.8),
      tip: new THREE.Color(1.12 * shade, 1.06 * shade, 0.92 * shade),
      profile: (t) => 1 - t * t * 0.75,
    });
  }
  return sink.build();
}

export type FlowerSpecies = "daisy" | "poppy" | "bell" | "lavender" | "clock";

const SPECIES: Record<
  Exclude<FlowerSpecies, "lavender" | "clock">,
  { petals: number; petal: string; petalTip: string; core: string; size: number; height: number; cup: number }
> = {
  daisy: { petals: 13, petal: "#F6F3EA", petalTip: "#FFFFFF", core: "#E2A417", size: 0.034, height: 0.23, cup: 0.12 },
  poppy: { petals: 6, petal: "#C8371B", petalTip: "#F0672E", core: "#2B2418", size: 0.04, height: 0.27, cup: 0.6 },
  bell: { petals: 5, petal: "#6A5BC4", petalTip: "#A79BEA", core: "#EFE3A0", size: 0.026, height: 0.2, cup: 0.9 },
};

/** espiga de lavanda: verticilos de florzinhas que se apertam na ponta */
function createLavender(seed: number) {
  const random = createRandom(seed);
  const sink = new MeshSink();
  const stem = new THREE.Color("#6B7F4A");
  const low = new THREE.Color("#5B4A9E");
  const high = new THREE.Color("#9C86D8");
  for (let stalk = 0; stalk < 5; stalk += 1) {
    const angle = stalk * 2.4 + random();
    const height = 0.24 + random() * 0.1;
    const lean = 0.03 + random() * 0.05;
    addRibbon(sink, {
      base: new THREE.Vector3(),
      angle,
      height,
      lean,
      width: 0.005,
      segments: 3,
      color: stem,
      tip: stem,
      profile: () => 1,
    });
    for (let ring = 0; ring < 7; ring += 1) {
      const t = 0.62 + ring * 0.062;
      const base = new THREE.Vector3(Math.cos(angle) * lean * t * t, height * (t - 0.15 * t * t * t), Math.sin(angle) * lean * t * t);
      for (let bud = 0; bud < 4; bud += 1) {
        const color = low.clone().lerp(high, random());
        addRibbon(sink, {
          base,
          angle: bud * 1.571 + ring * 0.8,
          height: 0.014,
          lean: 0.011 * (1.15 - ring * 0.1),
          width: 0.012,
          segments: 2,
          color,
          tip: color,
          profile: (s) => Math.sin(Math.PI * Math.min(1, s * 0.7 + 0.25)),
        });
      }
    }
  }
  return sink.build();
}

/** dente-de-leao em semente: esfera de filamentos, cada um com o seu guarda-chuva */
function createClock(seed: number) {
  const random = createRandom(seed);
  const sink = new MeshSink();
  const stem = new THREE.Color("#8A8F5A");
  const down = new THREE.Color("#F4F3EC");
  const height = 0.27;
  for (const turn of [0, Math.PI / 2]) {
    addRibbon(sink, { base: new THREE.Vector3(), angle: turn, height: height / 0.85, lean: 0, width: 0.0055, segments: 2, color: stem, tip: stem, profile: () => 1 });
  }
  const center = new THREE.Vector3(0, height, 0);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const out = new THREE.Vector3();
  const side = new THREE.Vector3();
  const COUNT = 46;
  for (let i = 0; i < COUNT; i += 1) {
    // espiral de Fibonacci: a esfera fecha por igual
    const y = 1 - ((i + 0.5) / COUNT) * 1.85;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = i * 2.39996 + random() * 0.2;
    out.set(Math.cos(angle) * ring, y, Math.sin(angle) * ring);
    side.set(-out.z, 0, out.x).normalize();
    const reach = 0.036 + random() * 0.004;
    const core = sink.vertex(a.copy(center).addScaledVector(out, 0.006), out, stem, 0.8);
    const tip = a.copy(center).addScaledVector(out, reach);
    const p = sink.vertex(b.copy(tip).addScaledVector(side, 0.0007), out, down, 0.9);
    const q = sink.vertex(b.copy(tip).addScaledVector(side, -0.0007), out, down, 0.9);
    sink.indices.push(core, p, q);
    const across = new THREE.Vector3().crossVectors(out, side);
    for (let k = 0; k < 5; k += 1) {
      const turn = (k / 5) * Math.PI * 2 + i;
      const ray = side.clone().multiplyScalar(Math.cos(turn)).addScaledVector(across, Math.sin(turn));
      const r0 = sink.vertex(tip, out, down, 1.05);
      const r1 = sink.vertex(b.copy(tip).addScaledVector(ray, 0.0095).addScaledVector(out, 0.004), out, down, 1.15);
      const r2 = sink.vertex(b.copy(tip).addScaledVector(ray, 0.0088).addScaledVector(out, 0.0052), out, down, 1.15);
      sink.indices.push(r0, r1, r2);
    }
  }
  return sink.build();
}

/** uma flor de verdade: haste, duas folhas, corola de petalas e miolo */
export function createFlower(species: FlowerSpecies, seed: number) {
  if (species === "lavender") return createLavender(seed);
  if (species === "clock") return createClock(seed);
  const random = createRandom(seed);
  const sink = new MeshSink();
  const { petals, petal, petalTip, core, size, height, cup } = SPECIES[species];
  const stem = new THREE.Color("#4F6E2A");
  const leaf = new THREE.Color("#5C8433");

  for (const turn of [0, Math.PI / 2]) {
    addRibbon(sink, {
      base: new THREE.Vector3(),
      angle: turn,
      height,
      lean: 0,
      width: 0.0055,
      segments: 2,
      color: stem,
      tip: stem,
      profile: () => 1,
    });
  }
  for (let i = 0; i < 3; i += 1) {
    addRibbon(sink, {
      base: new THREE.Vector3(0, height * (0.02 + i * 0.12), 0),
      angle: random() * Math.PI * 2,
      height: height * 0.32,
      lean: 0.065,
      width: 0.02,
      segments: 3,
      color: leaf,
      tip: leaf,
      profile: (t) => Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12)),
    });
  }

  // corola: cada petala e um losango curvo de quatro triangulos
  const inner = new THREE.Color(petal);
  const outer = new THREE.Color(petalTip);
  const head = height * 0.85;
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let i = 0; i < petals; i += 1) {
    const angle = (i / petals) * Math.PI * 2 + (random() - 0.5) * 0.16;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const half = (Math.PI / petals) * size * 1.15;
    const lift = size * cup * (0.85 + random() * 0.3);
    const shade = 0.88 + random() * 0.2;
    normal.set(-c * cup, 1, -s * cup).normalize();
    const root = sink.vertex(point.set(c * size * 0.14, head, s * size * 0.14), normal, inner, shade * 0.72);
    const left = sink.vertex(
      point.set(c * size * 0.68 - s * half, head + lift * 0.45, s * size * 0.68 + c * half),
      normal,
      outer,
      shade,
    );
    const right = sink.vertex(
      point.set(c * size * 0.68 + s * half, head + lift * 0.45, s * size * 0.68 - c * half),
      normal,
      outer,
      shade,
    );
    const middle = sink.vertex(
      point.set(c * size * 0.6, head + lift * 0.3, s * size * 0.6),
      normal,
      inner,
      shade * 0.95,
    );
    const tip = sink.vertex(point.set(c * size, head + lift, s * size), normal, outer, shade);
    sink.indices.push(root, left, middle, root, middle, right, middle, left, tip, middle, tip, right);
  }

  // miolo: calota baixa
  const coreColor = new THREE.Color(core);
  const coreRadius = size * 0.27;
  const top = sink.vertex(point.set(0, head + coreRadius * 0.7, 0), normal.set(0, 1, 0), coreColor, 1.15);
  const ring: number[] = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    normal.set(Math.cos(angle), 0.7, Math.sin(angle)).normalize();
    ring.push(
      sink.vertex(
        point.set(Math.cos(angle) * coreRadius, head + 0.002, Math.sin(angle) * coreRadius),
        normal,
        coreColor,
        0.7,
      ),
    );
  }
  for (let i = 0; i < 8; i += 1) sink.indices.push(top, ring[(i + 1) % 8], ring[i]);

  return sink.build();
}
