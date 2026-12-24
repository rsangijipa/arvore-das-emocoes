"use client";

import { useSceneStatus } from "@/store/useSceneStatus";

/** contador discreto; fora do leitor de tela, senao ele falaria duas vezes por segundo */
export function FrameCounter() {
  const stats = useSceneStatus((state) => state.stats);
  if (!stats) return null;

  return (
    <p
      aria-hidden
      className="pointer-events-none absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 rounded-lg bg-[#0D1422]/70 px-2.5 py-1.5 text-[12px] tabular-nums text-[#C7D6E6]"
    >
      <span className="font-semibold text-[#F2EFE8]">{stats.fps} FPS</span>
      <span className="ml-2">
        {stats.width} × {stats.height}
      </span>
    </p>
  );
}
