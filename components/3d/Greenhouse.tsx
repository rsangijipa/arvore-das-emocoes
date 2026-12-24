"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { Butterflies } from "@/components/3d/Butterflies";
import { GardenBeds } from "@/components/3d/GardenBeds";
import { Carpentry, createWoodMaterial } from "@/lib/environment/carpentry";
import { GREENHOUSE } from "@/lib/environment/landmarks";
import { createRandom } from "@/lib/environment/random";
import { useFocus } from "@/lib/garden/focus";
import { FOUNTAIN, GREENHOUSE_BEDS, LAB, NURSERY, PLANTER, PLANTER_HEIGHT } from "@/lib/garden/greenhouse";
import { createMistTexture, createSoilTexture, createStoneTexture } from "@/lib/garden/textures";
import { createWingTexture } from "@/lib/garden/wings";
import { walkerPose } from "@/lib/garden/walker";

/**
 * A estufa: alvenaria baixa, esquadria de ferro, vidro embacado, canteiros de
 * madeira, fonte, viveiro, bancada e cestos pendurados com fisica de pendulo.
 */

const { x: CX, z: CZ, halfX: HX, halfZ: HZ, floor: Y, wall: WALL, ridge: RIDGE, door: DOOR } = GREENHOUSE;
const KNEE = 0.55;
const DROPS = 90;

type V3 = [number, number, number];
const vec = (p: V3) => new THREE.Vector3(...p);

/** barra de secao quadrada entre dois pontos */
function bar(from: V3, to: V3, size: number) {
  const axis = vec(to).sub(vec(from));
  const geometry = new THREE.BoxGeometry(size, size, axis.length());
  geometry.lookAt(axis);
  geometry.translate(...(vec(from).add(vec(to)).multiplyScalar(0.5).toArray() as V3));
  return geometry;
}

/** quadrilatero com uv em metros / 3 */
function pane(corners: V3[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(corners.flat(), 3));
  const wide = vec(corners[1]).distanceTo(vec(corners[0])) / 3;
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, wide, 0, wide, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

function box(x: number, y: number, z: number, w: number, h: number, d: number, tile = 2.4) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  // uv proporcional ao tamanho, para a pedra nao esticar
  const uv = geometry.getAttribute("uv");
  const normal = geometry.getAttribute("normal");
  for (let i = 0; i < uv.count; i += 1) {
    const u = Math.abs(normal.getX(i)) > 0.5 ? d : w;
    const v = Math.abs(normal.getY(i)) > 0.5 ? d : h;
    uv.setXY(i, (uv.getX(i) * u) / tile, (uv.getY(i) * v) / tile);
  }
  geometry.translate(x, y, z);
  return geometry;
}

function solid(geometries: THREE.BufferGeometry[], material: THREE.Material, shadow = true) {
  const merged = mergeGeometries(geometries)!;
  for (const geometry of geometries) geometry.dispose();
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.raycast = () => null;
  return mesh;
}

