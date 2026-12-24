"use client";

import { AnimatePresence, motion } from "motion/react";
import { Gauge, Maximize, Minimize, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { useDevicePixelRatio } from "@/hooks/useDevicePixelRatio";
import { IS_DESKTOP } from "@/lib/client/desktop";
import { readGpu } from "@/lib/graphics/gpuInfo";
import { GRAPHICS_DIALS, uniformDials } from "@/lib/theme/scene-tokens";
import { TAP_BUTTON } from "@/lib/utils/spring";
import { FRAME_CAPS, PROFILES, SCALE_LIMITS, useGraphicsStore } from "@/store/useGraphicsStore";
import type { FrameCap, GraphicsDial, GraphicsMode, GraphicsSettings, QualityProfile } from "@/types/performance";

const LEVELS: Record<QualityProfile, string> = { safe: "Leve", medium: "Médio", high: "Alto", ultra: "Ultra" };

const MODES: Array<{ value: Exclude<GraphicsMode, "custom">; label: string; hint: string }> = [
  { value: "auto", label: "Automático", hint: "Escolhe pela sua placa e alivia sozinho se os quadros caírem." },
  { value: "safe", label: "Leve", hint: "Para notebooks simples e vídeo integrado." },
  { value: "medium", label: "Médio", hint: "Bom equilíbrio para a maioria dos computadores." },
  { value: "high", label: "Alto", hint: "Sombra de contato, brilho e texturas de 2K. Pede placa dedicada." },
  { value: "ultra", label: "Ultra", hint: "Texturas de 4K e o vale mais denso. Pede placa dedicada recente." },
];

const DIALS: Record<GraphicsDial, { label: string; hint: string }> = {
  textures: { label: "Texturas", hint: "Casca, folhas, chão e pedra" },
  shadows: { label: "Sombras", hint: "Nitidez e frequência" },
  foliage: { label: "Copa da árvore", hint: "Quantidade de folhas" },
  meadow: { label: "Campo", hint: "Capim, flores e samambaias" },
  landscape: { label: "Montanhas e floresta", hint: "Relevo e árvores ao longe" },
  water: { label: "Reflexo do lago", hint: "Resolução do espelho" },
  sky: { label: "Nuvens", hint: "Volume e definição" },
  effects: { label: "Efeitos de luz", hint: "Oclusão, brilho e feixes" },
  life: { label: "Vida no ar", hint: "Pássaros, pólen e vagalumes" },
};

const CAP_LABELS: Record<FrameCap, string> = { 0: "Livre", 30: "30", 60: "60", 120: "120" };

type Draft = Pick<GraphicsSettings, "mode" | "dials">;

type GraphicsPanelProps = { open: boolean; isMobile: boolean; onClose: () => void };

/**
 * Menu de desempenho.
 *
 * Resolucao, limite de quadros e contador valem na hora. O que obriga a refazer a
 * cena fica em rascunho ate "Aplicar": mexer em quatro ajustes nao pode custar
 * quatro carregamentos.
 */
export function GraphicsPanel({ open, isMobile, onClose }: GraphicsPanelProps) {
  return <AnimatePresence>{open ? <Panel isMobile={isMobile} onClose={onClose} /> : null}</AnimatePresence>;
}

function Panel({ isMobile, onClose }: Omit<GraphicsPanelProps, "open">) {
  const settings = useGraphicsStore((state) => state.settings);
  const autoProfile = useGraphicsStore((state) => state.autoProfile);
  const update = useGraphicsStore((state) => state.update);
  const [draft, setDraft] = useState<Draft>({ mode: settings.mode, dials: settings.dials });
  const [gpu] = useState(readGpu);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  /** nivel que cada ajuste teria com o rascunho atual */
  const levels = useMemo(
    () => (draft.mode === "custom" ? draft.dials : uniformDials(draft.mode === "auto" ? autoProfile : draft.mode)),
    [autoProfile, draft],
  );
  const pending =
    draft.mode !== settings.mode ||
    (draft.mode === "custom" && GRAPHICS_DIALS.some((dial) => draft.dials[dial] !== settings.dials[dial]));

  const hint =
    draft.mode === "custom"
      ? "Combinação sua, montada no ajuste fino."
      : draft.mode === "auto"
        ? `${MODES[0].hint} Agora: ${LEVELS[autoProfile].toLowerCase()}.`
        : MODES.find((mode) => mode.value === draft.mode)?.hint;

  const apply = () => {
    update(draft);
    onClose();
  };

  return (
    <motion.aside
      role="dialog"
      aria-labelledby={titleId}
      initial={{ opacity: 0, x: isMobile ? 0 : 32, y: isMobile ? 48 : 0 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      exit={{ opacity: 0, x: isMobile ? 0 : 32, y: isMobile ? 48 : 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="hud-panel fixed inset-x-0 bottom-0 z-[45] flex max-h-[82dvh] flex-col !rounded-b-none text-[#E7EEF7] lg:inset-x-auto lg:right-5 lg:top-5 lg:bottom-5 lg:max-h-none lg:w-[400px] lg:!rounded-[20px]"
    >
      <header className="flex shrink-0 items-start justify-between gap-3 px-5 pb-4 pt-5">
        <div className="min-w-0">
          <h2 id={titleId} className="flex items-center gap-2.5 text-[16px] font-semibold">
            <Gauge className="h-[18px] w-[18px] shrink-0 text-[#E6C978]" aria-hidden />
            Desempenho e gráficos
          </h2>
          <p className="mt-1.5 truncate text-[12.5px] text-[#9FB4C8]" title={gpu.name}>
            {gpu.name}
          </p>
        </div>
        <motion.button
          {...TAP_BUTTON}
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Fechar desempenho e gráficos"
          className="hud-pill flex h-11 w-11 shrink-0 items-center justify-center"
        >
          <X className="h-4 w-4" aria-hidden />
        </motion.button>
      </header>

      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-5 pb-6">
        {gpu.kind === "software" ? (
          <p role="note" className="rounded-xl bg-[#E6C978]/12 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#F1DDA8]">
            A cena está sendo desenhada pelo processador, sem placa de vídeo.{" "}
            {IS_DESKTOP
              ? "Atualize o driver da placa no site do fabricante e abra de novo."
              : "Ative a aceleração de hardware nas configurações do navegador e abra de novo."}
          </p>
        ) : null}
        {gpu.kind === "integrated" && !isMobile ? (
          <p role="note" className="rounded-xl bg-white/[0.06] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#C7D6E6]">
            A cena está usando o vídeo integrado. Se o computador tem placa dedicada, escolha “Alto desempenho”
            para {IS_DESKTOP ? "a Árvore das Emoções" : "o navegador"} em Configurações do Windows, Tela, Elementos gráficos.
          </p>
        ) : null}

        <Section title="Qualidade">
          <Choices
            label="Qualidade"
            options={MODES.map(({ value, label }) => ({ value: value as GraphicsMode, label }))}
            value={draft.mode}
            onChange={(mode) => setDraft((current) => ({ ...current, mode }))}
          />
          <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#9FB4C8]">{hint}</p>
        </Section>

        <ResolutionField scale={settings.scale} onChange={(scale) => update({ scale })} />

        <Section title="Limite de quadros por segundo">
          <Choices
            label="Limite de quadros por segundo"
            options={FRAME_CAPS.map((cap) => ({ value: cap, label: CAP_LABELS[cap] }))}
            value={settings.frameCap}
            onChange={(frameCap) => update({ frameCap })}
          />
          <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#9FB4C8]">
            Um limite mais baixo esquenta menos e poupa bateria.
          </p>
        </Section>

        <div className="space-y-1">
          <Toggle label="Mostrar contador de FPS" checked={settings.showStats} onChange={(showStats) => update({ showStats })} />
          <FullscreenToggle />
        </div>

        <Section title="Ajuste fino">
          <ul className="space-y-4">
            {GRAPHICS_DIALS.map((dial) => (
              <li key={dial}>
                <p className="mb-1.5 flex items-baseline justify-between gap-3">
                  <span className="text-[13px] font-medium">{DIALS[dial].label}</span>
                  <span className="text-right text-[12px] text-[#9FB4C8]">{DIALS[dial].hint}</span>
                </p>
                <Choices
                  label={DIALS[dial].label}
                  options={PROFILES.map((level) => ({ value: level, label: LEVELS[level] }))}
                  value={levels[dial]}
                  onChange={(level) => setDraft({ mode: "custom", dials: { ...levels, [dial]: level } })}
                />
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <footer className="shrink-0 border-t border-white/10 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        <button
          type="button"
          onClick={apply}
          disabled={!pending}
          className="hud-btn-primary w-full px-4 text-[14px] font-semibold disabled:cursor-default disabled:opacity-35"
        >
          Aplicar qualidade
        </button>
        <p className="mt-2 text-center text-[12px] text-[#9FB4C8]">
          {pending ? "A paisagem se refaz em alguns segundos." : "Nenhuma mudança de qualidade pendente."}
        </p>
      </footer>
    </motion.aside>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 text-[13.5px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

type Choice<T> = { value: T; label: string };

/** grupo de opcoes exclusivas; as setas do teclado andam entre elas */
function Choices<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const groupRef = useRef<HTMLDivElement | null>(null);
  const current = options.findIndex((option) => option.value === value);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (Math.max(0, current) + step + options.length) % options.length;
    onChange(options[next].value);
    groupRef.current?.querySelectorAll("button")[next]?.focus();
  };

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="flex gap-0.5 rounded-xl bg-white/[0.07] p-1"
    >
      {options.map((option, index) => {
        const active = index === current;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            // sem nada marcado (combinacao propria) o primeiro recebe o Tab
            tabIndex={active || (current < 0 && index === 0) ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={`min-h-10 flex-auto rounded-lg px-1.5 text-[12.5px] font-medium transition-colors ${
              active ? "bg-[#F2EFE8] text-[#1C1A17]" : "text-[#C7D6E6] hover:bg-white/10"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function subscribeResize(notify: () => void) {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
}

function ResolutionField({ scale, onChange }: { scale: number; onChange: (scale: number) => void }) {
  const id = useId();
  const ratio = Math.min(2, Math.max(1, useDevicePixelRatio()));
  const size = useSyncExternalStore(
    subscribeResize,
    () => `${window.innerWidth}x${window.innerHeight}`,
    () => "0x0",
  );
  // arrastar redimensiona os alvos de video a cada passo: so vale ao soltar
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = dragging ?? scale;
  const [width, height] = size.split("x").map((side) => Math.round(Number(side) * ratio * shown));
  const { min, max, step } = SCALE_LIMITS;
  const commit = () => {
    if (dragging !== null) onChange(dragging);
    setDragging(null);
  };

  return (
    <section>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13.5px] font-semibold">
          Resolução da cena
        </label>
        <span className="text-[12.5px] tabular-nums text-[#C7D6E6]">
          {Math.round(shown * 100)}% ({width} × {height})
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={shown}
        aria-valuetext={`${Math.round(shown * 100)} por cento`}
        onChange={(event) => setDragging(Number(event.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="graphics-slider"
        style={{ "--fill": `${((shown - min) / (max - min)) * 100}%` } as React.CSSProperties}
      />
      <p className="mt-1 text-[12.5px] leading-relaxed text-[#9FB4C8]">
        Abaixo de 100% ganha quadros; acima, a imagem fica mais nítida.
      </p>
    </section>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center justify-between gap-4 rounded-lg text-left text-[13.5px] font-medium"
    >
      {label}
      <span
        aria-hidden
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? "bg-[#E6C978]" : "bg-white/20"}`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-[#F2EFE8] transition-transform ${checked ? "translate-x-4" : ""}`}
        />
      </span>
    </button>
  );
}

function subscribeFullscreen(notify: () => void) {
  document.addEventListener("fullscreenchange", notify);
  return () => document.removeEventListener("fullscreenchange", notify);
}

function FullscreenToggle() {
  const active = useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement !== null,
    () => false,
  );
  // o iPhone nao oferece tela cheia para paginas
  if (typeof document === "undefined" || !document.fullscreenEnabled) return null;
  const Icon = active ? Minimize : Maximize;

  return (
    <button
      type="button"
      onClick={() => {
        void (active ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined);
      }}
      className="flex min-h-11 w-full items-center justify-between gap-4 rounded-lg text-left text-[13.5px] font-medium"
    >
      {active ? "Sair da tela cheia" : "Usar tela cheia"}
      <Icon className="mr-2.5 h-[18px] w-[18px] shrink-0 text-[#C7D6E6]" aria-hidden />
    </button>
  );
}
