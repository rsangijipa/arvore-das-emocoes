"use client";

import { TOGGLES, useFocus, type Toggle } from "@/lib/garden/focus";
import { ACTION_LABELS, specimenById, type ViewId } from "@/lib/garden/specimens";

const VIEWS: [ViewId, string][] = [
  ["front", "Frente"],
  ["side", "Lado"],
  ["close", "De perto"],
  ["top", "De cima"],
];

/** botoes da planta aberta pela lupa: vistas e as animacoes que ela tem */
export function SpecimenPanel() {
  const { focus, view, on, setView, run, close, enter } = useFocus();
  const specimen = specimenById(focus);
  if (!specimen) return null;

  const button = (label: string, onClick: () => void, pressed?: boolean) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${pressed ? "bg-white text-slate-900" : "bg-white/10 text-white hover:bg-white/20"}`}
    >
      {label}
    </button>
  );

  return (
    <div
      role="group"
      aria-label={specimen.name}
      className="fixed bottom-3 right-3 z-40 flex w-max max-w-[min(17rem,80vw)] flex-col items-end gap-1.5 rounded-2xl border border-white/15 bg-slate-900/80 p-2.5 text-white shadow-2xl backdrop-blur"
    >
      <p className="text-xs font-semibold">{specimen.name}</p>
      <div className="flex flex-wrap justify-end gap-1">{VIEWS.map(([id, label]) => button(label, () => setView(id), view === id))}</div>
      <div className="flex flex-wrap justify-end gap-1">
        {specimen.actions.map((id) =>
          // so as animacoes continuas ficam marcadas como ligadas
          button(ACTION_LABELS[id], () => run(id), (TOGGLES as readonly string[]).includes(id) ? Boolean(on[id as Toggle]) : undefined),
        )}
        {button("Fechar", close)}
      </div>
      {specimen.scenes?.length ? (
        <div className="flex flex-col items-stretch gap-1 self-stretch border-t border-white/15 pt-1.5">
          <p className="text-right text-[11px] text-white/70">Cena completa</p>
          {specimen.scenes.map(([scene, label]) => (
            <button
              key={scene}
              type="button"
              onClick={() => enter(scene)}
              className="rounded-full bg-emerald-300/90 px-2.5 py-1 text-xs font-semibold text-slate-900 transition hover:bg-emerald-200"
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
