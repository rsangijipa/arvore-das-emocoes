"use client";

import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { EffectPass, ToneMappingMode, type EffectComposer as EffectComposerImpl } from "postprocessing";
import { useCallback, useEffect, useRef } from "react";

import { Sharpen } from "@/components/3d/scene/Sharpen";
import { clampOcclusionEdges } from "@/lib/graphics/occlusionEdges";
import type { QualityConfig } from "@/types/performance";

type PostEffectsProps = {
  occlusion: QualityConfig["occlusion"];
  /** o codigo dos efeitos chegou: a cena ja pode ser revelada com eles */
  onReady: () => void;
};

/**
 * Acabamento fotografico do perfil alto: oclusao de ambiente (contato entre
 * folhas, raizes e solo), brilho do que passa do branco, vinheta discreta e nitidez. O
 * tone mapping sai dos materiais e acontece aqui, uma vez, sobre a imagem HDR.
 */
export default function PostEffects({ occlusion, onReady }: PostEffectsProps) {
  const announce = useRef(onReady);
  useEffect(() => announce.current(), []);

  // a imagem HDR vira 8 bits no ultimo passe: sem ruido, o ceu faria degraus
  const configure = useCallback((composer: EffectComposerImpl | null) => {
    composer?.passes.forEach((pass) => {
      if (pass instanceof EffectPass) pass.dithering = true;
    });
  }, []);
  const configureOcclusion = useCallback((pass: object | null) => {
    if (pass) clampOcclusionEdges(pass);
  }, []);

  return (
    <EffectComposer ref={configure} multisampling={4}>
      <N8AO ref={configureOcclusion} halfRes={occlusion !== "high"} aoRadius={0.75} distanceFalloff={0.9} intensity={2.1} quality={occlusion} />
      <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.3} intensity={0.42} radius={0.72} />
      <Vignette offset={0.32} darkness={0.42} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Sharpen />
    </EffectComposer>
  );
}
