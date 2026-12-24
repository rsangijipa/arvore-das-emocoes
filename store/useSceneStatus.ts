"use client";

import { create } from "zustand";

/** medicao mostrada no contador, atualizada duas vezes por segundo */
export type FrameStats = { fps: number; width: number; height: number };

type SceneStatus = {
  /** 0..1, so cresce enquanto a mesma cena esta sendo montada */
  progress: number;
  step: string;
  ready: boolean;
  /** ja houve uma cena pronta: a proxima espera e uma remontagem */
  revisited: boolean;
  stats: FrameStats | null;
  begin: () => void;
  advance: (progress: number, step: string) => void;
  finish: () => void;
  report: (stats: FrameStats | null) => void;
};

/** Ponte entre o canvas e a interface: quanto falta para a cena aparecer. */
export const useSceneStatus = create<SceneStatus>((set) => ({
  progress: 0,
  step: "Abrindo a clareira",
  ready: false,
  revisited: false,
  stats: null,
  begin: () => set((state) => (state.ready ? { ready: false, progress: 0.08, step: "Refazendo a paisagem" } : {})),
  advance: (progress, step) =>
    set((state) => (state.ready ? {} : { progress: Math.max(state.progress, Math.min(1, progress)), step })),
  finish: () => set({ progress: 1, ready: true, revisited: true, step: "Pronto" }),
  report: (stats) => set({ stats }),
}));
