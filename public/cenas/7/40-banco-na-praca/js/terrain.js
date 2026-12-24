import { SeededRNG, fbm2D, smoothstep, clamp } from './math.js';
import { applyLeafTranslucency } from './trees.js';

/**
 * Deterministic ground height function so all plaza props, walkers,
 * animals, and falling leaves sit flush on the terrain without floating.
 */
export function getGroundHeight(x, z) {
  // Keep street (-Z beyond -2.35) flat at -0.04
  if (z < -2.35 && z > -9.2) return -0.04;
  if (z <= -9.2) return 0.02;

  let y = (fbm2D(x * 0.22 + 10, z * 0.22 + 10, 3, 223) - 0.5) * 0.11;

  // Gentle mounds around the two hero framing tree trunks
  const distL = Math.hypot(x + 2.42, z - 0.55);
  const distR = Math.hypot(x - 2.52, z - 0.45);
  y += Math.max(0, 0.15 - distL * 0.085);
  y += Math.max(0, 0.15 - distR * 0.085);

  // Flatten under hero bench so its 4 legs sit solidly
  const benchDist = Math.hypot(x * 0.72, z);
  if (benchDist < 1.25) {
    y *= smoothstep(0.45, 1.25, benchDist);
  }

  // Flatten under lateral fountain (7.2, 1.6) and coreto (-7.5, 8.8)
  const fDist = Math.hypot(x - 7.2, z - 1.6);
  if (fDist < 2.6) y *= smoothstep(1.6, 2.6, fDist);

  const cDist = Math.hypot(x + 7.5, z - 8.8);
  if (cDist < 3.4) y *= smoothstep(2.2, 3.4, cDist);

  return y;
}

/**
 * Reconstructs the 360° terrain with vertex-blended compacted red earth,
 * lush grass zones, damp moss near roots, Portuguese stone paths,
 * interlocked paver plazas, and rich botanical understory flora.
 */
