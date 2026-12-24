import { GREENHOUSE } from "@/lib/environment/landmarks";
import type { Bed } from "@/lib/garden/beds";

/** O que mora dentro da estufa: seis canteiros elevados, fonte, viveiro e bancada. */

/** altura da terra dos canteiros acima do piso */
export const PLANTER_HEIGHT = 0.45;
/** meia largura e meia profundidade de cada canteiro */
export const PLANTER = { halfX: 0.85, halfZ: 0.65 };

const { x: cx, z: cz } = GREENHOUSE;

export const GREENHOUSE_BEDS: readonly (Bed & { name: string })[] = [
  { id: "asclepia", name: "Asclépia", x: cx + 3.1, z: cz - 2.6, radius: 0.62, species: "milkweed", lift: PLANTER_HEIGHT },
  { id: "lantana", name: "Lantana", x: cx + 0.6, z: cz - 2.6, radius: 0.62, species: "lantana", lift: PLANTER_HEIGHT },
  { id: "pentas", name: "Pentas", x: cx - 1.9, z: cz - 2.6, radius: 0.62, species: "pentas", lift: PLANTER_HEIGHT },
  { id: "heliconia", name: "Helicônia", x: cx + 3.1, z: cz + 2.6, radius: 0.62, species: "heliconia", lift: PLANTER_HEIGHT },
  { id: "verbena", name: "Verbena", x: cx + 0.6, z: cz + 2.6, radius: 0.62, species: "verbena", lift: PLANTER_HEIGHT },
  { id: "maracuja", name: "Maracujá", x: cx - 1.9, z: cz + 2.6, radius: 0.62, species: "passion", lift: PLANTER_HEIGHT },
];

export const FOUNTAIN = { x: cx - 4, z: cz, radius: 0.7 };
export const NURSERY = { x: cx - 4.1, z: cz - 2.7, radius: 0.65 };
export const LAB = { x: cx - 4.1, z: cz + 2.7, radius: 0.65 };

/** quem caminha nao atravessa canteiro, fonte nem bancada */
export function blockedByFurniture(x: number, z: number) {
  return (
    GREENHOUSE_BEDS.some((bed) => Math.abs(x - bed.x) < PLANTER.halfX + 0.15 && Math.abs(z - bed.z) < PLANTER.halfZ + 0.15) ||
    [FOUNTAIN, NURSERY, LAB].some((thing) => Math.hypot(x - thing.x, z - thing.z) < thing.radius + 0.15)
  );
}
