import {
  Caveat,
  Cormorant_Garamond,
  Courgette,
  Dancing_Script,
  Fraunces,
  Josefin_Sans,
  Kalam,
  Lora,
  Marcellus,
  Nunito,
  Playfair_Display,
  Plus_Jakarta_Sans,
  Spectral,
} from "next/font/google";

/**
 * Letras do projeto.
 *
 * A interface usa duas (sans e display), pre-carregadas. As outras sao das
 * mensagens, uma por folha: ficam fora do preload e so baixam quando a folha que
 * as usa se solta da arvore (ver `preloadMessageFont`).
 */
const sans = Plus_Jakarta_Sans({ variable: "--font-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });
const display = Cormorant_Garamond({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"], display: "swap" });

const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: "600", display: "swap", preload: false });
const lora = Lora({ variable: "--font-lora", subsets: ["latin"], weight: "500", style: "italic", display: "swap", preload: false });
const josefin = Josefin_Sans({ variable: "--font-josefin", subsets: ["latin"], weight: "500", display: "swap", preload: false });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], weight: "600", display: "swap", preload: false });
const kalam = Kalam({ variable: "--font-kalam", subsets: ["latin"], weight: "400", display: "swap", preload: false });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: "500", display: "swap", preload: false });
const dancing = Dancing_Script({ variable: "--font-dancing", subsets: ["latin"], weight: "700", display: "swap", preload: false });
const marcellus = Marcellus({ variable: "--font-marcellus", subsets: ["latin"], weight: "400", display: "swap", preload: false });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: "700", display: "swap", preload: false });
const courgette = Courgette({ variable: "--font-courgette", subsets: ["latin"], weight: "400", display: "swap", preload: false });
const spectral = Spectral({ variable: "--font-spectral", subsets: ["latin"], weight: "600", display: "swap", preload: false });

export const fontVariables = [
  sans,
  display,
  caveat,
  lora,
  josefin,
  playfair,
  kalam,
  fraunces,
  dancing,
  marcellus,
  nunito,
  courgette,
  spectral,
]
  .map((font) => font.variable)
  .join(" ");
