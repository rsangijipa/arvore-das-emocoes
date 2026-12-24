import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { PIER } from "@/lib/environment/landmarks";
import { addRibbon, MeshSink } from "@/lib/environment/meadowGeometry";
import { createRandom } from "@/lib/environment/random";
import type { PlantInstances } from "@/lib/environment/scatter";
import { lakeDistance, terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";

/** Margem do lago: juncos com taboas, ninfeias em flor e um casal de cisnes. */

const UP = new THREE.Vector3(0, 1, 0);

// ------------------------------------------------------------------- junco

export function createReedClump(seed: number) {
  const random = createRandom(seed);
  const sink = new MeshSink();
  const root = new THREE.Color("#3E4A1E");
  const tips = ["#8FA545", "#A9AE55", "#77933C"].map((hex) => new THREE.Color(hex));
  for (let i = 0; i < 26; i += 1) {
    const angle = random() * Math.PI * 2;
    const spread = Math.sqrt(random()) * 0.3;
    addRibbon(sink, {
      base: new THREE.Vector3(Math.cos(angle) * spread, -0.25, Math.sin(angle) * spread),
      angle: angle + (random() - 0.5),
      height: 0.95 + random() * 0.95,
      lean: 0.08 + random() * random() * 0.55,
      width: 0.018 + random() * 0.014,
      segments: 5,
      color: root,
      tip: tips[i % 3],
      profile: (t) => 1 - t * t * 0.85,
    });
  }
  // taboas: haste fina com a espiga marrom
  const stem = new THREE.Color("#6E7A38");
  const cob = new THREE.Color("#4A2C17");
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let i = 0; i < 4; i += 1) {
    const angle = random() * Math.PI * 2;
    const x = Math.cos(angle) * 0.17 * random();
    const z = Math.sin(angle) * 0.17 * random();
    const height = 1.35 + random() * 0.45;
    for (const turn of [0, Math.PI / 2]) {
      addRibbon(sink, { base: new THREE.Vector3(x, -0.25, z), angle: turn, height: height + 0.42, lean: 0.02, width: 0.012, segments: 3, color: stem, tip: stem, profile: () => 1 });
    }
    const rings = [
      [0, 0.004],
      [0.02, 0.026],
      [0.18, 0.028],
      [0.21, 0.006],
    ];
    const first = rings.map(([dy, radius]) =>
      Array.from({ length: 6 }, (_, k) => {
        const a = (k / 6) * Math.PI * 2;
        normal.set(Math.cos(a), 0.1, Math.sin(a)).normalize();
        return sink.vertex(point.set(x + Math.cos(a) * radius + 0.014, height - 0.35 + dy, z + Math.sin(a) * radius), normal, cob, 0.85 + (k % 2) * 0.3);
      }),
    );
    for (let r = 0; r < rings.length - 1; r += 1) {
      for (let k = 0; k < 6; k += 1) {
        const n = (k + 1) % 6;
        sink.indices.push(first[r][k], first[r + 1][k], first[r][n], first[r][n], first[r + 1][k], first[r + 1][n]);
      }
    }
  }
  return sink.build();
}

/** pontos na faixa rasa voltada para a arvore, em moitas; longe do pier */
function shallowSpots(count: number, seed: number, shallow: number, deep: number, clump: number, spread: number) {
  const random = createRandom(seed);
  const spots: Array<{ x: number; z: number; random: number }> = [];
  for (let attempt = 0; spots.length < count && attempt < count * 60; attempt += 1) {
    const cx = -1 + random() * 34;
    const cz = -33 + random() * 16;
    const floor = WATER_LEVEL - terrainHeight(cx, cz);
    if (floor < shallow || floor > deep || lakeDistance(cx, cz) > 1.5) continue;
    if (Math.hypot(cx - PIER.x - 1.4, cz - PIER.z + 1.8) < 2.9) continue;
    for (let i = 0; i < clump && spots.length < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random()) * spread;
      const x = cx + Math.cos(angle) * reach;
      const z = cz + Math.sin(angle) * reach;
      const depth = WATER_LEVEL - terrainHeight(x, z);
      if (depth < shallow - 0.06 || depth > deep + 0.25) continue;
      spots.push({ x, z, random: random() });
    }
  }
  return spots;
}

