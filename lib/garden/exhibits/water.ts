import { GOLD, type ExhibitDef, type Sink } from "@/lib/garden/exhibits/kit";

/** Pedras e água perto do lago: cenas 16, 27 e 59. */

const pebbles = (s: Sink, count: number, length: number, width: number) => {
  for (let i = 0; i < s.n(count); i += 1) s.rock((s.random() - 0.5) * length, 0.04, (s.random() - 0.5) * width, 0.05 + s.random() * 0.09, ["#8b8579", "#a29a8a", "#6e6a62"][i % 3]);
};

/** lamina de agua em fatias, sinuosa */
const stream = (s: Sink, length: number, width: number) => {
  for (let i = 0; i < 14; i += 1) {
    const x = -length / 2 + (i + 0.5) * (length / 14);
    s.box(x, 0.045, Math.sin(x * 2) * 0.18, length / 13, 0.012, width, "#4f8f98", -Math.cos(x * 2) * 0.35);
  }
};

const ripples = (s: Sink, length: number) => {
  for (let i = 0; i < s.n(48); i += 1) {
    const x = (s.random() - 0.5) * length;
    s.ball(x, 0.058, Math.sin(x * 2) * 0.18 + (s.random() - 0.5) * 0.4, 0.05, 0.004, 0.012, "#e6f8ff");
  }
};

export const WATER_EXHIBITS: ExhibitDef[] = [
  {
    id: "rocha-sulcos", name: "Rocha com sulcos", at: [-6, -21], radius: 0.9, height: 1,
    build: (s) => {
      s.rock(0, 0.35, 0, 0.62, "#8a7f6e", 0.85);
      for (let i = 0; i < s.n(11); i += 1) s.rod([-0.4 + i * 0.08, 0.78 - Math.abs(i - 5) * 0.03, -0.35], [-0.3 + i * 0.07, 0.8 - Math.abs(i - 5) * 0.035, 0.35], 0.014, 0.01, "#5e564a");
      pebbles(s, 24, 1.6, 1.4);
    },
  },
  {
    id: "igarape", name: "Beira do igarapé", at: [-8, -25], radius: 1.5, height: 0.6,
    build: (s) => {
      stream(s, 2.8, 0.7);
      pebbles(s, 30, 2.8, 1.5);
      for (let i = 0; i < s.n(36); i += 1) s.blade((s.random() - 0.5) * 2.6, 0, (i % 2 ? 1 : -1) * (0.55 + s.random() * 0.35), i * GOLD, 0.8, 0.5, 0.11, "#3c7a2e", -0.35);
    },
    move: { kind: "flow", label: "Correnteza", build: (s) => ripples(s, 2.6) },
  },
  {
    id: "corredeira", name: "Pedras da corredeira", at: [-11, -23], radius: 1.4, height: 0.7,
    build: (s) => {
      stream(s, 2.6, 1);
      for (let i = 0; i < 11; i += 1) s.rock(-1.1 + i * 0.22, 0.12, Math.sin(i * GOLD) * 0.45, 0.14 + s.random() * 0.14, i % 2 ? "#6e6a62" : "#8b8579");
      pebbles(s, 20, 2.6, 1.4);
    },
    move: { kind: "flow", label: "Correnteza", build: (s) => ripples(s, 2.4) },
  },
];
