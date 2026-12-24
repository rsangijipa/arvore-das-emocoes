/**
 * Lugares fixos do vale. Quem planta, quem pinta o chao e quem constroi perguntam
 * aqui: o capim nao nasce na trilha e a floresta nao nasce dentro da cabana.
 */

export const CABIN = { x: 30, z: -61.5, yaw: -0.42 };

/** o pier sai da margem perto da arvore e avanca em diagonal, de lado para a camera */
export const PIER = { x: 10.4, z: -22.4, heading: 0.66, length: 5.4, width: 1.15, deck: -1.36 };

/** altura da ponta do poste do lampiao acima do piso do pier */
export const LANTERN_HEIGHT = 1.62;

export const BOAT = { x: 16.6, z: -24.2, heading: 0.32 };

/** banco ao lado da trilha, de frente para o lago */
export const BENCH = { x: 4.35, z: -4.6, yaw: -0.35 };

/** cachoeira no penhasco a esquerda; raios a partir da arvore, azimute em graus */
export const CASCADE = { azimuth: -24.4, top: 236, foot: 198 };

/** tronco caido perto da arvore, a esquerda de quem chega */
export const FALLEN_LOG = { from: [-5.5, 1.15], to: [-3.05, -0.55], radius: 0.19 } as const;

/** distancia ao eixo do tronco caido, para nada brotar por cima dele */
export function logDistance(x: number, z: number) {
  const [x0, z0] = FALLEN_LOG.from;
  const [x1, z1] = FALLEN_LOG.to;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
}

function smooth(a: number, b: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** eixo da trilha que passa ao lado da arvore e termina no pier; ver TRAIL_GLSL */
export function trailCenter(z: number) {
  return 2.25 + 8.1 * smooth(-1, -22.5, z) + 0.5 * Math.sin(z * 0.45);
}

/** estufa das borboletas, a oeste da arvore; a porta fica na face +x */
export const GREENHOUSE = { x: -17, z: -4, halfX: 5, halfZ: 4, floor: -0.8, wall: 2.7, ridge: 4.3, door: 2 };

/** tablado de madeira que avanca sobre o lago */
export const DECK = { x0: 0.6, x1: 4.6, z0: -30.6, z1: -22.4, y: -1.36 };

/** poco cavado na ponta do tablado, onde os peixes vivem */
export const POOL = { x: 2.6, z: -31.4, radius: 3 };

/** ramos da trilha: ate a porta da estufa e ate o tablado */
const BRANCHES: [number, number][][] = [
  [[2.7, 3.2], [-1, 3.7], [-5.5, 2.7], [-9, -0.6], [-10.6, -3.4], [-12, -4]],
  [[6.6, -14], [4.2, -18.5], [2.6, -22.4]],
];

function branchDistance(x: number, z: number) {
  let best = Infinity;
  for (const line of BRANCHES)
    for (let i = 1; i < line.length; i += 1) {
      const [x0, z0] = line[i - 1];
      const dx = line[i][0] - x0;
      const dz = line[i][1] - z0;
      const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - x0 - dx * t, z - z0 - dz * t));
    }
  return best;
}

/** 0 dentro do retangulo da estufa; fora, a distancia ate a parede */
export function greenhouseGap(x: number, z: number) {
  return Math.hypot(
    Math.max(Math.abs(x - GREENHOUSE.x) - GREENHOUSE.halfX, 0),
    Math.max(Math.abs(z - GREENHOUSE.z) - GREENHOUSE.halfZ, 0),
  );
}

/** distancia aproximada ao eixo da trilha, em metros */
export function trailDistance(x: number, z: number) {
  const slope = (trailCenter(z + 0.25) - trailCenter(z - 0.25)) * 2;
  const beyond = Math.max(0, -22.2 - z);
  const main = Math.abs(x - trailCenter(z)) / Math.sqrt(1 + slope * slope) + beyond * 2;
  return Math.min(main, branchDistance(x, z), greenhouseGap(x, z));
}

/** mesma conta no shader do chao */
export const TRAIL_GLSL = /* glsl */ `
float trailCenter(float z) {
  return 2.25 + 8.1 * smoothstep(-1.0, -22.5, z) + 0.5 * sin(z * 0.45);
}
float branchDistance(vec2 p) {
  float d = 1e3;
  vec2 a; vec2 b;
  a = vec2(2.70, 3.20); b = vec2(-1.00, 3.70);
  d = min(d, length(p - a - (b - a) * clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0)));
  a = vec2(-1.00, 3.70); b = vec2(-5.50, 2.70);
  d = min(d, length(p - a - (b - a) * clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0)));
  a = vec2(-5.50, 2.70); b = vec2(-9.00, -0.60);
  d = min(d, length(p - a - (b - a) * clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0)));
  a = vec2(-9.00, -0.60); b = vec2(-10.60, -3.40);
  d = min(d, length(p - a - (b - a) * clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0)));
  a = vec2(-10.60, -3.40); b = vec2(-12.00, -4.00);
  d = min(d, length(p - a - (b - a) * clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0)));
  a = vec2(6.60, -14.00); b = vec2(4.20, -18.50);
  d = min(d, length(p - a - (b - a) * clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0)));
  a = vec2(4.20, -18.50); b = vec2(2.60, -22.40);
  d = min(d, length(p - a - (b - a) * clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0)));
  return d;
}
float trailDistance(vec2 xz) {
  float slope = (trailCenter(xz.y + 0.25) - trailCenter(xz.y - 0.25)) * 2.0;
  return abs(xz.x - trailCenter(xz.y)) / sqrt(1.0 + slope * slope) + max(0.0, -22.2 - xz.y) * 2.0;
}
`;

/** distancia as paredes da cabana: terra batida e sombra de contato no chao em volta */
export const CABIN_GLSL = /* glsl */ `
float cabinDistance(vec2 xz) {
  vec2 d = xz - vec2(${CABIN.x.toFixed(2)}, ${CABIN.z.toFixed(2)});
  vec2 q = vec2(
    d.x * ${Math.cos(CABIN.yaw).toFixed(5)} - d.y * (${Math.sin(CABIN.yaw).toFixed(5)}),
    d.x * (${Math.sin(CABIN.yaw).toFixed(5)}) + d.y * ${Math.cos(CABIN.yaw).toFixed(5)}
  );
  return length(max(abs(q - vec2(0.0, 0.5)) - vec2(2.9, 2.6), 0.0));
}
`;
