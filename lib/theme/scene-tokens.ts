import type { GraphicsDial, QualityConfig, QualityProfile } from "@/types/performance";

/**
 * Quantidade de folhas que carregam mensagem.
 *
 * A interface (atalhos de teclado, contador de leitura) e o gerador da arvore
 * leem este mesmo numero: toda folha anunciada existe na copa.
 */
export const MESSAGE_LEAF_COUNT = 10;

export const SCENE_QUALITY_CONFIGS: Record<QualityProfile, QualityConfig> = {
  ultra: {
    dpr: 2,
    mobileDpr: 2,
    postprocessing: true,
    occlusion: "high",
    sprigCount: 10500,
    sprig: { leaves: 8, segmentsU: 2, segmentsV: 5, serrated: true },
    branchOrder: 4,
    detail: 1,
    barkRelief: 32,
    leafDensity: 2.3,
    windStrength: 0.021,
    shadowMapSize: 4096,
    shadowInterval: 1,
    surfaceResolution: 4096,
    anisotropy: 16,
    clouds: { resolution: 4096, steps: 72 },
    terrain: { segments: 512, growth: 0.02, crag: 7 },
    water: { width: 1920, interval: 1 },
    grass: { tufts: 27000, blades: 11, radius: 28 },
    farGrass: { tufts: 42000, radius: 96 },
    forest: { count: 2400, cell: 2048 },
    flowers: 620,
    garden: 90,
    nearGrass: 5000,
    rocks: 20,
    shrubs: 12,
    ferns: 46,
    reeds: 60,
    lilies: 120,
    litter: 380,
    windParticles: 420,
    seeds: 54,
    sunShafts: 22,
    birds: 12,
    butterflies: 7,
    fireflies: 170,
    petals: 160,
  },
  high: {
    dpr: 2,
    mobileDpr: 2,
    postprocessing: true,
    occlusion: "medium",
    sprigCount: 7600,
    sprig: { leaves: 8, segmentsU: 2, segmentsV: 4, serrated: true },
    branchOrder: 4,
    detail: 1,
    barkRelief: 20,
    leafDensity: 1.9,
    windStrength: 0.021,
    shadowMapSize: 4096,
    shadowInterval: 2,
    surfaceResolution: 2048,
    anisotropy: 16,
    clouds: { resolution: 3072, steps: 56 },
    terrain: { segments: 384, growth: 0.026, crag: 6 },
    water: { width: 1280, interval: 1 },
    grass: { tufts: 15000, blades: 9, radius: 24 },
    farGrass: { tufts: 21000, radius: 82 },
    forest: { count: 1700, cell: 1024 },
    flowers: 420,
    garden: 65,
    nearGrass: 3000,
    rocks: 16,
    shrubs: 9,
    ferns: 34,
    reeds: 46,
    lilies: 90,
    litter: 260,
    windParticles: 320,
    seeds: 42,
    sunShafts: 22,
    birds: 9,
    butterflies: 5,
    fireflies: 130,
    petals: 110,
  },
  medium: {
    dpr: 1.75,
    mobileDpr: 1.75,
    postprocessing: false,
    occlusion: "low",
    sprigCount: 5200,
    sprig: { leaves: 7, segmentsU: 2, segmentsV: 3, serrated: false },
    branchOrder: 4,
    detail: 0.8,
    barkRelief: 12,
    leafDensity: 1.5,
    windStrength: 0.021,
    shadowMapSize: 2048,
    shadowInterval: 2,
    surfaceResolution: 1024,
    anisotropy: 8,
    clouds: { resolution: 2048, steps: 40 },
    terrain: { segments: 288, growth: 0.033, crag: 5 },
    water: { width: 768, interval: 2 },
    grass: { tufts: 7000, blades: 8, radius: 20 },
    farGrass: { tufts: 9000, radius: 62 },
    forest: { count: 1000, cell: 1024 },
    flowers: 240,
    garden: 40,
    nearGrass: 1500,
    rocks: 11,
    shrubs: 6,
    ferns: 22,
    reeds: 30,
    lilies: 60,
    litter: 150,
    windParticles: 190,
    seeds: 28,
    sunShafts: 16,
    birds: 6,
    butterflies: 3,
    fireflies: 84,
    petals: 60,
  },
  safe: {
    dpr: 1.25,
    mobileDpr: 1.25,
    postprocessing: false,
    occlusion: "low",
    sprigCount: 2800,
    sprig: { leaves: 7, segmentsU: 2, segmentsV: 2, serrated: false },
    branchOrder: 4,
    detail: 0.6,
    barkRelief: 0,
    leafDensity: 1.1,
    windStrength: 0.016,
    shadowMapSize: 1024,
    shadowInterval: 0,
    surfaceResolution: 1024,
    anisotropy: 4,
    clouds: { resolution: 1024, steps: 28 },
    terrain: { segments: 192, growth: 0.045, crag: 4 },
    water: { width: 448, interval: 3 },
    grass: { tufts: 2400, blades: 7, radius: 15 },
    farGrass: { tufts: 2200, radius: 40 },
    forest: { count: 460, cell: 512 },
    flowers: 110,
    garden: 18,
    nearGrass: 0,
    rocks: 7,
    shrubs: 3,
    ferns: 10,
    reeds: 14,
    lilies: 28,
    litter: 70,
    windParticles: 90,
    seeds: 14,
    sunShafts: 9,
    birds: 3,
    butterflies: 2,
    fireflies: 48,
    petals: 20,
  },
};

