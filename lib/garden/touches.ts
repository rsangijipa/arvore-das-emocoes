import * as THREE from "three";

import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";

/** Toques na agua: cada um vira um anel no shader do lago. */

export const TOUCH_SLOTS = 4;

export function createTouches() {
  /** (x, z, instante, ligado) */
  const slots = Array.from({ length: TOUCH_SLOTS }, () => new THREE.Vector4(0, 0, 0, 0));
  let next = 0;
  return {
    slots,
    /** false se o ponto e terra: o disco do lago avanca por baixo da margem */
    add(x: number, z: number, time: number) {
      if (terrainHeight(x, z) >= WATER_LEVEL) return false;
      slots[next].set(x, z, time, 1);
      next = (next + 1) % TOUCH_SLOTS;
      return true;
    },
  };
}
