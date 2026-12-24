import * as THREE from "three";

import { fbm2 } from "@/lib/environment/random";

/** Texturas calculadas pixel a pixel, sem arquivo nenhum. */

function paint(size: number, pixel: (u: number, v: number) => [number, number, number, number?], srgb = true) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a = 255] = pixel(x / size, y / size);
      data.set([r, g, b, a], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** lajotas de pedra em fiadas desencontradas, com rejunte e musgo */
export function createStoneTexture() {
  return paint(512, (u, v) => {
    const row = Math.floor(v * 6);
    const col = u * 4 + (row % 2) * 0.5;
    const edge = Math.min(Math.abs((col % 1) - 0.5), Math.abs(((v * 6) % 1) - 0.5) * 0.66);
    const grain = fbm2(u * 46, v * 46, 4, 3);
    const stone = fbm2(Math.floor(col) * 3.7 + 0.5, row * 5.1 + 0.5, 2, 9);
    const moss = Math.max(0, fbm2(u * 11, v * 11, 4, 21) - 0.56) * 3;
    const joint = edge + (grain - 0.5) * 0.05 > 0.3 ? 0.5 : 1;
    const tone = (112 + stone * 70 + (grain - 0.5) * 80) * joint;
    const green = Math.min(1, moss * (joint < 1 ? 1.6 : 0.7));
    return [tone * (1 - green) + 58 * green, tone * 0.97 * (1 - green) + 88 * green, tone * 0.9 * (1 - green) + 36 * green];
  });
}

/** terra com torroes e lascas de casca */
export function createSoilTexture() {
  return paint(256, (u, v) => {
    const clod = fbm2(u * 24, v * 24, 4, 5);
    const chip = fbm2(u * 61, v * 61, 2, 13) > 0.64 ? 46 : 0;
    return [30 + clod * 80 + chip, 20 + clod * 55 + chip * 0.7, 12 + clod * 34 + chip * 0.45];
  });
}

/** condensacao: mais densa embaixo, com gotas escorridas (usada como alphaMap) */
export function createMistTexture() {
  return paint(
    256,
    (u, v) => {
      const fog = fbm2(u * 9, v * 9, 4, 33);
      const drop = fbm2(u * 70, v * 70, 2, 41) > 0.68 ? 0.45 : 0;
      const run = fbm2(u * 55, v * 3, 2, 57) > 0.66 ? 0.2 : 0;
      const value = Math.min(255, (0.12 + (1 - v) * fog * 0.55 + drop * (1 - v * 0.5) + run) * 255);
      return [value, value, value];
    },
    false,
  );
}
