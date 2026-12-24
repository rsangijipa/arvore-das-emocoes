/**
 * Biblioteca de ruido em GLSL (WebGL2).
 *
 * Hash inteiro (PCG) em vez de `fract(sin())`: o truque do seno muda de resultado
 * entre GPUs e quebra em listras nos celulares com `mediump`. Todas as funcoes
 * `*T` sao periodicas, para gerar texturas que repetem sem emenda.
 */
export const NOISE_GLSL = /* glsl */ `
uvec3 pcg3(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}

vec3 hash33(ivec3 p) {
  return vec3(pcg3(uvec3(p))) * (1.0 / 4294967295.0);
}

ivec3 wrapCell3(ivec3 cell, int period) {
  return ((cell % period) + period) % period;
}

/** hash curto para texturas: tres multiplicacoes, tres numeros */
vec3 cellHash(vec2 cell, int seed) {
  uvec3 q = uvec3(ivec3(cell, seed)) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
  n ^= n >> 15u;
  return vec3(n * uvec3(1u, 3812015801u, 2798796415u)) * (1.0 / 4294967295.0);
}

/** ruido de gradiente periodico, em -1..1 */
float noiseT(vec2 p, vec2 period, int seed) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 a = cell - period * floor(cell / period);
  vec2 b = a + 1.0;
  b -= period * step(period - 0.5, b);
  float n00 = dot(cellHash(a, seed).xy - 0.5, f);
  float n10 = dot(cellHash(vec2(b.x, a.y), seed).xy - 0.5, f - vec2(1.0, 0.0));
  float n01 = dot(cellHash(vec2(a.x, b.y), seed).xy - 0.5, f - vec2(0.0, 1.0));
  float n11 = dot(cellHash(b, seed).xy - 0.5, f - 1.0);
  return mix(mix(n00, n10, u.x), mix(n01, n11, u.x), u.y) * 3.4;
}

/** fBm periodico, em -1..1 */
float fbmT(vec2 p, vec2 period, int octaves, int seed) {
  float total = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < octaves; i += 1) {
    total += noiseT(p, period, seed + i * 17) * amplitude;
    p *= 2.0;
    period *= 2.0;
    amplitude *= 0.5;
  }
  return total;
}

/** celulas de Worley periodicas: x = F1, y = F2, z = id aleatorio da celula */
vec3 worleyT(vec2 p, vec2 period, int seed) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  float f1 = 8.0;
  float f2 = 8.0;
  float id = 0.0;
  for (int y = -1; y <= 1; y += 1) {
    for (int x = -1; x <= 1; x += 1) {
      vec2 offset = vec2(x, y);
      vec2 at = cell + offset;
      vec3 h = cellHash(at - period * floor(at / period), seed);
      vec2 delta = offset + h.xy - f;
      float d = dot(delta, delta);
      if (d < f1) { f2 = f1; f1 = d; id = h.z; }
      else if (d < f2) { f2 = d; }
    }
  }
  return vec3(sqrt(f1), sqrt(f2), id);
}
`;

/** versao leve, sem periodo, para usar ao vivo nos materiais */
export const LIVE_NOISE_GLSL = /* glsl */ `
float liveHash(vec2 p) {
  uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  return float(n) * (1.0 / 4294967295.0);
}

float liveNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(liveHash(i), liveHash(i + vec2(1.0, 0.0)), u.x),
    mix(liveHash(i + vec2(0.0, 1.0)), liveHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float liveFbm(vec2 p) {
  return liveNoise(p) * 0.55 + liveNoise(p * 2.17 + 11.3) * 0.28 + liveNoise(p * 4.41 + 37.1) * 0.17;
}
`;
