"use client";

import { useFocus } from "@/lib/garden/focus";
import { specimenById, type ViewId } from "@/lib/garden/specimens";

const VIEWS: [ViewId, string][] = [
  ["front", "Frente"],
  ["side", "Lado"],
  ["close", "De perto"],
  ["top", "De cima"],
];

/** botoes da planta aberta pela lupa: vistas e as animacoes que ela tem */
export function SpecimenPanel() {
  const { focus, view, rain, breeze, setView, toggle, tap, close } = useFocus();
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
        {specimen.actions.includes("rain") ? button("Chuva", () => toggle("rain"), rain) : null}
        {specimen.actions.includes("tap") ? button("Tocar folha", tap) : null}
        {specimen.actions.includes("breeze") ? button("Vento forte", () => toggle("breeze"), breeze) : null}
        {button("Fechar", close)}
      </div>
    </div>
  );
}
