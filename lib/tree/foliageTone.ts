import * as THREE from "three";

import type { LeafNode } from "@/lib/tree/generateTree";

/** do interior sombreado a borda ensolarada da copa */
const TONES = ["#38562A", "#446830", "#517A35", "#618C3A", "#739E42", "#88AE4C"].map(
  (tone) => new THREE.Color(tone),
);
const TURNING = new THREE.Color("#B9963F");

export function sprigTone(leaf: LeafNode, target: THREE.Color) {
  const seed = (salt: number) => (leaf.phase * salt) % 1;
  const tone = THREE.MathUtils.clamp(leaf.exposure * 0.8 + 0.08 + (seed(7.13) - 0.5) * 0.4, 0, 1);
  const scaled = tone * (TONES.length - 1);
  const lower = Math.floor(scaled);
  target.copy(TONES[lower]).lerp(TONES[Math.min(TONES.length - 1, lower + 1)], scaled - lower);
  // um ou outro raminho amarela na borda ensolarada
  if (leaf.exposure > 0.7 && seed(3.7) < 0.05) target.lerp(TURNING, 0.35 + seed(5.1) * 0.3);
  return target.offsetHSL((seed(12.9) - 0.5) * 0.035, (seed(5.3) - 0.5) * 0.1, (seed(8.7) - 0.5) * 0.045);
}
