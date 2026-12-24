import { expect, test } from "vitest";

import { trailDistance } from "@/lib/environment/landmarks";
import { isDry } from "@/lib/environment/scatter";
import { terrainHeight } from "@/lib/environment/terrain";
import { bedAt, BEDS } from "@/lib/garden/beds";
import { createCordyline } from "@/lib/garden/cordyline";
import { createGardenFlower } from "@/lib/garden/flowerGeometry";
import { useFocus } from "@/lib/garden/focus";
import { detailLevel, nearestSpecimen, SPECIMENS, specimenById, viewPose } from "@/lib/garden/specimens";
import { canStand, CLEARING_RADIUS } from "@/lib/garden/walk";

test("todo canteiro e a cordyline tem lupa", () => {
  for (const bed of BEDS) expect(specimenById(bed.id)).toBeDefined();
  expect(specimenById("cordyline")?.actions).toEqual(["rain", "tap"]);
  expect(specimenById("vitorias")).toBeDefined();
});

test("cordyline fica em terra, fora da trilha e dos canteiros", () => {
  const { x, z } = specimenById("cordyline")!;
  expect(Math.hypot(x, z)).toBeLessThan(CLEARING_RADIUS);
  expect(trailDistance(x, z)).toBeGreaterThan(1);
  expect(bedAt(x, z)).toBeNull();
  expect(isDry({ x, z, y: terrainHeight(x, z), r: Math.hypot(x, z) })).toBe(true);
});

test("a lupa so aparece perto", () => {
  const plant = specimenById("cordyline")!;
  expect(nearestSpecimen(plant.x + 1.5, plant.z)?.id).toBe("cordyline");
  expect(nearestSpecimen(0, 20)).toBeNull();
});

test("alta qualidade entra a 7 m e so sai depois de 8,5 m", () => {
  expect(detailLevel(false, 7.5)).toBe(false);
  expect(detailLevel(false, 6.9)).toBe(true);
  expect(detailLevel(true, 8)).toBe(true);
  expect(detailLevel(true, 8.6)).toBe(false);
});

test("cada vista olha para a planta, acima do chao", () => {
  for (const specimen of SPECIMENS) {
    for (const view of ["front", "side", "close", "top"] as const) {
      const { position, target } = viewPose(specimen, view, { x: specimen.x, z: specimen.z + 3 });
      expect(position[1]).toBeGreaterThan(terrainHeight(position[0], position[2]) + 0.1);
      expect(Math.hypot(target[0] - specimen.x, target[2] - specimen.z)).toBeLessThan(0.8);
      expect(Math.hypot(position[0] - target[0], position[1] - target[1], position[2] - target[2])).toBeGreaterThan(0.4);
    }
  }
});

test("fechar a lupa desliga chuva e vento", () => {
  const { open, toggle, close } = useFocus.getState();
  open("cordyline");
  toggle("rain");
  expect(useFocus.getState().rain).toBe(true);
  close();
  expect(useFocus.getState()).toMatchObject({ focus: null, rain: false, breeze: false });
});

test("cordyline de longe e bem mais leve que de perto, sem gotas", () => {
  const low = createCordyline("low");
  const high = createCordyline("high");
  expect(low.geometry.attributes.position.count).toBeLessThan(high.geometry.attributes.position.count / 4);
  expect(low.drops).toHaveLength(0);
  expect(high.drops.length).toBeGreaterThan(80);
  high.geometry.computeBoundingBox();
  const { min, max } = high.geometry.boundingBox!;
  expect(max.y - min.y).toBeGreaterThan(1);
  expect(max.y - min.y).toBeLessThan(2);
});

test("flor de canteiro tem versao leve", () => {
  for (const species of ["orchid", "rose", "hibiscus", "cosmos", "succulent"] as const) {
    const low = createGardenFlower(species, 3, "low").attributes.position.count;
    expect(low).toBeLessThan(createGardenFlower(species, 3, "high").attributes.position.count * 0.6);
  }
});

test("cada lupa pode ser alcancada a pe", () => {
  for (const specimen of SPECIMENS) {
    let reached = false;
    for (let x = -26; x <= 26 && !reached; x += 0.5)
      for (let z = -26; z <= 26 && !reached; z += 0.5)
        reached = canStand(x, z) && nearestSpecimen(x, z)?.id === specimen.id;
    expect(reached, specimen.id).toBe(true);
  }
});
