import { SeededRNG } from './math.js';
import { getGroundHeight } from './terrain.js';

/**
 * Expands the plaza in 360 degrees with coherent Brazilian urban & park architecture:
 * - Stone-bordered garden beds
 * - Secondary benches
 * - Ornamental streetlamps (controllable night/dusk lighting)
 * - Metal trash bins, info sign, drinking fountain, bike rack + parked bicycle
 * - Planters, wooden pergola with climbing vines, traditional bandstand (coreto)
 * - Plaza clock, and a small newsstand (banca de jornal)
 */
export function buildPlazaArchitecture(THREE, app) {
  const rng = new SeededRNG(4219);
  const plaza = new THREE.Group();
  plaza.name = 'plaza_architecture';

  const woodTex = app.texGen.createWoodTextures(412, -0.08, false);
  const woodMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: woodTex.map,
    normalMap: woodTex.normalMap,
    roughnessMap: woodTex.roughnessMap,
    roughness: 0.72
  }));

  const ironTex = app.texGen.createCastIronTextures(606);
  const ironMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: ironTex.map,
    normalMap: ironTex.normalMap,
    roughness: 0.65,
    metalness: 0.72
  }));

  const stoneTex = app.texGen.createConcreteTextures([146, 138, 126], [3, 2], 707);
  const stoneMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    normalMap: stoneTex.normalMap,
    roughness: 0.88
  }));

  const roofTex = app.texGen.createRoofTileTextures([3, 2]);
  const roofMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: roofTex.map,
    normalMap: roofTex.normalMap,
    roughness: 0.82
  }));

  // 1. Stone-bordered garden beds (canteiros delimitados por pedras)
  const borderRockGeo = app.trackGeo(new THREE.DodecahedronGeometry(0.18, 0));
  const bedCenters = [[-4.2, -0.6], [4.4, -0.5], [-5.2, 5.8], [5.4, 6.2]];
  for (const [bx, bz] of bedCenters) {
    const count = 14;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const rx = bx + Math.cos(a) * 1.15;
      const rz = bz + Math.sin(a) * 1.05;
      const rock = new THREE.Mesh(borderRockGeo, stoneMat);
      rock.position.set(rx, getGroundHeight(rx, rz) + 0.08, rz);
      rock.scale.set(1.2, 0.75, 1.0);
      rock.rotation.y = a;
      rock.castShadow = true;
      rock.receiveShadow = true;
      plaza.add(rock);
    }
  }

  // 2. Secondary wooden benches placed naturally along walkways
  const buildSecondaryBench = (x, z, rotY) => {
    const g = new THREE.Group();
    g.position.set(x, getGroundHeight(x, z), z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(1.5, 0.04, 0.42)), woodMat);
    seat.position.y = 0.44;
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);

    const back = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(1.5, 0.36, 0.04)), woodMat);
    back.position.set(0, 0.68, -0.2);
    back.rotation.x = -0.18;
    back.castShadow = true;
    g.add(back);

    const legGeo = app.trackGeo(new THREE.BoxGeometry(0.05, 0.46, 0.4));
    [-0.62, 0.62].forEach((lx) => {
      const leg = new THREE.Mesh(legGeo, ironMat);
      leg.position.set(lx, 0.22, 0);
      leg.castShadow = true;
      g.add(leg);
    });
    plaza.add(g);
  };
  buildSecondaryBench(-5.1, 4.6, 0.55);
  buildSecondaryBench(5.8, 4.9, -0.75);
  buildSecondaryBench(0.2, 11.4, Math.PI);

  // 3. Ornamental Cast-Iron Streetlamps (postes de iluminação)
  app.lampLights = [];
  app.lampBulbs = [];
  const bulbMatBase = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#fff2d0',
    emissive: '#ffba52',
    emissiveIntensity: 0.0,
    roughness: 0.25
  }));

  const lampCoords = [
    [-3.6, 2.0], [3.7, 2.1], [9.4, 3.6], [-8.8, 7.6], [2.8, 10.6], [-4.4, -1.7], [5.8, -1.7]
  ];
  const poleGeo = app.trackGeo(new THREE.CylinderGeometry(0.045, 0.075, 3.4, 10));
  const poleBaseGeo = app.trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 0.55, 10));
  const lanternFrameGeo = app.trackGeo(new THREE.CylinderGeometry(0.18, 0.12, 0.34, 6));
  const lanternCapGeo = app.trackGeo(new THREE.ConeGeometry(0.22, 0.16, 6));
  const bulbGeo = app.trackGeo(new THREE.SphereGeometry(0.10, 10, 8));

  lampCoords.forEach(([lx, lz], idx) => {
    const lg = new THREE.Group();
    lg.position.set(lx, getGroundHeight(lx, lz), lz);

    const base = new THREE.Mesh(poleBaseGeo, ironMat);
    base.position.y = 0.27;
    base.castShadow = true;
    lg.add(base);

    const pole = new THREE.Mesh(poleGeo, ironMat);
    pole.position.y = 1.7;
    pole.castShadow = true;
    lg.add(pole);

    const bMat = bulbMatBase.clone();
    app.trackMat(bMat);
    const bulb = new THREE.Mesh(bulbGeo, bMat);
    bulb.position.y = 3.55;
    lg.add(bulb);
    app.lampBulbs.push(bMat);

    const cap = new THREE.Mesh(lanternCapGeo, ironMat);
    cap.position.y = 3.78;
    lg.add(cap);

    const ring = new THREE.Mesh(lanternFrameGeo, app.trackMat(new THREE.MeshPhysicalMaterial({
      color: '#fff6e4',
      transparent: true,
      opacity: 0.35,
      roughness: 0.12
    })));
    ring.position.y = 3.56;
    lg.add(ring);

    // Real point lights on the 4 primary plaza lamps for performance
    if (idx < 4) {
      const pt = new THREE.PointLight('#ffbf69', 0, 12, 1.7);
      pt.position.set(0, 3.5, 0);
      lg.add(pt);
      app.lampLights.push(pt);
    }

    plaza.add(lg);
  });

  // 4. Metal Trash Bins (lixeiras metálicas)
  const binCoords = [[-2.9, 2.2], [4.9, 2.4]];
  for (const [bx, bz] of binCoords) {
    const bg = new THREE.Group();
    bg.position.set(bx, getGroundHeight(bx, bz), bz);
    const post = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8)), ironMat);
    post.position.y = 0.47;
    bg.add(post);
    const drum = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.46, 12)), ironMat);
    drum.position.set(0.08, 0.72, 0);
    drum.castShadow = true;
    bg.add(drum);
    plaza.add(bg);
  }

  // 5. Informational Plaza Sign (placa informativa)
  const signG = new THREE.Group();
  signG.position.set(-2.6, getGroundHeight(-2.6, 4.4), 4.4);
  signG.rotation.y = 0.35;
  const sPost = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 8)), ironMat);
  sPost.position.y = 0.67;
  signG.add(sPost);
  const sBoard = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(0.68, 0.42, 0.03)), woodMat);
  sBoard.position.y = 1.25;
  sBoard.castShadow = true;
  signG.add(sBoard);
  plaza.add(signG);

  // 6. Public Drinking Fountain (bebedouro público)
  const drinkG = new THREE.Group();
  drinkG.position.set(4.5, getGroundHeight(4.5, 3.8), 3.8);
  const dCol = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.92, 12)), stoneMat);
  dCol.position.y = 0.46;
  dCol.castShadow = true;
  drinkG.add(dCol);
  const dBowl = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.22, 0.12, 0.14, 14)), stoneMat);
  dBowl.position.y = 0.95;
  drinkG.add(dBowl);
  plaza.add(drinkG);

  // 7. Bike Rack + Parked Bicycle (bicicletário + bicicleta)
  const rackG = new THREE.Group();
  rackG.position.set(-4.8, getGroundHeight(-4.8, 1.5), 1.5);
  rackG.rotation.y = 0.4;
  for (let i = 0; i < 4; i++) {
    const hoop = new THREE.Mesh(app.trackGeo(new THREE.TorusGeometry(0.26, 0.018, 6, 14, Math.PI)), ironMat);
    hoop.position.set(i * 0.42 - 0.63, 0.02, 0);
    hoop.castShadow = true;
    rackG.add(hoop);
  }
  // Parked bicycle
  const bike = new THREE.Group();
  bike.position.set(-0.22, 0.33, 0.18);
  bike.rotation.y = 0.22;
  const wheelGeo = app.trackGeo(new THREE.TorusGeometry(0.30, 0.024, 8, 22));
  const w1 = new THREE.Mesh(wheelGeo, ironMat); w1.position.x = -0.48; w1.castShadow = true;
  const w2 = new THREE.Mesh(wheelGeo, ironMat); w2.position.x =  0.48; w2.castShadow = true;
  const frameMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#9c3b2b', roughness: 0.45, metalness: 0.5 }));
  const bar1 = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 6)), frameMat);
  bar1.rotation.z = Math.PI / 2 - 0.15;
  bar1.position.y = 0.18;
  const seatPost = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 6)), frameMat);
  seatPost.position.set(-0.14, 0.22, 0);
  seatPost.rotation.z = 0.25;
  const handle = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.44, 6)), ironMat);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0.36, 0.46, 0);
  bike.add(w1, w2, bar1, seatPost, handle);
  rackG.add(bike);
  plaza.add(rackG);

  // 8. Wooden Pergola with Climbing Vines (pergolado) at (9.8, 7.8)
  const pergG = new THREE.Group();
  pergG.position.set(9.8, getGroundHeight(9.8, 7.8), 7.8);
  pergG.rotation.y = -0.45;
  const pPostGeo = app.trackGeo(new THREE.BoxGeometry(0.14, 2.8, 0.14));
  [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(pPostGeo, woodMat);
    p.position.set(px, 1.4, pz);
    p.castShadow = true;
    pergG.add(p);
  });
  const beamGeo = app.trackGeo(new THREE.BoxGeometry(3.8, 0.14, 0.10));
  [-1.2, 1.2].forEach((bz) => {
    const bm = new THREE.Mesh(beamGeo, woodMat);
    bm.position.set(0, 2.75, bz);
    bm.castShadow = true;
    pergG.add(bm);
  });
  const rafterGeo = app.trackGeo(new THREE.BoxGeometry(0.08, 0.12, 2.9));
  for (let rx = -1.6; rx <= 1.6; rx += 0.45) {
    const rf = new THREE.Mesh(rafterGeo, woodMat);
    rf.position.set(rx, 2.86, 0);
    rf.castShadow = true;
    pergG.add(rf);
  }
  const vineMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#4c7834', roughness: 0.8 }));
  for (let v = 0; v < 10; v++) {
    const leafPatch = new THREE.Mesh(app.trackGeo(new THREE.DodecahedronGeometry(0.28, 0)), vineMat);
    leafPatch.position.set(rng.range(-1.5, 1.5), 2.92, rng.range(-1.1, 1.1));
    leafPatch.scale.set(1.4, 0.38, 1.2);
    pergG.add(leafPatch);
  }
  plaza.add(pergG);

  // 9. Traditional Brazilian Bandstand (Coreto) at (-7.5, 8.8)
  const coreto = new THREE.Group();
  coreto.position.set(-7.5, getGroundHeight(-7.5, 8.8), 8.8);
  const cBase = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(2.35, 2.48, 0.65, 8)), stoneMat);
  cBase.position.y = 0.32;
  cBase.castShadow = true;
  cBase.receiveShadow = true;
  coreto.add(cBase);

  const cPillarGeo = app.trackGeo(new THREE.CylinderGeometry(0.06, 0.075, 2.6, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cp = new THREE.Mesh(cPillarGeo, ironMat);
    cp.position.set(Math.cos(a) * 2.05, 1.9, Math.sin(a) * 2.05);
    cp.castShadow = true;
    coreto.add(cp);
  }
  const cRoof = new THREE.Mesh(app.trackGeo(new THREE.ConeGeometry(2.65, 1.35, 8)), roofMat);
  cRoof.position.y = 3.85;
  cRoof.castShadow = true;
  coreto.add(cRoof);
  const cFinial = new THREE.Mesh(app.trackGeo(new THREE.ConeGeometry(0.12, 0.45, 8)), ironMat);
  cFinial.position.y = 4.72;
  coreto.add(cFinial);
  plaza.add(coreto);

  // 10. Plaza Clock (relógio de praça) at (1.8, 7.6)
  const clockG = new THREE.Group();
  clockG.position.set(1.8, getGroundHeight(1.8, 7.6), 7.6);
  const clkPole = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.065, 0.095, 3.2, 10)), ironMat);
  clkPole.position.y = 1.6;
  clkPole.castShadow = true;
  clockG.add(clkPole);
  const clkCase = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 16)).rotateX(Math.PI / 2), ironMat);
  clkCase.position.y = 3.32;
  clkCase.castShadow = true;
  clockG.add(clkCase);
  const clkFace = new THREE.Mesh(
    app.trackGeo(new THREE.CircleGeometry(0.26, 16)),
    app.trackMat(new THREE.MeshStandardMaterial({ color: '#f5efe2', roughness: 0.4 }))
  );
  clkFace.position.set(0, 3.32, 0.095);
  clockG.add(clkFace);
  plaza.add(clockG);

  // 11. Small Newsstand (banca de jornal) near street edge at (-11.2, 0.2)
  const newsG = new THREE.Group();
  newsG.position.set(-11.2, getGroundHeight(-11.2, 0.2), 0.2);
  newsG.rotation.y = 0.25;
  const nBody = new THREE.Mesh(
    app.trackGeo(new THREE.BoxGeometry(2.6, 2.25, 1.7)),
    app.trackMat(new THREE.MeshStandardMaterial({ color: '#3b5c49', roughness: 0.72 }))
  );
  nBody.position.y = 1.12;
  nBody.castShadow = true;
  nBody.receiveShadow = true;
  newsG.add(nBody);
  const nAwning = new THREE.Mesh(
    app.trackGeo(new THREE.BoxGeometry(2.75, 0.08, 0.85)),
    app.trackMat(new THREE.MeshStandardMaterial({ color: '#c45834', roughness: 0.75 }))
  );
  nAwning.position.set(0, 2.05, 1.05);
  nAwning.rotation.x = 0.28;
  nAwning.castShadow = true;
  newsG.add(nAwning);
  plaza.add(newsG);

  app.scene.add(plaza);
}
