import * as THREE from "three";

/**
 * Campo de vento compartilhado da arvore.
 *
 * Bark, folhas e halos leem a MESMA funcao analitica do espaco: quando o galho
 * entorta, a folha que nele mora entorta junto — nao ha emenda nem descolamento
 * entre casca e copa. O pendoao cresce com a altura (a base fica no chao) e a
 * rajada atravessa a cena de um lado para o outro, como vento de verdade.
 *
 * A contraparte em JavaScript (`windFieldAt`) e usada por quem vive fora do
 * vertex shader: os sprites de halo das folhas-mensagem.
 */

export const WIND_DIR = new THREE.Vector3(-1, 0, 0.34).normalize();

/** quantas vezes o balanco do galho amplifica a forca do vento da copa */
export const BRANCH_SWAY_GAIN = 4.2;

/**
 * Rajada: uma frente que ATRAVESSA a cena na direcao do vento. O capim deita, um
 * instante depois a copa responde, de um lado para o outro. Dois ritmos sem
 * multiplo comum evitam que o ciclo se repita aos olhos.
 */
export const WIND_GUST_GLSL = /* glsl */ `
float windGust(vec2 p, float t) {
  float along = dot(p, vec2(-0.9468, 0.3219));
  float a = sin(t * 0.62 - along * 0.30);
  float b = sin(t * 0.37 - along * 0.17 + 1.7);
  float front = smoothstep(0.1, 1.5, a + b * 0.75);
  return 0.42 + 0.14 * b + 0.72 * front;
}
`;

export const WIND_FIELD_GLSL = /* glsl */ `
uniform float uTime;
uniform float uSway;
${WIND_GUST_GLSL}

/**
 * flexBoost pondera o quanto ESSE ponto especifico flexiona alem do que a
 * altura sozinha sugeriria: tronco e galhos grossos usam ~0.2 (quase rigidos),
 * raminhos finos usam ate ~1.6 (movimento amplificado). windField() mantem o
 * comportamento antigo (boost = 1) para quem nao tem essa informacao por
 * vertice (folhas, grama).
 */
vec3 windFieldBoosted(vec3 p, float flexBoost) {
  float flex = pow(clamp(p.y / 6.0, 0.0, 1.0), 1.8) * flexBoost;
  float phase = p.x * 0.4 + p.z * 0.55;
  float gust = windGust(p.xz, uTime);
  float s1 = sin(uTime * 1.15 + phase);
  float s2 = sin(uTime * 2.7 + phase * 1.6);
  vec3 dir = normalize(vec3(-1.0, 0.0, 0.34));
  // a rajada empurra (inclina a favor do vento) e so depois balanca em volta disso
  vec3 disp = dir * (s1 * 0.62 + s2 * 0.24 + gust * 0.55) * flex * uSway * gust;
  disp.y -= abs(s1) * flex * uSway * 0.12;
  return disp;
}

vec3 windField(vec3 p) {
  return windFieldBoosted(p, 1.0);
}
`;

/** contraparte de `windGust` */
export function gustAt(x: number, z: number, time: number) {
  const along = x * -0.9468 + z * 0.3219;
  const a = Math.sin(time * 0.62 - along * 0.3);
  const b = Math.sin(time * 0.37 - along * 0.17 + 1.7);
  const t = Math.min(1, Math.max(0, (a + b * 0.75 - 0.1) / 1.4));
  return 0.42 + 0.14 * b + 0.72 * t * t * (3 - 2 * t);
}

/** mesma formula do GLSL, para objetos posicionados na CPU */
export function windFieldAt(
  x: number,
  y: number,
  z: number,
  time: number,
  sway: number,
  target: THREE.Vector3,
) {
  const flex = Math.pow(Math.min(1, Math.max(0, y / 6)), 1.8);
  const phase = x * 0.4 + z * 0.55;
  const gust = gustAt(x, z, time);
  const s1 = Math.sin(time * 1.15 + phase);
  const s2 = Math.sin(time * 2.7 + phase * 1.6);
  const along = (s1 * 0.62 + s2 * 0.24 + gust * 0.55) * flex * sway * gust;

  target.set(WIND_DIR.x * along, -Math.abs(s1) * flex * sway * 0.12, WIND_DIR.z * along);
  return target;
}
