import * as THREE from "three";

import { bakeTexture } from "@/lib/graphics/bakeTexture";
import { createGrassStamp } from "@/lib/graphics/grassStamp";
import type { QualityConfig } from "@/types/performance";

/**
 * Biblioteca de superficies PBR da cena (casca, solo, rocha, folha).
 *
 * Cada superficie nasce de UM mapa de altura em meia precisao. O albedo e o
 * normal map sao derivados dele, entao a fissura escura da cor cai exatamente em
 * cima da fissura do relevo, e isso que faz a luz "acreditar" na textura. Os
 * canais extras da altura carregam mascaras, para nenhum ruido ser calculado
 * duas vezes.
 */

export type SurfaceTextures = {
  /** rgb = albedo, a = altura */
  barkColor: THREE.Texture;
  barkNormal: THREE.Texture;
  /** rgb = albedo, a = altura */
  meadowColor: THREE.Texture;
  soilColor: THREE.Texture;
  /** rg = inclinacao do relvado, ba = inclinacao do solo */
  groundSlope: THREE.Texture;
  rockColor: THREE.Texture;
  /** rg = inclinacao da rocha, b = altura */
  rockSlope: THREE.Texture;
  /** rgb = multiplicador de cor, a = translucidez da lamina */
  leafColor: THREE.Texture;
  leafNormal: THREE.Texture;
  dispose: () => void;
};

// ------------------------------------------------------------------- casca

/** r = altura, g = tom da placa, b = liquen, a = grao */
const BARK_HEIGHT = /* glsl */ `
const vec2 PLATES = vec2(7.0, 2.0);

void main() {
  // cristas compridas na vertical que se bifurcam e se reencontram
  vec2 warp = vec2(fbmT(vUv * vec2(3.0, 5.0), vec2(3.0, 5.0), 4, 3), fbmT(vUv * 4.0, vec2(4.0), 4, 9));
  vec3 cell = worleyT(vUv * PLATES + warp * vec2(1.25, 0.55), PLATES, 21);
  float plate = smoothstep(0.0, 0.42, cell.y - cell.x);

  // lascas: cada crista se parte em escamas desiguais
  vec3 cell2 = worleyT(vUv * vec2(13.0, 9.0) + warp * vec2(2.2, 1.4), vec2(13.0, 9.0), 33);
  float crack = smoothstep(0.0, 0.2, cell2.y - cell2.x);

  float fiber = fbmT(vUv * vec2(46.0, 5.0) + warp * 2.4, vec2(46.0, 5.0), 4, 51) * 0.5 + 0.5;
  float grain = fbmT(vUv * 64.0, vec2(64.0), 3, 71) * 0.5 + 0.5;

  float height = plate * (0.60 + cell2.z * 0.2);
  height *= mix(0.80, 1.0, crack);
  height += (fiber - 0.5) * 0.42 * (0.45 + plate);
  height += (grain - 0.5) * 0.12;

  float tone = fbmT(vUv * 3.0, vec2(3.0), 3, 5) * 0.5 + 0.5;
  float lichen = fbmT(vUv * 7.0, vec2(7.0), 4, 61) * 0.5 + 0.5;
  gl_FragColor = vec4(clamp(height, 0.0, 1.0), tone, lichen, fiber * 0.62 + grain * 0.38);
}
`;

const BARK_COLOR = /* glsl */ `
uniform sampler2D uHeight;
void main() {
  vec4 bark = texture2D(uHeight, vUv);
  float h = bark.r;

  vec3 crevice = vec3(0.052, 0.034, 0.023);
  vec3 flesh = vec3(0.128, 0.082, 0.052);
  vec3 plateWarm = vec3(0.205, 0.148, 0.104);
  vec3 plateGrey = vec3(0.250, 0.218, 0.182);

  vec3 color = mix(crevice, flesh, smoothstep(0.05, 0.42, h));
  color = mix(color, mix(plateWarm, plateGrey, smoothstep(0.35, 0.75, bark.g)), smoothstep(0.38, 0.86, h));
  color *= 0.70 + bark.a * 0.60;

  // liquen: so gruda no topo das placas
  float lichen = smoothstep(0.62, 0.78, bark.b);
  color = mix(color, vec3(0.37, 0.41, 0.30), lichen * smoothstep(0.5, 0.8, h) * 0.55);

  gl_FragColor = vec4(color, h);
}
`;

