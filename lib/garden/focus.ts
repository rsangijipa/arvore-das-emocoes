import { create } from "zustand";

import type { ActionId, ViewId } from "@/lib/garden/specimens";

/** Estado da lupa: o que esta perto, o que esta aberto e as animacoes ligadas. */
export const TOGGLES = ["rain", "breeze", "dew", "pollen", "pollinate", "lure", "slow", "lamp"] as const;
export type Toggle = (typeof TOGGLES)[number];
/** acoes de um disparo: a cena reage a cada mudanca do contador */
export const PULSES = ["tap", "bloom", "mist", "ripple", "feed", "glow", "metamorphosis", "flock"] as const;
export type Pulse = (typeof PULSES)[number];

type FocusState = {
  near: string | null;
  focus: string | null;
  view: ViewId;
  on: Partial<Record<Toggle, boolean>>;
  pulses: Record<Pulse, number>;
  /** cena original aberta por cima do jardim */
  portal: string | null;
  enter: (scene: string) => void;
  leave: () => void;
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
  pulses: Object.fromEntries(PULSES.map((id) => [id, 0])) as Record<Pulse, number>,
  portal: null,
  enter: (portal) => set({ portal }),
  leave: () => set({ portal: null }),
  setNear: (near) => set({ near }),
  open: (focus) => set({ focus, view: "front", on: {} }),
  close: () => set({ focus: null, on: {} }),
  setView: (view) => set({ view }),
  run: (action) =>
    set((state) => {
      if (action === "dry") return { on: { ...state.on, dew: false } };
      if ((PULSES as readonly string[]).includes(action)) {
        const pulse = action as Pulse;
        return {
          pulses: { ...state.pulses, [pulse]: state.pulses[pulse] + 1 },
          on: action === "mist" ? { ...state.on, dew: true } : state.on,
        };
      }
      const toggle = action as Toggle;
      return { on: { ...state.on, [toggle]: !state.on[toggle] } };
    }),
}));