function buildStructure() {
  const x0 = CX - HX;
  const x1 = CX + HX;
  const z0 = CZ - HZ;
  const z1 = CZ + HZ;
  const top = Y + WALL;
  const peak = Y + RIDGE;
  const knee = Y + KNEE;

  const stone = createStoneTexture();
  const stoneMaterial = new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 1.6, roughness: 0.9 });
  const iron = new THREE.MeshStandardMaterial({ color: "#1F3A33", roughness: 0.45, metalness: 0.75 });
  const mist = createMistTexture();
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#DCF2EC",
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: 0.3,
    alphaMap: mist,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.8,
    clearcoat: 1,
  });

  const doorZ0 = CZ - DOOR / 2;
  const doorZ1 = CZ + DOOR / 2;
  const masonry = [
    box(CX, Y - 0.12, CZ, HX * 2 + 0.3, 0.26, HZ * 2 + 0.3),
    box(CX, Y + KNEE / 2, z0, HX * 2 + 0.24, KNEE, 0.24),
    box(CX, Y + KNEE / 2, z1, HX * 2 + 0.24, KNEE, 0.24),
    box(x0, Y + KNEE / 2, CZ, 0.24, KNEE, HZ * 2),
    box(x1, Y + KNEE / 2, (z0 + doorZ0) / 2, 0.24, KNEE, doorZ0 - z0),
    box(x1, Y + KNEE / 2, (doorZ1 + z1) / 2, 0.24, KNEE, z1 - doorZ1),
    box(x1 + 0.45, Y - 0.14, CZ, 0.6, 0.18, DOOR + 0.3),
  ];

  const frame: THREE.BufferGeometry[] = [];
  const panes: THREE.BufferGeometry[] = [];
  // paredes longas: montante a cada 1,25 m e caibros ate a cumeeira
  for (let i = 0; i <= 8; i += 1) {
    const x = x0 + (i / 8) * HX * 2;
    for (const z of [z0, z1]) {
      frame.push(bar([x, knee, z], [x, top, z], 0.07), bar([x, top, z], [x, peak, CZ], 0.06));
    }
    if (i === 8) continue;
    const next = x + HX / 4;
    for (const z of [z0, z1]) {
      panes.push(pane([[x, knee, z], [next, knee, z], [next, top, z], [x, top, z]]));
      panes.push(pane([[x, top, z], [next, top, z], [next, peak, CZ], [x, peak, CZ]]));
    }
  }
  for (const z of [z0, z1]) {
    for (const y of [knee, top, (knee + top) / 2]) frame.push(bar([x0, y, z], [x1, y, z], 0.05));
    frame.push(bar([x0, (top + peak) / 2, (z + CZ) / 2], [x1, (top + peak) / 2, (z + CZ) / 2], 0.035));
  }
  frame.push(bar([x0, peak, CZ], [x1, peak, CZ], 0.11));
  // cumeeira rendilhada
  for (let x = x0 + 0.3; x < x1; x += 0.3) frame.push(new THREE.TorusGeometry(0.09, 0.014, 5, 12).translate(x, peak + 0.14, CZ));

  // empenas: a da porta tem o vao no meio
  for (const x of [x0, x1]) {
    const cuts = x === x1 ? [z0, z0 + (doorZ0 - z0) / 2, doorZ0, doorZ1, doorZ1 + (z1 - doorZ1) / 2, z1] : [z0, CZ - 2.4, CZ - 0.8, CZ + 0.8, CZ + 2.4, z1];
    const roof = (z: number) => peak - (Math.abs(z - CZ) / HZ) * (RIDGE - WALL);
    for (let i = 0; i < cuts.length; i += 1) frame.push(bar([x, x === x1 && i > 1 && i < 4 ? Y : knee, cuts[i]], [x, roof(cuts[i]), cuts[i]], 0.07));
    for (let i = 1; i < cuts.length; i += 1) {
      const a = cuts[i - 1];
      const b = cuts[i];
      const door = x === x1 && i === 3;
      if (!door) panes.push(pane([[x, knee, a], [x, knee, b], [x, top, b], [x, top, a]]));
      panes.push(pane([[x, top, a], [x, top, b], [x, roof(b), b], [x, roof(a), a]]));
    }
    frame.push(bar([x, top, z0], [x, top, z1], 0.06), bar([x, top, z0], [x, peak, CZ], 0.08), bar([x, top, z1], [x, peak, CZ], 0.08));
  }
  // folha da porta, aberta para fora
  const hinge: V3 = [x1, Y, doorZ1];
  const swing: V3 = [x1 + DOOR * 0.82, Y, doorZ1 + DOOR * 0.55];
  for (const y of [0.05, 1.05, 2.25]) frame.push(bar([hinge[0], Y + y, hinge[2]], [swing[0], Y + y, swing[2]], 0.07));
  frame.push(bar([swing[0], Y, swing[2]], [swing[0], Y + 2.25, swing[2]], 0.07));
  panes.push(pane([[hinge[0], Y + 0.05, hinge[2]], [swing[0], Y + 0.05, swing[2]], [swing[0], Y + 2.25, swing[2]], [hinge[0], Y + 2.25, hinge[2]]]));

  const group = new THREE.Group();
  group.add(solid(masonry, stoneMaterial), solid(frame, iron));
  const glazing = solid(panes, glass, false);
  glazing.renderOrder = 2;
  group.add(glazing);

  // canteiros de tabua com terra
  const wood = new Carpentry(57);
  const soil = createSoilTexture();
  const beds: THREE.BufferGeometry[] = [];
  for (const bed of GREENHOUSE_BEDS) {
    const { halfX, halfZ } = PLANTER;
    for (let course = 0; course < 3; course += 1) {
      const y = Y + 0.08 + course * 0.15;
      for (const side of [-1, 1]) {
        wood.beam(vec([bed.x - halfX, y, bed.z + side * halfZ]), vec([bed.x + halfX, y, bed.z + side * halfZ]), 0.05, 0.14, { color: "#7C5530" });
        wood.beam(vec([bed.x + side * halfX, y, bed.z - halfZ]), vec([bed.x + side * halfX, y, bed.z + halfZ]), 0.05, 0.14, { color: "#7C5530" });
      }
    }
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        wood.beam(vec([bed.x + sx * halfX, Y, bed.z + sz * halfZ]), vec([bed.x + sx * halfX, Y + 0.52, bed.z + sz * halfZ]), 0.09, 0.09, { color: "#4E3520" }, vec([0, 0, 1]));
    beds.push(box(bed.x, Y + PLANTER_HEIGHT - 0.05, bed.z, halfX * 2 - 0.06, 0.1, halfZ * 2 - 0.06, 0.9));
  }
  // bancada do naturalista e prateleira do viveiro
  for (const stand of [LAB, NURSERY]) {
    wood.beam(vec([stand.x, Y + 0.82, stand.z - 0.62]), vec([stand.x, Y + 0.82, stand.z + 0.62]), 0.7, 0.07, { color: "#8D6438" });
    for (const sx of [-0.3, 0.3])
      for (const sz of [-0.55, 0.55])
        wood.beam(vec([stand.x + sx, Y, stand.z + sz]), vec([stand.x + sx, Y + 0.8, stand.z + sz]), 0.07, 0.07, { color: "#4E3520" }, vec([0, 0, 1]));
  }
  for (const sz of [-0.55, 0.55]) wood.beam(vec([NURSERY.x - 0.3, Y + 0.85, NURSERY.z + sz]), vec([NURSERY.x - 0.3, Y + 1.75, NURSERY.z + sz]), 0.06, 0.06, { color: "#4E3520" }, vec([0, 0, 1]));
  wood.beam(vec([NURSERY.x - 0.3, Y + 1.72, NURSERY.z - 0.6]), vec([NURSERY.x - 0.3, Y + 1.72, NURSERY.z + 0.6]), 0.06, 0.06, { color: "#4E3520" });
  const timber = new THREE.Mesh(wood.build(), createWoodMaterial());
  timber.castShadow = true;
  timber.receiveShadow = true;
  timber.raycast = () => null;
  group.add(timber, solid(beds, new THREE.MeshStandardMaterial({ map: soil, bumpMap: soil, bumpScale: 3, roughness: 1 }), false));
  return group;
}

