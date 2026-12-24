import { GOLD, type ExhibitDef, type Sink } from "@/lib/garden/exhibits/kit";

/** Trilha na mata, na borda do bosque: cenas 03, 14, 19, 42, 43, 45, 46, 49, 51, 53, 54 e as bromélias. */

const stump = (s: Sink, height: number, r: number) => {
  s.rod([0, 0, 0], [0.04, height, 0], r, r * 0.8, "#5a4330");
  for (let i = 0; i < s.n(9); i += 1) s.rod([0, 0.1, 0], [Math.cos(i * 0.7) * r * 2.4, 0, Math.sin(i * 0.7) * r * 2.4], r * 0.3, 0.015, "#4a3626");
};

/** almofadas e estrelas de musgo sobre um cilindro de casca */
const moss = (s: Sink, count: number, r: number, height: number) => {
  for (let i = 0; i < s.n(count); i += 1) {
    const [a, y] = [i * GOLD, s.random() * height];
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    s.ball(x, y, z, 0.05, 0.035, 0.05, i % 3 ? "#4e7a24" : "#7ca63a");
    for (let k = 0; k < s.n(6); k += 1) s.blade(x * 1.05, y + 0.02, z * 1.05, k * 1.05, 0.5, 0.06, 0.012, "#93bd45");
  }
};

