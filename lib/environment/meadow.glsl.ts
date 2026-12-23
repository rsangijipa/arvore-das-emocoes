import { LIVE_NOISE_GLSL } from "@/lib/graphics/noise.glsl";

/**
 * Cor de base do campo por posicao no mundo.
 *
 * O chao e a lamina de capim chamam a MESMA funcao: a raiz da grama nasce da cor
 * exata do solo embaixo dela, e o campo muda de tom em manchas largas (umidade,
 * sol) em vez de ser um verde unico repetido.
 */
export const MEADOW_GLSL = /* glsl */ `
${LIVE_NOISE_GLSL}

vec3 meadowTint(vec2 xz) {
  float broad = liveFbm(xz * 0.045 + 19.0);
  float local = liveFbm(xz * 0.31 + 3.0);
  vec3 deep = vec3(0.058, 0.122, 0.021);
  vec3 fresh = vec3(0.150, 0.236, 0.042);
  vec3 dry = vec3(0.290, 0.262, 0.092);
  vec3 color = mix(deep, fresh, smoothstep(0.22, 0.78, local * 0.55 + broad * 0.45));
  return mix(color, dry, smoothstep(0.56, 0.80, broad) * 0.55 * (0.4 + 0.6 * local));
}

/** 1 = terra nua ao pe do tronco e em pequenas falhas do gramado */
float bareEarth(vec2 xz) {
  float r = length(xz);
  float ragged = liveFbm(xz * 1.35) * 1.15 + liveFbm(xz * 4.2) * 0.35;
  float foot = smoothstep(1.95, 0.75, r + ragged - 0.65);
  float gaps = smoothstep(0.70, 0.82, liveFbm(xz * 0.52 + 41.0)) * smoothstep(14.0, 5.0, r) * 0.65;
  return clamp(foot + gaps, 0.0, 1.0);
}
`;
