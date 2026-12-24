import * as THREE from "three";

import { leafMidrib, leafOutline, leafVeins, leafX, type LeafShape, type Venation } from "@/lib/tree/leafShape";

/**
 * Arte da folha — fonte unica.
 *
 * O mesmo desenho alimenta dois destinos:
 *
 *  - o cartao SVG em tela cheia (`components/ui/LeafSvg`), que precisa de
 *    resolucao infinita porque a mensagem e lida em cima dele;
 *  - a textura das folhas-mensagem na copa 3D, gerada a partir DESTES mesmos
 *    tracos.
 *
 * Antes cada lado tinha o proprio desenho, e a folha que voava nao era a folha
 * que o usuario tinha clicado — pareciam duas folhas diferentes. Compartilhar
 * os tracos e a paleta e o que faz o salto ler como um movimento so.
 */

// ------------------------------------------------------------------ geometria

export const LEAF_VIEW_WIDTH = 1600;
export const LEAF_VIEW_HEIGHT = 700;

/**
 * Tamanho do cartao na tela, em CSS e em pixels.
 *
 * As duas formas dizem a mesma conta: o cartao usa a de CSS, o voo da folha 3D
 * usa a de pixels para pousar exatamente do tamanho do cartao que a substitui.
 */
export const LEAF_CARD_WIDTH = { upright: "min(118vh, 205vw)", lying: "min(88vw, 190vh, 1320px)" };

export function leafCardPixels(width: number, height: number, upright: boolean) {
  return upright ? Math.min(height * 1.18, width * 2.05) : Math.min(width * 0.88, height * 1.9, 1320);
}

// -------------------------------------------------------------------- paleta

