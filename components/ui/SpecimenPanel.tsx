"use client";

import { useFocus, type Toggle } from "@/lib/garden/focus";
import { ACTION_LABELS, specimenById, type ViewId } from "@/lib/garden/specimens";

const VIEWS: [ViewId, string][] = [
  ["front", "Frente"],
  ["side", "Lado"],
  ["close", "De perto"],
  ["top", "De cima"],
];

const ON: Record<Toggle, true> = { rain: true, breeze: true, dew: true, pollen: true, pollinate: true };

/** botoes da planta aberta pela lupa: vistas e as animacoes que ela tem */
export function SpecimenPanel() {
  const { focus, view, on, setView, run, close } = useFocus();
  const specimen = specimenById(focus);
  if (!specimen) return null;

  const button = (label: string, onClick: () => void, pressed?: boolean) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`rounded-full px-4 py-2 text-sm font-medium transition ${pressed ? "bg-white text-slate-900" : "bg-white/10 text-white hover:bg-white/20"}`}
    >
      {label}
    </button>
  );

  return (
    <div
      role="group"
      aria-label={specimen.name}
      className="fixed bottom-24 left-1/2 z-40 flex w-max max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2 rounded-3xl border border-white/15 bg-slate-900/85 px-5 py-4 text-white shadow-2xl backdrop-blur"
    >
      <p className="text-sm font-semibold">{specimen.name}</p>
      <div className="flex flex-wrap justify-center gap-2">{VIEWS.map(([id, label]) => button(label, () => setView(id), view === id))}</div>
      <div className="flex flex-wrap justify-center gap-2">
        {specimen.actions.map((id) =>
          // so as animacoes continuas ficam marcadas como ligadas
          button(ACTION_LABELS[id], () => run(id), id in ON ? Boolean(on[id as Toggle]) : undefined),
        )}
        {button("Fechar", close)}
      </div>
    </div>
  );
}
