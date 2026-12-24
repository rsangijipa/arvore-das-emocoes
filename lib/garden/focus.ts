import { create } from "zustand";

import type { ActionId, ViewId } from "@/lib/garden/specimens";

/** Estado da lupa: o que esta perto, o que esta aberto e as animacoes ligadas. */
export type Toggle = "rain" | "breeze" | "dew" | "pollen" | "pollinate";
/** acoes de um disparo: a cena reage a cada mudanca do contador */
export type Pulse = "tap" | "bloom" | "mist" | "ripple";

type FocusState = {
  near: string | null;
  focus: string | null;
  view: ViewId;
  on: Partial<Record<Toggle, boolean>>;
  pulses: Record<Pulse, number>;
  setNear: (id: string | null) => void;
  open: (id: string) => void;
  close: () => void;
  setView: (view: ViewId) => void;
  run: (action: ActionId) => void;
};

export const useFocus = create<FocusState>((set) => ({
  near: null,
  focus: null,
  view: "front",
  on: {},
  pulses: { tap: 0, bloom: 0, mist: 0, ripple: 0 },
  setNear: (near) => set({ near }),
  open: (focus) => set({ focus, view: "front", on: {} }),
  close: () => set({ focus: null, on: {} }),
  setView: (view) => set({ view }),
  run: (action) =>
    set((state) => {
      if (action === "dry") return { on: { ...state.on, dew: false } };
      if (action === "tap" || action === "bloom" || action === "mist" || action === "ripple") {
        return {
          pulses: { ...state.pulses, [action]: state.pulses[action] + 1 },
          on: action === "mist" ? { ...state.on, dew: true } : state.on,
        };
      }
      return { on: { ...state.on, [action]: !state.on[action] } };
    }),
}));
