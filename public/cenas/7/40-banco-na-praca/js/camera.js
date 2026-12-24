import { clamp } from './math.js';
import { getGroundHeight } from './terrain.js';

/**
 * Exploration & Camera Controller supporting 8 modes:
 * - ref: Original 3:4 reference framing
 * - sit: Seated on the hero bench looking out over the plaza
 * - walk: First-person walking exploration (WASD/Arrows + drag look + mobile D-pad)
 * - canopy: Looking up into the sunlit tree canopies
 * - macro: Close-up wood grain & bolt inspection
 * - aerial: High overview of the 360° plaza
 * - tour: Smooth cinematic automatic tour around the plaza
 * - contemplative: HUD-free contemplation
 */
export function setupCameraAndInteractions(THREE, app) {
  app.cameraPresets = {
    ref: {
      label: 'Vista Original',
      pos: new THREE.Vector3(0.0, 0.96, 3.85),
      target: new THREE.Vector3(0.0, 0.74, -0.35),
      fov: 46
    },
    sit: {
      label: 'Sentar no Banco',
      pos: new THREE.Vector3(-0.18, 1.12, 0.05),
      target: new THREE.Vector3(0.4, 1.05, 4.2),
      fov: 54
    },
    walk: {
      label: 'Caminhar',
      pos: new THREE.Vector3(0.0, 1.65, 5.2),
      target: new THREE.Vector3(0.0, 1.35, 0.0),
      fov: 56
    },
    canopy: {
      label: 'Vista das Copas',
      pos: new THREE.Vector3(0.15, 0.68, 1.35),
      target: new THREE.Vector3(-0.35, 3.85, 0.15),
      fov: 62
    },
    macro: {
      label: 'Exploração Macro',
      pos: new THREE.Vector3(0.68, 0.94, 1.32),
      target: new THREE.Vector3(-0.08, 0.56, -0.05),
      fov: 38
    },
    aerial: {
      label: 'Vista Aérea',
      pos: new THREE.Vector3(11.5, 13.5, 14.5),
      target: new THREE.Vector3(0.0, 0.8, 2.5),
      fov: 48
    },
    tour: {
      label: 'Passeio Cinematográfico',
      pos: new THREE.Vector3(4.2, 1.75, 6.0),
      target: new THREE.Vector3(0.0, 0.9, 0.0),
      fov: 48
    }
  };

  app.walkKeys = { w: false, a: false, s: false, d: false };
  app.walkState = { stepTimer: 0 };
  app.tourTime = 0;

  // Raycaster for natural environmental interactions (fountain ripple, leaves, bench sit)
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };

  app.canvas.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  app.canvas.addEventListener('pointerup', (e) => {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved > 8) return; // Ignore orbit drags

    const rect = app.canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, app.camera);

    // 1. Click fountain water -> dynamic ripple
    if (app.fountainSystem && app.fountainSystem.waterMesh) {
      const fHits = raycaster.intersectObject(app.fountainSystem.waterMesh, false);
      if (fHits.length > 0) {
        app.fountainSystem.triggerSplash(fHits[0].point);
        app.showToast('Ondulação na água da fonte');
        return;
      }
    }

    // 2. Click hero bench -> sit on bench (if not already sitting)
    if (app.bench) {
      const bHits = raycaster.intersectObject(app.bench, true);
      if (bHits.length > 0 && app.activePreset !== 'sit' && app.activePreset !== 'macro') {
        // Stir bench leaves slightly
        if (app.benchLeaves) {
          for (const bl of app.benchLeaves) {
            bl.mesh.rotation.z += (Math.random() - 0.5) * 0.4;
          }
          app.audio.playLeafRustle();
        }
        return;
      }
    }

    // 3. Stir dry leaves on ground near click ray
    if (app.groundLeaves) {
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const hitPt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
        let stirred = 0;
        for (const ld of app.groundLeaves.data) {
          const d = Math.hypot(ld.pos.x - hitPt.x, ld.pos.z - hitPt.z);
          if (d < 1.2) {
            const push = (1.2 - d) * 0.65;
            const ang = Math.atan2(ld.pos.z - hitPt.z, ld.pos.x - hitPt.x);
            ld.kickVel.set(Math.cos(ang) * push, 0.35 * push, Math.sin(ang) * push);
            stirred++;
          }
        }
        if (stirred > 0) app.audio.playLeafRustle();
      }
    }
  });

  // Update loop for walk mode & cinematic tour
  app.updateExploration = (dt) => {
    if (app.activePreset === 'walk') {
      const speed = 3.2;
      const forward = new THREE.Vector3();
      app.camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      const move = new THREE.Vector3();
      if (app.walkKeys.w) move.add(forward);
      if (app.walkKeys.s) move.sub(forward);
      if (app.walkKeys.d) move.add(right);
      if (app.walkKeys.a) move.sub(right);

      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(speed * dt);
        const nx = clamp(app.camera.position.x + move.x, -16, 16);
        const nz = clamp(app.camera.position.z + move.z, -2.0, 16);
        const targetY = getGroundHeight(nx, nz) + 1.65;

        const dx = nx - app.camera.position.x;
        const dz = nz - app.camera.position.z;
        app.camera.position.set(nx, targetY, nz);
        app.controls.target.x += dx;
        app.controls.target.z += dz;
        app.controls.target.y += (targetY - 0.25 - app.controls.target.y) * Math.min(1, dt * 6);

        app.walkState.stepTimer -= dt;
        if (app.walkState.stepTimer <= 0) {
          app.walkState.stepTimer = 0.48;
          const onStone = nz > 1.8 && nz < 4.7;
          app.audio.playFootstep(onStone ? 'stone' : 'dirt');
        }
      }
    } else if (app.activePreset === 'tour' && app.motionEnabled && !app.camAnim) {
      app.tourTime += dt * 0.14;
      const a = app.tourTime;
      const rx = Math.sin(a) * 6.8 + Math.sin(a * 2.0) * 1.4;
      const rz = Math.cos(a) * 5.8 + 2.8;
      const ry = getGroundHeight(rx, rz) + 1.65 + Math.sin(a * 1.5) * 0.35;
      app.camera.position.lerp(new THREE.Vector3(rx, ry, rz), Math.min(1, dt * 1.8));
      app.controls.target.lerp(new THREE.Vector3(0, 0.85, 0.4), Math.min(1, dt * 2.0));
    }
  };
}