/** fonte de pedra: tanque torneado, coluna, agua com aneis e gotas que caem de verdade */
function buildFountain() {
  const group = new THREE.Group();
  group.position.set(FOUNTAIN.x, Y, FOUNTAIN.z);
  const stone = createStoneTexture();
  const material = new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 1, roughness: 0.75, side: THREE.DoubleSide });
  const lathe = (profile: [number, number][]) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  group.add(
    solid(
      [
        lathe([[0, 0], [0.62, 0], [0.68, 0.1], [0.6, 0.18], [0.66, 0.42], [0.72, 0.46], [0.6, 0.48], [0.55, 0.24], [0, 0.22]]),
        lathe([[0.14, 0.2], [0.09, 0.4], [0.07, 0.7], [0.11, 0.78], [0.3, 0.86], [0.32, 0.92], [0.26, 0.92], [0.05, 0.88], [0.05, 1], [0, 1.04]]),
      ],
      material,
    ),
  );
  const water = new THREE.Mesh(
    new THREE.RingGeometry(0.001, 0.59, 48, 14).rotateX(-Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: "#3F7C78", roughness: 0.03, metalness: 0.15, transparent: true, opacity: 0.82, envMapIntensity: 2.2 }),
  );
  water.position.y = 0.41;
  water.raycast = () => null;
  const drops = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.012, 6, 5),
    new THREE.MeshPhysicalMaterial({ color: "#DFF6FF", roughness: 0.05, transparent: true, opacity: 0.8, emissive: "#24404a" }),
    DROPS,
  );
  drops.frustumCulled = false;
  drops.raycast = () => null;
  group.add(water, drops);
  return { group, water, drops };
}

