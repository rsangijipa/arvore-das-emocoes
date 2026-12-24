"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";

import { createKeyState, mergeInput, padKeys } from "@/lib/garden/keys";
import { EYE_HEIGHT, floorHeight, stepWalk } from "@/lib/garden/walk";
import { WALKER, walkerPose, zoomFov } from "@/lib/garden/walker";

/** o mesmo da camera de orbita, definido em TreeScene */
const ORBIT_FOV = 38;
const WALK_FOV = 60;
const MAX_PITCH = 1.2;
/** raio em volta de quem passa em que as plantas reagem */
const REACH = 0.9;

/** teclas em um campo ou dialogo sao da interface, nao da caminhada */
function fromInterface(target: EventTarget | null) {
  return target instanceof Element && target.closest('input, textarea, select, [role="dialog"]') !== null;
}

export function WalkRig({ reduceMotion, still }: { reduceMotion: boolean; still: boolean }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const canvas = useThree((state) => state.gl.domElement);
  const [keys] = useState(createKeyState);
  const [stride] = useState(() => ({ travelled: 0 }));

  useEffect(() => {
    const onDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || fromInterface(event.target)) return;
      if (event.code.startsWith("Arrow")) event.preventDefault();
      keys.down(event.code);
    };
    const onUp = (event: KeyboardEvent) => keys.up(event.code);
    const release = () => {
      keys.clear();
      padKeys.clear();
    };

    // o olhar segue um dedo so: o outro pode estar nos botoes de direcao
    let last: { id: number; x: number; y: number } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      last ??= { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!last || event.pointerId !== last.id || event.buttons === 0) return;
      walkerPose.yaw -= (event.clientX - last.x) * 0.004;
      walkerPose.pitch = THREE.MathUtils.clamp(walkerPose.pitch - (event.clientY - last.y) * 0.004, -MAX_PITCH, MAX_PITCH);
      last = { id: last.id, x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerId === last?.id) last = null;
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      camera.fov = zoomFov(camera.fov, event.deltaY);
      camera.updateProjectionMatrix();
    };

    // sem isto, arrastar o dedo rolaria a pagina em vez de virar o olhar
    const touchAction = canvas.style.touchAction;
    canvas.style.touchAction = "none";
    canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      canvas.style.touchAction = touchAction;
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      release();
    };
  }, [camera, canvas, keys]);

  useEffect(() => {
    camera.fov = WALK_FOV;
    camera.updateProjectionMatrix();
    return () => {
      camera.fov = ORBIT_FOV;
      camera.updateProjectionMatrix();
      WALKER.uWalker.value.z = 0;
    };
  }, [camera]);

  useFrame((_, delta) => {
    const next = stepWalk(walkerPose, mergeInput(keys.read(), padKeys.read()), delta);
    stride.travelled += Math.hypot(next.x - walkerPose.x, next.z - walkerPose.z);
    walkerPose.x = next.x;
    walkerPose.z = next.z;
    // balanco de passo, so quando o movimento e bem-vindo
    const bob = reduceMotion || still ? 0 : Math.sin(stride.travelled * 7) * 0.022;
    camera.position.set(next.x, floorHeight(next.x, next.z) + EYE_HEIGHT + bob, next.z);
    camera.rotation.set(walkerPose.pitch, walkerPose.yaw, 0, "YXZ");
    WALKER.uWalker.value.set(next.x, next.z, REACH);
  });

  return null;
}
