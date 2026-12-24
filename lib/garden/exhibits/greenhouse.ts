import { GOLD, pedestal, type ExhibitDef } from "@/lib/garden/exhibits/kit";
import { GREENHOUSE } from "@/lib/environment/landmarks";

/** Bancadas da estufa: cenas 21, 44, 48, 55 e 57. */

const { x, z } = GREENHOUSE;
const small = { radius: 0.35, height: 0.75, far: 24 };

export const GREENHOUSE_EXHIBITS: ExhibitDef[] = [
  {
    ...small, id: "herbario", name: "Herbário da folha dourada", at: [x + 4.55, z - 3.2],
    build: (s) => {
      const y = pedestal(s);
      s.box(0, y + 0.02, 0, 0.36, 0.03, 0.5, "#efe6cc");
      s.blade(0, y + 0.05, -0.17, 0, 0.02, 0.34, 0.2, "#d9a82c", 0);
      for (let i = 0; i < s.n(9); i += 1) s.rod([0, y + 0.056, -0.13 + i * 0.03], [(i % 2 ? 0.07 : -0.07), y + 0.056, -0.09 + i * 0.03], 0.002, 0.001, "#8a5e14");
    },
  },
  {
    ...small, id: "materiais", name: "Materiais naturais", at: [x + 4.55, z - 1.9],
    build: (s) => {
      const y = pedestal(s);
      s.lathe([[0, 0], [0.09, 0], [0.13, 0.08], [0.12, 0.09], [0.085, 0.02]], 0, y, -0.14, "#a0623a");
      for (let i = 0; i < s.n(12); i += 1) s.rock(Math.cos(i * GOLD) * 0.06, y + 0.05, -0.14 + Math.sin(i * GOLD) * 0.06, 0.025, "#8b8579");
      for (let i = 0; i < s.n(9); i += 1) s.rod([-0.14 + i * 0.012, y + 0.015 + (i % 3) * 0.018, 0.06], [-0.1 + i * 0.012, y + 0.015 + (i % 3) * 0.018, 0.28], 0.01, 0.008, "#6a4a2c");
      s.ball(0.11, y + 0.05, 0.12, 0.05, 0.05, 0.05, "#cdbb8a");
    },
    move: { kind: "spin", label: "Girar amostras", build: (s) => { for (let i = 0; i < 5; i += 1) s.blade(0, 0.7, 0, i * 1.26, 0.2, 0.12, 0.05, "#b58a3c"); } },
  },
  {
    ...small, id: "orvalho", name: "Um mundo no orvalho", at: [x + 4.55, z + 1.9],
    build: (s) => {
      const y = pedestal(s);
      s.blade(0, y + 0.03, -0.24, 0, 0.08, 0.48, 0.3, "#3c7a2e", -0.04);
      for (let i = 0; i < s.n(40); i += 1) {
        const r = 0.006 + s.random() * 0.016;
        s.ball((s.random() - 0.5) * 0.18, y + 0.055 + r, (s.random() - 0.5) * 0.32, r, r * 0.8, r, "#d7f4ff");
      }
    },
    move: { kind: "pulse", label: "Gota viva", onlyOn: true, build: (s) => s.ball(0, 0.56, 0, 0.07, 0.065, 0.07, "#bfeaff") },
  },
  {
    ...small, id: "germinacao", name: "Germinação do feijão", at: [x + 4.55, z + 3.2],
    build: (s) => {
      const y = pedestal(s);
      for (let k = 0; k < 4; k += 1) {
        const at = -0.21 + k * 0.14;
        const h = 0.03 + k * 0.07;
        s.box(0, y + 0.05, at, 0.12, 0.1, 0.11, "#5a3d28");
        s.ball(0.02, y + 0.11, at, 0.028, 0.018, 0.022, "#c9a060");
        s.rod([0, y + 0.1, at], [0, y + 0.1 + h, at], 0.006, 0.004, "#8fbf55");
        if (k > 0) for (const turn of [0, Math.PI]) s.blade(0, y + 0.1 + h, at, turn + k, 0.35, 0.03 + k * 0.02, 0.02 + k * 0.012, "#5da03a");
      }
    },
    move: { kind: "bob", label: "Brotar", onlyOn: true, build: (s) => { s.rod([0, 0.5, 0.21], [0, 0.78, 0.21], 0.005, 0.003, "#8fbf55"); s.blade(0, 0.78, 0.21, 0, 0.5, 0.08, 0.05, "#7cc04a"); } },
  },
  {
    ...small, id: "physarum", name: "Rede de physarum", at: [x + 1.9, z - 3.5],
    build: (s) => {
      const y = pedestal(s);
      s.lathe([[0, 0], [0.2, 0], [0.2, 0.03], [0.19, 0.03], [0.19, 0.012], [0, 0.012]], 0, y, 0, "#d6ece8");
      for (let i = 0; i < s.n(14); i += 1) {
        let [px, pz] = [0, 0];
        for (let k = 0; k < 6; k += 1) {
          const a = i * GOLD + (s.random() - 0.5) * 1.6;
          const [qx, qz] = [px + Math.cos(a) * 0.03, pz + Math.sin(a) * 0.03];
          s.rod([px, y + 0.02, pz], [qx, y + 0.02, qz], 0.006 - k * 0.0008, 0.005 - k * 0.0008, "#e8c21c");
          [px, pz] = [qx, qz];
        }
      }
    },
    move: { kind: "pulse", label: "Pulsar", build: (s) => s.ball(0, 0.47, 0, 0.035, 0.015, 0.035, "#ffd83a") },
  },
];
