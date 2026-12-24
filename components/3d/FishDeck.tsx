"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { Carpentry, createWoodMaterial } from "@/lib/environment/carpentry";
import { DECK, POOL } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";
import { terrainHeight, WATER_LEVEL } from "@/lib/environment/terrain";
import { createFish, stepFish } from "@/lib/garden/fish";
import { createFishBody, createFishFins, createFishSkin, FISH, type FishKind } from "@/lib/garden/fishGeometry";
import { useFocus } from "@/lib/garden/focus";
import { detailLevel } from "@/lib/garden/specimens";

/** Tablado de madeira sobre o poco e o cardume que vive nele. */

const KINDS: FishKind[] = ["kohaku", "yamabuki", "kohaku", "angel", "yamabuki", "kohaku", "angel", "kohaku", "yamabuki"];
const PELLETS = 36;
/** segundos que a comida dura */
const MEAL = 9;
const GLOW = 14;

function buildDeck() {
  const wood = new Carpentry(91);
  const random = createRandom(17);
  const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const plank = { color: "#8A6A45", spread: 0.18 };
  const post = { color: "#5A4330", spread: 0.12 };
  const width = DECK.x1 - DECK.x0;
  for (let z = DECK.z0; z < DECK.z1; z += 0.26) {
    const jut = (random() - 0.5) * 0.08;
    wood.beam(at(DECK.x0 - 0.06 + jut, DECK.y - 0.035, z + 0.12), at(DECK.x0 + width + 0.06 + jut, DECK.y - 0.035, z + 0.12), 0.235, 0.06, plank);
  }
  for (const x of [DECK.x0 + 0.15, (DECK.x0 + DECK.x1) / 2, DECK.x1 - 0.15])
    wood.beam(at(x, DECK.y - 0.14, DECK.z0), at(x, DECK.y - 0.14, DECK.z1), 0.14, 0.14, post);
  for (const x of [DECK.x0 + 0.08, DECK.x1 - 0.08]) {
    for (let z = DECK.z0 + 0.1; z < DECK.z1; z += 2) {
      const foot = Math.min(terrainHeight(x, z) - 0.3, DECK.y - 0.4);
      wood.beam(at(x, foot, z), at(x, DECK.y + 0.75, z), 0.13, 0.13, post, at(0, 0, 1));
    }
    // corrimao so dos lados: a ponta fica aberta para os peixes
    wood.beam(at(x, DECK.y + 0.74, DECK.z0 + 0.1), at(x, DECK.y + 0.74, DECK.z0 + 8.1), 0.09, 0.06, plank);
  }
  const mesh = new THREE.Mesh(wood.build(), createWoodMaterial({ wetLine: WATER_LEVEL }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.raycast = () => null;
  return mesh;
}

function buildFish(kind: FishKind, high: boolean) {
  const geometry = high ? createFishBody(kind) : createFishBody(kind, 10, 8);
  const glow = kind === "glowing";
  const skin = createFishSkin(kind);
  const material = new THREE.MeshPhysicalMaterial({
    map: skin,
    roughness: 0.34,
    metalness: 0.16,
    clearcoat: high ? 0.6 : 0,
    emissive: new THREE.Color(glow ? "#4dbfa4" : "#000000"),
    emissiveIntensity: 1.4,
  });
  const root = new THREE.Group();
  root.add(new THREE.Mesh(geometry, material));
  let tail: THREE.Object3D | null = null;
  if (high) {
    const fins = createFishFins(kind);
    const finMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      emissive: new THREE.Color(glow ? "#64b9aa" : "#000000"),
    });
    tail = new THREE.Mesh(fins.tail, finMaterial);
    tail.position.z = -FISH[kind].size[2] * 0.94;
    root.add(new THREE.Mesh(fins.body, finMaterial), tail);
    const eye = new THREE.SphereGeometry(0.035, 10, 8);
    const dark = new THREE.MeshStandardMaterial({ color: "#081214", roughness: 0.15 });
    for (const side of [1, -1]) {
      const ball = new THREE.Mesh(eye, dark);
      ball.position.set(side * FISH[kind].size[0] * 0.42, 0.05, FISH[kind].size[2] * 0.7);
      root.add(ball);
    }
  }
  root.scale.setScalar(FISH[kind].scale);
  root.traverse((object) => {
    object.raycast = () => null;
  });
  return { root, tail };
}

