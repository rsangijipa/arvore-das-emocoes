import localFont from "next/font/local";

/**
 * Letras do projeto, guardadas em `app/fonts` (todas com licenca SIL OFL 1.1).
 *
 * Vao junto do codigo e nao do Google Fonts: o endereco que o Google devolve muda de
 * formato de tempos em tempos e derrubava o build ao acaso.
 *
 * A interface usa duas (sans e display), pre-carregadas. As outras sao das
 * mensagens, uma por folha: ficam fora do preload e so baixam quando a folha que
 * as usa se solta da arvore (ver `preloadMessageFont`).
 */
const sans = localFont({
  variable: "--font-sans",
  display: "swap",
  src: [
    { path: "./fonts/plus-jakarta-sans-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/plus-jakarta-sans-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/plus-jakarta-sans-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/plus-jakarta-sans-latin-700-normal.woff2", weight: "700" },
  ],
});
const display = localFont({
  variable: "--font-display",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  src: [
    { path: "./fonts/cormorant-garamond-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/cormorant-garamond-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/cormorant-garamond-latin-700-normal.woff2", weight: "700" },
  ],
});

const caveat = localFont({ variable: "--font-caveat", src: "./fonts/caveat-latin-600-normal.woff2", weight: "600", display: "swap", preload: false });
const lora = localFont({ variable: "--font-lora", src: "./fonts/lora-latin-500-italic.woff2", weight: "500", style: "italic", display: "swap", preload: false });
const josefin = localFont({ variable: "--font-josefin", src: "./fonts/josefin-sans-latin-500-normal.woff2", weight: "500", display: "swap", preload: false });
const playfair = localFont({ variable: "--font-playfair", src: "./fonts/playfair-display-latin-600-normal.woff2", weight: "600", display: "swap", preload: false });
const kalam = localFont({ variable: "--font-kalam", src: "./fonts/kalam-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const fraunces = localFont({ variable: "--font-fraunces", src: "./fonts/fraunces-latin-500-normal.woff2", weight: "500", display: "swap", preload: false });
const dancing = localFont({ variable: "--font-dancing", src: "./fonts/dancing-script-latin-700-normal.woff2", weight: "700", display: "swap", preload: false });
const marcellus = localFont({ variable: "--font-marcellus", src: "./fonts/marcellus-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const nunito = localFont({ variable: "--font-nunito", src: "./fonts/nunito-latin-700-normal.woff2", weight: "700", display: "swap", preload: false });
const courgette = localFont({ variable: "--font-courgette", src: "./fonts/courgette-latin-400-normal.woff2", weight: "400", display: "swap", preload: false });
const spectral = localFont({ variable: "--font-spectral", src: "./fonts/spectral-latin-600-normal.woff2", weight: "600", display: "swap", preload: false });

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
