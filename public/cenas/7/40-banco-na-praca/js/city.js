import { SeededRNG } from './math.js';

/**
 * Builds the surrounding Brazilian neighborhood across the street (-Z) and
 * around the perimeter, with ceramic-tiled houses, small shops, weathered
 * walls, utility poles & wires, crosswalk markings, and occasional passing cars.
 */
export function buildUrbanSurroundings(THREE, app) {
  const rng = new SeededRNG(9311);
  const city = new THREE.Group();
  city.name = 'urban_surroundings';

  const roofTex = app.texGen.createRoofTileTextures([4, 3]);
  const roofMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: roofTex.map,
    normalMap: roofTex.normalMap,
    roughness: 0.84
  }));

  const wallTex = app.texGen.createConcreteTextures([205, 196, 182], [3, 2], 822);
  const baseWallMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: wallTex.map,
    normalMap: wallTex.normalMap,
    roughness: 0.90
  }));

  const frameMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#4c392b', roughness: 0.72 }));
  const glassMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#22303c',
    emissive: '#ffbd68',
    emissiveIntensity: 0.0,
    roughness: 0.16,
    metalness: 0.35
  }));
  app.cityWindowMats = [glassMat];

  // Street markings (dashed center line & crosswalk)
  const stripeMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#d8d2c2',
    roughness: 0.86
  }));
  const dashGeo = app.trackGeo(new THREE.PlaneGeometry(1.6, 0.14)).rotateX(-Math.PI / 2);
  for (let x = -28; x <= 28; x += 4.2) {
    const dash = new THREE.Mesh(dashGeo, stripeMat);
    dash.position.set(x, -0.032, -5.75);
    dash.receiveShadow = true;
    city.add(dash);
  }
  const cwGeo = app.trackGeo(new THREE.PlaneGeometry(0.45, 3.6)).rotateX(-Math.PI / 2);
  for (let i = -3; i <= 3; i++) {
    const cw = new THREE.Mesh(cwGeo, stripeMat);
    cw.position.set(-10.5 + i * 0.8, -0.031, -5.75);
    cw.receiveShadow = true;
    city.add(cw);
  }

  // Far sidewalk across the street
  const farWalk = new THREE.Mesh(
    app.trackGeo(new THREE.PlaneGeometry(76, 3.2)).rotateX(-Math.PI / 2),
    app.trackMat(new THREE.MeshStandardMaterial({ color: '#8f877b', roughness: 0.92 }))
  );
  farWalk.position.set(0, 0.025, -10.8);
  farWalk.receiveShadow = true;
  city.add(farWalk);

  // Houses & small neighborhood shops along -Z (-14.5 to -18)
  const houseSpecs = [
    { x: -21, w: 6.2, h: 3.6, d: 5.2, col: '#dfd1be', shop: false },
    { x: -13.5, w: 5.8, h: 4.1, d: 5.0, col: '#d8b796', shop: true, awning: '#9c3a2d' },
    { x: -5.6, w: 5.4, h: 3.5, d: 4.8, col: '#e4dacb', shop: false },
    { x: 2.2, w: 6.0, h: 3.8, d: 5.2, col: '#cfbfa6', shop: false },
    { x: 10.2, w: 5.6, h: 4.2, d: 5.0, col: '#d6c6b2', shop: true, awning: '#2e5d48' },
    { x: 18.2, w: 6.4, h: 3.6, d: 5.2, col: '#ddd0be', shop: false }
  ];

  for (const hs of houseSpecs) {
    const hg = new THREE.Group();
    hg.position.set(hs.x, 0.02, -15.2);

    const wMat = baseWallMat.clone();
    wMat.color.set(hs.col);
    app.trackMat(wMat);

    const body = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(hs.w, hs.h, hs.d)), wMat);
    body.position.y = hs.h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    hg.add(body);

    // Pitched ceramic tile roof
    const roofH = 1.45;
    const roof = new THREE.Mesh(
      app.trackGeo(new THREE.ConeGeometry(Math.max(hs.w, hs.d) * 0.74, roofH, 4)).rotateY(Math.PI / 4),
      roofMat
    );
    roof.position.y = hs.h + roofH * 0.5;
    roof.scale.set(1.05, 1, 0.92);
    roof.castShadow = true;
    hg.add(roof);

    // Recessed door & framed windows facing the plaza (+Z)
    const door = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(0.95, 2.05, 0.08)), frameMat);
    door.position.set(-hs.w * 0.22, 1.04, hs.d * 0.5 + 0.02);
    hg.add(door);

    const winPositions = hs.shop ? [0.8, 1.9] : [0.95];
    for (const wx of winPositions) {
      const wFrame = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(1.1, 1.05, 0.09)), frameMat);
      wFrame.position.set(wx, hs.h * 0.52, hs.d * 0.5 + 0.02);
      hg.add(wFrame);

      const pane = new THREE.Mesh(app.trackGeo(new THREE.PlaneGeometry(0.92, 0.88)), glassMat);
      pane.position.set(wx, hs.h * 0.52, hs.d * 0.5 + 0.07);
      hg.add(pane);
    }

    // Shop awning (marquise)
    if (hs.shop) {
      const awn = new THREE.Mesh(
        app.trackGeo(new THREE.BoxGeometry(hs.w * 0.85, 0.1, 1.15)),
        app.trackMat(new THREE.MeshStandardMaterial({ color: hs.awning, roughness: 0.75 }))
      );
      awn.position.set(0, 2.55, hs.d * 0.5 + 0.55);
      awn.rotation.x = 0.18;
      awn.castShadow = true;
      hg.add(awn);
    }

    // Weathered front garden wall (muro)
    if (!hs.shop) {
      const muro = new THREE.Mesh(
        app.trackGeo(new THREE.BoxGeometry(hs.w + 1.4, 1.25, 0.24)),
        baseWallMat
      );
      muro.position.set(0, 0.62, hs.d * 0.5 + 1.8);
      muro.castShadow = true;
      muro.receiveShadow = true;
      hg.add(muro);
    }

    city.add(hg);
  }

  // Utility poles & overhead wires along far sidewalk
  const poleMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#8a847c', roughness: 0.9 }));
  const wireMat = app.trackMat(new THREE.LineBasicMaterial({ color: '#2b2b2b', transparent: true, opacity: 0.65 }));
  const poleXs = [-20, -8, 4, 16];
  for (let i = 0; i < poleXs.length; i++) {
    const px = poleXs[i];
    const pole = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8)), poleMat);
    pole.position.set(px, 3.1, -9.6);
    pole.castShadow = true;
    city.add(pole);

    if (i < poleXs.length - 1) {
      const nx = poleXs[i + 1];
      for (const wy of [5.4, 5.8]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(px, wy, -9.6),
          new THREE.Vector3((px + nx) * 0.5, wy - 0.45, -9.6),
          new THREE.Vector3(nx, wy, -9.6)
        ]);
        const lineGeo = app.trackGeo(new THREE.BufferGeometry().setFromPoints(curve.getPoints(10)));
        city.add(new THREE.Line(lineGeo, wireMat));
      }
    }
  }

  // Occasional passing cars in the background street
  const cars = [];
  const carColors = ['#b84638', '#3c5a74', '#d8d4ca', '#4e545c'];
  const buildCar = (dir, laneZ, delay) => {
    const cg = new THREE.Group();
    const cMat = app.trackMat(new THREE.MeshStandardMaterial({
      color: rng.pick(carColors),
      roughness: 0.32,
      metalness: 0.45
    }));
    const chassis = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(3.6, 0.68, 1.55)), cMat);
    chassis.position.y = 0.52;
    chassis.castShadow = true;
    cg.add(chassis);

    const cabin = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(1.9, 0.58, 1.38)), cMat);
    cabin.position.set(-0.15, 1.12, 0);
    cabin.castShadow = true;
    cg.add(cabin);

    const wheelGeo = app.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12)).rotateX(Math.PI / 2);
    const wheelMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.85 }));
    [[-1.1, 0.76], [1.1, 0.76], [-1.1, -0.76], [1.1, -0.76]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.28, wz);
      cg.add(w);
    });

    cg.position.set(dir > 0 ? -36 : 36, -0.04, laneZ);
    if (dir < 0) cg.rotation.y = Math.PI;
    city.add(cg);

    cars.push({
      mesh: cg,
      dir,
      speed: rng.range(5.2, 7.4),
      cooldown: delay,
      active: false
    });
  };
  buildCar(1, -4.3, 4);
  buildCar(-1, -7.1, 13);

  app.scene.add(city);
  app.trafficSystem = {
    update(dt, motionEnabled) {
      if (!motionEnabled) return;
      for (const c of cars) {
        if (!c.active) {
          c.cooldown -= dt;
          if (c.cooldown <= 0) {
            c.active = true;
            c.mesh.position.x = c.dir > 0 ? -38 : 38;
          }
        } else {
          c.mesh.position.x += c.dir * c.speed * dt;
          if ((c.dir > 0 && c.mesh.position.x > 38) || (c.dir < 0 && c.mesh.position.x < -38)) {
            c.active = false;
            c.cooldown = 10 + Math.random() * 14;
          }
        }
      }
    }
  };
}
