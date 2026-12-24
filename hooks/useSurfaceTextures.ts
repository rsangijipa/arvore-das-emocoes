"use client";

import { useEffect, useState } from "react";
import type * as THREE from "three";

import { bakeSurfaceTextures, type SurfaceTextures } from "@/lib/graphics/surfaceTextures";
import type { QualityConfig } from "@/types/performance";

type Recipe = Pick<QualityConfig, "surfaceResolution" | "anisotropy">;

/**
 * Texturas da cena, assadas uma por quadro.
 *
 * Enquanto a receita pedida nao fica pronta o resultado e `null`: quem depende
 * dela desmonta ANTES de as texturas antigas serem descartadas, em vez de seguir
 * desenhando com uma textura vazia.
 */
export function useSurfaceTextures(
  renderer: THREE.WebGLRenderer,
  surfaceResolution: Recipe["surfaceResolution"],
  anisotropy: Recipe["anisotropy"],
  onProgress: (part: number) => void,
): SurfaceTextures | null {
  const [baked, setBaked] = useState<(Recipe & { textures: SurfaceTextures }) | null>(null);

  useEffect(() => {
    const work = bakeSurfaceTextures(renderer, surfaceResolution, anisotropy);
    let textures: SurfaceTextures | null = null;
    let frame = 0;

    const next = () => {
      const { done, value } = work.next();
      if (!done) {
        onProgress(value);
        frame = requestAnimationFrame(next);
        return;
      }
      textures = value;
      onProgress(1);
      setBaked({ surfaceResolution, anisotropy, textures });
    };
    frame = requestAnimationFrame(next);

    return () => {
      cancelAnimationFrame(frame);
      if (textures) {
        setBaked(null);
        textures.dispose();
      } else {
        // interrompido no meio: o gerador libera o que ja tinha assado
        work.return(undefined as never);
      }
    };
  }, [anisotropy, onProgress, renderer, surfaceResolution]);

  const current = baked?.surfaceResolution === surfaceResolution && baked.anisotropy === anisotropy;
  return current ? baked.textures : null;
}