export function scatterReeds(count: number): PlantInstances {
  const matrices: THREE.Matrix4[] = [];
  const traits: number[] = [];
  const turn = new THREE.Quaternion();
  for (const { x, z, random } of shallowSpots(count, 5501, -0.12, 0.4, 5, 1.5)) {
    const size = 0.75 + random * 0.5;
    turn.setFromAxisAngle(UP, random * 40);
    matrices.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, Math.max(terrainHeight(x, z), WATER_LEVEL - 0.2), z),
        turn,
        new THREE.Vector3(size, size * (0.8 + random * 0.35), size),
      ),
    );
    traits.push(random, 0.5, 0.16 + random * 0.1);
  }
  return { matrices, traits: new Float32Array(traits) };
}

// ----------------------------------------------------------------- ninfeia

/** folha flutuante com o corte ate o peciolo, nervuras em raio e borda virada */
export function createLilyPad() {
  const sink = new MeshSink();
  const SPOKES = 22;
  const notch = 0.2;
  const deep = new THREE.Color("#3C6B2C");
  const vein = new THREE.Color("#86A95A");
  const rim = new THREE.Color("#7A5A34");
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3(0, 1, 0);
  const hub = sink.vertex(point.set(0, 0.004, 0), normal, vein);
  let previous: number[] = [];
  for (let i = 0; i <= SPOKES; i += 1) {
    const angle = notch + (i / SPOKES) * (Math.PI * 2 - notch * 2);
    const color = i % 2 === 0 ? vein : deep;
    const wave = 1 + Math.sin(angle * 5) * 0.03;
    const ring = [
      sink.vertex(point.set(Math.cos(angle) * 0.55 * wave, 0.006, Math.sin(angle) * 0.55 * wave), normal, color),
      sink.vertex(point.set(Math.cos(angle) * 0.93 * wave, 0.012, Math.sin(angle) * 0.93 * wave), normal, deep, i % 2 === 0 ? 1.25 : 0.9),
      sink.vertex(point.set(Math.cos(angle) * wave, 0.045, Math.sin(angle) * wave), normal, rim),
    ];
    if (i > 0) {
      sink.indices.push(hub, ring[0], previous[0]);
      for (let k = 0; k < 2; k += 1) {
        sink.indices.push(previous[k], ring[k], previous[k + 1], ring[k], ring[k + 1], previous[k + 1]);
      }
    }
    previous = ring;
  }
  return sink.build();
}

/** flor de ninfeia: tres coroas de petalas que se fecham para o centro dourado */
export function createLilyFlower() {
  const sink = new MeshSink();
  const outer = new THREE.Color("#F2B8CC");
  const inner = new THREE.Color("#FFF1F3");
  const gold = new THREE.Color("#F0B429");
  for (const [count, height, lean, width, mix] of [
    [9, 0.3, 0.95, 0.42, 0],
    [8, 0.52, 0.72, 0.36, 0.5],
    [6, 0.66, 0.42, 0.28, 1],
  ]) {
    const color = outer.clone().lerp(inner, mix);
    for (let i = 0; i < count; i += 1) {
      addRibbon(sink, {
        base: new THREE.Vector3(0, 0.05, 0),
        angle: (i / count) * Math.PI * 2 + mix * 1.7,
        height,
        lean,
        width,
        segments: 4,
        color,
        tip: outer.clone().lerp(inner, mix * 0.6 + 0.3),
        profile: (t) => Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)),
      });
    }
  }
  for (let i = 0; i < 12; i += 1) {
    addRibbon(sink, { base: new THREE.Vector3(0, 0.08, 0), angle: i * 0.524, height: 0.3, lean: 0.12, width: 0.05, segments: 2, color: gold, tip: gold, profile: () => 1 });
  }
  return sink.build();
}

