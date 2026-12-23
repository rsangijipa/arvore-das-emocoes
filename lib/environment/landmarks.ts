/**
 * Lugares fixos do vale. Quem planta, quem pinta o chao e quem constroi perguntam
 * aqui: o capim nao nasce na trilha e a floresta nao nasce dentro da cabana.
 */

export const CABIN = { x: 30, z: -61.5, yaw: -0.42 };

/** o pier sai da margem perto da arvore e avanca em diagonal, de lado para a camera */
export const PIER = { x: 10.4, z: -22.4, heading: 0.66, length: 5.4, width: 1.15, deck: -1.36 };

export const BOAT = { x: 16.6, z: -24.2, heading: 0.32 };

function smooth(a: number, b: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** eixo da trilha que passa ao lado da arvore e termina no pier; ver TRAIL_GLSL */
export function trailCenter(z: number) {
  return 2.25 + 8.1 * smooth(-1, -22.5, z) + 0.5 * Math.sin(z * 0.45);
}

/** distancia aproximada ao eixo da trilha, em metros */
export function trailDistance(x: number, z: number) {
  const slope = (trailCenter(z + 0.25) - trailCenter(z - 0.25)) * 2;
  const beyond = Math.max(0, -22.2 - z);
  return Math.abs(x - trailCenter(z)) / Math.sqrt(1 + slope * slope) + beyond * 2;
}

/** mesma conta no shader do chao */
export const TRAIL_GLSL = /* glsl */ `
float trailCenter(float z) {
  return 2.25 + 8.1 * smoothstep(-1.0, -22.5, z) + 0.5 * sin(z * 0.45);
}
float trailDistance(vec2 xz) {
  float slope = (trailCenter(xz.y + 0.25) - trailCenter(xz.y - 0.25)) * 2.0;
  return abs(xz.x - trailCenter(xz.y)) / sqrt(1.0 + slope * slope) + max(0.0, -22.2 - xz.y) * 2.0;
}
`;