// -------------------------------------------------------------------- chao

/** fundo do relvado: a terra entre os fios (as laminas sao carimbadas por cima) */
const MEADOW_BED = /* glsl */ `
void main() {
  float base = fbmT(vUv * 10.0, vec2(10.0), 4, 7) * 0.5 + 0.5;
  gl_FragColor = vec4(0.05 + base * 0.12, 0.2, 0.0, 1.0);
}
`;

const MEADOW_COLOR = /* glsl */ `
uniform sampler2D uHeight;
void main() {
  vec4 m = texture2D(uHeight, vUv);
  vec3 earth = vec3(0.036, 0.034, 0.014);
  vec3 blade = mix(vec3(0.060, 0.125, 0.022), vec3(0.165, 0.250, 0.052), m.g);
  blade = mix(blade, vec3(0.30, 0.27, 0.10), step(0.92, m.g) * 0.7);
  // quanto mais fundo no capim, menos ceu chega
  gl_FragColor = vec4(mix(earth, blade, smoothstep(0.1, 0.75, m.r) * m.b), m.r);
}
`;

/** r = altura, g = pedrinhas, b = tom, a = restos de folha */
const SOIL_HEIGHT = /* glsl */ `
void main() {
  float base = fbmT(vUv * 6.0, vec2(6.0), 6, 13) * 0.5 + 0.5;
  float crumbs = 1.0 - smoothstep(0.0, 0.62, worleyT(vUv * 46.0, vec2(46.0), 5).x);
  vec3 stone = worleyT(vUv * 15.0 + fbmT(vUv * 15.0, vec2(15.0), 2, 41) * 0.35, vec2(15.0), 27);
  float round = stone.z > 0.80 ? sqrt(max(0.0, 1.0 - stone.x * stone.x * 6.5)) : 0.0;
  float height = clamp(base * 0.42 + crumbs * 0.2 + round * 0.42, 0.0, 1.0);
  float pebble = stone.z > 0.80 ? smoothstep(0.39, 0.3, stone.x) * (0.5 + 0.5 * fract(stone.z * 17.0)) : 0.0;
  float tone = fbmT(vUv * 5.0, vec2(5.0), 4, 3) * 0.5 + 0.5;
  float litter = fbmT(vUv * vec2(26.0, 19.0), vec2(26.0, 19.0), 3, 77) * 0.5 + 0.5;
  gl_FragColor = vec4(height, pebble, tone, litter);
}
`;

const SOIL_COLOR = /* glsl */ `
uniform sampler2D uHeight;
void main() {
  vec4 soil = texture2D(uHeight, vUv);
  vec3 color = mix(vec3(0.040, 0.026, 0.015), vec3(0.150, 0.102, 0.062), smoothstep(0.15, 0.7, soil.r));
  float pebble = smoothstep(0.05, 0.45, soil.g);
  color = mix(color, mix(vec3(0.085, 0.074, 0.060), vec3(0.20, 0.18, 0.15), soil.g), pebble);
  color *= 0.78 + soil.b * 0.5;
  color = mix(color, vec3(0.17, 0.115, 0.04), smoothstep(0.66, 0.8, soil.a) * 0.6 * (1.0 - pebble));
  gl_FragColor = vec4(color, soil.r);
}
`;

// ------------------------------------------------------------------- rocha

