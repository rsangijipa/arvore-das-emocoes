"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

import { terrainHeight } from "@/lib/environment/terrain";

export type Framing = {
  height: number;
  distance: number;
  targetY: number;
  cameraY: number;
};

type CameraRigProps = {
  seed: number;
  framing: Framing;
  introActive: boolean;
  /** folha em voo: a camera para de girar e centraliza a copa */
  busy: boolean;
  reduceMotion: boolean;
  still: boolean;
  isMobile: boolean;
};

/** folga minima entre a camera e o terreno */
const GROUND_CLEARANCE = 0.55;
/** alem disto a camera entraria no bosque, onde as arvores sao planas */
const CLEARING = 27;

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

export function CameraRig({ seed, framing, introActive, busy, reduceMotion, still, isMobile }: CameraRigProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const introRef = useRef({ seed, progress: 0 });
  const distanceRef = useRef(framing.distance);
  const placedRef = useRef(false);

  useFrame((_, delta) => {
    const intro = introRef.current;
    if (intro.seed !== seed) {
      intro.seed = seed;
      intro.progress = 0;
    }

    const controls = controlsRef.current;
    if (!controls) return;

    // cena refeita depois da abertura (troca de qualidade): sem isto a camera
    // voltaria mirando o chao, com o topo da copa cortado
    if (!placedRef.current) {
      placedRef.current = true;
      if (!introActive) {
        controls.target.set(0, framing.targetY, 0);
        const heading = Math.atan2(camera.position.x, camera.position.z);
        camera.position.set(Math.sin(heading) * framing.distance, framing.cameraY, Math.cos(heading) * framing.distance);
        controls.update();
      }
    }

    // o celular girou: mantem o angulo e so recompoe a distancia
    if (distanceRef.current !== framing.distance) {
      const ratio = framing.distance / distanceRef.current;
      distanceRef.current = framing.distance;
      camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);
    }

    if (introActive && intro.progress < 1) {
      intro.progress = Math.min(1, intro.progress + delta / (reduceMotion ? 0.6 : 2.6));
      const t = easeOutCubic(intro.progress);
      const distance = THREE.MathUtils.lerp(Math.min(CLEARING, framing.distance * 1.85), framing.distance, t);
      const angle = -0.55 + t * 0.55;
      camera.position.set(
        Math.sin(angle) * distance,
        THREE.MathUtils.lerp(framing.height * 0.3, framing.cameraY, t),
        Math.cos(angle) * distance,
      );
      controls.target.set(0, THREE.MathUtils.lerp(framing.height * 0.3, framing.targetY, t), 0);
      controls.update();
      return;
    }

    controls.autoRotate = !busy && !reduceMotion && !still;
    controls.autoRotateSpeed = 0.22;

    if (busy) {
      controls.target.y += (framing.targetY + 0.05 - controls.target.y) * Math.min(1, delta * 2);
    }

    // o vale ondula: sem isso, a orbita baixa entraria na encosta
    const floor = terrainHeight(camera.position.x, camera.position.z) + GROUND_CLEARANCE;
    if (camera.position.y < floor) {
      camera.position.y = floor;
      camera.lookAt(controls.target);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!introActive}
      enablePan={false}
      enableZoom
      enableDamping
      dampingFactor={0.06}
      rotateSpeed={isMobile ? 0.55 : 0.75}
      zoomSpeed={0.7}
      minDistance={framing.distance * 0.42}
      maxDistance={Math.min(CLEARING, framing.distance * 1.75)}
      minPolarAngle={0.35}
      maxPolarAngle={Math.PI * 0.535}
    />
  );
}
