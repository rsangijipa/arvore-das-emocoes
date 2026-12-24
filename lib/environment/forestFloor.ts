import * as THREE from "three";

import { FALLEN_LOG, logDistance, trailDistance } from "@/lib/environment/landmarks";
import { addRibbon, MeshSink } from "@/lib/environment/meadowGeometry";
import { createRandom } from "@/lib/environment/random";
import type { PlantInstances } from "@/lib/environment/scatter";
import { terrainHeight, terrainNormal } from "@/lib/environment/terrain";
import type { BranchSegment } from "@/lib/tree/generateTree";

/** Chao da mata: samambaias, um tronco caido com orelhas-de-pau e gravetos. */

const UP = new THREE.Vector3(0, 1, 0);

/** samambaia: fronde em arco, cada foliolo menor que o anterior ate a ponta */
export function createFern(seed: number) {
  const random = createRandom(seed);
  const sink = new MeshSink();
  const FRONDS = 11;
  const PAIRS = 13;
  const stalk = new THREE.Color("#5E5A2A");
  const deep = new THREE.Color("#2F6322");
  const fresh = new THREE.Color("#8DB845");
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const color = new THREE.Color();

  for (let frond = 0; frond < FRONDS; frond += 1) {
    const angle = frond * 2.39996 + random() * 0.5;
    const height = 0.26 + random() * 0.14;
    const lean = 0.26 + random() * 0.16;
    const forward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const side = new THREE.Vector3(-forward.z, 0, forward.x);
    const along = (t: number) => new THREE.Vector3(forward.x * lean * t * t, height * (t - 0.42 * t * t * t), forward.z * lean * t * t);
    // raque: fita fina na mesma curva em que os foliolos se prendem
    let previous = -1;
    for (let step = 0; step <= 7; step += 1) {
      const t = step / 7;
      const half = 0.0045 * (1 - t * 0.75);
      color.copy(stalk).lerp(fresh, t * 0.7);
      const left = sink.vertex(point.copy(along(t)).addScaledVector(side, -half), UP, color);
      sink.vertex(point.copy(along(t)).addScaledVector(side, half), UP, color);
      if (previous >= 0) sink.indices.push(previous, previous + 1, left, previous + 1, left + 1, left);
      previous = left;
    }
    for (let pair = 0; pair < PAIRS; pair += 1) {
      const t = 0.2 + (pair / PAIRS) * 0.79;
      const at = along(t);
      const ahead = along(Math.min(1, t + 0.05)).sub(at).normalize();
      const reach = 0.105 * Math.sin(Math.PI * Math.pow((t - 0.12) / 0.92, 0.72)) + 0.006;
      color.copy(deep).lerp(fresh, t * 0.75 + random() * 0.3);
      for (const hand of [-1, 1]) {
        const out = side.clone().multiplyScalar(hand).addScaledVector(ahead, 0.42).normalize();
        out.y -= 0.12;
        normal.crossVectors(ahead, side).normalize();
        if (normal.y < 0) normal.negate();
        const root = sink.vertex(at, normal, color, 0.66);
        const back = sink.vertex(point.copy(at).addScaledVector(out, reach * 0.42).addScaledVector(ahead, -0.011), normal, color, 0.9);
        const front = sink.vertex(point.copy(at).addScaledVector(out, reach * 0.38).addScaledVector(ahead, 0.013), normal, color, 1.05);
        const tip = sink.vertex(point.copy(at).addScaledVector(out, reach), normal, color, 1.2);
        sink.indices.push(root, back, front, back, tip, front);
      }
    }
  }
  return sink.build();
}

/** sombra da copa e volta do tronco caido: onde a umidade fica */
export function scatterFerns(count: number, seed: number): PlantInstances {
  const random = createRandom(seed ^ 0x2f6e2b1);
  const matrices: THREE.Matrix4[] = [];
  const traits: number[] = [];
  const [x0, z0] = FALLEN_LOG.from;
  const [x1, z1] = FALLEN_LOG.to;
  for (let attempt = 0; matrices.length < count && attempt < count * 20; attempt += 1) {
    let x: number;
    let z: number;
    if (matrices.length % 5 < 2) {
      const t = random();
      // quase todas atras: na frente, uma ou outra, para o tronco aparecer
      const away = (random() < 0.8 ? -1 : 1) * (0.34 + random() * 0.5);
      x = x0 + (x1 - x0) * t + away * 0.55;
      z = z0 + (z1 - z0) * t + away * 0.83;
    } else {
      const angle = random() * Math.PI * 2;
      const reach = 1.5 + Math.pow(random(), 0.8) * 7.5;
      x = Math.cos(angle) * reach;
      z = Math.sin(angle) * reach;
    }
    if (trailDistance(x, z) < 1 || logDistance(x, z) < 0.3 || (z > 4.5 && Math.abs(x) < 1.6)) continue;
    const size = 0.75 + random() * 0.75;
    matrices.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, terrainHeight(x, z) - 0.02, z),
        new THREE.Quaternion().setFromAxisAngle(UP, random() * 6.28),
        new THREE.Vector3(size, size * (0.9 + random() * 0.3), size),
      ),
    );
    traits.push(random(), random(), 0.35 + random() * 0.2);
  }
  return { matrices, traits: new Float32Array(traits) };
}

