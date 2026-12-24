import { GREENHOUSE, HOUSE } from "@/lib/environment/landmarks";
import type { Place } from "@/lib/garden/places/kit";

/** mesas de madeira junto das paredes da estufa */
export const BENCHES = [
  { x: GREENHOUSE.x + 4.2, z: GREENHOUSE.z - 3.2 },
  { x: GREENHOUSE.x + 4.2, z: GREENHOUSE.z + 3.2 },
] as const;
export const BENCH_TOP = 0.78;

export const INDOORS: readonly Place[] = [
  { id: "germinacao", name: "Germinação do feijão", model: "germinacao", ...BENCHES[0], y: GREENHOUSE.floor + BENCH_TOP, scale: 0.032, height: 0.5, radius: 0.4, solid: [0.5, 0.4], yaw: -Math.PI / 2, far: 20, scenes: [["55-germinacao-em-corte-phaseolus-vulgaris", "Germinação em corte"]] },
  { id: "physarum", name: "Rede de physarum", model: "physarum", ...BENCHES[1], y: GREENHOUSE.floor + BENCH_TOP, scale: 0.3, height: 0.06, radius: 0.4, solid: [0.5, 0.4], far: 20, scenes: [["57-rede-de-physarum", "Rede de physarum"], ["50-anatomia-de-um-maracuja", "Anatomia de um maracujá"]] },
  // interior da casa: as duas faces abertas da sala original olham para a porta e o oeste
  { id: "sala-zen", name: "Sala de meditação", model: "sala-zen", x: HOUSE.x, z: HOUSE.z, y: HOUSE.floor, scale: 0.55, height: 3.4, radius: 4, detail: 8, yaw: Math.PI, far: 34, copy: true },
  ...([[-4.1, 0], [4.1, 2]] as const).map(
    ([dx, yaw], i): Place => ({ id: i ? "primavera-casa-2" : "primavera-casa", name: "Primavera (buganvília)", model: "bougainvillea", x: HOUSE.x + dx, z: HOUSE.z - HOUSE.halfZ - 1.2, yaw, scale: 0.65, height: 2.3, radius: 0.9, solid: 0.7, sway: 0.4, copy: i > 0, scenes: [["11-bougainvillea", "Buganvília"]] }),
  ),
];
