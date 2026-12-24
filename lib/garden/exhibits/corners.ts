import { GOLD, type ExhibitDef } from "@/lib/garden/exhibits/kit";

/** Cantos temáticos: cenas 04, 17, 23, 37 e 38. */

export const CORNER_EXHIBITS: ExhibitDef[] = [
  {
    id: "zen", name: "Santuário zen", at: [-10, 13], radius: 1.6, height: 1.1,
    build: (s) => {
      s.lathe([[0, 0], [1.5, 0], [1.5, 0.05], [1.4, 0.05], [0, 0.04]], 0, 0, 0, "#b3a688");
      for (let k = 1; k <= 7; k += 1) for (let i = 0; i < s.n(60); i += 1) { const a = (i / s.n(60)) * Math.PI * 2; s.ball(Math.cos(a) * k * 0.18, 0.052, Math.sin(a) * k * 0.18, 0.03, 0.006, 0.03, "#978b70"); }
      for (const [y, r] of [[0.18, 0.28], [0.38, 0.2], [0.53, 0.14], [0.65, 0.09]] as const) s.rock(-0.3, y, -0.2, r, "#7a756c", 0.55);
      s.lathe([[0, 0], [0.12, 0], [0.16, 0.1], [0.14, 0.1], [0, 0.07]], 0.5, 0.05, 0.4, "#5a4a3a");
      for (const x of [0.46, 0.5, 0.54]) s.rod([x, 0.14, 0.4], [x + (x - 0.5), 0.48, 0.4], 0.006, 0.004, "#7a4a28");
    },
    move: { kind: "rise", label: "Acender o incenso", onlyOn: true, build: (s) => { for (let i = 0; i < s.n(36); i += 1) s.ball(0.5 + Math.sin(i * 0.9) * 0.05, 0.5 + i * 0.022, 0.4 + Math.cos(i * 0.7) * 0.05, 0.006 + i * 0.0003, 0.006 + i * 0.0003, 0.006 + i * 0.0003, "#d0d0d8"); } },
  },
  {
    id: "mourao-cacto", name: "Mourão, raízes e cacto", at: [18, -6], radius: 0.9, height: 1.4,
    build: (s) => {
      s.rod([0, 0, 0], [0.05, 1.35, 0], 0.13, 0.11, "#8a745a");
      for (let i = 0; i < s.n(9); i += 1) s.rod([0, 0.18, 0], [Math.cos(i * GOLD) * 0.6, 0, Math.sin(i * GOLD) * 0.6], 0.05, 0.01, "#6a5640");
      for (const [x, z, h] of [[0.5, 0.2, 0.7], [0.68, -0.05, 0.45], [0.4, -0.3, 0.3]] as const) {
        s.rod([x, 0, z], [x, h, z], 0.08, 0.075, "#3f6b3a");
        s.ball(x, h, z, 0.075, 0.075, 0.075, "#3f6b3a");
        for (let i = 0; i < s.n(48); i += 1) s.blade(x + Math.cos(i * GOLD) * 0.078, (h * i) / s.n(48), z + Math.sin(i * GOLD) * 0.078, Math.PI / 2 - i * GOLD, 0.2, 0.05, 0.006, "#f0eac8", 0);
        s.ball(x, h + 0.085, z, 0.035, 0.025, 0.035, "#e8628c");
      }
    },
  },
  {
    id: "deserto", name: "Deserto que floresce", at: [19, 8], radius: 1.8, height: 1.2,
    build: (s) => {
      s.ball(0, -0.02, 0, 1.75, 0.1, 1.75, "#d9b879");
      for (let i = 0; i < 4; i += 1) {
        const [x, z] = [Math.cos(i * GOLD) * 0.9, Math.sin(i * GOLD) * 0.9];
        const h = 0.55 + s.random() * 0.6;
        s.rod([x, 0, z], [x, h, z], 0.11, 0.1, "#4a7a44");
        s.ball(x, h, z, 0.1, 0.1, 0.1, "#4a7a44");
        s.rod([x, h * 0.5, z], [x + 0.24, h * 0.62, z], 0.055, 0.055, "#4a7a44");
        s.rod([x + 0.24, h * 0.62, z], [x + 0.24, h * 0.92, z], 0.055, 0.05, "#4a7a44");
      }
      for (let i = 0; i < s.n(9); i += 1) s.rock(Math.cos(i * 1.9) * 1.3, 0.08, Math.sin(i * 1.9) * 1.3, 0.14, "#a8825a");
    },
    move: { kind: "pulse", label: "Florescer", onlyOn: true, build: (s) => { for (let i = 0; i < s.n(90); i += 1) { const r = 1.5 * Math.sqrt(i / s.n(90)); s.ball(Math.cos(i * GOLD) * r, 0.11, Math.sin(i * GOLD) * r, 0.035, 0.03, 0.035, ["#f2701d", "#e0527a", "#f2d51e"][i % 3]); } } },
  },
  {
    id: "abrigo", name: "Abrigo na serra", at: [12, 18], radius: 1.7, height: 2.2, far: 55,
    build: (s) => {
      s.box(0, 0.06, 0, 2.4, 0.12, 1.9, "#6e6a62");
      for (const x of [-1.05, 1.05]) for (const z of [-0.8, 0.8]) s.rod([x, 0.1, z], [x, 1.6, z], 0.07, 0.07, "#4e3520");
      for (const side of [-1, 1]) for (let i = 0; i < s.n(9); i += 1) s.box(-1.2 + (i * 2.4) / s.n(9) + 1.2 / s.n(9), 1.9, side * 0.52, 2.4 / s.n(9) - 0.02, 0.06, 1.2, i % 2 ? "#7a3a28" : "#8a4630", 0, 0, side * 0.55);
      for (let k = 0; k < 6; k += 1) s.box(0, 0.2 + k * 0.2, -0.82, 2.1, 0.17, 0.08, k % 2 ? "#7c5530" : "#6e4a2a");
      s.box(0, 0.4, -0.55, 1.5, 0.08, 0.4, "#8d6438");
      for (let i = 0; i < s.n(8); i += 1) s.rock(-0.3 + Math.cos(i) * 0.18 * (i > 0 ? 1 : 0), 0.16, 0.35 + Math.sin(i) * 0.18, 0.07, "#8b8579");
    },
    move: { kind: "pulse", label: "Fogueira", onlyOn: true, build: (s) => { for (let i = 0; i < 7; i += 1) s.blade(-0.3, 0.16, 0.35, i * GOLD, 1.25, 0.24 + (i % 3) * 0.07, 0.09, i % 2 ? "#ff9a1e" : "#ffd23a", 0.1); } },
  },
  {
    id: "atelie", name: "Ateliê de aquarela", at: [-10, 20], radius: 1.4, height: 1.6,
    build: (s) => {
      for (const [x, z] of [[-0.35, 0], [0.35, 0], [0, -0.5]] as const) s.rod([x, 0, z], [x * 0.15, 1.6, -0.12], 0.025, 0.02, "#7c5530");
      s.box(0, 1.1, -0.02, 0.85, 0.65, 0.03, "#f7f2e4", 0, 0, -0.12);
      for (let i = 0; i < s.n(45); i += 1) s.ball((s.random() - 0.5) * 0.7, 0.85 + s.random() * 0.5, 0.012, 0.05 + s.random() * 0.06, 0.04 + s.random() * 0.04, 0.004, ["#3f7fbf", "#e0527a", "#f2b51e", "#5a9a38"][i % 4]);
      s.box(0.95, 0.55, 0.25, 0.6, 0.05, 0.45, "#8d6438");
      for (const x of [0.7, 1.2]) for (const z of [0.07, 0.43]) s.box(x, 0.27, z, 0.05, 0.54, 0.05, "#4e3520");
      for (let i = 0; i < 6; i += 1) s.lathe([[0, 0], [0.035, 0], [0.04, 0.07], [0.032, 0.07], [0, 0.02]], 0.72 + i * 0.09, 0.58, 0.2 + (i % 2) * 0.14, ["#3f7fbf", "#e0527a", "#f2b51e", "#5a9a38", "#8a4ac4", "#e8f0f2"][i]);
    },
  },
];
