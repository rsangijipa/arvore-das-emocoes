import { expect, test } from "vitest";

import { greenhouseGap, trailDistance } from "@/lib/environment/landmarks";
import { isDry } from "@/lib/environment/scatter";
import { terrainHeight } from "@/lib/environment/terrain";
import { BEDS } from "@/lib/garden/beds";
import { EXHIBITS } from "@/lib/garden/exhibits";
import { buildGeometry } from "@/lib/garden/exhibits/kit";
import { lodLevel } from "@/lib/garden/lod";

test("longe some, perto detalha, com folga para nao piscar", () => {
  expect(lodLevel(0, 60, 36)).toBe(0);
  expect(lodLevel(0, 30, 36)).toBe(1);
  expect(lodLevel(1, 5, 36)).toBe(2);
  expect(lodLevel(2, 8, 36)).toBe(2);
  expect(lodLevel(2, 10, 36)).toBe(1);
  expect(lodLevel(1, 38, 36)).toBe(1);
  expect(lodLevel(1, 41, 36)).toBe(0);
});

test("39 itens, cada um num lugar valido e sem encavalar", () => {
  expect(EXHIBITS).toHaveLength(39);
  expect(new Set(EXHIBITS.map((item) => item.id)).size).toBe(39);
  for (const item of EXHIBITS) {
    if (item.zone === "estufa") {
      expect(greenhouseGap(item.x, item.z)).toBe(0);
      continue;
    }
    expect(Math.hypot(item.x, item.z), item.id).toBeLessThan(26);
    expect(trailDistance(item.x, item.z), item.id).toBeGreaterThan(item.radius * 0.8);
    expect(isDry({ x: item.x, z: item.z, y: terrainHeight(item.x, item.z), r: 0 }), item.id).toBe(true);
    for (const other of [...EXHIBITS, ...BEDS]) {
      if (other.id === item.id) continue;
      expect(Math.hypot(other.x - item.x, other.z - item.z), `${item.id} x ${other.id}`).toBeGreaterThan(item.radius + other.radius);
    }
  }
});

test("todo molde tem vertices finitos e a versao de longe e mais leve", () => {
  for (const item of EXHIBITS) {
    const count = [false, true].map((high) => {
      const geometry = buildGeometry(item.build, 7, high);
      const array = geometry.getAttribute("position").array;
      expect(array.length, item.id).toBeGreaterThan(0);
      expect(array.every(Number.isFinite), item.id).toBe(true);
      return geometry.getAttribute("position").count;
    });
    expect(count[0], item.id).toBeLessThan(count[1]);
  }
});
