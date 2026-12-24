import { SeededRNG, clamp } from './math.js';
import { getGroundHeight } from './terrain.js';

/**
 * Living procedural ecosystem with state machines, organic trajectories,
 * and weather/time-of-day responsiveness:
 * - Sparrows on branches
 * - Pigeons walking & pecking on the plaza
 * - Butterflies visiting flowers
 * - Bees near garden beds
 * - Ants carrying particles
 * - Ladybugs on leaves
 * - Lizards on tree trunks
 * - Dragonflies near the fountain
 * - Distant soaring birds
 * - Occasional cat crossing a distant path
 */
export function buildWildlifeEcosystem(THREE, app) {
  const rng = new SeededRNG(6619);
  const group = new THREE.Group();
  group.name = 'wildlife_ecosystem';

  // 1. Pigeons walking & pecking on the plaza
  const pigeons = [];
  const pigeonBodyGeo = app.trackGeo(new THREE.SphereGeometry(0.07, 8, 7));
  pigeonBodyGeo.scale(0.85, 0.9, 1.45);
  const pigeonHeadGeo = app.trackGeo(new THREE.SphereGeometry(0.036, 7, 6));
  const pigeonMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#7a7e84', roughness: 0.72 }));

  for (let i = 0; i < 4; i++) {
    const pg = new THREE.Group();
    const body = new THREE.Mesh(pigeonBodyGeo, pigeonMat);
    body.position.y = 0.09;
    body.castShadow = true;
    const head = new THREE.Mesh(pigeonHeadGeo, pigeonMat);
    head.position.set(0, 0.145, 0.085);
    pg.add(body, head);

    const sx = rng.range(-3.2, 3.8);
    const sz = rng.range(1.6, 5.2);
    pg.position.set(sx, getGroundHeight(sx, sz), sz);
    group.add(pg);

    pigeons.push({
      mesh: pg,
      head,
      state: 'walk',
      timer: rng.range(1, 4),
      target: new THREE.Vector3(sx + rng.range(-1.5, 1.5), 0, sz + rng.range(-1.5, 1.5)),
      speed: rng.range(0.32, 0.48),
      phase: rng.range(0, Math.PI * 2)
    });
  }

  // 2. Sparrows perched on branches
  const sparrows = [];
  const sparrowGeo = app.trackGeo(new THREE.SphereGeometry(0.042, 7, 6));
  sparrowGeo.scale(0.85, 0.85, 1.35);
  const sparrowMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#7c5c40', roughness: 0.78 }));
  const perchCoords = [
    [-1.4, 2.95, 0.4], [1.5, 3.1, 0.35], [-4.2, 2.2, 5.4], [5.8, 2.6, 4.9]
  ];
  for (const [px, py, pz] of perchCoords) {
    const sp = new THREE.Mesh(sparrowGeo, sparrowMat);
    sp.position.set(px, py, pz);
    sp.castShadow = true;
    group.add(sp);
    sparrows.push({
      mesh: sp,
      basePos: new THREE.Vector3(px, py, pz),
      timer: rng.range(0.5, 3.0),
      phase: rng.range(0, Math.PI * 2)
    });
  }

  // 3. Butterflies visiting flowers
  const butterflies = [];
  const wingGeo = app.trackGeo(new THREE.PlaneGeometry(0.036, 0.045));
  wingGeo.translate(0.018, 0, 0);
  const bfColors = ['#f0a830', '#f5e898', '#68b4e8', '#e88248'];
  for (let i = 0; i < 6; i++) {
    const bg = new THREE.Group();
    const wMat = app.trackMat(new THREE.MeshStandardMaterial({
      color: bfColors[i % bfColors.length],
      side: THREE.DoubleSide,
      roughness: 0.55
    }));
    const wL = new THREE.Mesh(wingGeo, wMat);
    const wR = new THREE.Mesh(wingGeo, wMat);
    wR.scale.x = -1;
    bg.add(wL, wR);
    const cx = rng.range(-5.5, 6.2);
    const cz = rng.range(-0.6, 7.2);
    bg.position.set(cx, getGroundHeight(cx, cz) + 0.45, cz);
    group.add(bg);
    butterflies.push({
      mesh: bg,
      wL,
      wR,
      anchor: new THREE.Vector3(cx, 0, cz),
      target: new THREE.Vector3(cx + rng.range(-1.4, 1.4), 0.45, cz + rng.range(-1.4, 1.4)),
      timer: rng.range(1, 3),
      phase: rng.range(0, Math.PI * 2)
    });
  }

  // 4. Bees near garden beds
  const bees = [];
  const beeGeo = app.trackGeo(new THREE.SphereGeometry(0.012, 5, 4));
  beeGeo.scale(1, 1, 1.5);
  const beeMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#d8a628', roughness: 0.5 }));
  for (let i = 0; i < 8; i++) {
    const bm = new THREE.Mesh(beeGeo, beeMat);
    const bx = i < 4 ? -4.2 : 4.4;
    const bz = i < 4 ? -0.6 : -0.5;
    bm.position.set(bx, 0.35, bz);
    group.add(bm);
    bees.push({ mesh: bm, center: new THREE.Vector3(bx, 0.35, bz), phase: rng.range(0, 6.28), speed: rng.range(2.2, 3.6) });
  }

  // 5. Ants carrying small particles along a trail near bench
  const antGeo = app.trackGeo(new THREE.SphereGeometry(0.008, 4, 4));
  antGeo.scale(0.8, 0.7, 1.6);
  const antMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.7 }));
  const antCount = 12;
  const antsMesh = new THREE.InstancedMesh(antGeo, antMat, antCount);
  const antState = [];
  for (let i = 0; i < antCount; i++) {
    antState.push({ t: i / antCount, speed: rng.range(0.04, 0.065), off: rng.range(-0.04, 0.04) });
  }
  group.add(antsMesh);

  // 6. Ladybugs on leaves near garden bed & bench
  const ladyGeo = app.trackGeo(new THREE.SphereGeometry(0.011, 6, 5));
  const ladyMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#c82820', roughness: 0.3 }));
  const ladybugs = [];
  for (let i = 0; i < 4; i++) {
    const lb = new THREE.Mesh(ladyGeo, ladyMat);
    const lx = rng.range(-1.2, 1.2);
    const lz = rng.range(-0.3, 0.8);
    lb.position.set(lx, getGroundHeight(lx, lz) + 0.04, lz);
    group.add(lb);
    ladybugs.push({ mesh: lb, base: lb.position.clone(), phase: rng.range(0, 6.28) });
  }

  // 7. Tree-trunk lizards (lagartixas)
  const lizards = [];
  const lizGeo = app.trackGeo(new THREE.BoxGeometry(0.025, 0.11, 0.014));
  const lizMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#847c64', roughness: 0.75 }));
  [[-2.24, 1.25, 0.56], [2.34, 1.45, 0.46]].forEach(([lx, ly, lz]) => {
    const lm = new THREE.Mesh(lizGeo, lizMat);
    lm.position.set(lx, ly, lz);
    group.add(lm);
    lizards.push({ mesh: lm, baseY: ly, timer: rng.range(2, 6), phase: rng.range(0, 6.28) });
  });

  // 8. Dragonflies near the fountain (7.2, 1.6)
  const dragonflies = [];
  const dfBodyGeo = app.trackGeo(new THREE.CylinderGeometry(0.005, 0.004, 0.075, 5)).rotateX(Math.PI / 2);
  const dfMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#388ca8', metalness: 0.4, roughness: 0.35 }));
  for (let i = 0; i < 3; i++) {
    const df = new THREE.Mesh(dfBodyGeo, dfMat);
    df.position.set(7.2, 0.75, 1.6);
    group.add(df);
    dragonflies.push({
      mesh: df,
      target: new THREE.Vector3(7.2 + rng.range(-1.4, 1.4), rng.range(0.58, 1.05), 1.6 + rng.range(-1.4, 1.4)),
      timer: rng.range(0.8, 2.2)
    });
  }

  // 9. Distant birds soaring across the sky
  const skyBirds = [];
  const sbGeo = app.trackGeo(new THREE.PlaneGeometry(0.32, 0.12));
  const sbMat = app.trackMat(new THREE.MeshBasicMaterial({ color: '#2b3038', side: THREE.DoubleSide }));
  for (let i = 0; i < 5; i++) {
    const sb = new THREE.Mesh(sbGeo, sbMat);
    sb.position.set(rng.range(-25, 25), rng.range(11, 18), rng.range(-28, -10));
    group.add(sb);
    skyBirds.push({
      mesh: sb,
      velX: rng.range(1.6, 2.8),
      velZ: rng.range(-0.4, 0.4),
      phase: rng.range(0, 6.28)
    });
  }

  // 10. Occasional cat strolling along a distant path
  const cat = new THREE.Group();
  const catMat = app.trackMat(new THREE.MeshStandardMaterial({ color: '#c87e3c', roughness: 0.82 }));
  const cBody = new THREE.Mesh(app.trackGeo(new THREE.BoxGeometry(0.14, 0.16, 0.38)), catMat);
  cBody.position.y = 0.22;
  cBody.castShadow = true;
  const cHead = new THREE.Mesh(app.trackGeo(new THREE.SphereGeometry(0.075, 7, 6)), catMat);
  cHead.position.set(0, 0.32, 0.22);
  const cTail = new THREE.Mesh(app.trackGeo(new THREE.CylinderGeometry(0.015, 0.02, 0.28, 5)), catMat);
  cTail.position.set(0, 0.32, -0.24);
  cTail.rotation.x = -0.6;
  cat.add(cBody, cHead, cTail);
  cat.position.set(-14, getGroundHeight(-14, 7.2), 7.2);
  cat.rotation.y = Math.PI * 0.5;
  group.add(cat);
  const catState = { active: false, cooldown: 6, x: -14, z: 7.2 };

  app.scene.add(group);
  const dummy = new THREE.Object3D();

  app.wildlifeSystem = {
    group,
    update(dt, elapsed, motionEnabled, weatherKey) {
      if (!motionEnabled) return;
      const isRaining = weatherKey === 'chuva_leve';
      const isNight = weatherKey === 'noite';
      const activeFactor = isRaining ? 0.2 : isNight ? 0.3 : 1.0;

      // Pigeons
      for (const p of pigeons) {
        p.timer -= dt * activeFactor;
        if (p.state === 'walk') {
          const dx = p.target.x - p.mesh.position.x;
          const dz = p.target.z - p.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.08 || p.timer <= 0) {
            p.state = 'peck';
            p.timer = 1.2 + Math.random() * 2.2;
          } else {
            p.mesh.position.x += (dx / dist) * p.speed * dt;
            p.mesh.position.z += (dz / dist) * p.speed * dt;
            p.mesh.position.y = getGroundHeight(p.mesh.position.x, p.mesh.position.z);
            p.mesh.rotation.y = Math.atan2(dx, dz);
            p.head.position.z = 0.085 + Math.sin(elapsed * 9 + p.phase) * 0.018;
          }
        } else {
          p.head.position.y = 0.125 + Math.abs(Math.sin(elapsed * 7 + p.phase)) * 0.025;
          if (p.timer <= 0) {
            p.state = 'walk';
            p.timer = 2.5 + Math.random() * 3.5;
            p.target.set(
              clamp(p.mesh.position.x + (Math.random() - 0.5) * 3.5, -5.5, 5.5),
              0,
              clamp(p.mesh.position.z + (Math.random() - 0.5) * 3.0, 0.8, 6.5)
            );
          }
        }
      }

      // Sparrows
      for (const s of sparrows) {
        s.timer -= dt;
        const bob = Math.sin(elapsed * 5 + s.phase) * 0.012;
        s.mesh.position.y = s.basePos.y + (s.timer < 0.3 ? Math.abs(bob) * 3 : 0);
        if (s.timer <= 0) {
          s.timer = 1.8 + Math.random() * 3.5;
          s.mesh.rotation.y += (Math.random() - 0.5) * 1.6;
        }
      }

      // Butterflies (hide in rain/night)
      for (const b of butterflies) {
        b.mesh.visible = !isRaining && !isNight;
        if (!b.mesh.visible) continue;
        b.timer -= dt;
        const dx = b.target.x - b.mesh.position.x;
        const dy = b.target.y - b.mesh.position.y;
        const dz = b.target.z - b.mesh.position.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        b.mesh.position.x += (dx / d) * 0.55 * dt;
        b.mesh.position.y += (dy / d) * 0.45 * dt + Math.sin(elapsed * 6 + b.phase) * 0.002;
        b.mesh.position.z += (dz / d) * 0.55 * dt;
        b.mesh.rotation.y = Math.atan2(dx, dz);

        const flap = Math.sin(elapsed * 18 + b.phase) * 0.85;
        b.wL.rotation.z = flap;
        b.wR.rotation.z = -flap;

        if (d < 0.15 || b.timer <= 0) {
          b.timer = 1.6 + Math.random() * 2.5;
          const nx = b.anchor.x + (Math.random() - 0.5) * 2.8;
          const nz = b.anchor.z + (Math.random() - 0.5) * 2.8;
          b.target.set(nx, getGroundHeight(nx, nz) + 0.25 + Math.random() * 0.45, nz);
        }
      }

      // Bees
      for (const bee of bees) {
        bee.mesh.visible = !isRaining && !isNight;
        if (!bee.mesh.visible) continue;
        const t = elapsed * bee.speed + bee.phase;
        bee.mesh.position.set(
          bee.center.x + Math.sin(t * 1.3) * 0.45,
          bee.center.y + Math.sin(t * 2.7) * 0.12,
          bee.center.z + Math.cos(t * 1.1) * 0.42
        );
      }

      // Ants along trail
      for (let i = 0; i < antCount; i++) {
        const a = antState[i];
        a.t = (a.t + dt * a.speed * activeFactor) % 1;
        const ax = -1.2 + a.t * 2.6;
        const az = 0.72 + Math.sin(a.t * 6.0) * 0.18 + a.off;
        dummy.position.set(ax, getGroundHeight(ax, az) + 0.009, az);
        dummy.rotation.y = Math.cos(a.t * 6.0) * 0.5 + Math.PI * 0.5;
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        antsMesh.setMatrixAt(i, dummy.matrix);
      }
      antsMesh.instanceMatrix.needsUpdate = true;

      // Ladybugs
      for (const lb of ladybugs) {
        lb.mesh.position.x = lb.base.x + Math.sin(elapsed * 0.4 + lb.phase) * 0.04;
      }

      // Lizards
      for (const lz of lizards) {
        lz.timer -= dt;
        if (lz.timer <= 0) {
          lz.timer = 3 + Math.random() * 5;
          lz.mesh.position.y = lz.baseY + (Math.random() - 0.5) * 0.25;
        }
      }

      // Dragonflies near fountain
      for (const df of dragonflies) {
        df.mesh.visible = !isRaining && !isNight;
        if (!df.mesh.visible) continue;
        df.timer -= dt;
        const dx = df.target.x - df.mesh.position.x;
        const dy = df.target.y - df.mesh.position.y;
        const dz = df.target.z - df.mesh.position.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        df.mesh.position.x += (dx / d) * 1.15 * dt;
        df.mesh.position.y += (dy / d) * 0.85 * dt;
        df.mesh.position.z += (dz / d) * 1.15 * dt;
        df.mesh.rotation.y = Math.atan2(dx, dz);
        if (d < 0.16 || df.timer <= 0) {
          df.timer = 0.7 + Math.random() * 1.8;
          df.target.set(
            7.2 + (Math.random() - 0.5) * 2.8,
            0.55 + Math.random() * 0.65,
            1.6 + (Math.random() - 0.5) * 2.8
          );
        }
      }

      // Soaring sky birds
      for (const sb of skyBirds) {
        sb.mesh.position.x += sb.velX * dt;
        sb.mesh.position.z += sb.velZ * dt;
        sb.mesh.rotation.z = Math.sin(elapsed * 5 + sb.phase) * 0.18;
        if (sb.mesh.position.x > 32) sb.mesh.position.x = -32;
      }

      // Occasional cat crossing distant path
      if (!catState.active) {
        catState.cooldown -= dt;
        cat.visible = false;
        if (catState.cooldown <= 0 && !isRaining) {
          catState.active = true;
          catState.x = -14;
          cat.visible = true;
        }
      } else {
        catState.x += dt * 1.15;
        cat.position.set(catState.x, getGroundHeight(catState.x, catState.z), catState.z);
        cTail.rotation.z = Math.sin(elapsed * 3.5) * 0.25;
        if (catState.x > 14) {
          catState.active = false;
          catState.cooldown = 16 + Math.random() * 18;
        }
      }
    }
  };
}