export function hashLeafId(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** LCG: a mesma folha volta sempre com a mesma cor */
export function createLeafRandom(seed: number) {
  let state = (seed | 0) || 1;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
}

function hsl(hue: number, saturation: number, lightness: number) {
  return `hsl(${(((hue % 360) + 360) % 360).toFixed(1)} ${Math.max(0, saturation).toFixed(1)}% ${lightness.toFixed(1)}%)`;
}

export type LeafPalette = ReturnType<typeof buildLeafPalette>;

/**
 * Doze matizes, UMA escada de luminosidade.
 *
 * A mensagem e impressa em tinta escura sobre a lamina. Como a claridade de cada
 * degrau e fixa e so a matiz muda, o contraste do texto e o mesmo na folha azul e
 * na folha dourada: legibilidade garantida por construcao, nao por sorte.
 */
export function buildLeafPalette(tint: { hue: number; saturation: number }, seed: number) {
  const random = createLeafRandom(seed);
  const hue = tint.hue + (random() - 0.5) * 7;
  const saturation = tint.saturation * (0.92 + random() * 0.16);
  // folha de verdade nunca tem uma cor so: a borda puxa para a matiz vizinha
  const drift = hue > 40 && hue < 190 ? -13 : 11;

  return {
    glow: hsl(hue + drift * 0.3, saturation + 16, 92),
    light: hsl(hue + drift * 0.2, saturation + 8, 85),
    base: hsl(hue, saturation + 2, 72),
    mid: hsl(hue - drift * 0.2, saturation, 58),
    deep: hsl(hue + drift, saturation + 6, 41),
    rim: hsl(hue + drift * 1.5, saturation + 8, 32),
    edge: hsl(hue + drift, saturation, 24),
    /** fundo do sulco */
    groove: hsl(hue + drift * 0.6, saturation - 2, 27),
    vein: hsl(hue + 4, saturation + 14, 88),
    stem: hsl(hue + drift, saturation - 4, 30),
    ink: hsl(hue + drift * 0.4, Math.min(34, saturation * 0.6), 11),
    blotch: hsl(hue + drift * 1.8, saturation + 6, 44),
  };
}

/** cor da folha vista na copa: mesma matiz do cartao, em luz de cena */
export function leafCanopyColor(tint: { hue: number; saturation: number }, target = new THREE.Color()) {
  return target.setHSL(tint.hue / 360, Math.min(0.78, (tint.saturation + 14) / 100), 0.56);
}

// ------------------------------------------------------------------- textura

/** caixa da lamina que vira textura: a malha 3D usa a mesma caixa nas UVs */
export const LEAF_TEXTURE_BOX = { x: 130, y: 68, width: 1410, height: 600 };

/**
 * SVG monocromatico com sulcos, nervuras e estufado da lamina.
 *
 * Serve de cor (multiplicada pelo tom da folha) E de relevo: escuro = sulco,
 * claro = lamina estufada. Por isso a nervura e um risco fundo com fio de luz.
 */
function buildDetailSvg(shape: LeafShape, venation: Venation) {
  const veins = leafVeins(shape, venation, createLeafRandom);
  const primary = veins.primary
    .map(
      ({ path, width }) =>
        `<path d="${path}" stroke="#4C463D" stroke-width="${(width * 2.6).toFixed(1)}" stroke-opacity="0.55"/>` +
        `<path d="${path}" stroke="#F4EFE4" stroke-width="${(width * 0.9).toFixed(1)}"/>`,
    )
    .join("");
  const outline = leafOutline(shape);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${LEAF_VIEW_WIDTH}" height="${LEAF_VIEW_HEIGHT}" viewBox="0 0 ${LEAF_VIEW_WIDTH} ${LEAF_VIEW_HEIGHT}">
  <defs>
    <radialGradient id="lit" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(760 360) scale(620 250)">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.75"/>
      <stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.3"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="9"/></filter>
  </defs>
  <rect width="${LEAF_VIEW_WIDTH}" height="${LEAF_VIEW_HEIGHT}" fill="#B9B2A7"/>
  <rect width="${LEAF_VIEW_WIDTH}" height="${LEAF_VIEW_HEIGHT}" fill="url(#lit)"/>
  <g fill="none" stroke-linecap="round" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="34" filter="url(#soft)">
    <path d="${veins.quilt.join("")}"/>
  </g>
  <g fill="none" stroke-linecap="round">
    <path d="${veins.mesh.join("")}" stroke="#6F675B" stroke-width="1.7" stroke-opacity="0.5"/>
    <path d="${veins.secondary.join("")}" stroke="#5F574B" stroke-width="3.2" stroke-opacity="0.55"/>
    ${primary}
    <path d="${outline}" stroke="#4A4338" stroke-width="16" stroke-opacity="0.5"/>
    <path d="${leafMidrib()}" stroke="#4A4338" stroke-width="24" stroke-opacity="0.6"/>
    <path d="${leafMidrib(-1)}" stroke="#FBF7EC" stroke-width="9"/>
  </g>
</svg>`;
}

/**
 * Textura da folha-mensagem.
 *
 * A malha 3D cresce em +Y (peciolo -> ponta) e o desenho corre em +X, entao o
 * recorte da lamina entra girado 90deg: sem isso as nervuras apareceriam
 * atravessadas na folha.
 */
export function createLeafDetailTexture(
  resolution: number,
  shape: LeafShape = "oval",
  venation: Venation = "penada",
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") {
    return null;
  }

  const box = LEAF_TEXTURE_BOX;
  const scale = resolution / box.height;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(box.height * scale);
  canvas.height = Math.round(box.width * scale);

  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }

  // enquanto o SVG nao decodifica, a folha usa a lamina lisa — nunca um vazio
  context.fillStyle = "#CFC8BE";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const image = new Image();
  image.onload = () => {
    // (x,y) do desenho -> (y - box.y, boxRight - x) na textura: a ponta da
    // folha fica no topo (v = 1), a base no rodape (v = 0)
    context.setTransform(0, -scale, scale, 0, -box.y * scale, (box.x + box.width) * scale);
    context.drawImage(image, 0, 0);
    context.setTransform(1, 0, 0, 1, 0, 0);
    texture.needsUpdate = true;
  };
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildDetailSvg(shape, venation))}`;

  return texture;
}

/** converte um ponto do desenho para a UV da textura acima */
export function leafTextureUv(x: number, y: number): [number, number] {
  const box = LEAF_TEXTURE_BOX;
  return [(y - box.y) / box.height, (x - box.x) / box.width];
}

/** comprimento da lamina no desenho, para a malha usar a mesma proporcao */
export const LEAF_BLADE_LENGTH = leafX(1) - leafX(0);
