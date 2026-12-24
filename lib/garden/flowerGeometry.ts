import * as THREE from "three";

import { addRibbon, MeshSink } from "@/lib/environment/meadowGeometry";
import { createRandom } from "@/lib/environment/random";
import type { GardenSpecies } from "@/lib/garden/beds";

/** Moldes das flores do jardim, em metros, com a base em y = 0. */

type Random = () => number;

const UP = new THREE.Vector3(0, 1, 0);

/** detalhe do molde em construcao; a montagem e sincrona, um molde por vez */
let segments = 5;
let thin = false;

type Blade = {
  base: THREE.Vector3;
  /** para onde aponta, no plano do chao */
  turn: number;
  /** elevacao a partir da horizontal, em radianos */
  tilt: number;
  length: number;
  width: number;
  /** quanto a ponta curva para cima (+) ou para baixo (-), em fracao do comprimento */
  curl: number;
  /** quanto as bordas sobem, em fracao da largura */
  cup: number;
  from: THREE.Color;
  to: THREE.Color;
  /** largura ao longo do comprimento, 0..1 */
  profile: (t: number) => number;
};

const petalShape = (t: number) => Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.1));
const leafShape = (t: number) => Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.07)) * (1 - t * 0.2);

/** lamina com nervura central e duas bordas: petala, sepala ou folha */
function addBlade(sink: MeshSink, blade: Blade) {
  const { base, turn, tilt, length, width, curl, cup, from, to, profile } = blade;
  const forward = new THREE.Vector3(Math.cos(turn) * Math.cos(tilt), Math.sin(tilt), Math.sin(turn) * Math.cos(tilt));
  const side = new THREE.Vector3(-Math.sin(turn), 0, Math.cos(turn));
  const normal = new THREE.Vector3().crossVectors(side, forward).normalize();
  const point = new THREE.Vector3();
  const color = new THREE.Color();
  const SEGMENTS = segments;
  let previous: number[] | null = null;
  for (let step = 0; step <= SEGMENTS; step += 1) {
    const t = step / SEGMENTS;
    const half = (width * profile(t)) / 2;
    color.copy(from).lerp(to, t);
    const row = [-1, 0, 1].map((edge) => {
      point
        .copy(base)
        .addScaledVector(forward, length * t)
        .addScaledVector(normal, curl * length * t * t + cup * half * Math.abs(edge))
        .addScaledVector(side, edge * half);
      return sink.vertex(point, normal, color, edge === 0 ? 0.86 : 1);
    });
    if (previous) {
      for (let k = 0; k < 2; k += 1) {
        sink.indices.push(previous[k], row[k], previous[k + 1], previous[k + 1], row[k], row[k + 1]);
      }
    }
    previous = row;
  }
}

/** haste em duas fitas cruzadas; devolve o topo */
function addStem(sink: MeshSink, base: THREE.Vector3, angle: number, height: number, lean: number, width: number, color: THREE.Color) {
  for (const turn of [0, Math.PI / 2]) {
    addRibbon(sink, { base, angle: angle + turn, height, lean: turn === 0 ? lean : 0, width, segments: 4, color, tip: color, profile: (t) => 1 - t * 0.5 });
  }
  return new THREE.Vector3(base.x + Math.cos(angle) * lean, base.y + height * 0.85, base.z + Math.sin(angle) * lean);
}

function addLeaves(sink: MeshSink, random: Random, count: number, reach: number, height: number, length: number, color: THREE.Color) {
  const tip = color.clone().multiplyScalar(1.3);
  for (let i = 0; i < (thin ? Math.ceil(count / 2) : count); i += 1) {
    const turn = i * 2.39996 + random() * 0.5;
    const out = reach * random();
    addBlade(sink, {
      base: new THREE.Vector3(Math.cos(turn) * out, height * (0.08 + random() * 0.8), Math.sin(turn) * out),
      turn,
      tilt: -0.2 + random() * 0.8,
      length: length * (0.7 + random() * 0.6),
      width: length * 0.55,
      curl: -0.18,
      cup: 0.25,
      from: color,
      to: tip,
      profile: leafShape,
    });
  }
}