/** campos da configuracao que cada ajuste individual governa */
const DIAL_FIELDS: Record<GraphicsDial, ReadonlyArray<keyof QualityConfig>> = {
  textures: ["dpr", "mobileDpr", "surfaceResolution", "anisotropy", "barkRelief"],
  shadows: ["shadowMapSize", "shadowInterval"],
  foliage: ["sprigCount", "sprig", "leafDensity", "detail", "branchOrder", "windStrength"],
  meadow: ["grass", "farGrass", "flowers", "garden", "nearGrass", "rocks", "shrubs", "ferns", "reeds", "lilies", "litter"],
  landscape: ["terrain", "forest"],
  water: ["water"],
  sky: ["clouds"],
  effects: ["postprocessing", "occlusion", "sunShafts"],
  life: ["windParticles", "seeds", "birds", "butterflies", "fireflies", "petals"],
};

export const GRAPHICS_DIALS = Object.keys(DIAL_FIELDS) as GraphicsDial[];

export function uniformDials(profile: QualityProfile): Record<GraphicsDial, QualityProfile> {
  return Object.fromEntries(GRAPHICS_DIALS.map((dial) => [dial, profile])) as Record<GraphicsDial, QualityProfile>;
}

/** monta a cena pegando cada grupo de campos do perfil escolhido para ele */
export function composeQuality(dials: Record<GraphicsDial, QualityProfile>): QualityConfig {
  const config: QualityConfig = { ...SCENE_QUALITY_CONFIGS.high };
  for (const dial of GRAPHICS_DIALS) {
    const source = SCENE_QUALITY_CONFIGS[dials[dial]];
    for (const field of DIAL_FIELDS[dial]) Object.assign(config, { [field]: source[field] });
  }
  return config;
}

/**
 * Telefone e tablet no modo automatico: a mesma cena com menos pixels, sombra e
 * reflexo menos frequentes e menos capim. A copa da arvore nao muda.
 */
export function trimForPhone(config: QualityConfig): QualityConfig {
  const { grass, farGrass, water } = config;
  return {
    ...config,
    mobileDpr: Math.min(config.mobileDpr, 1.5),
    shadowMapSize: Math.min(config.shadowMapSize, 1024) as QualityConfig["shadowMapSize"],
    // 0 quer dizer "so quando o sol se move": continua assim
    shadowInterval: config.shadowInterval && 3,
    water: { width: Math.min(water.width, 640), interval: Math.max(water.interval, 3) },
    grass: { ...grass, tufts: Math.round(grass.tufts * 0.75) },
    farGrass: { ...farGrass, tufts: Math.round(farGrass.tufts * 0.7) },
    nearGrass: Math.round(config.nearGrass * 0.6),
  };
}

/**
 * Semente da arvore.
 *
 * A arvore deve se reconstruir a cada abertura, entao a semente e sorteada em
 * runtime. Ela NAO depende do perfil de qualidade: se a cena cair de "high" para
 * "medium" no meio da sessao, a silhueta continua a mesma (so muda a tesselacao).
 */
export function createTreeSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff) + 1;
}
