import { create } from "zustand";

import type { ViewId } from "@/lib/garden/specimens";

/** Estado da lupa: o que esta perto, o que esta aberto e as animacoes ligadas. */
type FocusState = {
  near: string | null;
  focus: string | null;
  view: ViewId;
  rain: boolean;
  breeze: boolean;
  /** conta toques na folha; a cena reage a cada mudanca */
  taps: number;
  setNear: (id: string | null) => void;
  open: (id: string) => void;
  close: () => void;
  setView: (view: ViewId) => void;
  toggle: (key: "rain" | "breeze") => void;
  tap: () => void;
};

export const useFocus = create<FocusState>((set) => ({
  near: null,
  focus: null,
  view: "front",
  rain: false,
  breeze: false,
  taps: 0,
  setNear: (near) => set({ near }),
  open: (focus) => set({ focus, view: "front" }),
  close: () => set({ focus: null, rain: false, breeze: false }),
  setView: (view) => set({ view }),
  toggle: (key) => set((state) => ({ [key]: !state[key] })),
  tap: () => set((state) => ({ taps: state.taps + 1 })),
}));
