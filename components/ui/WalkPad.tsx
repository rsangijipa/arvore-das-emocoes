"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useEffect } from "react";

import { useFocus } from "@/lib/garden/focus";
import { padKeys } from "@/lib/garden/keys";

const ARROWS = [
  { code: "KeyW", label: "Andar para a frente", icon: ChevronUp, place: "col-start-2 row-start-1" },
  { code: "KeyA", label: "Andar para a esquerda", icon: ChevronLeft, place: "col-start-1 row-start-2" },
  { code: "KeyD", label: "Andar para a direita", icon: ChevronRight, place: "col-start-3 row-start-2" },
  { code: "KeyS", label: "Andar para trás", icon: ChevronDown, place: "col-start-2 row-start-2" },
];

/** setas para caminhar em tela de toque: anda enquanto o dedo segura */
export function WalkPad() {
  // com a lupa aberta a camera esta na planta, e o canto e do painel dela
  const focused = useFocus((state) => state.focus !== null);
  // sumir com o dedo apertado nao dispara o soltar
  useEffect(() => () => padKeys.clear(), [focused]);
  if (focused) return null;

  return (
    <div
      role="group"
      aria-label="Caminhar"
      className="fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+3.5rem)] right-[max(0.75rem,env(safe-area-inset-right))] z-30 grid select-none grid-cols-3 gap-1.5 [-webkit-touch-callout:none]"
    >
      {ARROWS.map(({ code, label, icon: Icon, place }) => {
        const release = () => padKeys.up(code);
        return (
          <button
            key={code}
            type="button"
            aria-label={label}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              padKeys.down(code);
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onContextMenu={(event) => event.preventDefault()}
            className={`hud-panel flex h-14 w-14 touch-none items-center justify-center !rounded-2xl text-[#E7EEF7] active:!bg-white/25 ${place}`}
          >
            <Icon className="h-7 w-7" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
