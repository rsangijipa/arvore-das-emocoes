/**
 * Relevo por paralaxe da casca.
 *
 * O normal map so inclina a luz: visto de lado, o tronco continua liso. Aqui o
 * raio de visao DESCE pela textura de altura ate bater na madeira, entao uma
 * crista esconde a fissura atras dela e a fissura muda de forma quando a camera
 * gira. Um segundo raio, em direcao ao sol, escurece o fundo que a crista tapa.
 *
 * O quadro tangente sai das derivadas da tela, em metros: a profundidade e sempre
 * a mesma fracao da placa, seja no tronco ou num galho de tres centimetros.
 */
export const BARK_RELIEF_GLSL = /* glsl */ `
vec2 barkUv = vec2(0.0);
vec2 barkDx = vec2(0.0);
vec2 barkDy = vec2(0.0);
float barkShadow = 1.0;

#if BARK_STEPS > 0
float barkDepthAt(vec2 uv) {
  return 1.0 - textureGrad(map, uv, barkDx, barkDy).a;
}

/** quanto a UV anda por metro na direcao dada (espaco da camera) */
mat2x3 barkGradients(vec3 n) {
  vec3 dpx = dFdx(-vViewPosition);
  vec3 dpy = dFdy(-vViewPosition);
  vec3 r1 = cross(dpy, n);
  vec3 r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  det = abs(det) < 1e-12 ? 1e-12 : det;
  return mat2x3((r1 * barkDx.x + r2 * barkDy.x) / det, (r1 * barkDx.y + r2 * barkDy.y) / det);
}

void traceBark(vec3 n, vec3 sunView) {
  float distanceToEye = length(vViewPosition);
  float relief = smoothstep(17.0, 9.0, distanceToEye) * smoothstep(0.018, 0.07, vGirth);
  if (relief < 0.02) return;

  mat2x3 gradient = barkGradients(n);
  // fundo da fissura: 8% da largura de uma repeticao da textura
  float depth = relief * 0.08 / max(1e-4, length(gradient[0]));
  vec3 ray = -vViewPosition / distanceToEye;
  float facing = max(0.32, -dot(ray, n));
  vec2 stride = vec2(dot(gradient[0], ray), dot(gradient[1], ray)) * depth / facing;

  float layer = 1.0 / float(BARK_STEPS);
  // meio passo sorteado por pixel: troca degraus visiveis por grao fino
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float at = layer * jitter * 0.35;
  float before = 0.0;
  float depthBefore = barkDepthAt(barkUv);
  float depthHere = depthBefore;
  for (int i = 0; i < BARK_STEPS; i++) {
    depthHere = barkDepthAt(barkUv + stride * at);
    if (at >= depthHere) break;
    before = at;
    depthBefore = depthHere;
    at += layer;
  }
  float over = at - depthHere;
  float under = depthBefore - before;
  float hit = mix(before, at, clamp(under / max(1e-4, under + over), 0.0, 1.0));
  barkUv += stride * hit;

  float lit = dot(sunView, n);
  if (lit > 0.02) {
    vec2 climb = vec2(dot(gradient[0], sunView), dot(gradient[1], sunView)) * depth / max(0.3, lit);
    float blocked = 0.0;
    for (int i = 1; i <= 5; i++) {
      float rise = hit * float(i) / 6.0;
      blocked = max(blocked, (hit - rise - barkDepthAt(barkUv + climb * rise)) * (1.0 - float(i) / 9.0));
    }
    barkShadow = 1.0 - smoothstep(0.02, 0.26, blocked) * 0.85 * relief;
  }
}
#endif
`;