export const FOREST_EXHIBITS: ExhibitDef[] = [
  {
    id: "musgo-estrelado", name: "Musgo estrelado", at: [-22, 8], radius: 0.7, height: 1.2,
    build: (s) => { stump(s, 1.2, 0.24); moss(s, 70, 0.23, 1.1); },
  },
  {
    id: "tronco-musgo", name: "Tronco com musgo", at: [-19, 12], radius: 1.1, height: 0.7,
    build: (s) => {
      s.rod([-1, 0.22, 0], [1, 0.26, 0.1], 0.25, 0.2, "#5a4330");
      for (let i = 0; i < s.n(90); i += 1) {
        const [x, a] = [(s.random() - 0.5) * 1.9, s.random() * 2.2 - 1.1];
        s.ball(x, 0.25 + Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.07, 0.035, 0.06, i % 3 ? "#4e7a24" : "#86ad3c");
      }
    },
  },
  {
    id: "passarela", name: "Passarela na mata", at: [-15, 17], radius: 2.2, height: 1.1,
    build: (s) => {
      for (let i = 0; i < 16; i += 1) {
        const x = -2 + i * 0.27;
        s.box(x, 0.2, Math.sin(i * 0.3) * 0.25, 0.24, 0.05, 1.1, i % 2 ? "#7c5530" : "#6e4a2a", Math.sin(i * 0.3) * 0.15);
        if (i % 3 === 0) for (const side of [-0.55, 0.55]) s.box(x, 0.55, Math.sin(i * 0.3) * 0.25 + side, 0.08, 0.75, 0.08, "#4e3520");
      }
      for (const side of [-0.55, 0.55]) s.rod([-2, 0.9, side], [2.05, 0.9, side - 0.2], 0.035, 0.035, "#4e3520");
      for (let i = 0; i < s.n(60); i += 1) s.blade((s.random() - 0.5) * 4, 0, (i % 2 ? 1 : -1) * (0.65 + s.random() * 0.35), i * GOLD, 0.7, 0.45, 0.14, "#2f6a24", -0.35);
    },
  },
  {
    id: "lamelas", name: "Arquitetura das lamelas", at: [-21, 4], radius: 0.7, height: 0.6,
    build: (s) => {
      for (const [x, z, h, r] of [[0, 0, 0.45, 0.28], [0.35, 0.2, 0.26, 0.16], [-0.3, 0.25, 0.18, 0.11]] as const) {
        s.rod([x, 0, z], [x, h, z], r * 0.22, r * 0.16, "#e8ddc4");
        s.lathe([[r, 0], [r * 0.9, r * 0.22], [r * 0.55, r * 0.45], [0, r * 0.55]], x, h, z, "#b5462a");
        for (let i = 0; i < s.n(48); i += 1) {
          const a = (i / s.n(48)) * Math.PI * 2;
          s.rod([x + Math.cos(a) * r * 0.16, h - 0.01, z + Math.sin(a) * r * 0.16], [x + Math.cos(a) * r, h, z + Math.sin(a) * r], 0.004, 0.006, "#f0e6d2");
        }
      }
    },
  },
  {
    id: "pinha", name: "Engrenagem da pinha", at: [-22, -13], radius: 0.6, height: 0.9,
    build: (s) => {
      stump(s, 0.35, 0.22);
      for (let i = 0; i < s.n(110); i += 1) {
        const t = i / s.n(110);
        const r = Math.sin(Math.PI * (t * 0.85 + 0.08)) * 0.17;
        s.blade(Math.cos(i * GOLD) * r * 0.5, 0.37 + t * 0.48, Math.sin(i * GOLD) * r * 0.5, Math.PI / 2 - i * GOLD, -0.15 + t * 0.9, r * 0.8 + 0.03, 0.09, i % 2 ? "#7a4f2c" : "#8d6036", 0.3);
      }
    },
  },
  {
    id: "casca", name: "Cartografia da casca", at: [-21, -17], radius: 0.7, height: 1.6,
    build: (s) => {
      s.rod([0, 0, 0], [0, 1.6, 0], 0.34, 0.28, "#3c2c1e");
      for (let i = 0; i < s.n(150); i += 1) {
        const [a, y] = [i * GOLD, s.random() * 1.5 + 0.05];
        const r = 0.33 - y * 0.035;
        s.box(Math.cos(a) * r, y, Math.sin(a) * r, 0.09, 0.1 + s.random() * 0.2, 0.04, ["#6a4c32", "#7d5b3c", "#5a4028"][i % 3], Math.PI / 2 - a);
      }
    },
  },
  {
    id: "galho-seco", name: "Galho seco", at: [-17, -18], radius: 0.8, height: 1.3,
    build: (s) => {
      const branch = (from: [number, number, number], turn: number, tilt: number, length: number, r: number, depth: number) => {
        const to: [number, number, number] = [from[0] + Math.cos(turn) * Math.cos(tilt) * length, from[1] + Math.sin(tilt) * length, from[2] + Math.sin(turn) * Math.cos(tilt) * length];
        s.rod(from, to, r, r * 0.65, "#9a8b76");
        if (depth === 0) return;
        for (const side of [-1, 1]) branch(to, turn + side * (0.6 + s.random() * 0.5), tilt * 0.75 + s.random() * 0.3, length * 0.72, r * 0.65, depth - 1);
      };
      branch([0, 0, 0], 0.4, 1.3, 0.5, 0.1, s.high ? 5 : 3);
    },
  },
  {
    id: "ourico", name: "Ouriço da castanha", at: [-15, -21], radius: 0.6, height: 0.5,
    build: (s) => {
      for (const [x, z, r] of [[0, 0, 0.17], [0.3, 0.15, 0.13], [-0.2, 0.28, 0.11]] as const) {
        s.ball(x, r, z, r, r * 0.9, r, "#6e7a2a");
        for (let i = 0; i < s.n(180); i += 1) {
          const y = 1 - (2 * (i + 0.5)) / s.n(180);
          const ring = Math.sqrt(1 - y * y);
          const [dx, dz] = [Math.cos(i * GOLD) * ring, Math.sin(i * GOLD) * ring];
          s.rod([x + dx * r * 0.9, r + y * r * 0.8, z + dz * r * 0.9], [x + dx * r * 1.55, r + y * r * 1.5, z + dz * r * 1.55], 0.006, 0.001, "#b6a94a");
        }
      }
      for (let i = 0; i < 3; i += 1) s.ball(-0.05 + i * 0.09, 0.03, -0.28, 0.045, 0.028, 0.038, "#6a3a1c");
    },
  },
  {
    id: "teia", name: "Engenharia da teia", at: [-23, 2], radius: 0.8, height: 1.5,
    build: (s) => {
      for (const side of [-0.7, 0.7]) s.rod([0, 0, side], [0, 1.7, side * 1.05], 0.05, 0.02, "#5a4330");
      const spokes = 20;
      const point = (i: number, r: number): [number, number, number] => [0, 1 + Math.sin((i / spokes) * Math.PI * 2) * r, Math.cos((i / spokes) * Math.PI * 2) * r];
      for (let i = 0; i < spokes; i += 1) s.rod(point(i, 0), point(i, 0.72), 0.002, 0.002, "#e9eef2");
      const turns = s.high ? 14 : 5;
      for (let k = 1; k <= turns; k += 1)
        for (let i = 0; i < spokes; i += 1) s.rod(point(i, (0.68 * (k + i / spokes)) / turns), point(i + 1, (0.68 * (k + (i + 1) / spokes)) / turns), 0.0016, 0.0016, "#e9eef2");
    },
    move: { kind: "bob", label: "Aranha", build: (s) => { s.ball(0.03, 1, 0, 0.035, 0.05, 0.035, "#1c1612"); for (let i = 0; i < 8; i += 1) s.rod([0.03, 1, 0], [0.04, 1 + Math.sin(i * 0.8 + 0.3) * 0.11, Math.cos(i * 0.8 + 0.3) * 0.11], 0.007, 0.003, "#1c1612"); } },
  },
  {
    id: "jatai", name: "Cidade de cera das jataís", at: [-12, -21], radius: 0.7, height: 1.2,
    build: (s) => {
      stump(s, 1.25, 0.26);
      for (let i = 0; i < s.n(55); i += 1) s.ball(0.27 + s.random() * 0.02, 0.55 + Math.floor(i / 7) * 0.055, -0.17 + (i % 7) * 0.055, 0.035, 0.032, 0.035, i % 4 ? "#d9a032" : "#b97c1e");
      s.rod([0.27, 0.95, 0], [0.42, 0.98, 0], 0.04, 0.055, "#8a5a18");
    },
    move: { kind: "spin", label: "Abelhas em voo", build: (s) => { for (let i = 0; i < s.n(30); i += 1) { const r = 0.4 + (i % 5) * 0.06; s.ball(Math.cos(i * GOLD) * r, 0.75 + (i % 11) * 0.045, Math.sin(i * GOLD) * r, 0.012, 0.009, 0.018, "#3a2a10"); } } },
  },
  {
    id: "baculo", name: "Báculo que se desenrola", at: [-16, 9], radius: 0.8, height: 1,
    build: (s) => {
      for (let i = 0; i < s.n(8); i += 1) {
        const turn = i * GOLD;
        let [r, y, a, step] = [0.05, 0, 1.45, 0.09];
        const curl = 0.06 + (i % 4) * 0.08;
        for (let k = 0; k < 16; k += 1) {
          const [nr, ny] = [r + Math.cos(a) * step, y + Math.sin(a) * step];
          s.rod([Math.cos(turn) * r, y, Math.sin(turn) * r], [Math.cos(turn) * nr, ny, Math.sin(turn) * nr], 0.016 - k * 0.0008, 0.015 - k * 0.0008, "#5d8a2a");
          if (s.high && k > 3) for (const side of [-1, 1]) s.blade(Math.cos(turn) * nr, ny, Math.sin(turn) * nr, side * 1.57 + Math.PI / 2 - turn, 0.2, 0.1 - k * 0.005, 0.035, "#3f7a2c");
          [r, y] = [nr, ny];
          a -= k > 8 ? 0.45 + curl : curl;
          if (k > 8) step *= 0.82;
        }
      }
    },
  },
  {
    id: "bromelias", name: "Jardim de bromélias", at: [-10, -19], radius: 0.9, height: 1,
    build: (s) => {
      stump(s, 0.7, 0.18);
      for (const [x, y, z, k] of [[0, 0.72, 0, 1], [0.5, 0.02, 0.2, 0.9], [-0.45, 0.02, -0.3, 0.75], [0.14, 0.4, -0.16, 0.6]] as const) {
        for (let i = 0; i < s.n(27); i += 1) s.blade(x, y, z, i * GOLD, 0.25 + (i / 27) * 0.9, 0.38 * k, 0.07 * k, i % 2 ? "#3f7a34" : "#5c9444", -0.45);
        for (let i = 0; i < s.n(12); i += 1) s.blade(x, y + 0.05, z, i * GOLD, 1.1, 0.2 * k, 0.045 * k, "#e0312e", -0.15);
      }
    },
  },
];