/** rosa aberta: aneis de petalas, os de dentro mais de pe e mais escuros */
function addRose(sink: MeshSink, random: Random, center: THREE.Vector3, size: number, tone: THREE.Color) {
  const rings = [
    { petals: 3, tilt: 1.35, length: 0.55, shade: 0.55 },
    { petals: 5, tilt: 1.05, length: 0.72, shade: 0.7 },
    { petals: 6, tilt: 0.7, length: 0.88, shade: 0.85 },
    { petals: 7, tilt: 0.3, length: 1, shade: 1 },
  ];
  rings.forEach((ring, index) => {
    for (let i = 0; i < ring.petals; i += 1) {
      addBlade(sink, {
        base: center,
        turn: (i / ring.petals) * Math.PI * 2 + index * 0.9 + random() * 0.3,
        tilt: ring.tilt + (random() - 0.5) * 0.2,
        length: size * ring.length,
        width: size * ring.length * 1.05,
        curl: index < 2 ? 0.28 : -0.16,
        cup: 0.55,
        from: tone.clone().multiplyScalar(ring.shade * 0.6),
        to: tone.clone().multiplyScalar(ring.shade * 1.2),
        profile: (t) => Math.sin(Math.PI * Math.min(1, t * 0.62 + 0.16)),
      });
    }
  });
}

function createRoseBush(random: Random, sink: MeshSink) {
  const wood = new THREE.Color("#3F5A22");
  const leaf = new THREE.Color("#2E5A1F");
  const tones = ["#B3122E", "#C81E42", "#E0607A"].map((hex) => new THREE.Color(hex));
  addLeaves(sink, random, 46, 0.2, 0.55, 0.085, leaf);
  for (let stalk = 0; stalk < 4; stalk += 1) {
    const angle = stalk * 1.7 + random();
    const top = addStem(sink, new THREE.Vector3(), angle, 0.45 + random() * 0.3, 0.08 + random() * 0.14, 0.012, wood);
    addRose(sink, random, top, 0.055 + random() * 0.02, tones[Math.floor(random() * tones.length)]);
  }
}

function createHibiscus(random: Random, sink: MeshSink) {
  const wood = new THREE.Color("#4A5C2A");
  const leaf = new THREE.Color("#2F6A24");
  const throat = new THREE.Color("#5A0614");
  const rim = new THREE.Color("#E8362B");
  const pistil = new THREE.Color("#E9A9A0");
  const pollen = new THREE.Color("#F2C230");
  addLeaves(sink, random, 52, 0.28, 0.85, 0.12, leaf);
  for (let stalk = 0; stalk < 3; stalk += 1) {
    const angle = stalk * 2.2 + random();
    const top = addStem(sink, new THREE.Vector3(), angle, 0.7 + random() * 0.4, 0.14 + random() * 0.14, 0.016, wood);
    const size = 0.085 + random() * 0.025;
    for (let i = 0; i < 5; i += 1) {
      addBlade(sink, {
        base: top,
        turn: (i / 5) * Math.PI * 2 + stalk,
        tilt: 0.42,
        length: size,
        width: size * 1.35,
        curl: -0.12,
        cup: 0.3,
        from: throat,
        to: rim,
        profile: (t) => Math.sin(Math.PI * Math.min(1, t * 0.66 + 0.08)),
      });
    }
    // coluna central com o polen na ponta
    const tip = addStem(sink, top, angle, size * 1.1, size * 0.25, 0.006, pistil);
    for (let i = 0; i < 9; i += 1) {
      addBlade(sink, { base: tip, turn: i * 2.39996, tilt: random(), length: 0.014, width: 0.008, curl: 0, cup: 0, from: pollen, to: pollen, profile: petalShape });
    }
  }
}

