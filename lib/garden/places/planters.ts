import type { Place } from "@/lib/garden/places/kit";

/** Canteiros de tabuas: rosas e flores de haste curta sobem ate a altura dos olhos. */
export type Planter = { x: number; z: number; halfX: number; halfZ: number; height: number };

export const PLANTERS = {
  roses: { x: 6.6, z: 17.9, halfX: 0.95, halfZ: 0.6, height: 0.55 },
  redRoses: { x: 9.1, z: 17.9, halfX: 0.95, halfZ: 0.6, height: 0.45 },
  cosmos: { x: 13.8, z: 10.6, halfX: 1.1, halfZ: 0.65, height: 0.25 },
  ixora: { x: 18, z: 17.4, halfX: 1.05, halfZ: 0.65, height: 0.25 },
  foliage: { x: -7.6, z: 11.2, halfX: 1, halfZ: 0.65, height: 0.3 },
  coleus: { x: -5, z: 11.2, halfX: 1, halfZ: 0.65, height: 0.35 },
  pink: { x: -2, z: 13.2, halfX: 0.95, halfZ: 0.6, height: 0.6 },
} satisfies Record<string, Planter>;

/** enche o canteiro em fileiras desencontradas; so o pe do meio leva a lupa */
export function plant(base: Omit<Place, "x" | "z" | "yaw" | "lift">, box: Planter, columns: number, rows: number): Place[] {
  const places: Place[] = [];
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1) {
      const i = places.length;
      // variacao fixa por posicao: o canteiro nasce igual toda vez
      const wobble = Math.sin(i * 12.9898 + box.x) * 0.5;
      const size = 1 + wobble * 0.3;
      const u = (column + 0.5 + (row % 2 ? 0.2 : -0.2) + wobble * 0.2) / columns;
      const v = (row + 0.5 + Math.sin(i * 7.1) * 0.12) / rows;
      places.push({
        ...base,
        id: `${base.id}-${i}`,
        x: box.x + (u * 2 - 1) * (box.halfX - 0.12),
        z: box.z + (v * 2 - 1) * (box.halfZ - 0.12),
        lift: box.height - 0.05,
        yaw: i * 2.39996,
        scale: base.scale * size,
        height: base.height * size,
        copy: true,
      });
    }
  const middle = places.reduce((best, item) => (Math.hypot(item.x - box.x, item.z - box.z) < Math.hypot(best.x - box.x, best.z - box.z) ? item : best));
  middle.id = base.id;
  middle.copy = false;
  // a lupa vale para o canteiro inteiro
  middle.radius = Math.min(box.halfX, box.halfZ) + 0.2;
  return places;
}
