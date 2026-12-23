/** LCG deterministico: a mesma semente devolve sempre o mesmo jardim */
export function createRandom(seed: number) {
  let state = seed | 0 || 1;
  // sementes vizinhas saem correlacionadas no LCG; aquecer separa as sequencias
  const next = () => {
    state = (Math.imul(1664525, state) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  next();
  next();
  next();
  return next;
}

function hash2(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** ruido de valor suave em 0..1 */
export function noise2(x: number, y: number, seed = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** fBm em 0..1 */
export function fbm2(x: number, y: number, octaves: number, seed = 0) {
  let total = 0;
  let amplitude = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    total += noise2(x, y, seed + i * 13) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    const rx = x * 1.6 + y * 1.2;
    y = -x * 1.2 + y * 1.6;
    x = rx;
  }
  return total / norm;
}

/** cristas afiadas em 0..1, para montanha */
export function ridged2(x: number, y: number, octaves: number, seed = 0) {
  let total = 0;
  let amplitude = 0.5;
  let norm = 0;
  let previous = 1;
  for (let i = 0; i < octaves; i += 1) {
    let n = 1 - Math.abs(noise2(x, y, seed + i * 7) * 2 - 1);
    n *= n;
    total += n * amplitude * previous;
    norm += amplitude;
    previous = Math.min(1, n * 1.4);
    amplitude *= 0.5;
    const rx = x * 1.7 + y * 1.1;
    y = -x * 1.1 + y * 1.7;
    x = rx;
  }
  return total / norm;
}

export function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
