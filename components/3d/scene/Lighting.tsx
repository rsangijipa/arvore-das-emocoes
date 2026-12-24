"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";

import { REFLECTED_MASK } from "@/lib/environment/waterReflection";
import { ATMOSPHERE, stepAtmosphere } from "@/lib/graphics/atmosphere";
import type { SceneVariant } from "@/lib/theme/scene-variant";
import type { QualityConfig } from "@/types/performance";

type LightingProps = {
  sceneVariant: SceneVariant;
  shadowMapSize: QualityConfig["shadowMapSize"];
  /** quadros entre atualizacoes da sombra; 0 = so quando o sol se move */
  shadowInterval: number;
  /** meia largura do volume de sombra, em metros */
  shadowExtent: number;
  targetY: number;
  ambientScale: number;
  /** a paisagem ainda esta chegando: a sombra se refaz a cada quadro */
  assembling: boolean;
};

/** distancia do sol: longe o bastante para sombras rasantes caberem no volume */
const SUN_DISTANCE = 60;

/**
 * Dono da hora do dia. Interpola a atmosfera compartilhada e aplica nas luzes:
 *  - sol/lua: unica luz com sombra, na mesma direcao em que o astro aparece no ceu
 *  - ceu (IBL): `scene.environment`, capturado por `Sky`
 *  - preenchimento: fraco, junto da camera, para a arvore nunca virar recorte preto
 */
export function Lighting({
  sceneVariant,
  shadowMapSize,
  shadowInterval,
  shadowExtent,
  targetY,
  ambientScale,
  assembling,
}: LightingProps) {
  const { gl, scene, camera } = useThree();
  const sunRef = useRef<THREE.DirectionalLight | null>(null);
  const fillRef = useRef<THREE.DirectionalLight | null>(null);
  const frameRef = useRef(0);
  /** quadros desde que a ultima parte da cena chegou */
  const settledRef = useRef(0);
  const firstVariant = useRef(sceneVariant);

  useLayoutEffect(() => {
    // abre ja na hora certa, sem viajar a partir do zero
    stepAtmosphere(firstVariant.current, 1);
  }, []);

  useFrame((_, delta) => {
    const moving = ATMOSPHERE.settled === 0;
    stepAtmosphere(sceneVariant, 1 - Math.exp(-Math.min(delta, 0.1) * 1.7));
    scene.environmentIntensity = ATMOSPHERE.ambientIntensity * ambientScale;
    gl.toneMappingExposure = ATMOSPHERE.exposure;

    const sun = sunRef.current;
    if (sun) {
      sun.color.copy(ATMOSPHERE.sunTint);
      sun.intensity = ATMOSPHERE.sunIntensity;
      sun.position.copy(ATMOSPHERE.uniforms.uSunDir.value).multiplyScalar(SUN_DISTANCE);
      sun.position.y += targetY;
      sun.target.position.set(0, targetY, 0);
      sun.target.updateMatrixWorld();

      // com a sombra congelada, quem chegasse depois ficaria sem sombra
      settledRef.current = assembling ? 0 : settledRef.current + 1;
      frameRef.current += 1;
      const due = shadowInterval > 0 && frameRef.current % shadowInterval === 0;
      sun.shadow.autoUpdate = false;
      if (due || moving || settledRef.current < 12) sun.shadow.needsUpdate = true;
    }

    const fill = fillRef.current;
    if (fill) {
      fill.color.copy(ATMOSPHERE.sunTint).lerp(ATMOSPHERE.uniforms.uSkyMid.value, 0.5);
      fill.intensity = ATMOSPHERE.fillIntensity;
      fill.position.set(camera.position.x, targetY + 4, camera.position.z);
      fill.target.position.set(0, targetY, 0);
      fill.target.updateMatrixWorld();
    }
  });

  return (
    <>
      <directionalLight
        ref={sunRef}
        layers-mask={REFLECTED_MASK}
        castShadow
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={10}
        shadow-camera-far={SUN_DISTANCE + 45}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={shadowMapSize >= 4096 ? 2.2 : 1.4}
      />
      <directionalLight ref={fillRef} layers-mask={REFLECTED_MASK} />
    </>
  );
}