function dispose(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.geometry) return;
    mesh.geometry.dispose();
    const material = mesh.material as THREE.MeshStandardMaterial;
    material.map?.dispose();
    material.dispose();
  });
}

export function FishDeck({ animate, seed }: { animate: boolean; seed: number }) {
  const deck = useMemo(() => buildDeck(), []);
  const scene = useMemo(() => {
    const fish = createFish(KINDS.length + 1, seed);
    const group = new THREE.Group();
    const bodies = [...KINDS, "glowing" as const].map((kind) => {
      const body = { kind, low: buildFish(kind, false), high: null as ReturnType<typeof buildFish> | null, holder: new THREE.Group() };
      body.holder.add(body.low.root);
      group.add(body.holder);
      return body;
    });
    const pellets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.018, 6, 4),
      new THREE.MeshStandardMaterial({ color: "#c8883c", roughness: 0.8 }),
      PELLETS,
    );
    pellets.visible = false;
    pellets.frustumCulled = false;
    pellets.raycast = () => null;
    group.add(pellets);
    return { fish, bodies, pellets, group };
  }, [seed]);
  const [state] = useState(() => ({
    feed: useFocus.getState().pulses.feed,
    glow: useFocus.getState().pulses.glow,
    fedAt: -100,
    glowAt: -100,
    high: false,
    food: { x: POOL.x, z: POOL.z - 0.1 },
  }));

  useEffect(
    () => () => {
      deck.geometry.dispose();
      (deck.material as THREE.Material).dispose();
      dispose(scene.group);
    },
    [deck, scene],
  );

  useFrame(({ clock, camera }, delta) => {
    const time = clock.elapsedTime;
    const { pulses } = useFocus.getState();
    if (pulses.feed !== state.feed) {
      state.feed = pulses.feed;
      state.fedAt = time;
    }
    if (pulses.glow !== state.glow) {
      state.glow = pulses.glow;
      state.glowAt = time;
    }
    const fed = time - state.fedAt;
    if (animate || fed < MEAL) stepFish(scene.fish, time, delta, fed < MEAL ? state.food : null);

    state.high = detailLevel(state.high, Math.hypot(camera.position.x - POOL.x, camera.position.z - POOL.z) - POOL.radius);
    scene.bodies.forEach((body, i) => {
      const f = scene.fish[i];
      // o luminoso so aparece quando chamado
      body.holder.visible = body.kind !== "glowing" || time - state.glowAt < GLOW;
      if (state.high && !body.high) {
        body.high = buildFish(body.kind, true);
        body.holder.add(body.high.root);
      }
      if (body.high) body.high.root.visible = state.high;
      body.low.root.visible = !state.high;
      body.holder.position.set(f.x, f.y, f.z);
      const sway = Math.sin(f.beat);
      body.holder.rotation.y = f.heading + sway * 0.07;
      if (body.high?.tail) body.high.tail.rotation.y = sway * 0.45;
    });

    scene.pellets.visible = fed < MEAL * 0.8;
    if (scene.pellets.visible) {
      const matrix = new THREE.Matrix4();
      for (let i = 0; i < PELLETS; i += 1) {
        const angle = i * 2.39996;
        const out = 0.55 * Math.sqrt((i + 0.5) / PELLETS);
        // cai, boia e vai sendo comida
        const y = Math.max(WATER_LEVEL + 0.01, WATER_LEVEL + 1 + (i % 5) * 0.1 - fed * 1.8);
        const size = fed > 2 + (i / PELLETS) * 5 ? 0 : 1;
        matrix.makeScale(size, size, size).setPosition(state.food.x + Math.cos(angle) * out, y, state.food.z + Math.sin(angle) * out);
        scene.pellets.setMatrixAt(i, matrix);
      }
      scene.pellets.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <primitive object={deck} dispose={null} />
      <primitive object={scene.group} dispose={null} />
    </>
  );
}
