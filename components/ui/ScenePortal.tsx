"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef } from "react";

import { useFocus } from "@/lib/garden/focus";

/** Cena original em tela cheia por cima do jardim, que fica parado enquanto isso. */
export function ScenePortal() {
  const scene = useFocus((state) => state.portal);
  const leave = useFocus((state) => state.leave);
  const frame = useRef<HTMLIFrameElement>(null);
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!scene) return;
    const view = frame.current;
    back.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      leave();
    };
    // com o foco dentro da cena, a tecla so chega na janela dela
    const listen = () => view?.contentWindow?.addEventListener("keydown", onKey);
    window.addEventListener("keydown", onKey, true);
    view?.addEventListener("load", listen);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      view?.removeEventListener("load", listen);
    };
  }, [leave, scene]);

  if (!scene) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Cena completa" className="fixed inset-0 z-[90] bg-[#060B12]">
      <iframe ref={frame} key={scene} src={`/cenas/7/${scene}/index.html`} title="Cena completa" allow="fullscreen; autoplay" className="h-full w-full border-0" />
      <button
        ref={back}
        type="button"
        onClick={leave}
        className="fixed left-3 top-1/2 flex -translate-y-1/2 items-center gap-2 rounded-full border border-white/30 bg-slate-900/85 px-4 py-2 text-sm font-medium text-white shadow-lg backdrop-blur transition hover:bg-slate-800"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Voltar ao jardim
      </button>
    </div>
  );
}
