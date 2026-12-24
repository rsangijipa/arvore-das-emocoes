import { expect, test } from "vitest";

import { pierPoint } from "@/lib/environment/shoreGeometry";
import { PIER } from "@/lib/environment/landmarks";
import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";
import { createVictoriaPad, scatterVictorias } from "@/lib/garden/victoria";

const pads = scatterVictorias(9, 7).map((pad) => ({ ...pad }));

test("cabem as folhas pedidas, todas sobre a agua", () => {
  expect(pads).toHaveLength(9);
  for (const { x, z, radius } of pads) {
    expect(radius).toBeGreaterThanOrEqual(0.4);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      expect(terrainHeight(x + Math.cos(a) * radius, z + Math.sin(a) * radius)).toBeLessThan(WATER_LEVEL);
    }
  }
});

test("nao se sobrepoem nem atravessam o pier", () => {
  for (const a of pads) {
    for (const b of pads) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.radius + b.radius);
    for (let s = 0; s <= PIER.length; s += 0.25) {
      const p = pierPoint(s, 0, 0);
      expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeGreaterThan(a.radius + PIER.width / 2);
    }
  }
});

test("mesma semente, mesmo lago", () => {
  expect(scatterVictorias(9, 7)).toEqual(scatterVictorias(9, 7));
});

test("a folha tem a borda levantada", () => {
  const geometry = createVictoriaPad();
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  expect(max.x - min.x).toBeGreaterThan(1.9);
  expect(max.y).toBeGreaterThan(0.08);
});
