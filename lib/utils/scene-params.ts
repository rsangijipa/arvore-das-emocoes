import type { QualityProfile } from "@/types/performance";

/**
 * Parametros de URL para QA e para aparelhos que o detector avalia mal:
 *
 *   ?qualidade=ultra|alta|media|leve   fixa o perfil (a cena nao se rebaixa sozinha)
 *   ?semente=123                 repete sempre a mesma arvore
 */
const PROFILES: Record<string, QualityProfile> = { ultra: "ultra", alta: "high", media: "medium", leve: "safe" };

function readParam(name: string) {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(name);
}

export function readPinnedProfile(): QualityProfile | null {
  return PROFILES[readParam("qualidade") ?? ""] ?? null;
}

export function readPinnedSeed(): number | null {
  const seed = Number.parseInt(readParam("semente") ?? "", 10);
  return Number.isFinite(seed) && seed > 0 ? seed : null;
}
