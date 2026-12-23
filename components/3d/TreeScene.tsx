"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useState } from "react";
import * as THREE from "three";

import { AdaptiveQuality } from "@/components/3d/scene/AdaptiveQuality";
import type { TreeSceneProps } from "@/components/3d/scene/types";
import { World } from "@/components/3d/scene/World";
import { SCENE_QUALITY_CONFIGS } from "@/lib/theme/scene-tokens";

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

export default function TreeScene(props: TreeSceneProps) {
  const { qualityProfile, isMobile, onContextLost, onContextRestored, onSuggestProfile } = props;
  const quality = SCENE_QUALITY_CONFIGS[qualityProfile];

  /** fracao da resolucao do perfil; cai antes de o perfil inteiro cair */
  const [resolution, setResolution] = useState(1);
  const [prevProfile, setPrevProfile] = useState(qualityProfile);
  if (prevProfile !== qualityProfile) {
    setPrevProfile(qualityProfile);
    setResolution(1);
  }

  /**
   * Texturas e nuvens sao assadas em render targets, e a perda de contexto
   * apaga todos eles. Remontar a cena e o unico jeito de refaze-los.
   */
  const [generation, setGeneration] = useState(0);

  const ceiling = (isMobile ? quality.mobileDpr : quality.dpr) * resolution;

  return (
    <Canvas
      key={`${generation}-${quality.postprocessing}`}
      aria-label="Cena 3D interativa da Árvore das Emoções"
      role="img"
      shadows={{ type: THREE.PCFSoftShadowMap }}
      camera={{ position: [0, 2.5, 10], fov: 38, near: 0.1, far: 1400 }}
      dpr={[Math.min(1, ceiling), ceiling]}
      gl={{
        // com pos-processamento a suavizacao acontece no alvo HDR
        antialias: !quality.postprocessing,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
      }}
    >
      <Suspense fallback={null}>
        <World {...props} quality={quality} />
        {props.qualityPinned ? null : (
          <AdaptiveQuality
            profile={qualityProfile}
            resolution={resolution}
            paused={props.messageOpen}
            onResolution={setResolution}
            onSuggestProfile={onSuggestProfile}
          />
        )}
      </Suspense>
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
