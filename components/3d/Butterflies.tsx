"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { GREENHOUSE } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";
import { createButterfly, stepButterfly, type Point } from "@/lib/garden/flight";
import { useFocus } from "@/lib/garden/focus";
import { GREENHOUSE_BEDS, PLANTER_HEIGHT } from "@/lib/garden/greenhouse";
import { createWingTexture, WINGS, type WingKind } from "@/lib/garden/wings";

/** As borboletas da estufa: voam, pousam nas flores e atendem aos botoes. */

const COUNT = 18;
const KINDS = Object.keys(WINGS) as WingKind[];

function build(seed: number) {
  const textures = Object.fromEntries(KINDS.map((kind) => [kind, createWingTexture(kind)])) as Record<WingKind, THREE.DataTexture>;
  const materials = Object.fromEntries(
    KINDS.map((kind) => [
      kind,
      new THREE.MeshPhysicalMaterial({
        map: textures[kind],
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness: kind === "morpho" ? 0.25 : 0.6,
        metalness: kind === "morpho" ? 0.35 : 0,
        iridescence: kind === "morpho" ? 1 : 0,
        emissive: "#ffffff",
        emissiveMap: textures[kind],
        emissiveIntensity: 0.18,
      }),
    ]),
  ) as Record<WingKind, THREE.MeshPhysicalMaterial>;
  // asa no plano do chao, raiz no eixo do corpo, ponta para +x
  const wing = new THREE.PlaneGeometry(1, 1, 8, 8).rotateX(Math.PI / 2).translate(0.5, 0, 0);
  const position = wing.getAttribute("position");
  for (let i = 0; i < position.count; i += 1) position.setY(i, Math.sin(position.getX(i) * Math.PI) * 0.06);
  wing.computeVertexNormals();
  const flesh = new THREE.MeshStandardMaterial({ color: "#1E1915", roughness: 0.8 });
  const ball = new THREE.SphereGeometry(1, 10, 8);
  const hair = new THREE.CylinderGeometry(1, 1, 1, 4).translate(0, 0.5, 0);

  const group = new THREE.Group();
  const swarm = Array.from({ length: COUNT }, (_, i) => {
    const kind = KINDS[i % KINDS.length];
    const span = WINGS[kind].span;
    const root = new THREE.Group();
    const wings = [1, -1].map((side) => {
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(wing, materials[kind]);
      mesh.scale.set(side * span, span, span);
      pivot.add(mesh);
      root.add(pivot);
      return pivot;
    });
    const body = new THREE.Group();
    const part = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => {
      const mesh = new THREE.Mesh(ball, flesh);
      mesh.position.set(x, y, z);
      mesh.scale.set(rx, ry, rz);
      body.add(mesh);
    };
    part(0, 0, span * 0.27, span * 0.06, span * 0.06, span * 0.06);
    part(0, 0, span * 0.1, span * 0.055, span * 0.055, span * 0.13);
    part(0, 0, -span * 0.16, span * 0.04, span * 0.04, span * 0.2);
    for (const side of [1, -1]) {
      const feeler = new THREE.Mesh(hair, flesh);
      feeler.position.set(side * span * 0.03, span * 0.03, span * 0.3);
      feeler.rotation.set(1.1, 0, -side * 0.45);
      feeler.scale.set(span * 0.006, span * 0.3, span * 0.006);
      body.add(feeler);
    }
    root.add(body);
    root.traverse((object) => {
      object.raycast = () => null;
    });
    group.add(root);
    return { root, wings, body, flight: createButterfly(seed + i * 31), rest: 0, flower: i % GREENHOUSE_BEDS.length, timer: (i % 7) + 2 };
  });
  const dispose = () => {
    [wing, ball, hair, flesh, ...Object.values(materials), ...Object.values(textures)].forEach((item) => item.dispose());
  };
  return { group, swarm, dispose };
}

export function Butterflies({ seed }: { seed: number }) {
  const scene = useMemo(() => build(seed), [seed]);
  const [state] = useState(() => ({ random: createRandom(seed ^ 0x5be0cd19), flock: useFocus.getState().pulses.flock, flockAt: -100, time: 0 }));
  useEffect(() => () => scene.dispose(), [scene]);

  useFrame(({ camera }, delta) => {
    const distance = Math.hypot(camera.position.x - GREENHOUSE.x, camera.position.z - GREENHOUSE.z);
    scene.group.visible = distance < 40;
    if (!scene.group.visible) return;
    const { on, pulses, focus } = useFocus.getState();
    const dt = Math.min(0.05, delta) * (on.slow ? 0.22 : 1);
    state.time += dt;
    if (pulses.flock !== state.flock) {
      state.flock = pulses.flock;
      state.flockAt = state.time;
    }
    const flocking = state.time - state.flockAt < 6;
    const lure = on.lure ? GREENHOUSE_BEDS.find((bed) => bed.id === focus) : undefined;

    scene.swarm.forEach((one, i) => {
      one.timer -= dt;
      if (one.timer <= 0) {
        one.timer = 4 + state.random() * 7;
        one.flower = Math.floor(state.random() * GREENHOUSE_BEDS.length);
      }
      const bed = lure ?? GREENHOUSE_BEDS[one.flower];
      const target: Point = flocking
        ? { x: GREENHOUSE.x + Math.cos(state.time * 1.3 + i) * 2.5, y: GREENHOUSE.floor + 2.4 + Math.sin(i * 2.1) * 0.5, z: GREENHOUSE.z + Math.sin(state.time * 1.3 + i) * 2 }
        : {
            x: bed.x + Math.cos(i * 2.39996) * 0.3,
            y: GREENHOUSE.floor + PLANTER_HEIGHT + 0.55 + (i % 4) * 0.09,
            z: bed.z + Math.sin(i * 2.39996) * 0.3,
          };
      const b = one.flight;
      const landed = !flocking && Math.hypot(b.x - target.x, b.y - target.y, b.z - target.z) < 0.09;
      one.rest += ((landed ? 1 : 0) - one.rest) * Math.min(1, dt * 4);
      if (landed) {
        b.vx = b.vy = b.vz = 0;
        b.flap += dt * 2.2;
      } else {
        stepButterfly(b, target, state.time, dt);
      }
      // em voo bate largo; pousada abre e fecha devagar
      const lift = landed ? 0.75 + Math.sin(b.flap) * 0.6 : 0.2 + Math.sin(b.flap) * 0.95 * b.amplitude;
      one.wings[0].rotation.z = lift;
      one.wings[1].rotation.z = -lift;
      one.root.position.set(b.x, b.y + (landed ? 0 : Math.sin(b.flap) * 0.012), b.z);
      one.root.rotation.set(-0.25 * (1 - one.rest), b.yaw, 0, "YXZ");
      one.body.visible = camera.position.distanceToSquared(one.root.position) < 64;
    });
  });

  return <primitive object={scene.group} dispose={null} />;
}
