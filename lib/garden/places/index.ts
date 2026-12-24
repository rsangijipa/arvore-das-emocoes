import { FOREST } from "@/lib/garden/places/forest";
import { GARDEN } from "@/lib/garden/places/garden";
import { INDOORS } from "@/lib/garden/places/indoors";
import type { Place } from "@/lib/garden/places/kit";
import { RELAX } from "@/lib/garden/places/pavilion";
import { PLANTERS } from "@/lib/garden/places/planters";
import { STREAMSIDE } from "@/lib/garden/places/stream";

export type { Place } from "@/lib/garden/places/kit";

export const PLACES: readonly Place[] = [...GARDEN, ...FOREST, ...STREAMSIDE, ...RELAX, ...INDOORS];

const BOXES = Object.values(PLANTERS);
const SOLIDS = PLACES.filter((item) => item.solid !== undefined);

/** ha um objeto ocupando este ponto do chao? */
export function placeAt(x: number, z: number) {
  if (BOXES.some((box) => Math.abs(x - box.x) < box.halfX + 0.1 && Math.abs(z - box.z) < box.halfZ + 0.1)) return true;
  return SOLIDS.some(({ x: px, z: pz, solid }) =>
    typeof solid === "number" ? Math.hypot(x - px, z - pz) < solid : Math.abs(x - px) < solid![0] && Math.abs(z - pz) < solid![1],
  );
}
