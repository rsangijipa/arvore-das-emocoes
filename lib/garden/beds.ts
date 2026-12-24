import * as THREE from "three";

import type { PlantInstances } from "@/lib/environment/scatter";
import { createRandom } from "@/lib/environment/random";
import { terrainHeight } from "@/lib/environment/terrain";

/**
 * Canteiros do jardim: fonte unica de onde cada especie mora. O capim e as flores
 * do campo consultam `bedAt` para nao nascer dentro deles.
 */

export type GardenSpecies =
  | "orchid" | "rose" | "hibiscus" | "cosmos" | "succulent"
  | "pinkbloom" | "spiny" | "bougainvillea"
  | "milkweed" | "lantana" | "pentas" | "heliconia" | "verbena" | "passion";
export type Bed = { id: string; x: number; z: number; radius: number; species: GardenSpecies; lift?: number };

export const BEDS: readonly Bed[] = [
  { id: "rosas", x: -2, z: -11, radius: 1.4, species: "rose" },
  { id: "hibiscos", x: 1, z: -13.5, radius: 1.4, species: "hibiscus" },
  { id: "orquideas", x: -4, z: -14.5, radius: 1.4, species: "orchid" },
  { id: "cosmos", x: -7, z: -10.5, radius: 1.5, species: "cosmos" },
  { id: "suculentas", x: -3.2, z: -7.2, radius: 1.1, species: "succulent" },
  { id: "flor-rosa", x: 2.8, z: -9, radius: 0.8, species: "pinkbloom" },
  { id: "espinhosas", x: -5.6, z: -6, radius: 0.8, species: "spiny" },
  // em volta da estufa: a primavera ladeia a porta, hibiscos e roseiras as paredes
  { id: "primavera-1", x: -11.1, z: -6.6, radius: 0.7, species: "bougainvillea" },
  { id: "primavera-2", x: -11.4, z: -1, radius: 0.55, species: "bougainvillea" },
  { id: "hibiscos-estufa", x: -16, z: 1.2, radius: 1.1, species: "hibiscus" },
  { id: "roseiras-estufa", x: -16, z: -9.2, radius: 1.1, species: "rose" },
];

export function bedAt(x: number, z: number): Bed | null {
  return BEDS.find((bed) => Math.hypot(x - bed.x, z - bed.z) <= bed.radius) ?? null;
}

const UP = new THREE.Vector3(0, 1, 0);

export function scatterBed(bed: Bed, count: number, seed: number): PlantInstances {
  const random = createRandom(seed ^ Math.imul(bed.x * 31 + bed.z * 17, 2654435761));
  const matrices: THREE.Matrix4[] = [];
  const traits: number[] = [];
  for (let i = 0; i < count; i += 1) {
    // espiral de Fibonacci com folga: o canteiro enche por igual, sem grade
    const radius = bed.radius * 0.94 * Math.sqrt((i + 0.5) / count);
    const angle = i * 2.39996 + random() * 0.6;
    const x = bed.x + Math.cos(angle) * radius;
    const z = bed.z + Math.sin(angle) * radius;
    // as da borda ficam mais baixas
    const scale = (0.8 + random() * 0.35) * (1.05 - 0.3 * (radius / bed.radius));
    matrices.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, terrainHeight(x, z) + (bed.lift ?? 0), z),
        new THREE.Quaternion().setFromAxisAngle(UP, random() * Math.PI * 2),
        new THREE.Vector3(scale, scale, scale),
      ),
    );
    traits.push(random(), random(), 0.12 + random() * 0.15);
  }
  return { matrices, traits: new Float32Array(traits) };
}
