import { QUOTES } from "@/data/quotes";
import { hashLeafId } from "@/lib/tree/leafArtwork";
import { LEAF_SHAPES, VENATIONS, type LeafShape, type Venation } from "@/lib/tree/leafShape";
import { THEME_SLUGS } from "@/types/quote";

/**
 * Identidade de cada mensagem: letra, cor, silhueta e nervuras.
 *
 * O estilo vem da PROPRIA mensagem, nao de sorteio: a frase guardada nos
 * favoritos reabre na mesma folha em que foi encontrada. Dentro de um tema a
 * posicao da frase escolhe o estilo, entao nenhuma letra se repete ali.
 */

export type MessageFont = {
  /** variavel CSS criada em `app/fonts.ts` */
  variable: string;
  fallback: string;
  /** compensa a altura-x: todas parecem do mesmo tamanho */
  size: number;
  weight: number;
  tracking: string;
  leading: number;
  italic?: boolean;
};

export const MESSAGE_FONTS: MessageFont[] = [
  { variable: "--font-display", fallback: "Georgia, serif", size: 1.08, weight: 600, tracking: "0em", leading: 1.34 },
  { variable: "--font-caveat", fallback: "cursive", size: 1.24, weight: 600, tracking: "0.01em", leading: 1.22 },
  { variable: "--font-lora", fallback: "Georgia, serif", size: 0.94, weight: 500, tracking: "0em", leading: 1.46, italic: true },
  { variable: "--font-josefin", fallback: "Verdana, sans-serif", size: 0.98, weight: 500, tracking: "0.01em", leading: 1.42 },
  { variable: "--font-playfair", fallback: "Georgia, serif", size: 0.95, weight: 600, tracking: "0.003em", leading: 1.4 },
  { variable: "--font-kalam", fallback: "cursive", size: 0.96, weight: 400, tracking: "0em", leading: 1.42 },
  { variable: "--font-fraunces", fallback: "Georgia, serif", size: 0.95, weight: 500, tracking: "-0.005em", leading: 1.4 },
  { variable: "--font-dancing", fallback: "cursive", size: 1.17, weight: 700, tracking: "0.005em", leading: 1.3 },
  { variable: "--font-marcellus", fallback: "Georgia, serif", size: 0.98, weight: 400, tracking: "0.012em", leading: 1.42 },
  { variable: "--font-nunito", fallback: "Verdana, sans-serif", size: 0.92, weight: 700, tracking: "0em", leading: 1.44 },
  { variable: "--font-courgette", fallback: "cursive", size: 0.94, weight: 400, tracking: "0em", leading: 1.44 },
  { variable: "--font-spectral", fallback: "Georgia, serif", size: 1.0, weight: 600, tracking: "0em", leading: 1.4 },
];

/** matiz e saturacao; a luminosidade e a mesma para todas (ver buildLeafPalette) */
export type LeafHue = { name: string; hue: number; saturation: number };

export const LEAF_HUES: LeafHue[] = [
  { name: "ouro", hue: 43, saturation: 62 },
  { name: "folha nova", hue: 88, saturation: 42 },
  { name: "cobre", hue: 22, saturation: 56 },
  { name: "jade", hue: 160, saturation: 30 },
  { name: "carmim", hue: 354, saturation: 48 },
  { name: "oliva", hue: 64, saturation: 40 },
  { name: "lavanda", hue: 262, saturation: 28 },
  { name: "ambar", hue: 34, saturation: 66 },
  { name: "musgo", hue: 112, saturation: 27 },
  { name: "rosa seco", hue: 336, saturation: 34 },
  { name: "azul salvia", hue: 202, saturation: 32 },
  { name: "pessego", hue: 14, saturation: 58 },
];

export type LeafStyle = {
  key: string;
  font: MessageFont;
  hue: LeafHue;
  shape: LeafShape;
  venation: Venation;
  seed: number;
};

const STYLES = MESSAGE_FONTS.length;

/** posicao da frase dentro do proprio tema, no catalogo original */
const RANK = new Map<string, number>();
for (const theme of THEME_SLUGS) {
  QUOTES.filter((quote) => quote.theme === theme).forEach((quote, index) => RANK.set(quote.id, index));
}

function build(rank: number, theme: number, seed: number): LeafStyle {
  const font = (rank + theme * 2) % STYLES;
  // passos primos entre si: letra, cor e nervura nao andam em fila
  const hue = (rank * 5 + theme * 7) % STYLES;
  const venation = (rank + theme) % VENATIONS.length;
  const shape = (rank * 3 + theme) % LEAF_SHAPES.length;
  return {
    key: `${font}-${hue}-${shape}-${venation}`,
    font: MESSAGE_FONTS[font],
    hue: LEAF_HUES[hue],
    shape: LEAF_SHAPES[shape],
    venation: VENATIONS[venation],
    seed,
  };
}

/** frase criada depois (banco remoto) nao esta no catalogo: o id decide */
export function leafStyleFor(quote: { id: string; theme: string }): LeafStyle {
  const seed = hashLeafId(quote.id);
  const theme = Math.max(0, (THEME_SLUGS as readonly string[]).indexOf(quote.theme));
  return build(RANK.get(quote.id) ?? seed % 997, theme, seed);
}

/** folha sem mensagem (catalogo vazio): segue a ordem na copa */
export function leafStyleAt(index: number): LeafStyle {
  return build(index, 0, Math.imul(index + 1, 2654435761) >>> 0);
}

/** carrega a letra enquanto a folha ainda voa: o texto nunca aparece trocando de fonte */
export function preloadMessageFont(style: LeafStyle) {
  if (typeof document === "undefined" || !document.fonts) return;
  const family = getComputedStyle(document.body).getPropertyValue(style.font.variable).trim();
  if (!family) return;
  void document.fonts.load(`${style.font.italic ? "italic " : ""}${style.font.weight} 32px ${family}`, "Você ã ç é").catch(() => undefined);
}