/** viveiro e bancada: ovos, lagarta, crisalidas, frascos, lupa, livro e luminaria */
function buildCollection() {
  const group = new THREE.Group();
  const standard = (color: string, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.raycast = () => null;
    parent.add(mesh);
    return mesh;
  };
  const random = createRandom(303);
  const shell = new THREE.LatheGeometry([[0, 0], [0.018, 0.015], [0.034, 0.06], [0.03, 0.1], [0.012, 0.13], [0, 0.14]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  const jade = new THREE.MeshPhysicalMaterial({ color: "#6FBF73", roughness: 0.25, clearcoat: 1, emissive: "#123016" });
  const gilt = standard("#D9B14A", 0.3, 0.8);
  const chrysalides = Array.from({ length: 6 }, (_, i) => {
    const holder = new THREE.Group();
    holder.position.set(NURSERY.x - 0.3, Y + 1.69, NURSERY.z - 0.45 + i * 0.18);
    add(shell, jade, 0, -0.16, 0, holder);
    add(new THREE.TorusGeometry(0.031, 0.004, 5, 14).rotateX(Math.PI / 2), gilt, 0, -0.075, 0, holder);
    add(new THREE.CylinderGeometry(0.002, 0.002, 0.03), standard("#D8D2C4"), 0, -0.012, 0, holder);
    group.add(holder);
    return { holder, phase: random() * 6 };
  });

  // o ciclo: folha com ovos, lagarta, crisalida e o adulto que sai
  const leaf = add(new THREE.CircleGeometry(0.19, 20).rotateX(-Math.PI / 2), standard("#3F7A2C", 0.7), NURSERY.x + 0.1, Y + 0.862, NURSERY.z);
  leaf.scale.z = 0.65;
  const eggs = new THREE.Group();
  for (let i = 0; i < 14; i += 1) add(new THREE.SphereGeometry(0.009, 8, 6), standard("#F4EFC8", 0.35), NURSERY.x + 0.1 + (random() - 0.5) * 0.16, Y + 0.872, NURSERY.z + (random() - 0.5) * 0.1, eggs);
  const larva = new THREE.Group();
  const rings = ["#F2C32B", "#171310", "#F7F4E8"];
  const segments = Array.from({ length: 13 }, (_, i) => add(new THREE.SphereGeometry(0.02 - Math.abs(i - 6) * 0.0009, 10, 8), standard(rings[i % 3]), 0, 0, 0, larva));
  larva.position.set(NURSERY.x + 0.1, Y + 0.885, NURSERY.z);
  const pupa = add(shell, jade, NURSERY.x + 0.1, Y + 0.86, NURSERY.z);
  const adult = new THREE.Group();
  const texture = createWingTexture("monarch");
  const wingMaterial = new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
  const wingGeometry = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2).translate(0.5, 0, 0);
  const wings = [1, -1].map((side) => {
    const pivot = new THREE.Group();
    add(wingGeometry, wingMaterial, 0, 0, 0, pivot).scale.set(side * 0.17, 0.17, 0.17);
    adult.add(pivot);
    return pivot;
  });
  group.add(eggs, larva, adult);

  // bancada
  const crystal = new THREE.MeshPhysicalMaterial({ color: "#D6F0EA", roughness: 0.03, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i += 1) {
    const z = LAB.z - 0.45 + i * 0.2;
    add(new THREE.CylinderGeometry(0.065, 0.065, 0.17, 18, 1, true), crystal, LAB.x - 0.18, Y + 0.94, z);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.022, 18), gilt, LAB.x - 0.18, Y + 1.035, z);
    add(new THREE.SphereGeometry(0.03, 10, 8), standard(["#C8632D", "#5C8A3A", "#7A4FA0", "#D8B33A"][i], 0.8), LAB.x - 0.18, Y + 0.885, z);
  }
  add(new THREE.BoxGeometry(0.34, 0.035, 0.26), standard("#6E2F28", 0.8), LAB.x + 0.08, Y + 0.873, LAB.z + 0.3).rotation.y = 0.3;
  add(new THREE.BoxGeometry(0.32, 0.012, 0.24), standard("#EFE6CC", 0.9), LAB.x + 0.08, Y + 0.896, LAB.z + 0.3).rotation.y = 0.3;
  add(new THREE.TorusGeometry(0.075, 0.01, 8, 28).rotateX(Math.PI / 2), gilt, LAB.x + 0.12, Y + 0.868, LAB.z - 0.12);
  add(new THREE.CircleGeometry(0.07, 24).rotateX(-Math.PI / 2), crystal, LAB.x + 0.12, Y + 0.868, LAB.z - 0.12);
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8).rotateZ(Math.PI / 2), standard("#3A2718"), LAB.x + 0.26, Y + 0.868, LAB.z - 0.12);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), gilt, LAB.x - 0.1, Y + 1.03, LAB.z + 0.5);
  const shade = new THREE.MeshStandardMaterial({ color: "#2F5B4C", roughness: 0.5, side: THREE.DoubleSide, emissive: "#000000" });
  add(new THREE.CylinderGeometry(0.05, 0.12, 0.11, 20, 1, true), shade, LAB.x - 0.1, Y + 1.24, LAB.z + 0.5);
  const lamp = new THREE.PointLight("#FFC978", 0, 3.5, 2);
  lamp.position.set(LAB.x - 0.1, Y + 1.18, LAB.z + 0.5);
  group.add(lamp);

  return { group, chrysalides, eggs, larva, segments, pupa, adult, wings, lamp, shade };
}

