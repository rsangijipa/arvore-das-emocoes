"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { AdaptiveQuality } from "@/components/3d/scene/AdaptiveQuality";
import { FrameLimiter, FrameMeter } from "@/components/3d/scene/FramePacing";
import type { TreeSceneProps } from "@/components/3d/scene/types";
import { World } from "@/components/3d/scene/World";
import { useDevicePixelRatio } from "@/hooks/useDevicePixelRatio";
import { composeQuality, trimForPhone, uniformDials } from "@/lib/theme/scene-tokens";
import { useFocus } from "@/lib/garden/focus";
import { useGraphicsStore } from "@/store/useGraphicsStore";
import { useSceneStatus } from "@/store/useSceneStatus";

export type { TreeSceneApi, TreeSceneProps } from "@/components/3d/scene/types";

function ContextGuard({ onLost, onRestored }: { onLost: () => void; onRestored: () => void }) {
  const { gl } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;
    const handleLost = (event: Event) => {
      event.preventDefault();
      onLost();
    };
    canvas.addEventListener("webglcontextlost", handleLost, false);
    canvas.addEventListener("webglcontextrestored", onRestored, false);
    return () => {
      canvas.removeEventListener("webglcontextlost", handleLost, false);
      canvas.removeEventListener("webglcontextrestored", onRestored, false);
    };
  }, [gl, onLost, onRestored]);

  return null;
}

/** acima disto a cena deixa de caber na memoria de video de quase todo mundo */
const MAX_PIXEL_RATIO = 3;

export default function TreeScene(props: TreeSceneProps) {
  const { isMobile, onContextLost, onContextRestored } = props;
  const settings = useGraphicsStore((state) => state.settings);
  const autoProfile = useGraphicsStore((state) => state.autoProfile);
  const demote = useGraphicsStore((state) => state.demote);
  const handheld = useGraphicsStore((state) => state.handheld);
  const { mode, dials, scale, showStats } = settings;
  const automatic = mode === "auto";
  const phone = automatic && handheld;
  // tela de 90 ou 120 Hz so esquenta o aparelho e gasta bateria numa cena contemplativa
  const frameCap = settings.frameCap || (phone ? 60 : 0);
  /** com uma cena completa aberta por cima, o jardim nao gasta a placa */
  const away = useFocus((state) => state.portal !== null);

  const quality = useMemo(() => {
    const composed = composeQuality(mode === "custom" ? dials : uniformDials(mode === "auto" ? autoProfile : mode));
    return phone ? trimForPhone(composed) : composed;
  }, [autoProfile, dials, mode, phone]);
  // o objeto pode renascer com os mesmos numeros: a cena so se refaz se eles mudam
  const buildKey = useMemo(() => JSON.stringify({ ...quality, dpr: 0, mobileDpr: 0 }), [quality]);

  /** fracao da resolucao cedida pelo ajuste automatico; volta a 1 em outro perfil */
  const [eased, setEased] = useState({ buildKey, resolution: 1 });
  const resolution = automatic && eased.buildKey === buildKey ? eased.resolution : 1;

  /**
   * Texturas e nuvens sao assadas em render targets, e a perda de contexto
   * apaga todos eles. Remontar a cena e o unico jeito de refaze-los.
   */
  const [generation, setGeneration] = useState(0);

  // toda remontagem acontece atras da tela de carregamento
  useLayoutEffect(() => {
    useSceneStatus.getState().begin();
  }, [buildKey, generation]);

  const devicePixelRatio = useDevicePixelRatio();
  const native = Math.min(isMobile ? quality.mobileDpr : quality.dpr, Math.max(1, devicePixelRatio));
  const dpr = Math.min(MAX_PIXEL_RATIO, native * scale * resolution);

  return (
    <Canvas
      key={`${generation}-${quality.postprocessing}`}
      aria-label="Cena 3D interativa da Árvore das Emoções"
      role="img"
      shadows={{ type: THREE.PCFSoftShadowMap }}
      camera={{ position: [0, 2.5, 10], fov: 38, near: 0.1, far: 1400 }}
      dpr={dpr}
      frameloop={frameCap > 0 || away ? "never" : "always"}
      gl={{
        // com pos-processamento a suavizacao acontece no alvo HDR
        antialias: !quality.postprocessing,
        powerPreference: "high-performance",
        // tela opaca: a borda suavizada das arvores distantes nao pode vazar para a pagina
        alpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
      }}
    >
      <Suspense fallback={null}>
        <World {...props} quality={quality} buildKey={buildKey} />
        {automatic ? (
          <AdaptiveQuality
            profile={autoProfile}
            resolution={resolution}
            paused={props.messageOpen || away}
            frameCap={frameCap}
            onResolution={(next) => setEased({ buildKey, resolution: next })}
            onSuggestProfile={demote}
          />
        ) : null}
      </Suspense>
      {frameCap > 0 && !away ? <FrameLimiter cap={frameCap} /> : null}
      {showStats ? <FrameMeter /> : null}
      <ContextGuard
        onLost={onContextLost}
        onRestored={() => {
          setGeneration((value) => value + 1);
          onContextRestored();
        }}
      />
    </Canvas>
  );
}
