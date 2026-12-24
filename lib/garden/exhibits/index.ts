import { BENCH, greenhouseGap, logDistance, trailDistance } from "@/lib/environment/landmarks";
import { lakeDistance, terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";
import { BEDS } from "@/lib/garden/beds";
import { CORNER_EXHIBITS } from "@/lib/garden/exhibits/corners";
import { FOREST_EXHIBITS } from "@/lib/garden/exhibits/forest";
import { GREENHOUSE_EXHIBITS } from "@/lib/garden/exhibits/greenhouse";
import type { ExhibitDef } from "@/lib/garden/exhibits/kit";
import { MEADOW_EXHIBITS } from "@/lib/garden/exhibits/meadow";
import { TREE_EXHIBITS } from "@/lib/garden/exhibits/trees";
import { WATER_EXHIBITS } from "@/lib/garden/exhibits/water";

/** Junta as zonas e acha para cada item o ponto livre mais perto do lugar desejado. */

export type Zone = "estufa" | "canteiros" | "mata" | "arvores" | "agua" | "cantos";
export type Exhibit = ExhibitDef & { zone: Zone; x: number; z: number };

function place(): Exhibit[] {
  const placed: Exhibit[] = GREENHOUSE_EXHIBITS.map((item) => ({ ...item, zone: "estufa" as const, x: item.at[0], z: item.at[1] }));
  const free = (x: number, z: number, radius: number) =>
    Math.hypot(x, z) < 25.5 &&
    Math.hypot(x, z) > 4 + radius &&
    Math.hypot(x, z - 9) > 2 + radius &&
    Math.hypot(x - BENCH.x, z - BENCH.z) > 1.2 + radius &&
    logDistance(x, z) > 0.6 + radius &&
    greenhouseGap(x, z) > 0.4 + radius &&
    trailDistance(x, z) > radius * 0.8 + 0.3 &&
    (terrainHeight(x, z) > WATER_LEVEL + 0.45 || lakeDistance(x, z) > 1.7) &&
    [...BEDS, ...placed].every((other) => Math.hypot(other.x - x, other.z - z) > radius + other.radius + 0.2);

  const zones: [Zone, ExhibitDef[]][] = [
    ["arvores", TREE_EXHIBITS],
    ["cantos", CORNER_EXHIBITS],
    ["agua", WATER_EXHIBITS],
    ["mata", FOREST_EXHIBITS],
    ["canteiros", MEADOW_EXHIBITS],
  ];
  for (const [zone, items] of zones) {
    for (const item of items) {
      // espiral a partir do lugar desejado
      for (let i = 0; i < 3000; i += 1) {
        const r = 0.25 * Math.sqrt(i);
        const x = item.at[0] + Math.cos(i * 2.39996) * r;
        const z = item.at[1] + Math.sin(i * 2.39996) * r;
        if (!free(x, z, item.radius)) continue;
        placed.push({ ...item, zone, x, z });
        break;
      }
    }
  }
  return placed;
}

export const EXHIBITS: readonly Exhibit[] = place();

/** dentro da pegada de um item nao nasce capim nem flor do campo */
export function exhibitAt(x: number, z: number) {
  return EXHIBITS.some((item) => item.zone !== "estufa" && Math.hypot(x - item.x, z - item.z) < item.radius);
}