/** cestos pendurados na cumeeira; cada um e um pendulo amortecido */
function buildBaskets() {
  const group = new THREE.Group();
  const coir = new THREE.MeshStandardMaterial({ color: "#6B4A2C", roughness: 1, side: THREE.DoubleSide });
  const wire = new THREE.MeshStandardMaterial({ color: "#22201C", roughness: 0.4, metalness: 0.7 });
  const green = new THREE.MeshStandardMaterial({ color: "#3C7A2E", roughness: 0.6, side: THREE.DoubleSide });
  const random = createRandom(811);
  const bowl = new THREE.SphereGeometry(0.2, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const frond = new THREE.PlaneGeometry(0.07, 0.34, 1, 6).translate(0, -0.17, 0);
  const curl = frond.getAttribute("position");
  for (let i = 0; i < curl.count; i += 1) {
    const t = -curl.getY(i) / 0.34;
    curl.setXYZ(i, curl.getX(i) * (1 - t * 0.85), curl.getY(i) * t, t * 0.14 + Math.sin(t * 3) * 0.05);
  }
  frond.computeVertexNormals();
  const leaves = mergeGeometries(
    Array.from({ length: 46 }, (_, i) =>
      frond.clone().scale(1, 0.6 + random() * 0.9, 1).rotateX(random() * 0.3 - 0.15).translate(0, 0, 0.14).rotateY(i * 2.39996),
    ),
  )!;
  const swings = [
    [CX - 2.6, CZ - 0.5],
    [CX + 0.4, CZ + 0.55],
    [CX + 3.2, CZ - 0.55],
    [CX - 4.2, CZ + 1.3],
  ].map(([x, z]) => {
    const pivot = new THREE.Group();
    const top = Y + RIDGE - (Math.abs(z - CZ) / HZ) * (RIDGE - WALL);
    pivot.position.set(x, top, z);
    const drop = top - (Y + 2.3);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      const chain = new THREE.Mesh(bar([0, 0, 0], [Math.cos(a) * 0.18, -drop, Math.sin(a) * 0.18], 0.008), wire);
      pivot.add(chain);
    }
    const pot = new THREE.Mesh(bowl, coir);
    const plant = new THREE.Mesh(leaves, green);
    pot.position.y = plant.position.y = -drop;
    pot.castShadow = plant.castShadow = true;
    pivot.add(pot, plant);
    pivot.traverse((object) => {
      object.raycast = () => null;
    });
    group.add(pivot);
    return { pivot, x, z, ax: 0, az: 0, vx: 0, vz: 0, phase: random() * 6 };
  });
  return { group, swings };
}

