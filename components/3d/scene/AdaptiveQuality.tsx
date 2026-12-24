"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";

import { useSceneStatus } from "@/store/useSceneStatus";
import type { FrameCap, QualityProfile } from "@/types/performance";

type AdaptiveQualityProps = {
  profile: QualityProfile;
  /** fracao atual da resolucao do perfil */
  resolution: number;
  /** mensagem aberta: nada de trocar a cena no meio da leitura */
  paused: boolean;
  /** limite de quadros escolhido: atingi-lo nao e lentidao */
  frameCap: FrameCap;
  onResolution: (resolution: number) => void;
  onSuggestProfile: (profile: QualityProfile) => void;
};

const RESOLUTION_STEPS = [1, 0.8, 0.64];
/** compilacao de shader e texturas: os primeiros segundos nao representam o aparelho */
const WARMUP = 3.5;
const WINDOW = 2;
/** perfil abaixo do atual */
const LIGHTER: Record<QualityProfile, QualityProfile> = { ultra: "high", high: "medium", medium: "safe", safe: "safe" };
/** abaixo disto baixar a resolucao nao resolve: o perfil esta errado para o aparelho */
const HOPELESS_FPS = 16;

/**
 * Mantem a cena fluida sem trocar o cenario na frente da pessoa: primeiro cede
 * resolucao (quase imperceptivel), e so se nao bastar sugere um perfil mais leve.
 */
export function AdaptiveQuality(props: AdaptiveQualityProps) {
  const { profile, resolution, paused, frameCap, onResolution, onSuggestProfile } = props;
  const sample = useRef({ warmup: WARMUP, elapsed: 0, frames: 0, slow: 0 });

  useEffect(() => {
    sample.current = { warmup: WARMUP, elapsed: 0, frames: 0, slow: 0 };
  }, [profile, resolution]);

  useEffect(() => {
    // aba em segundo plano congela os quadros: recomeca a medir na volta
    const restart = () => {
      sample.current.warmup = 1;
      sample.current.elapsed = 0;
      sample.current.frames = 0;
    };
    document.addEventListener("visibilitychange", restart);
    return () => document.removeEventListener("visibilitychange", restart);
  }, []);

  useFrame((_, delta) => {
    const state = sample.current;
    if (paused || !useSceneStatus.getState().ready) {
      state.elapsed = 0;
      state.frames = 0;
      if (!paused) state.warmup = WARMUP;
      return;
    }
    if (state.warmup > 0) {
      state.warmup -= delta;
      return;
    }
    state.elapsed += delta;
    state.frames += 1;
    if (state.elapsed < WINDOW) return;

    const fps = state.frames / state.elapsed;
    state.elapsed = 0;
    state.frames = 0;
    const lighter = LIGHTER[profile];
    if (fps < HOPELESS_FPS && profile !== "safe") {
      onSuggestProfile(lighter);
      return;
    }

    const wanted = profile === "high" || profile === "ultra" ? 42 : 27;
    const enough = frameCap > 0 ? Math.min(wanted, frameCap * 0.85) : wanted;
    state.slow = fps < enough ? state.slow + 1 : 0;
    if (state.slow < 2) return;

    state.slow = 0;
    const next = RESOLUTION_STEPS.find((step) => step < resolution - 0.01);
    if (next !== undefined) onResolution(next);
    else if (profile !== "safe") onSuggestProfile(lighter);
  });

  return null;
}
