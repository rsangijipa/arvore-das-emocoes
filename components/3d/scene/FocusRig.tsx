"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";

import { useFocus } from "@/lib/garden/focus";
import { specimenById, viewPose } from "@/lib/garden/specimens";
import { walkerPose, zoomFov } from "@/lib/garden/walker";

const FOCUS_FOV = 40;
const ORBIT_FOV = 38;

/** leva a camera ate a planta escolhida; quem caminha fica onde estava */
export function FocusRig({ reduceMotion }: { reduceMotion: boolean }) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const canvas = useThree((state) => state.gl.domElement);
  const [aim] = useState(() => ({
    target: camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(2).add(camera.position),
    goal: new THREE.Vector3(),
    place: new THREE.Vector3(),
  }));

  useEffect(() => {
    camera.fov = FOCUS_FOV;
    camera.updateProjectionMatrix();
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      camera.fov = zoomFov(camera.fov, event.deltaY);
      camera.updateProjectionMatrix();
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("wheel", onWheel);
      camera.fov = ORBIT_FOV;
      camera.updateProjectionMatrix();
    };
  }, [camera, canvas]);

  useFrame((_, delta) => {
    const { focus, view } = useFocus.getState();
    const specimen = specimenById(focus);
    if (!specimen) return;
    const { position, target } = viewPose(specimen, view, walkerPose);
    const ease = reduceMotion ? 1 : 1 - Math.exp(-Math.min(delta, 0.05) * 3.5);
    camera.position.lerp(aim.place.set(...position), ease);
    aim.target.lerp(aim.goal.set(...target), ease);
    camera.lookAt(aim.target);
  });

  return null;
}