export function buildTerrainAndFlora(THREE, app) {
  const rng = new SeededRNG(7731);

  const dirtTex = app.texGen.createDirtTextures(202, [10, 10]);
  const stoneTex = app.texGen.createPortugueseStoneTextures([6, 6]);
  const paverTex = app.texGen.createInterlockedPaverTextures([8, 8]);
  const asphaltTex = app.texGen.createConcreteTextures([96, 94, 90], [12, 3], 313);
  const curbTex = app.texGen.createConcreteTextures([186, 180, 170], [14, 1], 414);

  // 1. Main 360° Plaza Ground (vertex-colored for smooth transitions between red earth, moss, and grass)
  const groundSize = 44;
  const groundGeo = app.trackGeo(new THREE.PlaneGeometry(groundSize, groundSize, 110, 110));
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) + 10.0; // cover z from -12 to +32, mostly plaza in +Z
    pos.setZ(i, z);

    const y = getGroundHeight(x, z);
    pos.setY(i, y);

    // Determine surface zone tint:
    // - Compacted warm red earth under hero bench & footpaths
    // - Mossy dark green near tree roots
    // - Grassy olive-green in outer garden beds
    const benchDist = Math.hypot(x * 0.65, z);
    const treeL = Math.hypot(x + 2.42, z - 0.55);
    const treeR = Math.hypot(x - 2.52, z - 0.45);
    const mossMask = clamp(Math.max(1.0 - treeL / 1.9, 1.0 - treeR / 1.9), 0, 1);

    // Winding footpath mask
    const pathCurveX = Math.sin(z * 0.22) * 2.2;
    const onPath = smoothstep(1.35, 0.55, Math.abs(x - pathCurveX)) * smoothstep(1.5, 3.0, z);
    const grassNoise = fbm2D(x * 0.35 + 4, z * 0.35 + 4, 3, 515);
    const isGardenBed = smoothstep(2.4, 4.8, benchDist) * (1.0 - onPath * 0.85) * smoothstep(0.32, 0.58, grassNoise);

    // Base compacted red earth
    let r = 0.78, g = 0.62, b = 0.50;
    // Blend to lush garden soil/grass
    r = r * (1 - isGardenBed) + 0.42 * isGardenBed;
    g = g * (1 - isGardenBed) + 0.56 * isGardenBed;
    b = b * (1 - isGardenBed) + 0.30 * isGardenBed;
    // Blend to damp moss near roots
    r = r * (1 - mossMask * 0.65) + 0.30 * (mossMask * 0.65);
    g = g * (1 - mossMask * 0.65) + 0.46 * (mossMask * 0.65);
    b = b * (1 - mossMask * 0.65) + 0.22 * (mossMask * 0.65);

    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  const groundMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: dirtTex.map,
    normalMap: dirtTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: dirtTex.roughnessMap,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0
  }));
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  app.scene.add(groundMesh);
  app.wettableMaterials.push({ mat: groundMat, baseRoughness: 0.94, wetRoughness: 0.28 });

  // 2. Foreground & Plaza Portuguese Stone Winding Paths (pedra portuguesa)
  const stoneMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.86,
    metalness: 0.02
  }));
  app.wettableMaterials.push({ mat: stoneMat, baseRoughness: 0.86, wetRoughness: 0.22 });

  // Foreground walkway (preserves original foreground band in reference shot)
  const fgPathGeo = app.trackGeo(new THREE.BoxGeometry(20, 0.075, 2.8, 24, 1, 6));
  const fgPath = new THREE.Mesh(fgPathGeo, stoneMat);
  fgPath.position.set(0, 0.015, 3.25);
  fgPath.receiveShadow = true;
  app.scene.add(fgPath);

  // Winding Portuguese stone path from center plaza toward coreto & fountain
  const buildPathStrip = (pts, width) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const segs = 40;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x);
      const hL = getGroundHeight(p.x - side.x * width * 0.5, p.z - side.z * width * 0.5) + 0.024;
      const hR = getGroundHeight(p.x + side.x * width * 0.5, p.z + side.z * width * 0.5) + 0.024;

      positions.push(p.x - side.x * width * 0.5, hL, p.z - side.z * width * 0.5);
      positions.push(p.x + side.x * width * 0.5, hR, p.z + side.z * width * 0.5);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, t * 8, 1, t * 8);

      if (i < segs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }
    const g = app.trackGeo(new THREE.BufferGeometry());
    g.setIndex(indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const m = new THREE.Mesh(g, stoneMat);
    m.receiveShadow = true;
    app.scene.add(m);
  };

  buildPathStrip([
    new THREE.Vector3(-12, 0, 3.3),
    new THREE.Vector3(-4, 0, 3.3),
    new THREE.Vector3(4, 0, 3.3),
    new THREE.Vector3(7.2, 0, 4.2),
    new THREE.Vector3(12.5, 0, 6.2)
  ], 2.1);

  buildPathStrip([
    new THREE.Vector3(-2.5, 0, 3.4),
    new THREE.Vector3(-4.6, 0, 6.2),
    new THREE.Vector3(-7.4, 0, 8.8),
    new THREE.Vector3(-11.5, 0, 11.5)
  ], 1.85);

  buildPathStrip([
    new THREE.Vector3(2.2, 0, 3.4),
    new THREE.Vector3(3.4, 0, 7.6),
    new THREE.Vector3(0.5, 0, 11.8),
    new THREE.Vector3(-5.8, 0, 10.2)
  ], 1.75);

  // Interlocked concrete paver plaza pad around fountain & coreto
  const paverMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: paverTex.map,
    normalMap: paverTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
    metalness: 0.02
  }));
  app.wettableMaterials.push({ mat: paverMat, baseRoughness: 0.84, wetRoughness: 0.24 });

  const fountainPad = new THREE.Mesh(
    app.trackGeo(new THREE.CylinderGeometry(3.2, 3.3, 0.05, 28)),
    paverMat
  );
  fountainPad.position.set(7.2, 0.015, 1.6);
  fountainPad.receiveShadow = true;
  app.scene.add(fountainPad);

  // 3. Curbs & Sunlit Asphalt Street behind bench (-Z)
  const curbMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: curbTex.map,
    normalMap: curbTex.normalMap,
    roughness: 0.86
  }));
  const nearCurb = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(56, 0.16, 0.24)), curbMat);
  nearCurb.position.set(0, 0.03, -2.28);
  nearCurb.receiveShadow = true;
  nearCurb.castShadow = true;
  app.scene.add(nearCurb);

  const streetMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    normalMap: asphaltTex.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
    metalness: 0.03
  }));
  app.wettableMaterials.push({ mat: streetMat, baseRoughness: 0.88, wetRoughness: 0.18 });

  const streetMesh = new THREE.Mesh(
    app.trackGeo(new THREE.PlaneGeometry(76, 6.8)).rotateX(-Math.PI / 2),
    streetMat
  );
  streetMesh.position.set(0, -0.04, -5.75);
  streetMesh.receiveShadow = true;
  app.scene.add(streetMesh);

  const farCurb = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(76, 0.2, 0.35)), curbMat);
  farCurb.position.set(0, 0.04, -9.15);
  farCurb.receiveShadow = true;
  app.scene.add(farCurb);

  // 4. Rain puddles (hidden in dry weather, reflective & visible during/after rain)
  const puddleGeo = app.trackGeo(new THREE.CircleGeometry(1.0, 20)).rotateX(-Math.PI / 2);
  const puddleMat = app.trackMat(new THREE.MeshPhysicalMaterial({
    color: '#2c363a',
    roughness: 0.05,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  }));
  const puddleCoords = [
    [-0.9, 1.3, 0.75], [1.4, 2.5, 0.9], [3.2, 4.1, 1.1], [-3.8, 5.2, 0.85],
    [5.1, 1.8, 0.95], [0.4, -4.6, 1.4], [-4.5, -5.8, 1.6]
  ];
  for (const [px, pz, pr] of puddleCoords) {
    const pm = new THREE.Mesh(puddleGeo, puddleMat);
    pm.position.set(px, getGroundHeight(px, pz) + 0.028, pz);
    pm.scale.set(pr, 1, pr * 0.72);
    pm.rotation.y = rng.range(0, Math.PI);
    pm.receiveShadow = true;
    app.scene.add(pm);
  }
  app.puddleMat = puddleMat;

  // 5. Natural Ground Scatter: Stones, Fallen Twigs, Fallen Curved Leaves
  const stoneGeo = app.trackGeo(new THREE.DodecahedronGeometry(0.055, 1));
  const stoneScatterMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#8c8378',
    roughness: 0.88,
    metalness: 0.04
  }));
  const stoneCount = 180;
  const stones = new THREE.InstancedMesh(stoneGeo, stoneScatterMat, stoneCount);
  stones.castShadow = true;
  stones.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (let i = 0; i < stoneCount; i++) {
    const x = rng.range(-12, 12);
    const z = rng.range(-2.0, 14.0);
    dummy.position.set(x, getGroundHeight(x, z) + 0.012, z);
    dummy.rotation.set(rng.range(0, 3), rng.range(0, 3), rng.range(0, 3));
    dummy.scale.set(rng.range(0.5, 1.6), rng.range(0.35, 0.8), rng.range(0.5, 1.5));
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
    const shade = rng.range(0.65, 1.15);
    col.setRGB(0.55 * shade, 0.51 * shade, 0.46 * shade);
    stones.setColorAt(i, col);
  }
  stones.instanceMatrix.needsUpdate = true;
  if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
  app.scene.add(stones);

  // Broken twigs
  const twigGeo = app.trackGeo(new THREE.CylinderGeometry(0.005, 0.009, 0.24, 5));
  twigGeo.rotateZ(Math.PI / 2);
  const twigMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#4d3a2a', roughness: 0.94 }));
  const twigCount = 110;
  const twigs = new THREE.InstancedMesh(twigGeo, twigMat, twigCount);
  twigs.castShadow = true;
  for (let i = 0; i < twigCount; i++) {
    const x = rng.range(-9, 9);
    const z = rng.range(-1.8, 12);
    dummy.position.set(x, getGroundHeight(x, z) + 0.012, z);
    dummy.rotation.set(rng.range(-0.1, 0.1), rng.range(0, Math.PI * 2), rng.range(-0.1, 0.1));
    dummy.scale.set(rng.range(0.6, 1.5), 1, 1);
    dummy.updateMatrix();
    twigs.setMatrixAt(i, dummy.matrix);
  }
  twigs.instanceMatrix.needsUpdate = true;
  app.scene.add(twigs);

  // Curved 3D fallen leaves on ground (interactive: can be stirred by wind or user click)
  const fallenLeafTex = app.texGen.createSingleLeafTexture(105);
  const fLeafGeo = app.trackGeo(new THREE.PlaneGeometry(0.075, 0.105, 2, 3));
  const flp = fLeafGeo.attributes.position;
  for (let i = 0; i < flp.count; i++) {
    flp.setZ(i, Math.sin(flp.getY(i) * 24) * 0.012 + Math.abs(flp.getX(i)) * 0.16);
  }
  fLeafGeo.computeVertexNormals();
  const fLeafMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: fallenLeafTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.82
  }));
  const groundLeafCount = 320;
  const groundLeaves = new THREE.InstancedMesh(fLeafGeo, fLeafMat, groundLeafCount);
  groundLeaves.receiveShadow = true;
  const groundLeafData = [];
  for (let i = 0; i < groundLeafCount; i++) {
    const x = rng.range(-10.5, 10.5);
    const z = rng.range(-2.0, 12.5);
    const y = getGroundHeight(x, z) + 0.016;
    dummy.position.set(x, y, z);
    dummy.rotation.set(-Math.PI / 2 + rng.range(-0.18, 0.18), rng.range(-0.2, 0.2), rng.range(0, Math.PI * 2));
    const sc = rng.range(0.7, 1.35);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    groundLeaves.setMatrixAt(i, dummy.matrix);

    const t = rng.next();
    if (t < 0.4) col.set('#a87c3c');
    else if (t < 0.75) col.set('#8c5c2e');
    else col.set('#c4a448');
    groundLeaves.setColorAt(i, col);

    groundLeafData.push({
      pos: dummy.position.clone(),
      rot: dummy.rotation.clone(),
      scale: sc,
      phase: rng.range(0, Math.PI * 2),
      kickVel: new THREE.Vector3()
    });
  }
  groundLeaves.instanceMatrix.needsUpdate = true;
  if (groundLeaves.instanceColor) groundLeaves.instanceColor.needsUpdate = true;
  app.scene.add(groundLeaves);
  app.groundLeaves = { mesh: groundLeaves, data: groundLeafData, maxCount: groundLeafCount };
  app.groundDetails = [stones, twigs, groundLeaves];

  // 6. Organic Curved Grass Blades (multi-segment, tapered, non-triangular!)
  const bladeGeo = buildCurvedGrassBladeGeometry(THREE);
  app.trackGeo(bladeGeo);
  const grassMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#6b9442',
    roughness: 0.72,
    side: THREE.DoubleSide
  }));
  applyLeafTranslucency(grassMat, app.leafUniforms);

  const grassCount = 2600;
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  grassMesh.receiveShadow = true;
  const grassTransforms = [];

  let placed = 0;
  let attempts = 0;
  while (placed < grassCount && attempts < grassCount * 4) {
    attempts++;
    const x = rng.range(-15, 15);
    const z = rng.range(-2.1, 16.5);
    // Avoid center dirt directly under bench & main stone paths
    if (Math.hypot(x * 0.7, z) < 1.35) continue;
    if (z > 1.85 && z < 4.65 && Math.abs(x) < 10) continue;
    if (Math.hypot(x - 7.2, z - 1.6) < 3.1) continue;

    const y = getGroundHeight(x, z);
    dummy.position.set(x, y, z);
    dummy.rotation.set(rng.range(-0.15, 0.15), rng.range(0, Math.PI * 2), rng.range(-0.15, 0.15));
    const hScale = rng.range(0.65, 1.65);
    dummy.scale.set(rng.range(0.8, 1.3), hScale, 1);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);

    const gTone = rng.range(0.72, 1.18);
    col.setRGB(0.45 * gTone, 0.68 * gTone, 0.28 * gTone);
    grassMesh.setColorAt(placed, col);

    grassTransforms.push({
      pos: dummy.position.clone(),
      rot: dummy.rotation.clone(),
      scaleX: dummy.scale.x,
      scaleY: hScale,
      phase: rng.range(0, Math.PI * 2)
    });
    placed++;
  }
  grassMesh.count = placed;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  app.scene.add(grassMesh);
  app.instancedGrass = { mesh: grassMesh, maxCount: placed, baseTransforms: grassTransforms };

  // 7. Wildflowers, Clovers, Ferns & Ornamental Shrubs in Garden Beds
  buildUnderstoryPlants(THREE, app, rng);
}