function createOrchid(random: Random, sink: MeshSink) {
  const stem = new THREE.Color("#6A7A34");
  const leaf = new THREE.Color("#2F5E2A");
  const white = new THREE.Color("#F4EEF6");
  const violet = new THREE.Color("#A63E9E");
  const lip = new THREE.Color("#6E1666");
  const gold = new THREE.Color("#E8B52C");
  // folhas largas na base
  for (let i = 0; i < 6; i += 1) {
    addBlade(sink, { base: new THREE.Vector3(), turn: i * 1.05 + random() * 0.4, tilt: 0.45, length: 0.2 + random() * 0.08, width: 0.065, curl: -0.4, cup: 0.3, from: leaf, to: leaf.clone().multiplyScalar(1.35), profile: leafShape });
  }
  const angle = random() * Math.PI * 2;
  const height = 0.42 + random() * 0.16;
  const lean = 0.16;
  addStem(sink, new THREE.Vector3(), angle, height, lean, 0.007, stem);
  const tone = random() < 0.5 ? violet : white;
  for (let flower = 0; flower < 5; flower += 1) {
    const t = 0.6 + flower * 0.1;
    const center = new THREE.Vector3(Math.cos(angle) * lean * t * t, height * (t - 0.15 * t * t * t), Math.sin(angle) * lean * t * t);
    center.addScaledVector(UP, (flower % 2) * 0.012);
    const face = angle + (flower % 2 ? 0.7 : -0.7);
    const size = 0.042 - flower * 0.003;
    const petal = (turn: number, tilt: number, length: number, width: number, from: THREE.Color, to: THREE.Color) =>
      addBlade(sink, { base: center, turn: face + turn, tilt, length, width, curl: 0.12, cup: 0.2, from, to, profile: petalShape });
    // duas petalas largas, tres sepalas estreitas e o labelo
    petal(-1.35, 0.25, size, size * 0.95, violet, tone);
    petal(1.35, 0.25, size, size * 0.95, violet, tone);
    petal(0, 1.4, size * 1.05, size * 0.5, violet, tone);
    petal(-2.4, -0.5, size, size * 0.5, violet, tone);
    petal(2.4, -0.5, size, size * 0.5, violet, tone);
    petal(0, -0.6, size * 0.85, size * 0.75, gold, lip);
  }
}

/** cosmos: hastes finas e altas, oito petalas largas e folhagem em fios */
function createCosmos(random: Random, sink: MeshSink) {
  const stem = new THREE.Color("#5C7A2E");
  const leaf = new THREE.Color("#4E7A2C");
  const gold = new THREE.Color("#F2B51E");
  const tones = ["#F2701D", "#F59A23", "#D8457A", "#F4D6E2"].map((hex) => new THREE.Color(hex));
  const tone = tones[Math.floor(random() * tones.length)];
  for (let i = 0; i < 60; i += 1) {
    const turn = i * 2.39996;
    addBlade(sink, {
      base: new THREE.Vector3(Math.cos(turn) * 0.09 * random(), 0.04 + random() * 0.4, Math.sin(turn) * 0.09 * random()),
      turn, tilt: -0.1 + random() * 1.1, length: 0.07 + random() * 0.07, width: 0.007, curl: -0.2, cup: 0, from: leaf, to: leaf, profile: leafShape,
    });
  }
  for (let stalk = 0; stalk < 4; stalk += 1) {
    const angle = stalk * 1.9 + random();
    const top = addStem(sink, new THREE.Vector3(), angle, 0.55 + random() * 0.4, 0.06 + random() * 0.18, 0.006, stem);
    const size = 0.048 + random() * 0.016;
    for (let i = 0; i < 8; i += 1) {
      addBlade(sink, {
        base: top, turn: (i / 8) * Math.PI * 2 + stalk, tilt: 0.22, length: size, width: size * 0.75, curl: -0.08, cup: 0.18,
        from: tone.clone().multiplyScalar(0.7), to: tone, profile: (t) => Math.sin(Math.PI * Math.min(1, t * 0.7 + 0.08)),
      });
    }
    for (let i = 0; i < 14; i += 1) {
      addBlade(sink, { base: top, turn: i * 2.39996, tilt: 0.6 + random() * 0.8, length: 0.012, width: 0.006, curl: 0, cup: 0, from: gold, to: gold, profile: petalShape });
    }
  }
}

