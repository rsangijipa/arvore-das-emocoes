import { GOLD, type ExhibitDef, type Sink } from "@/lib/garden/exhibits/kit";

/** Árvores e maciços: cenas 06, 13 (ipê), 33, 62 e a floresta de bambu. */

/** tronco, galhos e uma copa de folhas soltas em volta de cada ponta */
function crown(s: Sink, height: number, spread: number, clumps: number, leaves: number, size: number, colors: string[]) {
  s.rod([0, 0, 0], [0.08, height * 0.55, 0], height * 0.055, height * 0.035, "#4e3a28");
  for (let i = 0; i < clumps; i += 1) {
    const r = spread * Math.sqrt((i + 0.5) / clumps);
    const [x, z] = [Math.cos(i * GOLD) * r, Math.sin(i * GOLD) * r];
    // copa em cupula, com ramos em varias alturas
    const y = height * (0.52 + s.random() * 0.22 + 0.34 * Math.sqrt(Math.max(0, 1 - (r / spread) ** 2)));
    s.rod([0.08, height * 0.55, 0], [x, y, z], height * 0.018, 0.012, "#4e3a28");
    // de longe menos folhas e maiores; de perto muitas e pequenas
    const count = s.high ? leaves * 2 : Math.ceil(leaves / 2);
    const scale = s.high ? 1.15 : 2;
    for (let k = 0; k < count; k += 1) {
      s.blade(x + (s.random() - 0.5) * 1.1, y + (s.random() - 0.5) * 1.2, z + (s.random() - 0.5) * 1.1, k * GOLD, s.random() * 1.6 - 0.6, size * scale, size * 0.6 * scale, colors[k % colors.length]);
    }
  }
}

export const TREE_EXHIBITS: ExhibitDef[] = [
  {
    id: "copa-nuvens", name: "Copa e nuvens", at: [16, 14], radius: 1.6, height: 4, far: 60,
    build: (s) => crown(s, 4, 1.8, 16, 130, 0.14, ["#3f7a2c", "#5a9a38", "#2f6424"]),
    move: { kind: "spin", label: "Nuvem", build: (s) => { for (let i = 0; i < s.n(18); i += 1) s.ball(Math.cos(i * GOLD) * 0.5 + 2.2, 5 + (i % 3) * 0.14, Math.sin(i * GOLD) * 0.5, 0.42, 0.26, 0.38, "#f4f6f8"); } },
  },
  {
    id: "ipe-rosa", name: "Ipê-rosa", at: [-6, 22], radius: 1.6, height: 4.2, far: 60,
    build: (s) => {
      crown(s, 4.2, 1.9, 18, 120, 0.12, ["#e8649c", "#f08cb8", "#d64a88"]);
      for (let i = 0; i < s.n(200); i += 1) s.blade((s.random() - 0.5) * 3, 0.02, (s.random() - 0.5) * 3, i * GOLD, 0, 0.07, 0.05, "#e8779f", 0.05);
    },
    move: { kind: "fall", label: "Chuva de flores", onlyOn: true, build: (s) => { for (let i = 0; i < s.n(90); i += 1) s.blade((s.random() - 0.5) * 3, s.random() * 3.2, (s.random() - 0.5) * 3, i * GOLD, s.random(), 0.08, 0.06, "#f08cb8"); } },
  },
  {
    id: "arvore-fractal", name: "Árvore fractal", at: [20, 2], radius: 1.2, height: 3, far: 50,
    build: (s) => {
      const grow = (from: [number, number, number], turn: number, tilt: number, length: number, r: number, depth: number) => {
        const to: [number, number, number] = [from[0] + Math.cos(turn) * Math.cos(tilt) * length, from[1] + Math.sin(tilt) * length, from[2] + Math.sin(turn) * Math.cos(tilt) * length];
        s.rod(from, to, r, r * 0.6, "#6a4c32");
        if (depth === 0) return void s.ball(to[0], to[1], to[2], 0.05, 0.05, 0.05, "#7fd0b0");
        for (let i = 0; i < 3; i += 1) grow(to, turn + (i * Math.PI * 2) / 3 + depth, Math.max(0.35, tilt - 0.55), length * 0.68, r * 0.6, depth - 1);
      };
      grow([0, 0, 0], 0, Math.PI / 2, 1.2, 0.16, s.high ? 5 : 3);
    },
  },
  {
    id: "sob-a-copa", name: "Sob a copa", at: [2, 23], radius: 1.6, height: 3.6, far: 60,
    build: (s) => {
      crown(s, 3.6, 1.9, 14, 150, 0.15, ["#2f6424", "#3f7a2c", "#80a838"]);
      s.box(0.9, 0.3, 0.6, 1, 0.08, 0.35, "#7c5530");
      for (const x of [0.5, 1.3]) s.box(x, 0.14, 0.6, 0.08, 0.28, 0.3, "#4e3520");
    },
  },
  {
    id: "bambuzal", name: "Bambu ao amanhecer", at: [-20, -9], radius: 1.4, height: 3.8, far: 55,
    build: (s) => {
      for (let i = 0; i < s.n(27); i += 1) {
        const [x, z] = [Math.cos(i * GOLD) * 0.22 * Math.sqrt(i), Math.sin(i * GOLD) * 0.22 * Math.sqrt(i)];
        const h = 2.8 + s.random() * 1.6;
        const [tx, tz] = [x * 1.25, z * 1.25];
        s.rod([x, 0, z], [tx, h, tz], 0.045, 0.028, i % 3 ? "#7a9c34" : "#9ab04a");
        if (s.high) for (let k = 1; k < 8; k += 1) s.ball(x + (tx - x) * (k / 8), (h * k) / 8, z + (tz - z) * (k / 8), 0.052, 0.012, 0.052, "#c2c878");
        for (let k = 0; k < s.n(30); k += 1) s.blade(tx, h * (0.55 + s.random() * 0.45), tz, k * GOLD, -0.2 + s.random() * 0.5, 0.3, 0.05, "#5a8a2c", -0.3);
      }
    },
  },
];
