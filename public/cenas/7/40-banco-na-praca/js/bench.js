import { SeededRNG } from './math.js';

/**
 * Creates a rounded wooden plank geometry with properly oriented UVs:
 * - Material group 0: longitudinal faces (grain runs along X)
 * - Material group 1: left/right end-grain caps (growth rings)
 * Also copies uv to uv1 for aoMap support.
 */
export function createRoundedPlankGeometry(THREE, w, h, d, r = 0.005) {
  const hw = w / 2;
  const hh = h / 2 - r;
  const hd = d / 2 - r;

  const shape = new THREE.Shape();
  shape.moveTo(-hd, -hh - r);
  shape.lineTo(hd, -hh - r);
  shape.absarc(hd, -hh, r, -Math.PI / 2, 0, false);
  shape.lineTo(hd + r, hh);
  shape.absarc(hd, hh, r, 0, Math.PI / 2, false);
  shape.lineTo(-hd, hh + r);
  shape.absarc(-hd, hh, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hd - r, -hh);
  shape.absarc(-hd, -hh, r, Math.PI, Math.PI * 1.5, false);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: w,
    bevelEnabled: true,
    bevelThickness: r * 0.75,
    bevelSize: r * 0.65,
    bevelSegments: 2,
    curveSegments: 4
  });

  // Orient extrusion along X axis (centered at origin)
  geo.rotateY(Math.PI / 2);
  geo.translate(-hw, 0, 0);

  // Recompute clean UVs based on world-space plank dimensions & face normal
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  geo.dispose();

  const pos = nonIndexed.attributes.position;
  const norm = nonIndexed.attributes.normal;
  const uv = nonIndexed.attributes.uv;
  const count = pos.count;

  nonIndexed.clearGroups();
  const longIndices = [];
  const endIndices = [];

  for (let i = 0; i < count; i += 3) {
    const nx = Math.abs(norm.getX(i));
    const isEndCap = nx > 0.72;

    for (let k = 0; k < 3; k++) {
      const vi = i + k;
      const x = pos.getX(vi);
      const y = pos.getY(vi);
      const z = pos.getZ(vi);

      if (isEndCap) {
        // End-grain UV mapped to Y/Z
        uv.setXY(vi, (z / Math.max(d, 0.01)) + 0.5, (y / Math.max(h, 0.01)) + 0.5);
      } else {
        // Longitudinal grain UV mapped along X, wrapped around Y+Z perimeter
        const u = (x / Math.max(w, 0.01)) + 0.5;
        const v = ((y + z) / Math.max(h + d, 0.02)) * 0.85 + 0.5;
        uv.setXY(vi, u, v);
      }
    }

    if (isEndCap) {
      endIndices.push(i);
    } else {
      longIndices.push(i);
    }
  }

  // Group triangles by material index cleanly by reordering if mixed, or adding contiguous groups
  // Since ExtrudeGeometry groups caps vs sides contiguously, let's build contiguous groups:
  let curMat = Math.abs(norm.getX(0)) > 0.72 ? 1 : 0;
  let start = 0;
  for (let i = 3; i < count; i += 3) {
    const m = Math.abs(norm.getX(i)) > 0.72 ? 1 : 0;
    if (m !== curMat) {
      nonIndexed.addGroup(start, i - start, curMat);
      curMat = m;
      start = i;
    }
  }
  nonIndexed.addGroup(start, count - start, curMat);

  nonIndexed.setAttribute('uv1', uv.clone());
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

/**
 * Builds the hero wooden plaza bench at the exact origin & orientation
 * so the original 3:4 reference framing is preserved.
 */