/** suculentas: rosetas rasteiras de folhas gordas, com a ponta avermelhada */
function createSucculent(random: Random, sink: MeshSink) {
  const bodies = ["#5E8C77", "#7A9C6A", "#8494A0"].map((hex) => new THREE.Color(hex));
  const blush = new THREE.Color("#B4546A");
  for (let rosette = 0; rosette < 4; rosette += 1) {
    const size = rosette === 0 ? 0.11 : 0.05 + random() * 0.035;
    const around = rosette * 2.2 + random();
    const out = rosette === 0 ? 0 : 0.12 + random() * 0.04;
    const center = new THREE.Vector3(Math.cos(around) * out, 0.015, Math.sin(around) * out);
    const body = bodies[Math.floor(random() * bodies.length)];
    for (let i = 0; i < 24; i += 1) {
      const t = i / 24;
      const turn = i * 2.39996;
      addBlade(sink, {
        base: center, turn, tilt: 0.15 + t * 1.15, length: size * (1 - t * 0.55), width: size * 0.42 * (1 - t * 0.3), curl: 0.22, cup: 0.6,
        from: body.clone().multiplyScalar(0.7), to: body.clone().lerp(blush, 0.55 * (1 - t)), profile: (u) => Math.sin(Math.PI * Math.min(1, u * 0.7 + 0.2)),
      });
    }
  }
}

/** cacho de florzinhas de cinco petalas, comum as plantas de nectar */
function addCluster(sink: MeshSink, random: Random, center: THREE.Vector3, spread: number, size: number, tones: THREE.Color[], heart: THREE.Color) {
  for (let i = 0; i < 16; i += 1) {
    const angle = i * 2.39996;
    const out = spread * Math.sqrt((i + 0.5) / 16);
    const at = new THREE.Vector3(center.x + Math.cos(angle) * out, center.y + (spread - out) * 0.45, center.z + Math.sin(angle) * out);
    const tone = tones[Math.min(tones.length - 1, Math.floor((out / spread) * tones.length))];
    for (let p = 0; p < 5; p += 1) {
      addBlade(sink, { base: at, turn: (p / 5) * Math.PI * 2 + angle, tilt: 0.25, length: size, width: size * 0.8, curl: 0.05, cup: 0.2, from: heart, to: tone, profile: petalShape });
    }
  }
}

const colors = (...hex: string[]) => hex.map((value) => new THREE.Color(value));

/** asclepia, lantana, pentas e verbena: hastes com um cacho no alto */
function createNectarPlant(random: Random, sink: MeshSink, kind: "milkweed" | "lantana" | "pentas" | "verbena") {
  const look = {
    milkweed: { tones: colors("#F2C230", "#E4561C"), heart: "#B8280E", stems: 4, height: 0.55, spread: 0.055, size: 0.02, leaf: 0.11 },
    lantana: { tones: colors("#FFD43B", "#F5871F", "#D9467A"), heart: "#E8A317", stems: 5, height: 0.45, spread: 0.05, size: 0.016, leaf: 0.08 },
    pentas: { tones: colors("#E0527A", "#C92B5C"), heart: "#F4D6E2", stems: 4, height: 0.42, spread: 0.065, size: 0.022, leaf: 0.1 },
    verbena: { tones: colors("#9B6FD0", "#6F4BA8"), heart: "#E5D4F5", stems: 6, height: 0.62, spread: 0.035, size: 0.014, leaf: 0.07 },
  }[kind];
  const wood = new THREE.Color("#4C6428");
  addLeaves(sink, random, 40, 0.18, look.height * 0.85, look.leaf, new THREE.Color("#2F6426"));
  for (let stalk = 0; stalk < look.stems; stalk += 1) {
    const angle = stalk * 2.39996 + random();
    const top = addStem(sink, new THREE.Vector3(), angle, look.height * (0.75 + random() * 0.5), 0.05 + random() * 0.14, 0.01, wood);
    addCluster(sink, random, top, look.spread, look.size, look.tones, new THREE.Color(look.heart));
  }
}

/** helicônia: folhas em remo e a haste de bracteas vermelhas em zigue-zague */
function createHeliconia(random: Random, sink: MeshSink) {
  const [leaf, light, red, gold] = colors("#24561E", "#4D8A2E", "#C81D1D", "#F2B51E");
  for (let i = 0; i < 9; i += 1) {
    addBlade(sink, { base: new THREE.Vector3(), turn: i * 2.39996, tilt: 0.85 + random() * 0.5, length: 0.45 + random() * 0.35, width: 0.15, curl: -0.22, cup: 0.18, from: leaf, to: light, profile: leafShape });
  }
  for (let stalk = 0; stalk < 2; stalk += 1) {
    const angle = stalk * 3 + random();
    const top = addStem(sink, new THREE.Vector3(), angle, 0.75 + random() * 0.2, 0.08, 0.018, leaf);
    for (let i = 0; i < 6; i += 1) {
      const base = top.clone().addScaledVector(UP, -i * 0.055);
      addBlade(sink, { base, turn: angle + (i % 2) * Math.PI, tilt: 0.45, length: 0.14 - i * 0.008, width: 0.06, curl: 0.3, cup: 0.9, from: red, to: gold, profile: leafShape });
    }
  }
}