export function scatterLilies(count: number) {
  const pads: THREE.Matrix4[] = [];
  const flowers: THREE.Matrix4[] = [];
  const turn = new THREE.Quaternion();
  for (const { x, z, random } of shallowSpots(count, 811, 0.24, 1.15, 12, 1.7)) {
    const size = 0.15 + random * 0.17;
    turn.setFromAxisAngle(UP, random * 50);
    pads.push(new THREE.Matrix4().compose(new THREE.Vector3(x, WATER_LEVEL + 0.004 + random * 0.006, z), turn, new THREE.Vector3(size, size, size)));
    if ((random * 97) % 1 < 0.2) {
      const bloom = 0.13 + random * 0.06;
      flowers.push(new THREE.Matrix4().compose(new THREE.Vector3(x + size * 0.9, WATER_LEVEL, z + size * 0.4), turn, new THREE.Vector3(bloom, bloom, bloom)));
    }
  }
  return { pads, flowers };
}

// ------------------------------------------------------------------- cisne

/** cisne nadando para +Z; y = 0 na linha d'agua */
export function createSwanGeometry() {
  const white = new THREE.Color("#F4F1EA");
  const shade = new THREE.Color("#CFCBC6");
  const parts: THREE.BufferGeometry[] = [];

  const paint = (geometry: THREE.BufferGeometry, color: (y: number, z: number) => THREE.Color) => {
    const position = geometry.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < position.count; i += 1) {
      const c = color(position.getY(i), position.getZ(i));
      colors.push(c.r, c.g, c.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.deleteAttribute("uv");
    geometry.computeVertexNormals();
    parts.push(geometry);
  };

  // corpo: gota com a cauda levantada
  const body = new THREE.SphereGeometry(1, 26, 18);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const tail = Math.max(0, -z - 0.25);
    p.setXYZ(i, x * 0.23 * (1 - tail * 0.62), (y * 0.19 + 0.09 + tail * tail * 0.32) * (y < -0.4 ? 0.8 : 1), z * 0.45);
  }
  paint(body, (y) => shade.clone().lerp(white, THREE.MathUtils.smoothstep(y, -0.05, 0.14)));

  // asas dobradas: duas conchas sobre o dorso, com as penas em escama
  for (const side of [-1, 1]) {
    const wing = new THREE.SphereGeometry(1, 20, 12);
    const w = wing.attributes.position;
    for (let i = 0; i < w.count; i += 1) {
      const z = w.getZ(i);
      const lift = Math.max(0, -z) * 0.13;
      w.setXYZ(i, side * 0.13 + w.getX(i) * 0.115, 0.18 + w.getY(i) * 0.115 + lift, z * 0.36 - 0.07);
    }
    paint(wing, (y, z) => shade.clone().lerp(white, 0.45 + 0.55 * THREE.MathUtils.smoothstep(y + Math.sin(z * 70) * 0.025, 0.1, 0.27)));
  }

  // pescoco em S, afinando ate a cabeca
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.1, 0.33),
    new THREE.Vector3(0, 0.25, 0.47),
    new THREE.Vector3(0, 0.45, 0.42),
    new THREE.Vector3(0, 0.64, 0.39),
    new THREE.Vector3(0, 0.73, 0.47),
    new THREE.Vector3(0, 0.7, 0.545),
  ]);
  const neck = new THREE.TubeGeometry(curve, 26, 1, 10);
  const n = neck.attributes.position;
  const center = new THREE.Vector3();
  const offset = new THREE.Vector3();
  for (let i = 0; i < n.count; i += 1) {
    const t = Math.floor(i / 11) / 26;
    curve.getPointAt(t, center);
    offset.fromBufferAttribute(n, i).sub(center);
    const radius = 0.075 - 0.047 * THREE.MathUtils.smoothstep(t, 0, 0.5) + 0.017 * THREE.MathUtils.smoothstep(t, 0.84, 0.95);
    n.setXYZ(i, center.x + offset.x * radius, center.y + offset.y * radius, center.z + offset.z * radius);
  }
  paint(neck, () => white);

  const orange = new THREE.Color("#D9772B");
  const black = new THREE.Color("#1B1816");
  const beak = new THREE.ConeGeometry(0.026, 0.12, 8);
  beak.rotateX(Math.PI / 2 + 0.35);
  beak.translate(0, 0.672, 0.61);
  paint(beak, (_, z) => (z < 0.585 ? black : orange));

  const merged = mergeGeometries(parts.map((part) => part.toNonIndexed()));
  parts.forEach((part) => part.dispose());
  return merged;
}
