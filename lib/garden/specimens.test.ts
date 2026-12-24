import { existsSync } from "node:fs";

import { expect, test } from "vitest";

import { trailDistance } from "@/lib/environment/landmarks";
import { isDry } from "@/lib/environment/scatter";
import { terrainHeight } from "@/lib/environment/terrain";
import { bedAt, BEDS } from "@/lib/garden/beds";
import { createCordyline } from "@/lib/garden/cordyline";
import { createGardenFlower } from "@/lib/garden/flowerGeometry";
import { flowerPoints, growth } from "@/lib/garden/effects";
import { useFocus } from "@/lib/garden/focus";
import { ACTION_LABELS, detailLevel, nearestSpecimen, SPECIMENS, specimenById, viewPose } from "@/lib/garden/specimens";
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
  const { open, run, close } = useFocus.getState();
  open("cordyline");
  run("rain");
  expect(useFocus.getState().on.rain).toBe(true);
  close();
  expect(useFocus.getState()).toMatchObject({ focus: null, on: {} });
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
    for (let x = -48; x <= 48 && !reached; x += 0.5)
      for (let z = -48; z <= 48 && !reached; z += 0.5)
        reached = canStand(x, z) && nearestSpecimen(x, z)?.id === specimen.id;
    expect(reached, specimen.id).toBe(true);
  }
});

test("cada planta traz os botoes da propria cena", () => {
  const labels = (id: string) => specimenById(id)!.actions.map((action) => ACTION_LABELS[action]);
  expect(labels("rosas")).toEqual(["Brisa", "Orvalho", "Pólen", "Florescer"]);
  expect(labels("hibiscos")).toEqual(["Brisa", "Polinização", "Pólen", "Florescer"]);
  expect(labels("orquideas")).toEqual(["Borrifar", "Secar", "Florescer"]);
  expect(labels("cosmos")).toEqual(["Brisa", "Orvalho", "Pólen"]);
  expect(labels("suculentas")).toEqual(["Borrifar", "Secar"]);
  expect(labels("vitorias")).toEqual(["Tocar a água", "Chuva"]);
});

test("borrifar deixa gotas e secar tira", () => {
  const { open, run, close } = useFocus.getState();
  open("suculentas");
  run("mist");
  expect(useFocus.getState().on.dew).toBe(true);
  expect(useFocus.getState().pulses.mist).toBeGreaterThan(0);
  run("dry");
  expect(useFocus.getState().on.dew).toBe(false);
  close();
});

test("as gotas caem sobre as plantas do canteiro", () => {
  for (const bed of BEDS) {
    const points = flowerPoints(bed, 65, 7, 120);
    expect(points).toHaveLength(120);
    for (const p of points) {
      expect(Math.hypot(p.x - bed.x, p.z - bed.z)).toBeLessThan(bed.radius + 0.75);
      expect(p.y).toBeGreaterThan(terrainHeight(p.x, p.z) - 0.02);
    }
  }
});

test("florescer comeca em botao e termina inteiro", () => {
  expect(growth(0)).toBeCloseTo(0.25);
  expect(growth(2)).toBeGreaterThan(growth(1));
  expect(growth(9)).toBe(1);
});

test("a casa abre a cena de meditacao, e voltar mantem a lupa", () => {
  const house = specimenById("casa")!;
  expect(house.scenes?.[0][0]).toBe("04-santuario-zen");
  const { open, enter, leave } = useFocus.getState();
  open("casa");
  enter(house.scenes![0][0]);
  expect(useFocus.getState().portal).toBe("04-santuario-zen");
  leave();
  expect(useFocus.getState()).toMatchObject({ portal: null, focus: "casa" });
});

test("toda cena que uma lupa abre esta no pacote", () => {
  for (const { id, scenes } of SPECIMENS)
    for (const [scene] of scenes ?? []) expect(existsSync(`public/cenas/7/${scene}/index.html`), `${id}: ${scene}`).toBe(true);
});
