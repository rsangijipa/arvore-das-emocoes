"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

import { terrainHeight } from "@/lib/environment/terrain";
import { createRandom } from "@/lib/environment/random";
import { createCordyline } from "@/lib/garden/cordyline";
import { useFocus } from "@/lib/garden/focus";
import { detailLevel, specimenById } from "@/lib/garden/specimens";
import { attachAtmosphere } from "@/lib/graphics/atmosphere";

const SPOT = specimenById("cordyline")!;
const RAIN_DROPS = 420;
const RAIN_TOP = 2.6;

/** brisa, chuva e toque: a folha inteira balanca, mais na ponta */
function swaying(material: THREE.Material, uniforms: Record<string, THREE.IUniform>) {
  material.onBeforeCompile = (shader) => {
    attachAtmosphere(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec2 aSway;
        uniform float uTime;
        uniform float uWind;
        uniform float uTapAge;`,
      )
      .replace(
        "#include <project_vertex>",
        `float tip = aSway.x * aSway.x;
        float swing = sin(uTime * 1.6 + aSway.y) * 0.012 * uWind;
        // toque: oscilacao que morre em poucos segundos
        swing += sin(uTapAge * 13.0 + aSway.y * 0.4) * exp(-uTapAge * 1.8) * 0.09;
        vec4 moved = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          moved = instanceMatrix * moved;
        #endif
        moved.y += swing * tip;
        vec4 mvPosition = modelViewMatrix * moved;
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  material.customProgramCacheKey = () => "cordyline-v1";
}

function buildHigh(leafMaterial: THREE.Material, dropMaterial: THREE.Material) {
  const { geometry, drops } = createCordyline("high");
  const plant = new THREE.Mesh(geometry, leafMaterial);
  plant.castShadow = true;
  plant.receiveShadow = true;
  plant.raycast = () => null;

  const bead = new THREE.SphereGeometry(1, 12, 8).scale(1, 0.65, 1);
  const traits = new Float32Array(drops.length * 2);
  const beads = new THREE.InstancedMesh(bead, dropMaterial, drops.length);
  const matrix = new THREE.Matrix4();
  drops.forEach((drop, i) => {
    matrix.makeScale(drop.size, drop.size, drop.size).setPosition(drop.position);
    beads.setMatrixAt(i, matrix);
    traits.set(drop.sway, i * 2);
  });
  bead.setAttribute("aSway", new THREE.InstancedBufferAttribute(traits, 2));
  beads.frustumCulled = false;
  beads.raycast = () => null;

  const group = new THREE.Group();
  group.add(plant, beads);
  return group;
}

export function createRain() {
  const random = createRandom(9901);
  const seeds = new Float32Array(RAIN_DROPS * 2 * 4);
  for (let i = 0; i < RAIN_DROPS; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 1.4;
    const fall = random();
    for (let end = 0; end < 2; end += 1) seeds.set([Math.cos(angle) * radius, fall, Math.sin(angle) * radius, end], (i * 2 + end) * 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RAIN_DROPS * 6), 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute vec4 aSeed; uniform float uTime;
      void main() {
        float y = ${RAIN_TOP.toFixed(1)} * (1.0 - fract(aSeed.y + uTime * 1.5)) + aSeed.w * 0.09;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(aSeed.x, y, aSeed.z, 1.0);
      }`,
    fragmentShader: `void main() { gl_FragColor = vec4(0.82, 0.88, 0.95, 0.38); }`,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.raycast = () => null;
  lines.visible = false;
  return lines;
}

export function Cordyline({ breeze }: { breeze: number }) {
  const [kit] = useState(() => {
    const uniforms = { uTime: { value: 0 }, uWind: { value: 1 }, uTapAge: { value: 100 } };
    const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, side: THREE.DoubleSide });
    const water = new THREE.MeshPhysicalMaterial({ color: "#dfeee8", roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.45, envMapIntensity: 2 });
    swaying(leaf, uniforms);
    swaying(water, uniforms);
    return { uniforms, leaf, water, tappedAt: -100, taps: useFocus.getState().pulses.tap };
  });

  const scene = useMemo(() => {
    const low = new THREE.Mesh(createCordyline("low").geometry, kit.leaf);
    low.raycast = () => null;
    const group = new THREE.Group();
    group.position.set(SPOT.x, terrainHeight(SPOT.x, SPOT.z), SPOT.z);
    const rain = createRain();
    group.add(low, rain);
    return { group, low, rain, high: null as THREE.Group | null };
  }, [kit]);

  useEffect(
    () => () => {
      scene.group.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
      });
      (scene.rain.material as THREE.Material).dispose();
    },
    [scene],
  );
  useEffect(
    () => () => {
      kit.leaf.dispose();
      kit.water.dispose();
    },
    [kit],
  );

  useFrame(({ camera, clock }) => {
    const time = clock.elapsedTime;
    const { focus, on, pulses } = useFocus.getState();
    const rain = focus === "cordyline" && Boolean(on.rain);
    const taps = pulses.tap;
    if (taps !== kit.taps) {
      kit.taps = taps;
      kit.tappedAt = time;
    }
    if (breeze > 0) kit.uniforms.uTime.value = time;
    else kit.uniforms.uTime.value = 0;
    kit.uniforms.uWind.value = breeze + (rain ? 2 : 0);
    kit.uniforms.uTapAge.value = time - kit.tappedAt;
    scene.rain.visible = rain;
    if (rain) (scene.rain.material as THREE.ShaderMaterial).uniforms.uTime.value = time;

    // a versao detalhada so e construida na primeira aproximacao
    const distance = Math.hypot(camera.position.x - SPOT.x, camera.position.z - SPOT.z);
    const near = detailLevel(!scene.low.visible, distance);
    if (near && !scene.high) {
      scene.high = buildHigh(kit.leaf, kit.water);
      scene.group.add(scene.high);
    }
    if (scene.high) scene.high.visible = near;
    scene.low.visible = !near;
  });

  return <primitive object={scene.group} dispose={null} />;
}
