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

type Line = readonly (readonly [number, number])[];

/** casa de meditacao, no fim da trilha do sul; a frente olha para a arvore (-z) */
export const HOUSE = { x: 2.4, z: 44, halfX: 3.9, halfZ: 4.2, floor: -0.62 };

/** pavilhao coberto das atividades calmas, a leste; entra-se pelo lado oeste */
export const PAVILION = { x: 36, z: 12, halfX: 5, halfZ: 3.6, floor: -0.78 };

/** ripado das orquideas, ao lado da trilha da mata; aberto para o norte */
export const ORCHID_HOUSE = { x: -18.5, z: 13.6, halfX: 3.8, halfZ: 3.1, floor: -0.92 };

/** riacho que nasce na mata do oeste e desagua no lago */
export const STREAM: Line = [[-45, -16.5], [-38, -19.5], [-32.5, -21.9], [-25, -24], [-19, -27.5], [-15.35, -31], [-10, -34], [-4, -36]];

/** passarela sobre o riacho, no sentido norte-sul */
export const BOARDWALK = { x: -32.5, z: -21.9, half: 5.7, halfWidth: 0.55, deck: -1.02 };

/** ponte de bambu na volta da mata; `heading` e o rumo do piso no plano xz, `foot` a cota das cabeceiras */
export const BRIDGE = { x: -15.35, z: -31, half: 2.9, halfWidth: 0.7, heading: 0.949, foot: -1.12 };

/** ramos da trilha: estufa, tablado, casa, pavilhao e a volta pela mata */
export const BRANCHES: readonly Line[] = [
  [[2.7, 3.2], [-1, 3.7], [-5.5, 2.7], [-9, -0.6], [-10.6, -3.4], [-12, -4]],
  [[6.6, -14], [4.2, -18.5], [2.6, -22.4]],
  [[2.4, 9], [2.4, 14], [3.4, 22], [1, 31], [2.4, 39.4]],
  [[2.4, 12.6], [9, 14.5], [17, 14], [25, 12.5], [31.4, 11.6]],
  [[-5.5, 2.7], [-10, 6.6], [-17, 8.6], [-25, 8], [-31.5, 3], [-34, -5], [-33, -12], [-32.5, -16.2]],
  [[-32.5, -27.6], [-28, -33.5], [-21, -36], [-17.5, -34]],
  [[-13.2, -28], [-9, -22.5], [-2, -19.6], [4.2, -18.5]],
];

function lineDistance(line: Line, x: number, z: number) {
  let best = Infinity;
  for (let i = 1; i < line.length; i += 1) {
    const [x0, z0] = line[i - 1];
    const dx = line[i][0] - x0;
    const dz = line[i][1] - z0;
    const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - x0 - dx * t, z - z0 - dz * t));
  }
  return best;
}

export function branchDistance(x: number, z: number) {
  let best = Infinity;
  for (const line of BRANCHES) best = Math.min(best, lineDistance(line, x, z));
  return best;
}

export const streamDistance = (x: number, z: number) => lineDistance(STREAM, x, z);

type Pad = { x: number; z: number; halfX: number; halfZ: number };

/** 0 dentro do retangulo; fora, a distancia ate ele */
export function padGap(pad: Pad, x: number, z: number) {
  return Math.hypot(Math.max(Math.abs(x - pad.x) - pad.halfX, 0), Math.max(Math.abs(z - pad.z) - pad.halfZ, 0));
}

export const PADS = [HOUSE, PAVILION, ORCHID_HOUSE] as const;

/** distancia a construcao mais proxima */
export const buildingGap = (x: number, z: number) => Math.min(...PADS.map((pad) => padGap(pad, x, z)));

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
  return Math.min(main, branchDistance(x, z), greenhouseGap(x, z), buildingGap(x, z), Math.max(0, streamDistance(x, z) - 1.1));
}

/** mesma conta no shader do chao */
export const TRAIL_GLSL = /* glsl */ `
float trailCenter(float z) {
  return 2.25 + 8.1 * smoothstep(-1.0, -22.5, z) + 0.5 * sin(z * 0.45);
}
float segmentDistance(vec2 p, vec2 a, vec2 b) {
  return length(p - a - (b - a) * clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0));
}
float branchDistance(vec2 p) {
  float d = 1e3;
  if (dot(p, p) > 3600.0) return d;
  ${BRANCHES.flatMap((line) => line.slice(1).map((end, i) => `d = min(d, segmentDistance(p, vec2(${line[i].map((n) => n.toFixed(2)).join(", ")}), vec2(${end.map((n) => n.toFixed(2)).join(", ")})));`)).join("\n  ")}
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
