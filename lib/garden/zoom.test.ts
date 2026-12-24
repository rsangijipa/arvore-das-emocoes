import { expect, test } from "vitest";

import { BEDS } from "@/lib/garden/beds";
import { createGardenFlower } from "@/lib/garden/flowerGeometry";
import { specimenById } from "@/lib/garden/specimens";
import { WALK_SPEED } from "@/lib/garden/walk";
import { MAX_FOV, MIN_FOV, zoomFov } from "@/lib/garden/walker";

test("caminhada rapida", () => {
  expect(WALK_SPEED).toBeGreaterThanOrEqual(3.6);
});

test("rolar para cima aproxima, para baixo afasta, sempre nos limites", () => {
  expect(zoomFov(60, -100)).toBeLessThan(60);
  expect(zoomFov(60, 100)).toBeGreaterThan(60);
  expect(zoomFov(60, -100000)).toBe(MIN_FOV);
  expect(zoomFov(60, 100000)).toBe(MAX_FOV);
});

test("as plantas novas tem canteiro, lupa e molde", () => {
  for (const id of ["flor-rosa", "espinhosas", "primavera-1", "primavera-2", "hibiscos-estufa", "roseiras-estufa"]) {
    const bed = BEDS.find((item) => item.id === id)!;
    expect(specimenById(id)?.actions.length).toBeGreaterThan(0);
    expect(createGardenFlower(bed.species, 1, "low").getAttribute("position").count).toBeGreaterThan(50);
  }
});
