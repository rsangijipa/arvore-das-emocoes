/**
 * Variação visual da cena (período do dia).
 *
 * O usuário escolhe a variante na barra inferior. A árvore abre em "morning"
 * até a primeira troca; depois disso a última escolha é lembrada.
 *
 * Todas as cores são de luz (HDR linear depois de convertidas): céu, neblina,
 * nuvens, água e luz ambiente leem os MESMOS tokens, então a cena inteira muda
 * de hora junto, sem emendas entre fundo pintado e geometria.
 */

export type SceneVariant = "morning" | "day" | "evening" | "night";

export type SceneVariantTokens = {
  /** direção do sol/lua: graus a partir de +X (sentido +Z) e graus acima do horizonte */
  sunAzimuth: number;
  sunElevation: number;
  sunColor: string;
  sunIntensity: number;

  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  /** multiplicador de radiância do céu inteiro */
  skyIntensity: number;
  /** halo atmosférico em torno do astro */
  glowColor: string;
  glowIntensity: number;

  cloudLight: string;
  cloudShade: string;
  /** 0 = céu limpo, 1 = encoberto */
  cloudCover: number;

  /** 1 mostra lua e estrelas; 0 mostra o disco solar */
  night: number;

  fogDensity: number;
  /** quanto maior, mais a névoa se prende ao vale */
  fogFalloff: number;
  /** bruma no fundo do vale, 0..1 */
  valleyMist: number;

  /** peso da iluminação vinda do próprio céu (IBL) */
  ambientIntensity: number;
  /** luz de preenchimento junto da câmera, para a árvore nunca virar um recorte preto */
  fillIntensity: number;
  /** brilho extra dos halos das folhas-mensagem */
  leafEmissiveBoost: number;
  toneMappingExposure: number;
};

export const SCENE_VARIANT_TOKENS: Record<SceneVariant, SceneVariantTokens> = {
  morning: {
    sunAzimuth: 184,
    sunElevation: 27,
    sunColor: "#FFE2B8",
    sunIntensity: 6.2,
    skyZenith: "#2C68B4",
    skyMid: "#74A9DC",
    skyHorizon: "#D9E4E8",
    skyIntensity: 1.02,
    glowColor: "#FFDCA6",
    glowIntensity: 0.62,
    cloudLight: "#FFF3E0",
    cloudShade: "#93A9C6",
    cloudCover: 0.47,
    night: 0,
    fogDensity: 0.0029,
    fogFalloff: 0.045,
    valleyMist: 0.62,
    ambientIntensity: 0.95,
    fillIntensity: 0.5,
    leafEmissiveBoost: 0,
    toneMappingExposure: 1.06,
  },
  day: {
    sunAzimuth: 146,
    sunElevation: 48,
    sunColor: "#FFF3DF",
    sunIntensity: 6,
    skyZenith: "#1F5CB0",
    skyMid: "#5F9FDD",
    skyHorizon: "#CFE2EE",
    skyIntensity: 1.05,
    glowColor: "#FFF0D0",
    glowIntensity: 0.4,
    cloudLight: "#FFFFFF",
    cloudShade: "#9DB4D0",
    cloudCover: 0.42,
    night: 0,
    fogDensity: 0.002,
    fogFalloff: 0.03,
    valleyMist: 0.2,
    ambientIntensity: 1.16,
    fillIntensity: 0.45,
    leafEmissiveBoost: 0,
    toneMappingExposure: 0.98,
  },
  evening: {
    sunAzimuth: 292,
    sunElevation: 9,
    sunColor: "#FFAE6E",
    sunIntensity: 4.9,
    skyZenith: "#2E4478",
    skyMid: "#A9809A",
    skyHorizon: "#F4B274",
    skyIntensity: 0.86,
    glowColor: "#FF8A3C",
    glowIntensity: 1.25,
    cloudLight: "#FFB27A",
    cloudShade: "#6B5A80",
    cloudCover: 0.5,
    night: 0,
    fogDensity: 0.0034,
    fogFalloff: 0.04,
    valleyMist: 0.42,
    ambientIntensity: 1.22,
    fillIntensity: 0.85,
    leafEmissiveBoost: 0.12,
    toneMappingExposure: 1.02,
  },
  night: {
    sunAzimuth: 238,
    sunElevation: 27,
    sunColor: "#A9C4F2",
    sunIntensity: 2.1,
    skyZenith: "#060C1E",
    skyMid: "#0F1D3A",
    skyHorizon: "#24395A",
    skyIntensity: 1.35,
    glowColor: "#8FB0E8",
    glowIntensity: 0.09,
    cloudLight: "#7D97C4",
    cloudShade: "#141F38",
    cloudCover: 0.4,
    night: 1,
    fogDensity: 0.0036,
    fogFalloff: 0.045,
    valleyMist: 0.5,
    ambientIntensity: 1.5,
    fillIntensity: 0.34,
    leafEmissiveBoost: 0.32,
    toneMappingExposure: 1.38,
  },
};
