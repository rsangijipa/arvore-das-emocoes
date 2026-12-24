import { expect, test } from "vitest";

import { trailDistance } from "@/lib/environment/landmarks";
import { isDry, scatterFlowers, scatterGrass } from "@/lib/environment/scatter";
import { terrainHeight } from "@/lib/environment/terrain";
import { bedAt, BEDS, scatterBed } from "@/lib/garden/beds";
import { createGardenFlower } from "@/lib/garden/flowerGeometry";
import { CLEARING_RADIUS } from "@/lib/garden/walk";

const rim = (bed: (typeof BEDS)[number]) =>
  Array.from({ length: 16 }, (_, i) => {
    const x = bed.x + Math.cos((i / 16) * Math.PI * 2) * bed.radius;
    const z = bed.z + Math.sin((i / 16) * Math.PI * 2) * bed.radius;
    return { x, z, y: terrainHeight(x, z), r: Math.hypot(x, z) };
  });

test("os canteiros cabem na clareira, secos e fora da trilha", () => {
  expect([...new Set(BEDS.map((bed) => bed.species))].sort()).toEqual(["bougainvillea", "cosmos", "hibiscus", "orchid", "pinkbloom", "rose", "spiny", "succulent"]);
  for (const bed of BEDS) {
    expect(trailDistance(bed.x, bed.z)).toBeGreaterThan(bed.radius);
    for (const spot of rim(bed)) {
      expect(spot.r).toBeLessThan(CLEARING_RADIUS);
      expect(isDry(spot)).toBe(true);
    }
  }
});

test("canteiros nao se sobrepoem", () => {
  for (const a of BEDS)
    for (const b of BEDS)
      if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius);
});

test("planta a quantidade pedida dentro do canteiro, sempre igual", () => {
  for (const bed of BEDS) {
    const first = scatterBed(bed, 65, 7);
    expect(first.matrices).toHaveLength(65);
    expect(first.traits).toHaveLength(65 * 3);
    for (const matrix of first.matrices) expect(bedAt(matrix.elements[12], matrix.elements[14])).toBe(bed);
    expect(scatterBed(bed, 65, 7).matrices[10].elements).toEqual(first.matrices[10].elements);
  }
});

test("capim e flores do campo nao nascem nos canteiros", () => {
  const field = [scatterGrass(15000, 24, 7), ...scatterFlowers(420, 17, 5, 7)];
  const inside = field.flatMap((plants) => plants.matrices).filter((m) => bedAt(m.elements[12], m.elements[14]));
  expect(inside).toHaveLength(0);
});

test("cada flor tem altura de planta de jardim", () => {
  for (const species of ["orchid", "rose", "hibiscus", "cosmos"] as const) {
    const geometry = createGardenFlower(species, 3);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(max.y - min.y).toBeGreaterThan(0.2);
    expect(max.y - min.y).toBeLessThan(1.6);
  }
});

test("suculentas sao rasteiras", () => {
  const geometry = createGardenFlower("succulent", 3);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  expect(max.y - min.y).toBeGreaterThan(0.04);
  expect(max.y - min.y).toBeLessThan(0.25);
  expect(geometry.attributes.position.count).toBeGreaterThan(200);
});
