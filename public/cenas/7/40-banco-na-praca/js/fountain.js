import { SeededRNG } from './math.js';
import { getGroundHeight } from './terrain.js';

/**
 * Ornamental Brazilian stone fountain at (7.2, 1.6) with dynamic water ripples,
 * wind-influenced waves, falling droplets, concentric splash rings, wet stone,
 * moss rim, floating leaves, and click-to-ripple interactivity.
 */
export function buildPlazaFountain(THREE, app) {
  const fx = 7.2;
  const fz = 1.6;
  const baseY = getGroundHeight(fx, fz);

  const fountain = new THREE.Group();
  fountain.name = 'plaza_fountain';
  fountain.position.set(fx, baseY, fz);

  const stoneTex = app.texGen.createConcreteTextures([134, 128, 118], [4, 2], 681);
  const dryStoneMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.88,
    metalness: 0.03
  }));

  // Darkened wet stone near water contact
  const wetStoneMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    color: '#6b675f',
    roughness: 0.34,
    metalness: 0.06
  }));

  const mossMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#3f6229',
    roughness: 0.94
  }));

  // Outer octagonal/circular stone basin rim
  const basinBase = new THREE.Mesh(
    app.trackGeo(new THREE.CylinderGeometry(2.05, 2.15, 0.22, 24)),
    dryStoneMat
  );
  basinBase.position.y = 0.11;
  basinBase.castShadow = true;
  basinBase.receiveShadow = true;
  fountain.add(basinBase);

  const basinRim = new THREE.Mesh(
    app.trackGeo(new THREE.TorusGeometry(1.88, 0.17, 10, 28)).rotateX(Math.PI / 2),
    wetStoneMat
  );
  basinRim.position.y = 0.44;
  basinRim.castShadow = true;
  basinRim.receiveShadow = true;
  fountain.add(basinRim);

  const basinWall = new THREE.Mesh(
    app.trackGeo(new THREE.CylinderGeometry(1.94, 1.98, 0.42, 28, 1, true)),
    dryStoneMat
  );
  basinWall.position.y = 0.25;
  basinWall.castShadow = true;
  basinWall.receiveShadow = true;
  fountain.add(basinWall);

  // Inner dark floor
  const innerFloor = new THREE.Mesh(
    app.trackGeo(new THREE.CircleGeometry(1.86, 24)).rotateX(-Math.PI / 2),
    wetStoneMat
  );
  innerFloor.position.y = 0.12;
  innerFloor.receiveShadow = true;
  fountain.add(innerFloor);

  // Central tiered pedestal
  const ped1 = new THREE.Mesh(
    app.trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 0.72, 16)),
    wetStoneMat
  );
  ped1.position.y = 0.46;
  ped1.castShadow = true;
  ped1.receiveShadow = true;
  fountain.add(ped1);

  const upperBowl = new THREE.Mesh(
    app.trackGeo(new THREE.CylinderGeometry(0.72, 0.28, 0.22, 20)),
    wetStoneMat
  );
  upperBowl.position.y = 0.88;
  upperBowl.castShadow = true;
  fountain.add(upperBowl);

  const finial = new THREE.Mesh(
    app.trackGeo(new THREE.CylinderGeometry(0.08, 0.16, 0.36, 12)),
    wetStoneMat
  );
  finial.position.y = 1.12;
  finial.castShadow = true;
  fountain.add(finial);

  // Moss patches near fountain base
  const rng = new SeededRNG(812);
  const mossGeo = app.trackGeo(new THREE.SphereGeometry(0.14, 8, 6));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const m = new THREE.Mesh(mossGeo, mossMat);
    m.position.set(Math.cos(a) * 2.02, 0.04, Math.sin(a) * 2.02);
    m.scale.set(rng.range(0.9, 1.8), 0.35, rng.range(0.8, 1.5));
    fountain.add(m);
  }

  // Dynamic Water Surface with animated ripples
  const waterGeo = app.trackGeo(new THREE.CircleGeometry(1.82, 36));
  waterGeo.rotateX(-Math.PI / 2);
  // Subdivide radial grid by using PlaneGeometry clipped or Ring-like vertex displacement
  const waterPlaneGeo = app.trackGeo(new THREE.PlaneGeometry(3.55, 3.55, 28, 28));
  waterPlaneGeo.rotateX(-Math.PI / 2);
  const wPos = waterPlaneGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const x = wPos.getX(i);
    const z = wPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 1.80) {
      const k = 1.80 / r;
      wPos.setX(i, x * k);
      wPos.setZ(i, z * k);
    }
  }
  waterPlaneGeo.computeVertexNormals();

  const waterMat = app.trackMat(new THREE.MeshPhysicalMaterial({
    color: '#34585c',
    roughness: 0.06,
    metalness: 0.12,
    transmission: 0.35,
    ior: 1.333,
    transparent: true,
    opacity: 0.86,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.55
  }));

  const waterMesh = new THREE.Mesh(waterPlaneGeo, waterMat);
  waterMesh.position.y = 0.38;
  waterMesh.receiveShadow = true;
  waterMesh.userData.interactiveType = 'fountain_water';
  fountain.add(waterMesh);

  // Falling water droplets (object pool via InstancedMesh)
  const dropCount = 48;
  const dropGeo = app.trackGeo(new THREE.SphereGeometry(0.016, 6, 5));
  dropGeo.scale(0.8, 1.5, 0.8);
  const dropMat = app.trackMat(new THREE.MeshPhysicalMaterial({
    color: '#e8f6ff',
    roughness: 0.05,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 1.4
  }));
  const dropsMesh = new THREE.InstancedMesh(dropGeo, dropMat, dropCount);
  const dropState = [];
  for (let i = 0; i < dropCount; i++) {
    const a = (i / dropCount) * Math.PI * 2 + rng.range(-0.2, 0.2);
    dropState.push({
      angle: a,
      phase: rng.range(0, 1),
      speed: rng.range(0.65, 1.05),
      radius: rng.range(0.55, 0.78),
      isSpout: i < 16
    });
  }
  fountain.add(dropsMesh);

  // Concentric ripple rings
  const ringCount = 6;
  const rippleGeo = app.trackGeo(new THREE.RingGeometry(0.08, 0.105, 24)).rotateX(-Math.PI / 2);
  const rippleMat = app.trackMat(new THREE.MeshBasicMaterial({
    color: '#d8eef8',
    transparent: true,
    opacity: 0.45,
    depthWrite: false
  }));
  const ripples = [];
  for (let i = 0; i < ringCount; i++) {
    const rm = new THREE.Mesh(rippleGeo, rippleMat.clone());
    app.trackMat(rm.material);
    rm.position.set(rng.range(-0.6, 0.6), 0.39, rng.range(-0.6, 0.6));
    fountain.add(rm);
    ripples.push({ mesh: rm, age: i / ringCount, maxAge: 1.4, x: rm.position.x, z: rm.position.z });
  }

  // Floating leaves on water surface
  const fLeafTex = app.texGen.createSingleLeafTexture(204);
  const floatLeafGeo = app.trackGeo(new THREE.PlaneGeometry(0.075, 0.10));
  floatLeafGeo.rotateX(-Math.PI / 2);
  const floatLeafMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: fLeafTex,
    alphaTest: 0.35,
    roughness: 0.42,
    color: '#a89242'
  }));
  const floatingLeaves = [];
  for (let i = 0; i < 6; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0.65, 1.45);
    const lf = new THREE.Mesh(floatLeafGeo, floatLeafMat);
    lf.position.set(Math.cos(a) * r, 0.392, Math.sin(a) * r);
    lf.rotation.y = rng.range(0, Math.PI * 2);
    fountain.add(lf);
    floatingLeaves.push({ mesh: lf, angle: a, radius: r, speed: rng.range(0.04, 0.09) });
  }

  app.scene.add(fountain);

  const dummy = new THREE.Object3D();
  const basePositions = Float32Array.from(wPos.array);

  app.fountainSystem = {
    group: fountain,
    waterMesh,
    worldCenter: new THREE.Vector3(fx, baseY + 0.38, fz),
    interactiveRipples: [],
    triggerSplash(worldPt) {
      const lx = worldPt.x - fx;
      const lz = worldPt.z - fz;
      this.interactiveRipples.push({ x: lx, z: lz, age: 0, maxAge: 2.2 });
      if (this.interactiveRipples.length > 6) this.interactiveRipples.shift();
    },
    update(dt, elapsed, wind) {
      const windMag = wind ? wind.currentSpeed : 0.25;
      // Animate water surface vertices
      for (let i = 0; i < wPos.count; i++) {
        const bx = basePositions[i * 3];
        const bz = basePositions[i * 3 + 2];
        const r = Math.hypot(bx, bz);
        let dy = Math.sin(r * 14.0 - elapsed * 4.5) * 0.008;
        dy += Math.sin(bx * 6.0 + elapsed * (2.2 + windMag * 3.0)) * 0.004 * (0.4 + windMag);
        for (const ir of this.interactiveRipples) {
          const d = Math.hypot(bx - ir.x, bz - ir.z);
          const env = Math.max(0, 1.0 - ir.age / ir.maxAge);
          dy += Math.sin(d * 18.0 - ir.age * 10.0) * 0.018 * env * Math.exp(-d * 1.1);
        }
        wPos.setY(i, dy);
      }
      wPos.needsUpdate = true;
      waterPlaneGeo.computeVertexNormals();

      // Update interactive ripples age
      for (let i = this.interactiveRipples.length - 1; i >= 0; i--) {
        this.interactiveRipples[i].age += dt;
        if (this.interactiveRipples[i].age >= this.interactiveRipples[i].maxAge) {
          this.interactiveRipples.splice(i, 1);
        }
      }

      // Update water droplets
      for (let i = 0; i < dropCount; i++) {
        const d = dropState[i];
        d.phase = (d.phase + dt * d.speed) % 1;
        const t = d.phase;
        if (d.isSpout) {
          const y = 1.28 + t * 0.38 - t * t * 0.78;
          const rad = 0.04 + t * 0.36;
          dummy.position.set(Math.cos(d.angle) * rad, Math.max(0.85, y), Math.sin(d.angle) * rad);
        } else {
          const y = 0.86 - t * t * 0.48;
          const rad = d.radius + t * 0.14;
          dummy.position.set(Math.cos(d.angle) * rad, y, Math.sin(d.angle) * rad);
        }
        dummy.scale.setScalar(1.0 - t * 0.25);
        dummy.updateMatrix();
        dropsMesh.setMatrixAt(i, dummy.matrix);
      }
      dropsMesh.instanceMatrix.needsUpdate = true;

      // Concentric ripple rings
      for (const rp of ripples) {
        rp.age += dt;
        if (rp.age >= rp.maxAge) {
          rp.age = 0;
          const a = Math.random() * Math.PI * 2;
          const r = 0.55 + Math.random() * 0.45;
          rp.mesh.position.set(Math.cos(a) * r, 0.39, Math.sin(a) * r);
        }
        const p = rp.age / rp.maxAge;
        rp.mesh.scale.setScalar(1.0 + p * 4.5);
        rp.mesh.material.opacity = (1.0 - p) * 0.42;
      }

      // Floating leaves drift gently with wind
      for (const fl of floatingLeaves) {
        fl.angle += dt * fl.speed * (0.5 + windMag);
        fl.mesh.position.x = Math.cos(fl.angle) * fl.radius;
        fl.mesh.position.z = Math.sin(fl.angle) * fl.radius;
        fl.mesh.rotation.y += dt * 0.25;
      }
    }
  };
}