/** r = altura, g = tom, b = liquen, a = grao */
const ROCK_HEIGHT = /* glsl */ `
void main() {
  vec2 warp = vec2(fbmT(vUv * 3.0, vec2(3.0), 4, 2), fbmT(vUv * 3.0, vec2(3.0), 4, 8));
  float mass = fbmT(vUv * 4.0 + warp, vec2(4.0), 6, 19) * 0.5 + 0.5;
  vec3 facet = worleyT(vUv * 6.0 + warp * 1.3, vec2(6.0), 44);
  float crack = smoothstep(0.0, 0.11, facet.y - facet.x);
  float pits = smoothstep(0.1, 0.4, worleyT(vUv * 34.0, vec2(34.0), 12).x);
  float height = clamp(mass * 0.7 + facet.z * 0.16 + crack * 0.12 + pits * 0.07 - 0.03, 0.0, 1.0);
  float tone = fbmT(vUv * 5.0, vec2(5.0), 4, 90) * 0.5 + 0.5;
  float lichen = fbmT(vUv * 8.0, vec2(8.0), 4, 31) * 0.5 + 0.5;
  float speck = fbmT(vUv * 70.0, vec2(70.0), 2, 15) * 0.5 + 0.5;
  gl_FragColor = vec4(height, tone, lichen, speck);
}
`;

const ROCK_COLOR = /* glsl */ `
uniform sampler2D uHeight;
void main() {
  vec4 rock = texture2D(uHeight, vUv);
  vec3 color = mix(vec3(0.075, 0.070, 0.064), vec3(0.31, 0.295, 0.265), smoothstep(0.18, 0.82, rock.r));
  color = mix(color, color * vec3(1.16, 1.0, 0.82), smoothstep(0.45, 0.75, rock.g));
  color *= 0.8 + rock.a * 0.4;
  color = mix(color, vec3(0.40, 0.41, 0.31), smoothstep(0.6, 0.72, rock.b) * 0.5);
  gl_FragColor = vec4(color, rock.r);
}
`;

// ------------------------------------------------------------------- folha

/**
 * r = altura, g = nervura central, b = laterais, a = terciarias e malha.
 *
 * Textura 1:2, na proporcao da lamina. Tres ordens de nervura, como na folha de
 * verdade: laterais que curvam para a ponta, terciarias em escada ligando uma
 * lateral a outra, e a malha fechada entre os degraus.
 */
const LEAF_HEIGHT = /* glsl */ `
float ridge(float distance, float width) { return smoothstep(width, width * 0.15, distance); }

void main() {
  float u = vUv.x * 2.0 - 1.0;
  float a = abs(u);
  float v = vUv.y;
  float wobble = fbmT(vUv * vec2(7.0, 14.0), vec2(7.0, 14.0), 3, 4);
  float midrib = ridge(a, 0.085 * (1.12 - v));

  // laterais: onze por lado, alternadas, que afinam ate a borda
  float phase = (v - a * (0.17 + a * 0.12) + wobble * 0.006) * 11.0 + (u > 0.0 ? 0.5 : 0.0);
  float cellV = fract(phase);
  float away = min(cellV, 1.0 - cellV);
  float alive = smoothstep(0.015, 0.09, v) * smoothstep(1.02, 0.86, a);
  float lateral = ridge(away, mix(0.105, 0.04, a)) * alive;

  // terciarias: degraus arqueados entre duas laterais
  float lane = floor(phase) + (u > 0.0 ? 40.0 : 0.0);
  float rung = a * 15.0 + sin(cellV * 3.14159) * 0.42 + sin(lane * 12.9) * 0.5 + wobble * 0.9;
  float step3 = min(fract(rung), 1.0 - fract(rung));
  float tertiary = ridge(step3, 0.13) * alive * smoothstep(0.03, 0.14, a);

  vec3 cell = worleyT(vec2(vUv.x * 34.0, vUv.y * 68.0), vec2(34.0, 68.0), 8);
  float mesh = smoothstep(0.16, 0.02, cell.y - cell.x);

  // a lamina estufa entre as nervuras: almofada larga e gomo pequeno dentro dela
  float quilt = sin(cellV * 3.14159);
  float pillow = sin(fract(rung) * 3.14159);
  float height = 0.42 + quilt * 0.30 + pillow * quilt * 0.12 - lateral * 0.30 - tertiary * 0.12 - midrib * 0.42 - mesh * 0.05
    + wobble * 0.10;
  gl_FragColor = vec4(height, midrib, lateral, max(tertiary * 0.85, mesh * 0.45));
}
`;

