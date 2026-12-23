"use client";

import { useMemo } from "react";

import { buildLeafPalette, createLeafRandom, LEAF_VIEW_HEIGHT, LEAF_VIEW_WIDTH } from "@/lib/tree/leafArtwork";
import { edgePoint, leafMidrib, leafOutline, leafVeins } from "@/lib/tree/leafShape";
import type { LeafStyle } from "@/lib/tree/leafStyle";

/**
 * Folha vetorial de alta definicao, onde a mensagem e lida.
 *
 * Silhueta, nervuras e cor vem do estilo da mensagem (`leafStyle`), o mesmo que
 * pinta a folha 3D que voou ate aqui. Cada nervura e um SULCO: sombra de um lado,
 * fio de luz do outro, com a lamina estufada entre elas.
 */
export function LeafSvg({ id, style, className }: { id: string; style: LeafStyle; className?: string }) {
  const { shape, venation, hue, seed } = style;
  const palette = useMemo(() => buildLeafPalette(hue, seed), [hue, seed]);
  const drawing = useMemo(() => {
    const veins = leafVeins(shape, venation, createLeafRandom);
    return {
      outline: leafOutline(shape),
      primary: veins.primary,
      secondary: veins.secondary.join(""),
      mesh: veins.mesh.join(""),
      quilt: veins.quilt.join(""),
    };
  }, [shape, venation]);

  /** sardas e manchas: a folha viveu ao ar livre */
  const marks = useMemo(() => {
    const random = createLeafRandom(seed ^ 0x9e3779b9);
    const blotches = Array.from({ length: 12 }, () => {
      const t = 0.08 + random() * 0.84;
      const side = random() < 0.5 ? -1 : 1;
      const [x, y] = edgePoint(shape, t, side);
      const middle = 366;
      const out = 0.5 + random() * 0.5;
      return { x, y: middle + (y - middle) * out, rx: 24 + random() * 70, ry: 12 + random() * 30, turn: random() * 60 - 30, a: 0.08 + random() * 0.14 };
    });
    const freckles = Array.from({ length: 70 }, () => {
      const t = 0.03 + random() * 0.94;
      const side = random() < 0.5 ? -1 : 1;
      const [x, y] = edgePoint(shape, t, side);
      const out = 0.55 + random() * 0.43;
      return { x, y: 366 + (y - 366) * out, r: 0.8 + random() * random() * 4.6, a: 0.12 + random() * 0.3 };
    });
    return { blotches, freckles };
  }, [seed, shape]);

  const ref = (name: string) => `url(#${id}-${name})`;

  return (
    <svg viewBox={`0 0 ${LEAF_VIEW_WIDTH} ${LEAF_VIEW_HEIGHT}`} className={className} aria-hidden focusable="false">
      <defs>
        <linearGradient id={`${id}-blade`} x1="219" y1="130" x2="1500" y2="600" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={palette.deep} />
          <stop offset="0.16" stopColor={palette.mid} />
          <stop offset="0.42" stopColor={palette.base} />
          <stop offset="0.72" stopColor={palette.mid} />
          <stop offset="1" stopColor={palette.deep} />
        </linearGradient>

        {/* a cor se adensa da nervura central para a borda */}
        <radialGradient
          id={`${id}-rim`}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(840 366) scale(700 285)"
        >
          <stop offset="0.45" stopColor={palette.deep} stopOpacity="0" />
          <stop offset="0.8" stopColor={palette.deep} stopOpacity="0.4" />
          <stop offset="1" stopColor={palette.rim} stopOpacity="0.85" />
        </radialGradient>

        <linearGradient id={`${id}-stem`} x1="80" y1="382" x2="236" y2="363" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={palette.edge} />
          <stop offset="0.55" stopColor={palette.mid} />
          <stop offset="1" stopColor={palette.stem} />
        </linearGradient>

        {/* clareira sob o texto: a tinta e escura, a lamina abre caminho */}
        <radialGradient id={`${id}-page`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={palette.light} stopOpacity="0.74" />
          <stop offset="0.55" stopColor={palette.light} stopOpacity="0.62" />
          <stop offset="1" stopColor={palette.base} stopOpacity="0" />
        </radialGradient>

        <filter id={`${id}-soft`} x="-5%" y="-10%" width="110%" height="120%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id={`${id}-shadow`} x="-8%" y="-24%" width="118%" height="156%">
          <feDropShadow dx="0" dy="24" stdDeviation="28" floodColor="#060C04" floodOpacity="0.56" />
        </filter>

        {/* grao da epiderme */}
        <filter id={`${id}-grain`} x="100" y="50" width="1470" height="640" filterUnits="userSpaceOnUse">
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="3" seed={seed % 100} result="noise" />
          <feColorMatrix in="noise" type="saturate" values="0" result="mono" />
          <feComponentTransfer in="mono" result="faint">
            <feFuncA type="table" tableValues="0 0.2" />
          </feComponentTransfer>
          <feBlend in="SourceGraphic" in2="faint" mode="soft-light" />
        </filter>

        <clipPath id={`${id}-clip`}>
          <path d={drawing.outline} />
        </clipPath>
      </defs>

      <path d="M80 390C122 378 171 368 236 361" stroke={ref("stem")} strokeWidth="19" strokeLinecap="round" fill="none" />
      <path d="M90 384C130 374 172 364 232 357" stroke={palette.light} strokeWidth="3.5" strokeLinecap="round" strokeOpacity="0.5" fill="none" />

      <g filter={ref("shadow")}>
        <path d={drawing.outline} fill={ref("blade")} />

        <g clipPath={ref("clip")} filter={ref("grain")} fill="none" strokeLinecap="round">
          <rect x="100" y="50" width="1470" height="640" fill={ref("rim")} />

          {marks.blotches.map((mark, index) => (
            <ellipse
              key={`blotch-${index}`}
              cx={mark.x}
              cy={mark.y}
              rx={mark.rx}
              ry={mark.ry}
              fill={palette.blotch}
              opacity={mark.a}
              transform={`rotate(${mark.turn.toFixed(1)} ${mark.x.toFixed(1)} ${mark.y.toFixed(1)})`}
            />
          ))}

          {/* a lamina estufa entre as nervuras: luz em cima, sombra embaixo */}
          <g filter={ref("soft")}>
            <path d={drawing.quilt} stroke={palette.edge} strokeOpacity="0.3" strokeWidth="26" transform="translate(5 13)" />
            <path d={drawing.quilt} stroke={palette.glow} strokeOpacity="0.5" strokeWidth="24" transform="translate(-3 -7)" />
          </g>

          <path d={drawing.mesh} stroke={palette.groove} strokeOpacity="0.36" strokeWidth="1.3" />
          <path d={drawing.mesh} stroke={palette.glow} strokeOpacity="0.28" strokeWidth="0.9" transform="translate(-0.8 -1.2)" />

          <path d={drawing.secondary} stroke={palette.groove} strokeOpacity="0.5" strokeWidth="2.6" transform="translate(0.6 1.1)" />
          <path d={drawing.secondary} stroke={palette.vein} strokeOpacity="0.55" strokeWidth="1.4" transform="translate(-0.3 -0.7)" />

          {drawing.primary.map(({ path, width }, index) => (
            <g key={`vein-${index}`}>
              <path d={path} stroke={palette.groove} strokeOpacity="0.24" strokeWidth={width * 3.4} />
              <path d={path} stroke={palette.groove} strokeOpacity="0.72" strokeWidth={width * 1.5} transform="translate(0.8 1.8)" />
              <path d={path} stroke={palette.vein} strokeOpacity="0.95" strokeWidth={width * 0.8} transform="translate(0 -0.6)" />
            </g>
          ))}

          <path d={leafMidrib(3)} stroke={palette.groove} strokeOpacity="0.22" strokeWidth="38" />
          <path d={leafMidrib(3)} stroke={palette.groove} strokeOpacity="0.8" strokeWidth="15" />
          <path d={leafMidrib(-0.5)} stroke={palette.base} strokeWidth="10" />
          <path d={leafMidrib(-2.4)} stroke={palette.glow} strokeOpacity="0.95" strokeWidth="3.6" />

          {marks.freckles.map((mark, index) => (
            <circle key={`freckle-${index}`} cx={mark.x} cy={mark.y} r={mark.r} fill={palette.edge} opacity={mark.a} />
          ))}

          <ellipse cx="856" cy="366" rx="500" ry="192" fill={ref("page")} />
          <ellipse cx="856" cy="366" rx="380" ry="138" fill={ref("page")} opacity="0.72" />
        </g>

        {/* espessura da borda: aresta escura com fio de luz por dentro */}
        <path d={drawing.outline} fill="none" stroke={palette.glow} strokeWidth="7" strokeOpacity="0.4" clipPath={ref("clip")} />
        <path d={drawing.outline} fill="none" stroke={palette.edge} strokeWidth="3" strokeLinejoin="round" strokeOpacity="0.9" />
      </g>
    </svg>
  );
}
