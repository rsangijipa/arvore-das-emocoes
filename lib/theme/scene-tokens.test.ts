import { expect, test } from "vitest";

import { SCENE_QUALITY_CONFIGS, trimForPhone } from "@/lib/theme/scene-tokens";

test("no telefone o medio desenha menos, com a mesma copa", () => {
  const base = SCENE_QUALITY_CONFIGS.medium;
  const phone = trimForPhone(base);
  expect(phone.mobileDpr).toBe(1.5);
  expect(phone.shadowMapSize).toBe(1024);
  expect(phone.water.interval).toBe(3);
  expect(phone.grass.tufts).toBeLessThan(base.grass.tufts);
  expect(phone.sprigCount).toBe(base.sprigCount);
  expect(phone.leafDensity).toBe(base.leafDensity);
});

test("o ajuste nunca pesa mais que o perfil leve ja pedia", () => {
  const base = SCENE_QUALITY_CONFIGS.safe;
  const phone = trimForPhone(base);
  expect(phone.mobileDpr).toBe(base.mobileDpr);
  expect(phone.shadowInterval).toBe(0);
  expect(phone.water).toEqual(base.water);
});
