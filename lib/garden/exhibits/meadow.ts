import { GOLD, type ExhibitDef, type Sink } from "@/lib/garden/exhibits/kit";

/** Canteiros novos do gramado: cenas 02, 05, 07, 15, 18, 26, 35, 41 e o campo dos cataventos. */

/** moita: `count` hastes, cada uma com o remate que a especie pede */
function shrub(s: Sink, count: number, spread: number, height: number, top: (x: number, y: number, z: number, i: number) => void) {
  for (let i = 0; i < s.n(count); i += 1) {
    const r = spread * Math.sqrt((i + 0.5) / s.n(count));
    const [x, z] = [Math.cos(i * GOLD) * r, Math.sin(i * GOLD) * r];
    const y = height * (0.65 + s.random() * 0.35);
    s.rod([x * 0.4, 0, z * 0.4], [x, y, z], 0.012, 0.006, "#4c6428");
    top(x, y, z, i);
  }
}

const whorl = (s: Sink, x: number, y: number, z: number, count: number, tilt: number, length: number, width: number, color: string) => {
  for (let i = 0; i < count; i += 1) s.blade(x, y, z, (i / count) * Math.PI * 2 + x * 9, tilt, length, width, color);
};

export const MEADOW_EXHIBITS: ExhibitDef[] = [
  {
    id: "folhagem", name: "Folhagem reticulada", at: [9, 4], radius: 0.8, height: 0.9,
    build: (s) => shrub(s, 24, 0.6, 0.6, (x, y, z, i) => {
      whorl(s, x, y * 0.7, z, 4, 0.35, 0.22, 0.14, "#2f6a24");
      s.blade(x, y * 0.7, z, i, 0.3, 0.2, 0.012, "#cfe08a");
      for (let k = 0; k < s.n(9); k += 1) s.ball(x + Math.cos(k * GOLD) * 0.02, y + k * 0.018, z + Math.sin(k * GOLD) * 0.02, 0.014, 0.014, 0.014, "#e9d9f2");
    }),
  },
  {
    id: "poinsettia", name: "Bico-de-papagaio", at: [11, 1], radius: 0.8, height: 0.9,
    build: (s) => shrub(s, 14, 0.55, 0.75, (x, y, z) => {
      whorl(s, x, y * 0.6, z, 5, 0.15, 0.2, 0.11, "#245a1e");
      whorl(s, x, y, z, 8, 0.12, 0.2, 0.09, "#c4161c");
      whorl(s, x, y + 0.01, z, 5, 0.45, 0.1, 0.05, "#e23a2a");
      for (let k = 0; k < 5; k += 1) s.ball(x + Math.cos(k * GOLD) * 0.018, y + 0.035, z + Math.sin(k * GOLD) * 0.018, 0.01, 0.012, 0.01, "#e8c21c");
    }),
  },
  {
    id: "coleus", name: "Cóleus", at: [12, -3], radius: 0.8, height: 0.7,
    build: (s) => shrub(s, 20, 0.6, 0.55, (x, y, z) => {
      for (let level = 0; level < 3; level += 1) {
        const h = y * (0.55 + level * 0.22);
        whorl(s, x, h, z, 4, 0.25 + level * 0.2, 0.17 - level * 0.035, 0.11 - level * 0.02, "#7a1640");
        whorl(s, x, h + 0.006, z, 4, 0.3 + level * 0.2, 0.11 - level * 0.025, 0.05, "#d6336c");
        whorl(s, x, h - 0.006, z, 4, 0.2 + level * 0.2, 0.19 - level * 0.035, 0.13 - level * 0.02, "#8fae2c");
      }
    }),
  },
  {
    id: "espirradeiras", name: "Espirradeiras e poça", at: [10, 8], radius: 1.1, height: 1.4,
    build: (s) => {
      shrub(s, 22, 0.5, 1.35, (x, y, z) => {
        for (let k = 0; k < s.n(9); k += 1) s.blade(x, y * 0.3 + k * 0.08, z, k * GOLD, 0.5, 0.2, 0.035, "#4a6a3a");
        for (let k = 0; k < s.n(5); k += 1) whorl(s, x + Math.cos(k * GOLD) * 0.05, y + (k % 2) * 0.04, z + Math.sin(k * GOLD) * 0.05, 5, 0.3, 0.045, 0.035, "#e8628c");
      });
      s.ball(0.7, 0.012, 0.35, 0.4, 0.008, 0.3, "#5f8f9c");
    },
    move: { kind: "pulse", label: "Ondular a poça", onlyOn: true, build: (s) => { for (let i = 0; i < s.n(30); i += 1) { const a = (i / s.n(30)) * Math.PI * 2; s.ball(0.7 + Math.cos(a) * 0.22, 0.024, 0.35 + Math.sin(a) * 0.17, 0.012, 0.005, 0.012, "#d7f4ff"); } } },
  },
  {
    id: "flores-ceu", name: "Flores contra o céu", at: [6, 12], radius: 0.8, height: 1.8,
    build: (s) => shrub(s, 18, 0.55, 1.75, (x, y, z, i) => {
      for (let k = 0; k < s.n(6); k += 1) s.blade(x * (0.4 + k * 0.1), y * (0.1 + k * 0.1), z * (0.4 + k * 0.1), k * GOLD + i, 0.3, 0.16, 0.05, "#4e7a2c");
      whorl(s, x, y, z, 12, 0.25, 0.09, 0.035, i % 3 ? "#f4f0fa" : "#f2b51e");
      s.ball(x, y + 0.015, z, 0.028, 0.02, 0.028, "#e8a317");
    }),
    move: { kind: "sway", label: "Vento", onlyOn: true, build: (s) => shrub(s, 6, 0.4, 2, (x, y, z) => whorl(s, x, y, z, 10, 0.25, 0.08, 0.03, "#ffffff")) },
  },
  {
    id: "euphorbia", name: "Euphorbia sob o céu", at: [14, 4], radius: 0.8, height: 1.1,
    build: (s) => {
      for (let i = 0; i < s.n(14); i += 1) {
        const [x, z] = [Math.cos(i * GOLD) * 0.4 * (i / 14), Math.sin(i * GOLD) * 0.4 * (i / 14)];
        const h = 0.5 + s.random() * 0.6;
        s.rod([x, 0, z], [x * 1.3, h, z * 1.3], 0.055, 0.045, "#3f6b3a");
        s.ball(x * 1.3, h, z * 1.3, 0.045, 0.045, 0.045, "#3f6b3a");
        for (let k = 0; k < s.n(21); k += 1) s.blade(x * 1.15, h * (k / 21), z * 1.15, k * GOLD, 0.1, 0.085, 0.008, "#e7e2b8", 0);
        for (let k = 0; k < 5; k += 1) s.ball(x * 1.3 + Math.cos(k * GOLD) * 0.035, h + 0.045, z * 1.3 + Math.sin(k * GOLD) * 0.035, 0.018, 0.012, 0.018, "#d9c230");
      }
    },
  },
  {
    id: "flor-universo", name: "Universo dentro de uma flor", at: [8, -1], radius: 0.7, height: 0.8,
    build: (s) => {
      s.rod([0, 0, 0], [0, 0.5, 0], 0.035, 0.028, "#4c6428");
      whorl(s, 0, 0.12, 0, 7, 0.3, 0.42, 0.2, "#2f6a24");
      whorl(s, 0, 0.5, 0, 14, 0.15, 0.4, 0.17, "#5a2a9c");
      whorl(s, 0.01, 0.52, 0, 11, 0.5, 0.3, 0.13, "#a54ac4");
      whorl(s, 0.02, 0.54, 0, 8, 0.9, 0.2, 0.09, "#e78ad0");
      for (let i = 0; i < s.n(60); i += 1) s.ball(Math.cos(i * GOLD) * 0.012 * Math.sqrt(i), 0.57, Math.sin(i * GOLD) * 0.012 * Math.sqrt(i), 0.012, 0.02, 0.012, "#ffd83a");
    },
    move: { kind: "spin", label: "Constelação", onlyOn: true, build: (s) => { for (let i = 0; i < s.n(45); i += 1) s.ball(Math.cos(i * GOLD) * (0.2 + (i % 7) * 0.05), 0.65 + (i % 9) * 0.04, Math.sin(i * GOLD) * (0.2 + (i % 7) * 0.05), 0.008, 0.008, 0.008, "#fff2b0"); } },
  },
  {
    id: "ixora", name: "Ixora vermelha", at: [7, 15], radius: 0.8, height: 0.9,
    build: (s) => shrub(s, 18, 0.6, 0.75, (x, y, z) => {
      for (let k = 0; k < s.n(9); k += 1) s.blade(x * 0.8, y * (0.25 + k * 0.07), z * 0.8, k * GOLD, 0.25, 0.14, 0.07, "#24561e");
      for (let k = 0; k < s.n(21); k += 1) {
        const r = 0.085 * Math.sqrt(k / 21);
        whorl(s, x + Math.cos(k * GOLD) * r, y + 0.05 - r * 0.4, z + Math.sin(k * GOLD) * r, 4, 0.15, 0.028, 0.022, "#e0261a");
      }
    }),
  },
  {
    id: "cataventos", name: "Campo dos cataventos", at: [-6, 16], radius: 1.6, height: 1.4,
    build: (s) => {
      for (let i = 0; i < 7; i += 1) {
        const [x, z] = [Math.cos(i * GOLD) * 0.5 * Math.sqrt(i), Math.sin(i * GOLD) * 0.5 * Math.sqrt(i)];
        s.rod([x, 0, z], [x, 0.8 + (i % 3) * 0.3, z], 0.014, 0.01, "#c9b28a");
      }
    },
    move: {
      kind: "spin",
      label: "Girar",
      // um rotor no centro, maior; gira no eixo vertical como um carrossel
      build: (s) => { for (let i = 0; i < 6; i += 1) s.blade(0, 1.45, 0, (i / 6) * Math.PI * 2, 0.05, 0.42, 0.2, ["#e0527a", "#f2b51e", "#3fa7d6"][i % 3], 0.25); },
    },
  },
];
