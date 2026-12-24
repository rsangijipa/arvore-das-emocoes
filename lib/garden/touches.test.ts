import { expect, test } from "vitest";

import { LAKE_CENTER } from "@/lib/environment/terrain";
import { createTouches, TOUCH_SLOTS } from "@/lib/garden/touches";

const { x, y: z } = LAKE_CENTER;

test("toque na agua guarda lugar e instante", () => {
  const touches = createTouches();
  expect(touches.add(x, z, 12)).toBe(true);
  expect(touches.slots[0].toArray()).toEqual([x, z, 12, 1]);
});

test("toque em terra nao conta", () => {
  const touches = createTouches();
  expect(touches.add(0, 0, 12)).toBe(false);
  expect(touches.slots.every((slot) => slot.w === 0)).toBe(true);
});

test("o mais antigo da lugar ao novo", () => {
  const touches = createTouches();
  for (let i = 0; i <= TOUCH_SLOTS; i += 1) touches.add(x, z, i);
  expect(touches.slots[0].z).toBe(TOUCH_SLOTS);
  expect(touches.slots[1].z).toBe(1);
});