/** maracujazeiro: rama enrolada num tutor, folhas de tres lobos e flor em coroa */
function createPassionVine(random: Random, sink: MeshSink) {
  const [wood, stem, leaf, petal, crown, tip] = colors("#6A4A2C", "#4C6428", "#2C5E24", "#F4F0F5", "#6E3AA8", "#E8E2F0");
  addStem(sink, new THREE.Vector3(), 0, 1.05, 0, 0.025, wood);
  for (let i = 0; i < (thin ? 26 : 52); i += 1) {
    const t = i / (thin ? 26 : 52);
    const turn = t * 22 + random() * 0.4;
    const base = new THREE.Vector3(Math.cos(turn) * 0.06, 0.08 + t * 0.85, Math.sin(turn) * 0.06);
    for (const lobe of [-0.75, 0, 0.75]) {
      addBlade(sink, { base, turn: turn + lobe, tilt: 0.1, length: lobe === 0 ? 0.09 : 0.065, width: 0.035, curl: -0.2, cup: 0.2, from: stem, to: leaf, profile: leafShape });
    }
  }
  for (let flower = 0; flower < 4; flower += 1) {
    const turn = flower * 1.7;
    const at = new THREE.Vector3(Math.cos(turn) * 0.13, 0.45 + flower * 0.15, Math.sin(turn) * 0.13);
    for (let i = 0; i < 10; i += 1) {
      addBlade(sink, { base: at, turn: (i / 10) * Math.PI * 2, tilt: 0.1, length: 0.055, width: 0.022, curl: 0, cup: 0.15, from: petal, to: petal, profile: petalShape });
    }
    for (let i = 0; i < 28; i += 1) {
      addBlade(sink, { base: at.clone().addScaledVector(UP, 0.006), turn: (i / 28) * Math.PI * 2, tilt: 0.35, length: 0.04, width: 0.004, curl: -0.1, cup: 0, from: crown, to: tip, profile: petalShape });
    }
  }
}

/** flor rosa de perto: poucas hastes, corolas grandes em tres aneis e miolo cheio */
function createPinkBloom(random: Random, sink: MeshSink) {
  const [stem, leaf, pale, pink, deep, gold] = colors("#4E6A2E", "#2F5E26", "#F9D5E9", "#FFB9DF", "#D6689F", "#FFE588");
  addLeaves(sink, random, 30, 0.14, 0.26, 0.11, leaf);
  for (let stalk = 0; stalk < 3; stalk += 1) {
    const angle = stalk * 2.2 + random();
    const top = addStem(sink, new THREE.Vector3(), angle, 0.3 + random() * 0.22, stalk === 0 ? 0.02 : 0.14, 0.012, stem);
    const size = 0.1 + random() * 0.03;
    for (let ring = 0; ring < 3; ring += 1) {
      for (let i = 0; i < 9 - ring; i += 1) {
        addBlade(sink, {
          base: top, turn: (i / (9 - ring)) * Math.PI * 2 + ring * 0.35, tilt: 0.22 + ring * 0.38, length: size * (1 - ring * 0.22), width: size * 0.55,
          curl: -0.14 + ring * 0.14, cup: 0.45, from: deep, to: ring === 0 ? pale : pink, profile: petalShape,
        });
      }
    }
    for (let i = 0; i < 36; i += 1) {
      addBlade(sink, { base: top, turn: i * 2.39996, tilt: 0.6 + random() * 0.9, length: 0.018 + random() * 0.016, width: 0.0045, curl: 0.1, cup: 0, from: pink, to: gold, profile: petalShape });
    }
  }
}

