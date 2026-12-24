"use client";

import { motion } from "motion/react";

import { useSceneStatus } from "@/store/useSceneStatus";

/** galhos na ordem em que crescem: `from`/`to` sao o trecho do carregamento de cada um */
const LIMBS = [
  { d: "M100 188 C98 160 103 138 99 112", width: 7, from: 0, to: 0.24 },
  { d: "M99 128 C88 112 72 104 60 88", width: 4.2, from: 0.18, to: 0.42 },
  { d: "M100 122 C112 108 130 102 141 84", width: 4.2, from: 0.22, to: 0.46 },
  { d: "M99 114 C97 94 104 78 100 56", width: 4.6, from: 0.26, to: 0.52 },
  { d: "M74 102 C66 100 52 102 42 96", width: 2.4, from: 0.4, to: 0.6 },
  { d: "M126 104 C138 104 150 106 160 98", width: 2.4, from: 0.42, to: 0.62 },
  { d: "M100 84 C90 74 82 66 78 52", width: 2.4, from: 0.46, to: 0.66 },
  { d: "M101 78 C112 68 118 60 124 48", width: 2.4, from: 0.48, to: 0.68 },
];

/** dez folhas, uma por mensagem da copa: x, y, giro, escala */
const LEAVES: Array<[number, number, number, number]> = [
  [60, 86, -48, 1.1],
  [141, 82, 44, 1.1],
  [42, 95, -80, 0.95],
  [160, 97, 78, 0.95],
  [78, 51, -24, 1.05],
  [124, 47, 22, 1.05],
  [100, 55, 2, 1.2],
  [84, 100, -16, 0.8],
  [118, 98, 20, 0.8],
  [101, 80, -34, 0.85],
];

const LEAF = "M0 0 C-7 -6 -7 -17 0 -25 C7 -17 7 -6 0 0 Z";

/**
 * Tela de carregamento: a arvore da marca cresce no ritmo real da montagem.
 *
 * O brilho e as folhas usam so opacidade e transformacao, que o navegador anima
 * fora da linha principal: a tela continua viva mesmo no instante em que a cena
 * ocupa o processador.
 */
export function LoadingScreen({ waitingMessages }: { waitingMessages: boolean }) {
  const progress = useSceneStatus((state) => state.progress);
  const ready = useSceneStatus((state) => state.ready);
  const step = useSceneStatus((state) => state.step);
  const revisited = useSceneStatus((state) => state.revisited);

  // cena pronta e frases a caminho: a barra segura no fim em vez de mentir 100%
  const shown = ready && waitingMessages ? 0.98 : progress;
  const percent = Math.round(shown * 100);
  const label = ready && waitingMessages ? "Reunindo as mensagens" : step;

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
      className="absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#0A101B] px-8"
    >
      <div className="loading-glow absolute left-1/2 top-[42%] h-[min(120vw,760px)] w-[min(120vw,760px)]" aria-hidden />

      <svg viewBox="0 0 200 200" className="relative h-[min(38vh,270px)] w-auto" aria-hidden focusable="false">
        <g fill="none" stroke="#B79B76" strokeLinecap="round">
          {LIMBS.map((limb) => {
            const grown = Math.min(1, Math.max(0, (shown - limb.from) / (limb.to - limb.from)));
            return (
              <path
                key={limb.d}
                d={limb.d}
                strokeWidth={limb.width}
                pathLength={1}
                strokeDasharray="1 1"
                className="loading-limb"
                // a ponta arredondada apareceria como um ponto solto antes de crescer
                style={{ strokeDashoffset: 1 - grown, opacity: grown > 0 ? 1 : 0 }}
              />
            );
          })}
        </g>
        {LEAVES.map(([x, y, turn, scale], index) => {
          const open = shown >= 0.5 + (index / LEAVES.length) * 0.46;
          return (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${turn}) scale(${scale})`}>
              <path
                d={LEAF}
                fill={index % 3 === 0 ? "#E6C978" : index % 3 === 1 ? "#8FB765" : "#6E9C52"}
                className="loading-leaf"
                style={{ opacity: open ? 1 : 0, transform: open ? "scale(1)" : "scale(0.4)" }}
              />
            </g>
          );
        })}
      </svg>

      <p className="relative mt-6 text-center font-[family-name:var(--font-display)] text-[clamp(1.9rem,5vw,2.8rem)] font-medium leading-none text-[#F2EFE8]">
        Árvore das Emoções
      </p>

      <div className="relative mt-8 w-full max-w-[300px]">
        <div
          role="progressbar"
          aria-label={revisited ? "Refazendo a cena" : "Preparando a árvore"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-[3px] overflow-hidden rounded-full bg-white/12"
        >
          <div className="loading-bar h-full rounded-full bg-[#E6C978]" style={{ transform: `scaleX(${shown})` }} />
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-4 text-[13px] text-[#B4C4D6]">
          <span>{label}</span>
          <span className="tabular-nums">{percent}%</span>
        </div>
      </div>
    </motion.div>
  );
}
