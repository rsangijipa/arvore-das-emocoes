import { existsSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "vitest";

import { BOARDWALK, HOUSE, PAVILION, STREAM, streamDistance } from "@/lib/environment/landmarks";
import { forestDensity, streamLevel, terrainHeight } from "@/lib/environment/terrain";
import { PLACES, placeAt } from "@/lib/garden/places";
import { lodLevel } from "@/lib/garden/lod";
import { canStand, floorHeight, stepWalk } from "@/lib/garden/walk";

const file = (...parts: string[]) => existsSync(join(process.cwd(), "public", ...parts));

/** anda em linha reta de ponto em ponto e diz se chegou */
function reaches(points: [number, number][]) {
  let pose = { x: points[0][0], z: points[0][1], yaw: 0, pitch: 0 };
  for (const [x, z] of points.slice(1)) {
    for (let i = 0; i < 2000 && Math.hypot(x - pose.x, z - pose.z) > 0.4; i += 1) {
      pose.yaw = Math.atan2(-(x - pose.x), -(z - pose.z));
      pose = stepWalk(pose, { forward: 1, strafe: 0, run: false }, 0.05);
    }
    if (Math.hypot(x - pose.x, z - pose.z) > 0.6) return `parou em ${pose.x.toFixed(1)}, ${pose.z.toFixed(1)}`;
  }
  return "chegou";
}

test("todo modelo e toda cena original existem no pacote", () => {
  for (const item of PLACES) {
    expect(file("modelos", `${item.model}.glb`), item.model).toBe(true);
    expect(file("modelos", `${item.model}-leve.glb`), item.model).toBe(true);
    for (const [scene] of item.scenes ?? []) expect(file("cenas", "7", scene, "index.html"), scene).toBe(true);
  }
  const ids = PLACES.map((item) => item.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test("a passarela e a ponte cruzam agua, e nao grama", () => {
  expect(streamDistance(BOARDWALK.x, BOARDWALK.z)).toBeLessThan(0.6);
  const bridge = PLACES.find((item) => item.id === "ponte-bambu")!;
  expect(streamDistance(bridge.x, bridge.z)).toBeLessThan(0.6);
  for (const [x, z] of [STREAM[2], STREAM[4]]) expect(terrainHeight(x, z)).toBeLessThan(streamLevel(x, z) - 0.15);
});

test("pedras empilhadas ficam na beira do riacho", () => {
  const stones = PLACES.find((item) => item.id === "pedras-empilhadas")!;
  expect(streamDistance(stones.x, stones.z)).toBeLessThan(3);
});

test("da para andar ate a casa, o pavilhao e dar a volta pela mata", () => {
  expect(reaches([[2.4, 9], [2.4, 14], [3.4, 22], [1, 31], [2.4, HOUSE.z - HOUSE.halfZ - 1.2]])).toBe("chegou");
  expect(reaches([[2.4, 9], [2.4, 12.6], [9, 14.5], [17, 14], [25, 12.5], [PAVILION.x - 1, 11.4]])).toBe("chegou");
  expect(
    reaches([[-5.5, 2.7], [-10, 6.6], [-17, 8.6], [-25, 8], [-31.5, 3], [-34, -5], [-33, -12], [-32.5, -16.2], [-32.5, -27.6], [-28, -33.5], [-21, -36], [-17.5, -34], [-13.2, -28], [-9, -22.5], [-2, -19.6]]),
  ).toBe("chegou");
});

test("sobre a madeira os pes ficam acima da agua", () => {
  expect(floorHeight(BOARDWALK.x, BOARDWALK.z)).toBeGreaterThan(streamLevel(BOARDWALK.x, BOARDWALK.z) + 0.2);
  expect(canStand(-25, -24)).toBe(false);
});

test("a floresta de fundo abre espaco para os lugares novos", () => {
  for (const [x, z] of [[HOUSE.x, HOUSE.z], [PAVILION.x, PAVILION.z], [-32.5, -22], [-31.5, 3]]) expect(forestDensity(x, z)).toBe(0);
});

test("nada do que e solido fecha a trilha", () => {
  for (const [x, z] of [[-10, 6.6], [-17, 8.6], [-25, 8], [-34, -5], [9, 14.5], [25, 12.5], [1, 31]]) expect(placeAt(x, z), `${x},${z}`).toBe(false);
});

test("longe nao desenha, perto detalha, e a fronteira nao pisca", () => {
  expect(lodLevel(0, 61, 60)).toBe(0);
  expect(lodLevel(1, 62, 60)).toBe(1);
  expect(lodLevel(1, 6.9, 60)).toBe(2);
  expect(lodLevel(2, 8.5, 60)).toBe(2);
  expect(lodLevel(2, 9.5, 60)).toBe(1);
});