function release(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.geometry) return;
    mesh.geometry.dispose();
    const material = mesh.material as THREE.MeshStandardMaterial;
    material.map?.dispose();
    material.alphaMap?.dispose();
    material.dispose();
  });
}

/** segundos do ciclo ovo, lagarta, crisalida, adulto */
const CYCLE = 16;

export function Greenhouse({ count, seed, breeze }: { count: number; seed: number; breeze: number }) {
  const structure = useMemo(() => buildStructure(), []);
  const fountain = useMemo(() => buildFountain(), []);
  const collection = useMemo(() => buildCollection(), []);
  const baskets = useMemo(() => buildBaskets(), []);
  const [state] = useState(() => ({ change: useFocus.getState().pulses.metamorphosis, born: -100, ripple: useFocus.getState().pulses.ripple, splash: -100, last: { x: 0, z: 0 } }));
  const [matrix] = useState(() => new THREE.Matrix4());

  useEffect(
    () => () => {
      [structure, fountain.group, collection.group, baskets.group].forEach(release);
    },
    [structure, fountain, collection, baskets],
  );

  useFrame(({ clock, camera }, delta) => {
    // de longe o vidro basta: o que ha dentro nao e desenhado
    const inside = Math.hypot(camera.position.x - CX, camera.position.z - CZ) < 34;
    fountain.group.visible = baskets.group.visible = inside;
    const time = clock.elapsedTime;
    const dt = Math.min(0.05, delta);
    const { on, pulses, focus } = useFocus.getState();

    // fonte: gotas em parabola a partir do bico e aneis onde caem
    if (pulses.ripple !== state.ripple) {
      state.ripple = pulses.ripple;
      if (focus === "fonte") state.splash = time;
    }
    const burst = Math.max(0, 1 - (time - state.splash) / 3);
    for (let i = 0; i < DROPS; i += 1) {
      const angle = i * 2.39996;
      const life = (time * 1.4 + i / DROPS) % 1;
      const t = life * 0.55;
      const out = (0.28 + burst * 0.18) * (t / 0.55);
      const y = 1.02 + (1.1 + burst * 1.6) * t - 4.9 * t * t;
      const size = y > 0.41 ? 1 : 0;
      matrix.makeScale(size, size * 1.6, size).setPosition(Math.cos(angle) * out, y, Math.sin(angle) * out);
      fountain.drops.setMatrixAt(i, matrix);
    }
    fountain.drops.instanceMatrix.needsUpdate = true;
    const surface = fountain.water.geometry.getAttribute("position");
    for (let i = 0; i < surface.count; i += 1) {
      const r = Math.hypot(surface.getX(i), surface.getZ(i));
      surface.setY(i, Math.sin(r * 46 - time * 9) * 0.005 * (1 + burst * 2.5) * (1 - r / 0.62));
    }
    surface.needsUpdate = true;
    fountain.water.geometry.computeVertexNormals();

    // viveiro
    for (const { holder, phase } of collection.chrysalides) holder.rotation.z = Math.sin(time * 1.7 + phase) * 0.09;
    if (pulses.metamorphosis !== state.change) {
      state.change = pulses.metamorphosis;
      state.born = time;
    }
    const age = time - state.born;
    const running = age < CYCLE;
    const { eggs, larva, segments, pupa, adult, wings } = collection;
    eggs.visible = !running || age < 3;
    larva.visible = running && age >= 3 && age < 8;
    pupa.visible = running && age >= 8 && age < 12;
    adult.visible = running && age >= 12;
    segments.forEach((segment, i) => {
      const grow = Math.min(1, 0.35 + (age - 3) / 4);
      segment.position.set((i - 6) * 0.025 * grow, Math.max(0, Math.sin(time * 6 - i * 0.7)) * 0.012, 0);
      segment.scale.setScalar(grow);
    });
    pupa.scale.setScalar(Math.min(1, (age - 8) / 1.5));
    if (adult.visible) {
      const fly = Math.max(0, age - 13.2);
      adult.position.set(NURSERY.x + 0.1 + fly * 0.35, Y + 0.95 + fly * fly * 0.12, NURSERY.z + Math.sin(fly * 3) * 0.1);
      const open = age < 13.2 ? 1.35 - (age - 12) : 0.2 + Math.sin(time * 22) * 0.9;
      wings[0].rotation.z = open;
      wings[1].rotation.z = -open;
    }

    // bancada
    const lit = Boolean(on.lamp);
    collection.lamp.intensity = lit ? 4 : 0;
    collection.shade.emissive.set(lit ? "#6b4a1c" : "#000000");

    // cestos: gravidade, amortecimento, brisa e o empurrao de quem passa
    const speed = Math.min(3, Math.hypot(walkerPose.x - state.last.x, walkerPose.z - state.last.z) / Math.max(dt, 0.001));
    state.last.x = walkerPose.x;
    state.last.z = walkerPose.z;
    for (const s of baskets.swings) {
      const gapX = s.x - walkerPose.x;
      const gapZ = s.z - walkerPose.z;
      const gap = Math.hypot(gapX, gapZ);
      const push = gap < 1 ? ((1 - gap) * speed * 1.4) / Math.max(gap, 0.2) : 0;
      const gust = breeze * Math.sin(time * 0.9 + s.phase) * 0.12;
      s.vx += (-7 * s.ax - 0.55 * s.vx + gapX * push + gust) * dt;
      s.vz += (-7 * s.az - 0.55 * s.vz + gapZ * push + gust * 0.6) * dt;
      s.ax += s.vx * dt;
      s.az += s.vz * dt;
      s.pivot.rotation.set(-s.az, 0, s.ax);
    }
  });

  return (
    <>
      <primitive object={structure} dispose={null} />
      <primitive object={fountain.group} dispose={null} />
      <primitive object={collection.group} dispose={null} />
      <primitive object={baskets.group} dispose={null} />
      <GardenBeds beds={GREENHOUSE_BEDS} count={Math.max(14, Math.round(count / 2))} seed={seed} breeze={breeze * 0.25} />
      <Butterflies seed={seed} />
    </>
  );
}