export function buildHeroBench(THREE, app) {
  const bench = new THREE.Group();
  bench.name = 'hero_wooden_bench';
  const rng = new SeededRNG(202604);

  const woodMaterialPairs = [0.22, -0.14, 0.08, -0.26].map((shift, idx) => {
    const longTex = app.texGen.createWoodTextures(101 + idx * 37, shift, false);
    const endTex = app.texGen.createWoodTextures(301 + idx * 41, shift - 0.08, true);

    const longMat = app.trackMat(new THREE.MeshPhysicalMaterial({
      map: longTex.map,
      normalMap: longTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: longTex.roughnessMap,
      aoMap: longTex.aoMap,
      aoMapIntensity: 0.7,
      roughness: 0.68,
      metalness: 0.0,
      clearcoat: 0.24,
      clearcoatRoughness: 0.44,
      envMapIntensity: 1.05
    }));

    const endMat = app.trackMat(new THREE.MeshStandardMaterial({
      map: endTex.map,
      normalMap: endTex.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: endTex.roughnessMap,
      aoMap: endTex.aoMap,
      aoMapIntensity: 0.85,
      roughness: 0.88,
      metalness: 0.0
    }));

    return [longMat, endMat];
  });

  const ironTex = app.texGen.createCastIronTextures(505);
  const castIronMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: ironTex.map,
    normalMap: ironTex.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: ironTex.roughnessMap,
    metalnessMap: ironTex.metalnessMap,
    roughness: 0.78,
    metalness: 0.68,
    envMapIntensity: 1.1
  }));

  const boltMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#c9ced4',
    metalness: 0.86,
    roughness: 0.32
  }));

  const rustedWasherMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#7a4f34',
    metalness: 0.52,
    roughness: 0.72
  }));

  const width = 1.66;
  const slatGeo = app.trackGeo(createRoundedPlankGeometry(THREE, width, 0.056, 0.022, 0.0045));
  const seatSlatGeo = app.trackGeo(createRoundedPlankGeometry(THREE, width + 0.02, 0.022, 0.068, 0.0045));
  const frontApronGeo = app.trackGeo(createRoundedPlankGeometry(THREE, width + 0.05, 0.062, 0.032, 0.004));

  // Carriage bolt + recessed washer
  const boltHeadGeo = app.trackGeo(new THREE.SphereGeometry(0.0074, 10, 8));
  boltHeadGeo.scale(1, 1, 0.45);
  const washerGeo = app.trackGeo(new THREE.CylinderGeometry(0.0115, 0.0115, 0.0025, 12));
  washerGeo.rotateX(Math.PI / 2);

  // --- BACKREST (6 horizontal slats tilted backward) ---
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, 0.43, -0.23);
  backrestGroup.rotation.x = -0.215;

  const backSlatCount = 6;
  const backPitch = 0.074;
  const boltCols = [-0.71, 0.0, 0.71];
  const slatPattern = [0, 2, 1, 3, 2, 0];

  for (let i = 0; i < backSlatCount; i++) {
    const y = 0.055 + i * backPitch;
    const slat = new THREE.Mesh(slatGeo, woodMaterialPairs[slatPattern[i]]);
    slat.position.set(0, y, 0.014);
    slat.castShadow = true;
    slat.receiveShadow = true;
    backrestGroup.add(slat);

    for (const bx of boltCols) {
      const washer = new THREE.Mesh(washerGeo, rustedWasherMat);
      washer.position.set(bx, y, 0.0255);
      backrestGroup.add(washer);

      const bolt = new THREE.Mesh(boltHeadGeo, boltMat);
      bolt.position.set(bx, y, 0.0278);
      backrestGroup.add(bolt);
    }
  }

  // Cast-iron backrest support posts (curved slightly)
  const postGeo = app.trackGeo(new THREE.BoxGeometry(0.038, 0.51, 0.032));
  for (const bx of boltCols) {
    const post = new THREE.Mesh(postGeo, castIronMat);
    post.position.set(bx, 0.23, -0.014);
    post.castShadow = true;
    post.receiveShadow = true;
    backrestGroup.add(post);
  }
  bench.add(backrestGroup);

  // --- SEAT (5 horizontal slats + rounded front apron) ---
  const seatZPositions = [-0.16, -0.078, 0.004, 0.086, 0.168];
  const seatSlats = [];
  seatZPositions.forEach((sz, idx) => {
    const slat = new THREE.Mesh(seatSlatGeo, woodMaterialPairs[(idx + 1) % woodMaterialPairs.length]);
    const yOff = idx === 4 ? -0.008 : (idx === 0 ? -0.006 : 0.0);
    slat.position.set(0, 0.445 + yOff, sz);
    if (idx === 4) slat.rotation.x = 0.14;
    slat.castShadow = true;
    slat.receiveShadow = true;
    bench.add(slat);
    seatSlats.push(slat);

    // Seat carriage bolts
    for (const bx of boltCols) {
      const wMesh = new THREE.Mesh(washerGeo, rustedWasherMat);
      wMesh.rotation.x = Math.PI / 2 + (idx === 4 ? 0.14 : 0);
      wMesh.position.set(bx, 0.456 + yOff, sz);
      bench.add(wMesh);

      const bMesh = new THREE.Mesh(boltHeadGeo, boltMat);
      bMesh.rotation.x = -Math.PI / 2 + (idx === 4 ? 0.14 : 0);
      bMesh.position.set(bx, 0.458 + yOff, sz);
      bench.add(bMesh);
    }
  });

  const frontApron = new THREE.Mesh(frontApronGeo, woodMaterialPairs[1]);
  frontApron.position.set(0, 0.398, 0.215);
  frontApron.castShadow = true;
  frontApron.receiveShadow = true;
  bench.add(frontApron);

  // --- CAST-IRON ORNAMENTAL SIDE & CENTER FRAMES ---
  const bearerGeo = app.trackGeo(new THREE.BoxGeometry(0.042, 0.046, 0.46));
  for (const bx of boltCols) {
    const bearer = new THREE.Mesh(bearerGeo, castIronMat);
    bearer.position.set(bx, 0.405, -0.01);
    bearer.castShadow = true;
    bearer.receiveShadow = true;
    bench.add(bearer);
  }

  // 4 cast-iron legs with flared feet planted into compacted soil
  const legGeo = app.trackGeo(new THREE.CylinderGeometry(0.024, 0.032, 0.54, 10));
  const footPadGeo = app.trackGeo(new THREE.CylinderGeometry(0.044, 0.052, 0.03, 12));
  const legCoords = [
    [-0.71, 0.17, 0.15],
    [ 0.71, 0.17, 0.15],
    [-0.71, 0.17, -0.22],
    [ 0.71, 0.17, -0.22]
  ];
  for (const [lx, ly, lz] of legCoords) {
    const leg = new THREE.Mesh(legGeo, castIronMat);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    bench.add(leg);

    const foot = new THREE.Mesh(footPadGeo, castIronMat);
    foot.position.set(lx, -0.015, lz);
    foot.receiveShadow = true;
    bench.add(foot);
  }

  // Ornamental side scrollwork & armrests
  const scrollCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.16, 0.14),
    new THREE.Vector3(0, 0.28, 0.09),
    new THREE.Vector3(0, 0.23, -0.04),
    new THREE.Vector3(0, 0.32, -0.15),
    new THREE.Vector3(0, 0.18, -0.21)
  ]);
  const scrollGeo = app.trackGeo(new THREE.TubeGeometry(scrollCurve, 22, 0.011, 8, false));

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.44, 0.17),
    new THREE.Vector3(0, 0.59, 0.16),
    new THREE.Vector3(0, 0.61, 0.02),
    new THREE.Vector3(0, 0.60, -0.16),
    new THREE.Vector3(0, 0.56, -0.24)
  ]);
  const armGeo = app.trackGeo(new THREE.TubeGeometry(armCurve, 20, 0.016, 8, false));

  const ringGeo = app.trackGeo(new THREE.TorusGeometry(0.048, 0.009, 8, 18));

  [-0.71, 0.71].forEach((sx) => {
    const scroll = new THREE.Mesh(scrollGeo, castIronMat);
    scroll.position.set(sx, 0, 0);
    scroll.castShadow = true;
    bench.add(scroll);

    const arm = new THREE.Mesh(armGeo, castIronMat);
    arm.position.set(sx, 0, 0);
    arm.castShadow = true;
    arm.receiveShadow = true;
    bench.add(arm);

    const ring = new THREE.Mesh(ringGeo, castIronMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(sx, 0.25, -0.03);
    ring.castShadow = true;
    bench.add(ring);
  });

  const rearRail = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(1.42, 0.036, 0.026)), castIronMat);
  rearRail.position.set(0, 0.34, -0.22);
  rearRail.castShadow = true;
  bench.add(rearRail);

  // Diagonal under-seat iron braces
  const braceGeo = app.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.38, 6));
  [-0.45, 0.45].forEach((bx) => {
    const brace = new THREE.Mesh(braceGeo, castIronMat);
    brace.position.set(bx, 0.33, -0.18);
    brace.rotation.z = bx < 0 ? -0.68 : 0.68;
    brace.castShadow = true;
    bench.add(brace);
  });

  // Compacted soil mounds where each leg enters the ground
  const moundGeo = app.trackGeo(new THREE.SphereGeometry(0.14, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const moundMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#5a3f2d',
    roughness: 0.98,
    metalness: 0.0
  }));
  for (const [lx, , lz] of legCoords) {
    const mound = new THREE.Mesh(moundGeo, moundMat);
    mound.position.set(lx, -0.022, lz);
    mound.scale.set(1, 0.36, 1);
    mound.receiveShadow = true;
    mound.castShadow = true;
    bench.add(mound);
  }

  // Soft contact shadow decal directly beneath the bench
  const contactTex = app.texGen.createContactShadowTexture();
  const contactPlane = new THREE.Mesh(
    app.trackGeo(new THREE.PlaneGeometry(2.2, 1.2)).rotateX(-Math.PI / 2),
    app.trackMat(new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.85 }))
  );
  contactPlane.position.set(0, 0.014, 0.0);
  bench.add(contactPlane);

  // Small fallen leaves resting naturally on the seat slats
  const leafTex = app.texGen.createSingleLeafTexture(99);
  const benchLeafGeo = app.trackGeo(new THREE.PlaneGeometry(0.068, 0.095, 3, 3));
  const lPos = benchLeafGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const x = lPos.getX(i);
    const y = lPos.getY(i);
    lPos.setZ(i, Math.sin(y * 28) * 0.008 + Math.abs(x) * 0.14);
  }
  benchLeafGeo.computeVertexNormals();
  const benchLeafMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.78,
    color: '#c8a156'
  }));
  const benchLeaves = [];
  for (let i = 0; i < 9; i++) {
    const lf = new THREE.Mesh(benchLeafGeo, benchLeafMat);
    const sx = rng.range(-0.72, 0.72);
    const sz = rng.pick([-0.15, -0.075, 0.005, 0.085]);
    lf.position.set(sx, 0.461, sz + rng.range(-0.014, 0.014));
    lf.rotation.set(-Math.PI / 2 + rng.range(-0.1, 0.1), rng.range(-0.1, 0.1), rng.range(0, Math.PI * 2));
    lf.castShadow = true;
    lf.receiveShadow = true;
    bench.add(lf);
    benchLeaves.push({
      mesh: lf,
      basePos: lf.position.clone(),
      baseRotZ: lf.rotation.z,
      phase: rng.range(0, Math.PI * 2)
    });
  }

  app.scene.add(bench);
  app.bench = bench;
  app.benchLeaves = benchLeaves;
}