const LEAF_COLOR = /* glsl */ `
uniform sampler2D uHeight;
void main() {
  vec4 leaf = texture2D(uHeight, vUv);
  float u = abs(vUv.x * 2.0 - 1.0);
  float blotch = fbmT(vUv * vec2(5.0, 10.0), vec2(5.0, 10.0), 4, 23) * 0.5 + 0.5;
  // 1.0 = cor da instancia; a clorofila se junta nas almofadas entre nervuras
  vec3 color = vec3(0.70 + blotch * 0.26 + leaf.r * 0.26);
  // borda: fio seco e avermelhado, mais escuro logo antes dele
  color *= mix(vec3(1.0), vec3(0.88, 0.80, 0.72), smoothstep(0.7, 0.97, u));
  color = mix(color, vec3(1.18, 0.98, 0.58), smoothstep(0.945, 0.99, u) * 0.75);
  color = mix(color, vec3(1.52, 1.46, 1.02), leaf.g * 0.84);
  color = mix(color, vec3(1.32, 1.30, 0.92), leaf.b * 0.66);
  color = mix(color, color * vec3(1.20, 1.18, 0.94), leaf.a * 0.55);
  float spots = smoothstep(0.80, 0.87, fbmT(vUv * vec2(18.0, 36.0), vec2(18.0, 36.0), 3, 91) * 0.5 + 0.5);
  color = mix(color, vec3(0.70, 0.50, 0.30), spots * 0.6);
  float thickness = clamp(leaf.g * 0.95 + leaf.b * 0.62 + leaf.a * 0.26, 0.0, 1.0);
  // guardado em metade da escala para caber acima de 1.0
  gl_FragColor = vec4(color * 0.5, 1.0 - thickness);
}
`;

// ---------------------------------------------------------------- derivadas

const SLOPE = /* glsl */ `
uniform vec2 uTexel;
vec2 slopeOf(sampler2D map) {
  return vec2(
    texture2D(map, vUv - vec2(uTexel.x, 0.0)).r - texture2D(map, vUv + vec2(uTexel.x, 0.0)).r,
    texture2D(map, vUv - vec2(0.0, uTexel.y)).r - texture2D(map, vUv + vec2(0.0, uTexel.y)).r
  );
}
`;

/** normal tangente por diferencas centrais */
const NORMAL = /* glsl */ `
${SLOPE}
uniform sampler2D uHeight;
uniform float uStrength;
void main() {
  vec3 n = normalize(vec3(slopeOf(uHeight) * uStrength, 1.0));
  gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
}
`;

/** duas inclinacoes numa textura so */
const PAIRED_SLOPE = /* glsl */ `
${SLOPE}
uniform sampler2D uHeight;
uniform sampler2D uSecond;
uniform vec2 uStrength;
void main() {
  gl_FragColor = vec4(
    clamp(slopeOf(uHeight) * uStrength.x, -1.0, 1.0),
    clamp(slopeOf(uSecond) * uStrength.y, -1.0, 1.0)
  ) * 0.5 + 0.5;
}
`;

const SLOPE_AND_HEIGHT = /* glsl */ `
${SLOPE}
uniform sampler2D uHeight;
uniform float uStrength;
void main() {
  gl_FragColor = vec4(clamp(slopeOf(uHeight) * uStrength, -1.0, 1.0) * 0.5 + 0.5, texture2D(uHeight, vUv).r, 1.0);
}
`;

