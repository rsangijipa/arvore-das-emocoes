import type { QualityConfig, QualityProfile } from "@/types/performance";

/**
 * Quantidade de folhas que carregam mensagem.
 *
 * A interface (atalhos de teclado, contador de leitura) e o gerador da arvore
 * leem este mesmo numero: toda folha anunciada existe na copa.
 */
export const MESSAGE_LEAF_COUNT = 10;

export const SCENE_QUALITY_CONFIGS: Record<QualityProfile, QualityConfig> = {
  high: {
    profile: "high",
    dpr: 2,
    mobileDpr: 2,
    postprocessing: true,
    sprigCount: 7600,
    sprig: { leaves: 8, segmentsU: 2, segmentsV: 3 },
    branchOrder: 4,
    detail: 1,
    leafDensity: 1.9,
    windStrength: 0.021,
    shadowMapSize: 4096,
    shadowInterval: 2,
    surfaceResolution: 2048,
    clouds: { resolution: 3072, steps: 56 },
    terrain: { segments: 320, growth: 0.03 },
    water: { width: 1280, interval: 1 },
    grass: { tufts: 15000, blades: 9, radius: 24 },
    forest: { count: 1700, cell: 1024 },
    flowers: 420,
    rocks: 16,
    shrubs: 9,
    litter: 260,
    windParticles: 320,
    birds: 9,
    butterflies: 5,
    fireflies: 130,
  },
  medium: {
    profile: "medium",
    dpr: 1.75,
    mobileDpr: 1.75,
    postprocessing: false,
    sprigCount: 5200,
    sprig: { leaves: 7, segmentsU: 2, segmentsV: 3 },
    branchOrder: 4,
    detail: 0.8,
    leafDensity: 1.5,
    windStrength: 0.021,
    shadowMapSize: 2048,
    shadowInterval: 2,
    surfaceResolution: 1024,
    clouds: { resolution: 2048, steps: 40 },
    terrain: { segments: 224, growth: 0.04 },
    water: { width: 768, interval: 2 },
    grass: { tufts: 7000, blades: 8, radius: 20 },
    forest: { count: 1000, cell: 512 },
    flowers: 240,
    rocks: 11,
    shrubs: 6,
    litter: 150,
    windParticles: 190,
    birds: 6,
    butterflies: 3,
    fireflies: 84,
  },
  safe: {
    profile: "safe",
    dpr: 1.25,
    mobileDpr: 1.25,
    postprocessing: false,
    sprigCount: 2800,
    sprig: { leaves: 7, segmentsU: 2, segmentsV: 2 },
    branchOrder: 4,
    detail: 0.6,
    leafDensity: 1.1,
    windStrength: 0.016,
    shadowMapSize: 1024,
    shadowInterval: 0,
    surfaceResolution: 512,
    clouds: { resolution: 1024, steps: 28 },
    terrain: { segments: 144, growth: 0.055 },
    water: { width: 448, interval: 3 },
    grass: { tufts: 2400, blades: 7, radius: 15 },
    forest: { count: 460, cell: 256 },
    flowers: 110,
    rocks: 7,
    shrubs: 3,
    litter: 70,
    windParticles: 90,
    birds: 3,
    butterflies: 2,
    fireflies: 48,
  },
};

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