/** eixo do tronco caido, assentado no terreno, no formato que a casca espera */
export function fallenLogSegment(): BranchSegment {
  const [x0, z0] = FALLEN_LOG.from;
  const [x1, z1] = FALLEN_LOG.to;
  const { radius } = FALLEN_LOG;
  const points = Array.from({ length: 6 }, (_, i) => {
    const t = i / 5;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const bow = Math.sin(t * Math.PI) * 0.05;
    return new THREE.Vector3(x + bow, terrainHeight(x, z) + radius * 0.5 + Math.sin(t * 5) * 0.015, z + bow);
  });
  const curve = new THREE.CatmullRomCurve3(points);
  return { curve, radiusBottom: radius, radiusTop: radius * 0.78, depth: 0, kind: "root", length: curve.getLength() } as BranchSegment;
}

/** orelha-de-pau: meia concha com aneis claros na borda */
export function createShelfFungus() {
  const sink = new MeshSink();
  const RINGS: Array<[number, number, string]> = [
    [0.0, 0.1, "#5C3A22"],
    [0.35, 0.2, "#8A5A34"],
    [0.62, 0.21, "#B98A58"],
    [0.84, 0.15, "#7E5230"],
    [1.0, 0.03, "#EAD9B8"],
    [0.8, -0.04, "#DCC9A4"],
    [0.0, -0.1, "#C8B48C"],
  ];
  const STEPS = 12;
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const grid = RINGS.map(([r, y, hex], ring) => {
    const color = new THREE.Color(hex);
    return Array.from({ length: STEPS + 1 }, (_, i) => {
      const angle = (i / STEPS) * Math.PI;
      const ripple = 1 + Math.sin(angle * 5) * 0.05 * r;
      normal.set(Math.cos(angle) * 0.4 * r, ring < 5 ? 1 : -1, Math.sin(angle) * 0.4 * r).normalize();
      return sink.vertex(point.set(Math.cos(angle) * r * ripple, y, Math.sin(angle) * r * 0.8 * ripple), normal, color);
    });
  });
  for (let r = 0; r < grid.length - 1; r += 1) {
    for (let i = 0; i < STEPS; i += 1) {
      sink.indices.push(grid[r][i], grid[r][i + 1], grid[r + 1][i], grid[r][i + 1], grid[r + 1][i + 1], grid[r + 1][i]);
    }
  }
  return sink.build();
}

/** fungos em fila na lateral do tronco caido que olha para a camera */
export function scatterFungi(segment: BranchSegment) {
  const random = createRandom(1203);
  const matrices: THREE.Matrix4[] = [];
  const basis = new THREE.Matrix4();
  const tangent = new THREE.Vector3();
  const out = new THREE.Vector3();
  // brotam em tres colonias, cada uma com um fungo maior e filhotes em volta
  for (let i = 0; i < 17; i += 1) {
    const colony = i % 3;
    const t = [0.2, 0.46, 0.74][colony] + (random() - 0.5) * 0.19;
    const at = segment.curve.getPointAt(t);
    segment.curve.getTangentAt(t, tangent);
    const radius = segment.radiusBottom + (segment.radiusTop - segment.radiusBottom) * t;
    out.crossVectors(tangent, UP).normalize();
    if (out.z < 0) out.negate();
    const tilt = 0.05 + random() * 0.95;
    out.multiplyScalar(Math.cos(tilt)).addScaledVector(UP, Math.sin(tilt)).normalize();
    const flat = new THREE.Vector3(out.x, 0, out.z).normalize();
    const side = new THREE.Vector3().crossVectors(UP, flat);
    const size = i < 3 ? 0.095 + random() * 0.02 : 0.026 + random() * 0.045;
    basis.makeBasis(side, UP, flat).scale(new THREE.Vector3(size, size, size));
    basis.setPosition(at.addScaledVector(out, radius * 0.93));
    matrices.push(basis.clone());
  }
  return matrices;
}

/** graveto torto com um raminho lateral */
export function createTwig() {
  const sink = new MeshSink();
  const bark = new THREE.Color("#4B3826");
  const tip = new THREE.Color("#7A6248");
  for (const [base, angle, length, width] of [
    [new THREE.Vector3(0, 0, 0), 0.1, 1, 0.034],
    [new THREE.Vector3(0.4, 0.01, 0.02), 0.9, 0.42, 0.022],
    [new THREE.Vector3(0.62, 0.01, 0.03), -0.8, 0.3, 0.018],
  ] as Array<[THREE.Vector3, number, number, number]>) {
    addRibbon(sink, { base, angle, height: 0.035, lean: length, width, segments: 5, color: bark, tip, profile: (t) => 1 - t * 0.7 });
  }
  return sink.build();
}

export function scatterTwigs(count: number, seed: number) {
  const random = createRandom(seed ^ 0x77e1);
  const normal = new THREE.Vector3();
  return Array.from({ length: count }, () => {
    const angle = random() * Math.PI * 2;
    const reach = 0.8 + random() * 4.4;
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    const lie = new THREE.Quaternion().setFromUnitVectors(UP, terrainNormal(x, z, normal));
    lie.multiply(new THREE.Quaternion().setFromAxisAngle(UP, random() * 6.28));
    const size = 0.12 + random() * 0.32;
    return new THREE.Matrix4().compose(new THREE.Vector3(x, terrainHeight(x, z) + 0.02, z), lie, new THREE.Vector3(size, size, size));
  });
}
