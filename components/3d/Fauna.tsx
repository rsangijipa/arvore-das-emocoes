"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { createBirdGeometry, createButterflyGeometry, createFlapMaterial } from "@/lib/environment/faunaGeometry";
import { createRandom } from "@/lib/environment/random";
import { terrainHeight } from "@/lib/environment/terrain";
import { ATMOSPHERE } from "@/lib/graphics/atmosphere";

type FaunaProps = {
  birds: number;
  butterflies: number;
  seed: number;
  /** com a mensagem aberta (ou na abertura) os bichos se afastam aos poucos */
  dimmed: boolean;
};

const FORWARD = new THREE.Vector3();
const POSITION = new THREE.Vector3();
const AHEAD = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const LEAN = new THREE.Vector3();
const BASIS = new THREE.Matrix4();
const SIDE = new THREE.Vector3();
const SCALE = new THREE.Vector3();

type Path = (time: number, target: THREE.Vector3) => THREE.Vector3;

/** alinha +Z com o movimento e inclina o corpo para dentro da curva */
function fly(path: Path, time: number, scale: number, bank: number, mesh: THREE.InstancedMesh, index: number) {
  path(time, POSITION);
  path(time + 0.12, AHEAD);
  FORWARD.subVectors(AHEAD, POSITION).normalize();
  path(time + 0.5, LEAN).sub(AHEAD).normalize().sub(FORWARD);
  LEAN.multiplyScalar(bank).add(UP);
  SIDE.crossVectors(LEAN, FORWARD).normalize();
  LEAN.crossVectors(FORWARD, SIDE);
  BASIS.makeBasis(SIDE, LEAN, FORWARD).scale(SCALE.setScalar(Math.max(scale, 1e-4))).setPosition(POSITION);
  mesh.setMatrixAt(index, BASIS);
}

function birdPath(random: () => number): Path {
  // o bando divide o mesmo circuito, cada um com o seu atraso e desvio
  const delay = random() * 9;
  const spread = 1 + (random() - 0.5) * 0.34;
  const lift = (random() - 0.5) * 3.4;
  return (time, target) => {
    const t = (time + delay) * 0.115;
    const radius = (21 + 6 * Math.sin(t * 0.7)) * spread;
    return target.set(
      Math.cos(t) * radius - 3,
      11.5 + lift + Math.sin(t * 2.3 + delay) * 1.5,
      Math.sin(t) * radius * 0.8 - 9,
    );
  };
}

function butterflyPath(random: () => number): Path {
  const angle = random() * Math.PI * 2;
  const reach = 1.9 + random() * 2.6;
  const home = new THREE.Vector2(Math.cos(angle) * reach, Math.sin(angle) * reach);
  const a = random() * 10;
  const pace = 0.75 + random() * 0.4;
  return (time, target) => {
    const t = time * pace + a;
    const x = home.x + Math.sin(t * 0.31) * 1.25 + Math.sin(t * 1.27 + a) * 0.28;
    const z = home.y + Math.cos(t * 0.23 + a) * 1.25 + Math.cos(t * 1.51) * 0.26;
    const y = terrainHeight(x, z) + 0.62 + Math.sin(t * 0.47 + a) * 0.26 + Math.sin(t * 3.1) * 0.05;
    return target.set(x, y, z);
  };
}

const BUTTERFLY_TINTS = ["#E88A22", "#F2D14C", "#8FB6EA", "#F4F0E4", "#D9603A"];

function createSwarm(
  count: number,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  path: (random: () => number) => Path,
  random: () => number,
  tints?: string[],
) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const beats = new Float32Array(count);
  const paths: Path[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    beats[i] = random() * 20;
    paths.push(path(random));
    if (tints) mesh.setColorAt(i, color.set(tints[i % tints.length]));
  }
  geometry.setAttribute("aBeat", new THREE.InstancedBufferAttribute(beats, 1));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.raycast = () => null;
  return { mesh, paths };
}

export function Fauna({ birds, butterflies, seed, dimmed }: FaunaProps) {
  const [materials] = useState(() => ({
    bird: createFlapMaterial({ speed: 9.5, amplitude: 0.62, lift: 0.14, glide: 0.9 }),
    butterfly: createFlapMaterial({ speed: 17, amplitude: 0.92, lift: 0.5, glide: 0.35 }),
  }));
  const presence = useRef(0);

  const flock = useMemo(() => {
    const random = createRandom(seed ^ 0x62a3e9f1);
    return birds > 0 ? createSwarm(birds, createBirdGeometry(), materials.bird.material, birdPath, random) : null;
  }, [birds, materials, seed]);
  const flutter = useMemo(() => {
    const random = createRandom(seed ^ 0x3b9ac9ff);
    return butterflies > 0
      ? createSwarm(
          butterflies,
          createButterflyGeometry(),
          materials.butterfly.material,
          butterflyPath,
          random,
          BUTTERFLY_TINTS,
        )
      : null;
  }, [butterflies, materials, seed]);

  useEffect(
    () => () => {
      for (const swarm of [flock, flutter]) {
        swarm?.mesh.geometry.dispose();
        swarm?.mesh.dispose();
      }
    },
    [flock, flutter],
  );
  useEffect(
    () => () => {
      materials.bird.material.dispose();
      materials.butterfly.material.dispose();
    },
    [materials],
  );

  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime;
    presence.current += ((dimmed ? 0 : 1) - presence.current) * Math.min(1, delta * 1.4);
    // de noite os dois descansam: quem aparece sao os vagalumes
    const awake = presence.current * Math.max(0, 1 - ATMOSPHERE.night * 1.6);
    materials.bird.uniforms.uTime.value = time;
    materials.butterfly.uniforms.uTime.value = time;

    if (flock) {
      flock.mesh.visible = awake > 0.02;
      flock.paths.forEach((path, index) => fly(path, time, 0.92 * awake, 2.4, flock.mesh, index));
      flock.mesh.instanceMatrix.needsUpdate = true;
    }
    if (flutter) {
      flutter.mesh.visible = awake > 0.02;
      flutter.paths.forEach((path, index) => fly(path, time, 0.15 * awake, 0.6, flutter.mesh, index));
      flutter.mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      {flock ? <primitive object={flock.mesh} dispose={null} /> : null}
      {flutter ? <primitive object={flutter.mesh} dispose={null} /> : null}
    </>
  );
}