/** suculenta espinhosa: folhas longas e gordas com dentes claros nas bordas */
function createSpiny(random: Random, sink: MeshSink) {
  const [dark, body, light, spine] = colors("#253817", "#5E7032", "#A9CF6C", "#EEF5BE");
  for (let rosette = 0; rosette < 3; rosette += 1) {
    const around = rosette * 2.3 + random();
    const out = rosette === 0 ? 0 : 0.2;
    const center = new THREE.Vector3(Math.cos(around) * out, 0.02, Math.sin(around) * out);
    const size = rosette === 0 ? 0.34 : 0.16 + random() * 0.05;
    for (let i = 0; i < 20; i += 1) {
      const t = i / 20;
      const turn = i * 2.39996;
      const tilt = 0.25 + t * 1.05;
      const length = size * (1 - t * 0.4);
      const width = size * 0.18;
      addBlade(sink, { base: center, turn, tilt, length, width, curl: 0.16, cup: 0.8, from: dark, to: t > 0.5 ? light : body, profile: (u) => 1 - u * 0.92 });
      for (let k = 1; k < 7; k += 1) {
        const u = k / 7;
        for (const side of [-1, 1]) {
          const half = (width * (1 - u * 0.92)) / 2;
          const at = new THREE.Vector3(
            center.x + Math.cos(turn) * Math.cos(tilt) * length * u - Math.sin(turn) * half * side,
            center.y + Math.sin(tilt) * length * u + 0.16 * length * u * u + half * 0.6,
            center.z + Math.sin(turn) * Math.cos(tilt) * length * u + Math.cos(turn) * half * side,
          );
          addBlade(sink, { base: at, turn: turn + side * 1.2, tilt: tilt * 0.6, length: size * 0.05, width: size * 0.018, curl: 0, cup: 0, from: light, to: spine, profile: (v) => 1 - v });
        }
      }
    }
  }
}

/** buganvilia: arbusto alto, ramos arqueados e cachos de bracteas de tres em tres */
function createBougainvillea(random: Random, sink: MeshSink) {
  const [wood, leaf, deep, hot, soft, cream] = colors("#6A4A2C", "#475A29", "#A60D49", "#EB308D", "#E746A3", "#F3F1DC");
  addLeaves(sink, random, 130, 0.5, 1.45, 0.085, leaf);
  for (let branch = 0; branch < 9; branch += 1) {
    const angle = branch * 2.39996 + random();
    const top = addStem(sink, new THREE.Vector3(), angle, 0.9 + random() * 0.85, 0.2 + random() * 0.35, 0.02, wood);
    for (let cluster = 0; cluster < (thin ? 16 : 26); cluster += 1) {
      const at = top.clone().add(new THREE.Vector3((random() - 0.5) * 0.34, (random() - 0.7) * 0.36, (random() - 0.5) * 0.34));
      const tone = random() < 0.6 ? hot : soft;
      for (let i = 0; i < 3; i += 1) {
        addBlade(sink, { base: at, turn: (i / 3) * Math.PI * 2 + cluster, tilt: 0.3 + random() * 0.4, length: 0.072, width: 0.066, curl: -0.14, cup: 0.3, from: deep, to: tone, profile: petalShape });
      }
      addStem(sink, at, angle, 0.02, 0.004, 0.004, cream);
    }
  }
}

export function createGardenFlower(species: GardenSpecies, seed: number, detail: "low" | "high" = "high"): THREE.BufferGeometry {
  // de longe: laminas com 2 gomos e metade das folhas; de perto: 9 gomos
  thin = detail === "low";
  segments = thin ? 2 : 9;
  const random = createRandom(seed);
  const sink = new MeshSink();
  if (species === "rose") createRoseBush(random, sink);
  else if (species === "hibiscus") createHibiscus(random, sink);
  else if (species === "cosmos") createCosmos(random, sink);
  else if (species === "succulent") createSucculent(random, sink);
  else if (species === "heliconia") createHeliconia(random, sink);
  else if (species === "passion") createPassionVine(random, sink);
  else if (species === "pinkbloom") createPinkBloom(random, sink);
  else if (species === "spiny") createSpiny(random, sink);
  else if (species === "bougainvillea") createBougainvillea(random, sink);
  else if (species !== "orchid") createNectarPlant(random, sink, species);
  else createOrchid(random, sink);
  return sink.build();
}
