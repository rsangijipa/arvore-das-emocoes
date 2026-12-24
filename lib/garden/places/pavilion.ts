import { PAVILION } from "@/lib/environment/landmarks";
import { clump, type Place } from "@/lib/garden/places/kit";

const { x, z, floor: y } = PAVILION;

/** Pavilhao das atividades calmas: sala de estar ao fundo, mesas de trabalho na entrada. */
export const RELAX: readonly Place[] = [
  { id: "sala-relax", name: "Sala de estar", model: "sala-relax", x: x + 2.5, z, y, scale: 1, height: 1.9, radius: 2.2, detail: 5, solid: [1.9, 2.6], yaw: -Math.PI / 2, far: 60, scenes: [["56-soap-bubble-lab-experiencia-3d", "Bolhas de sabão"], ["atelie-das-luzes", "Ateliê das luzes"]] },
  { id: "suculentas-mesa", name: "Jardim de suculentas", model: "suculentas-mesa", x: x - 3, z: z - 2.6, y, scale: 0.085, height: 1.3, radius: 1, solid: [1, 0.7], scenes: [["58-jardim-de-suculentas", "Montar o jardim de suculentas"]] },
  { id: "aquarela", name: "Ateliê de aquarela", model: "aquarela", x: x - 3, z: z + 2.7, y: y + 0.76, scale: 0.15, height: 0.25, radius: 0.7, solid: [0.95, 0.5], yaw: Math.PI, scenes: [["37-atelie-de-aquarela", "Pintar em aquarela"]] },
  { id: "bandeja-natural", name: "Arte com materiais naturais", model: "bandeja-natural", x: x - 0.7, z: z + 2.7, y: y + 0.76, scale: 0.075, height: 0.2, radius: 0.5, solid: [0.55, 0.5], scenes: [["44-arte-dos-materiais-naturais", "Criar com materiais naturais"], ["21-herbario-vivo-folha-dourada", "Herbário vivo"]] },
  ...clump({ id: "poinsettia", name: "Bico-de-papagaio", model: "poinsettia", scale: 0.24, height: 0.9, radius: 0.45, solid: 0.4, sway: 0.3, scenes: [["05-bico-de-papagaio-poinsettia", "Bico-de-papagaio"]] }, [[x - 5.6, z - 3, 0], [x - 5.6, z + 2.6, 2]]),
];