function buildCurvedGrassBladeGeometry(THREE) {
  const segs = 4;
  const positions = [];
  const normals = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = 0.016 * (1.0 - t * 0.88);
    const y = t * 0.22;
    const bend = t * t * 0.065;
    positions.push(-w, y, bend);
    positions.push( w, y, bend);
    normals.push(0, 0.35, 0.94, 0, 0.35, 0.94);
    if (i < segs) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

function buildUnderstoryPlants(THREE, app, rng) {
  // Wildflowers (yellow/white/purple small blossoms)
  const petalGeo = app.trackGeo(new THREE.CircleGeometry(0.032, 6));
  petalGeo.rotateX(-Math.PI / 2 + 0.3);
  const flowerMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.65,
    side: THREE.DoubleSide
  }));
  const flowerCount = 240;
  const flowers = new THREE.InstancedMesh(petalGeo, flowerMat, flowerCount);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const palette = ['#f5d84c', '#fff7e0', '#d88ce8', '#f08c64'];

  for (let i = 0; i < flowerCount; i++) {
    const ang = rng.range(0, Math.PI * 2);
    const rad = rng.range(2.6, 13.5);
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad + 4.5;
    if (z < -2.0) continue;
    dummy.position.set(x, getGroundHeight(x, z) + rng.range(0.08, 0.22), z);
    dummy.rotation.set(rng.range(-0.3, 0.3), rng.range(0, Math.PI * 2), rng.range(-0.3, 0.3));
    dummy.scale.setScalar(rng.range(0.7, 1.4));
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    col.set(rng.pick(palette));
    flowers.setColorAt(i, col);
  }
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  app.scene.add(flowers);

  // Ornamental shrubs & ferns in stone-bordered garden beds
  const shrubGeo = app.trackGeo(new THREE.DodecahedronGeometry(0.32, 1));
  const shrubMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#4e7832',
    roughness: 0.84
  }));
  applyLeafTranslucency(shrubMat, app.leafUniforms);

  const bedCenters = [
    [-4.2, -0.6], [4.4, -0.5], [-5.2, 5.8], [5.4, 6.2],
    [-1.2, 8.8], [2.4, 9.5], [9.8, -0.4], [-9.4, 1.2]
  ];
  const shrubCount = bedCenters.length * 7;
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
  shrubs.castShadow = true;
  shrubs.receiveShadow = true;

  let si = 0;
  for (const [bx, bz] of bedCenters) {
    for (let k = 0; k < 7; k++) {
      const x = bx + rng.range(-0.9, 0.9);
      const z = bz + rng.range(-0.9, 0.9);
      dummy.position.set(x, getGroundHeight(x, z) + 0.16, z);
      dummy.rotation.set(rng.range(-0.2, 0.2), rng.range(0, Math.PI * 2), rng.range(-0.2, 0.2));
      dummy.scale.set(rng.range(0.65, 1.35), rng.range(0.55, 1.15), rng.range(0.65, 1.35));
      dummy.updateMatrix();
      shrubs.setMatrixAt(si, dummy.matrix);
      const t = rng.range(0.75, 1.2);
      col.setRGB(0.32 * t, 0.52 * t, 0.22 * t);
      shrubs.setColorAt(si, col);
      si++;
    }
  }
  shrubs.instanceMatrix.needsUpdate = true;
  if (shrubs.instanceColor) shrubs.instanceColor.needsUpdate = true;
  app.scene.add(shrubs);
}