// ---------------------------------------------------------------- fabricacao

/**
 * Assa as texturas UMA por vez: cada `yield` devolve o controle para a tela
 * respirar e para a barra de carregamento andar de verdade. Quem abandona no meio
 * chama `return()` no gerador e o que ja foi criado e liberado.
 */
export function* bakeSurfaceTextures(
  renderer: THREE.WebGLRenderer,
  resolution: QualityConfig["surfaceResolution"],
  anisotropy: QualityConfig["anisotropy"],
): Generator<number, SurfaceTextures, void> {
  const half = Math.max(512, resolution / 2);
  const kept: THREE.WebGLRenderTarget[] = [];
  const working: THREE.WebGLRenderTarget[] = [];
  const stamp = createGrassStamp(9000, 77);
  let finished = false;

  const heightMap = (size: number, fragment: string, overlay?: THREE.Object3D, width = size) => {
    const target = bakeTexture(renderer, { width, height: size, fragment, overlay, working: true });
    working.push(target);
    return target.texture;
  };
  const derive = (
    size: number,
    fragment: string,
    srgb: boolean,
    height: THREE.Texture,
    extra: Record<string, THREE.IUniform> = {},
    width = size,
  ) => {
    const target = bakeTexture(renderer, {
      width,
      height: size,
      fragment,
      srgb,
      anisotropy,
      uniforms: {
        uHeight: { value: height },
        uTexel: { value: new THREE.Vector2(1 / width, 1 / size) },
        ...extra,
      },
    });
    kept.push(target);
    return target.texture;
  };

  let done = 0;
  const step = () => (done += 1) / 14;

  try {
    const bark = heightMap(resolution, BARK_HEIGHT);
    yield step();
    const meadow = heightMap(resolution, MEADOW_BED, stamp.mesh);
    yield step();
    const soil = heightMap(half, SOIL_HEIGHT);
    yield step();
    const rock = heightMap(resolution, ROCK_HEIGHT);
    yield step();
    // lamina 1:2: o texel da folha fica quadrado, sem esticar a nervura. Acima de
    // 1024 a folha ja tem mais texels do que a tela consegue mostrar
    const blade = Math.min(1024, Math.max(256, resolution / 2));
    const leaf = heightMap(blade * 2, LEAF_HEIGHT, undefined, blade);
    yield step();

    const barkColor = derive(resolution, BARK_COLOR, true, bark);
    yield step();
    const barkNormal = derive(resolution, NORMAL, false, bark, { uStrength: { value: resolution / 70 } });
    yield step();
    const meadowColor = derive(resolution, MEADOW_COLOR, true, meadow);
    yield step();
    const soilColor = derive(half, SOIL_COLOR, true, soil);
    yield step();
    const groundSlope = derive(half, PAIRED_SLOPE, false, meadow, {
      uSecond: { value: soil },
      uStrength: { value: new THREE.Vector2(1.1, 3.4 * (half / 512)) },
    });
    yield step();
    const rockColor = derive(resolution, ROCK_COLOR, true, rock);
    yield step();
    const rockSlope = derive(resolution, SLOPE_AND_HEIGHT, false, rock, {
      uStrength: { value: 4.5 * (resolution / 512) },
    });
    yield step();
    const leafColor = derive(blade * 2, LEAF_COLOR, false, leaf, {}, blade);
    yield step();
    const leafNormal = derive(blade * 2, NORMAL, false, leaf, { uStrength: { value: blade / 34 } }, blade);

    finished = true;
    return {
      barkColor,
      barkNormal,
      meadowColor,
      soilColor,
      groundSlope,
      rockColor,
      rockSlope,
      leafColor,
      leafNormal,
      dispose: () => kept.forEach((target) => target.dispose()),
    };
  } finally {
    stamp.dispose();
    working.forEach((target) => target.dispose());
    if (!finished) kept.forEach((target) => target.dispose());
  }
}
