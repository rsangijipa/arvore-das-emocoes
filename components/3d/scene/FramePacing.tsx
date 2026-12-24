"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";

import { useSceneStatus } from "@/store/useSceneStatus";

/**
 * Limite de quadros. O canvas para de se redesenhar sozinho (`frameloop="never"`)
 * e quem da o passo e este relogio: placa fria, ventoinha quieta, bateria maior.
 */
export function FrameLimiter({ cap }: { cap: number }) {
  const advance = useThree((state) => state.advance);
  const clock = useThree((state) => state.clock);

  useEffect(() => {
    const interval = 1000 / cap;
    let origin: number | null = null;
    let due = 0;
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      // trocar de limite nao pode voltar o relogio: o vento e os passaros saltariam
      origin ??= now - clock.elapsedTime * 1000;
      // meio milissegundo de folga: o monitor de 60 Hz nao entrega 16,667 exatos
      if (now < due - 0.5) return;
      // sem divida: aba que voltou do segundo plano nao dispara quadros em rajada
      due = Math.max(due + interval, now);
      advance((now - origin) / 1000);
    });
    return () => cancelAnimationFrame(frame);
  }, [advance, cap, clock]);

  return null;
}

const size = new THREE.Vector2();

/** mede o que a pessoa realmente ve e entrega para o contador da interface */
export function FrameMeter() {
  const gl = useThree((state) => state.gl);
  const sample = useRef({ since: 0, frames: 0 });

  useFrame(() => {
    const now = performance.now();
    const { current } = sample;
    if (current.since === 0) current.since = now;
    current.frames += 1;
    const elapsed = now - current.since;
    if (elapsed < 500) return;
    gl.getDrawingBufferSize(size);
    useSceneStatus.getState().report({
      fps: Math.round((current.frames * 1000) / elapsed),
      width: size.x,
      height: size.y,
    });
    current.since = now;
    current.frames = 0;
  });

  useEffect(() => () => useSceneStatus.getState().report(null), []);
  return null;
}
