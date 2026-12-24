"use client";

import { create } from "zustand";

import { detectProfile } from "@/lib/graphics/gpuInfo";
import { GRAPHICS_DIALS, uniformDials } from "@/lib/theme/scene-tokens";
import { readPinnedProfile } from "@/lib/utils/scene-params";
import { GRAPHICS_STORAGE_KEY } from "@/lib/utils/storage";
import type { FrameCap, GraphicsMode, GraphicsSettings, QualityProfile } from "@/types/performance";

export const PROFILES: QualityProfile[] = ["safe", "medium", "high", "ultra"];
export const FRAME_CAPS: FrameCap[] = [0, 120, 60, 30];
export const SCALE_LIMITS = { min: 0.5, max: 1.5, step: 0.05 };

const DEFAULTS: GraphicsSettings = {
  mode: "auto",
  dials: uniformDials("medium"),
  scale: 1,
  frameCap: 0,
  showStats: false,
};

const isProfile = (value: unknown): value is QualityProfile => PROFILES.includes(value as QualityProfile);

/** o que veio do disco pode ser de outra versao: aproveita so o que ainda faz sentido */
export function parseSettings(raw: string | null): GraphicsSettings {
  if (!raw) return DEFAULTS;
  try {
    const saved = JSON.parse(raw) as Partial<GraphicsSettings> | null;
    if (!saved || typeof saved !== "object") return DEFAULTS;
    const mode: GraphicsMode =
      saved.mode === "custom" || isProfile(saved.mode) ? (saved.mode as GraphicsMode) : DEFAULTS.mode;
    const dials = { ...DEFAULTS.dials };
    for (const dial of GRAPHICS_DIALS) {
      const level = saved.dials?.[dial];
      if (isProfile(level)) dials[dial] = level;
    }
    const scale = Number(saved.scale);
    return {
      mode,
      dials,
      scale: Number.isFinite(scale) ? Math.min(SCALE_LIMITS.max, Math.max(SCALE_LIMITS.min, scale)) : 1,
      frameCap: FRAME_CAPS.includes(saved.frameCap as FrameCap) ? (saved.frameCap as FrameCap) : 0,
      showStats: saved.showStats === true,
    };
  } catch {
    return DEFAULTS;
  }
}

function persist(settings: GraphicsSettings) {
  try {
    window.localStorage.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // armazenamento bloqueado: o ajuste vale ate fechar a pagina
  }
}

type GraphicsState = {
  settings: GraphicsSettings;
  /** perfil em uso no modo automatico; cai se a maquina nao acompanhar */
  autoProfile: QualityProfile;
  /** telefone ou tablet: o automatico poupa mais */
  handheld: boolean;
  /** le o disco e a placa; precisa rodar antes de a cena montar */
  load: () => void;
  update: (patch: Partial<GraphicsSettings>) => void;
  demote: (profile: QualityProfile) => void;
};

export const useGraphicsStore = create<GraphicsState>((set, get) => ({
  settings: DEFAULTS,
  autoProfile: "medium",
  handheld: false,
  load: () => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(GRAPHICS_STORAGE_KEY);
    } catch {
      // idem
    }
    const settings = parseSettings(raw);
    const pinned = readPinnedProfile();
    // o perfil da URL vale para esta visita e nao apaga o que a pessoa escolheu
    set({ settings: pinned ? { ...settings, mode: pinned } : settings, autoProfile: detectProfile(), handheld: window.matchMedia("(pointer: coarse)").matches });
  },
  update: (patch) => {
    const settings = { ...get().settings, ...patch };
    persist(settings);
    // voltar ao automatico da uma nova chance ao perfil detectado
    set(patch.mode === "auto" ? { settings, autoProfile: detectProfile() } : { settings });
  },
  demote: (profile) => set({ autoProfile: profile }),
}));
