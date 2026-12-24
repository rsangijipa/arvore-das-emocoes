import { SeededRNG, clamp, lerp } from './math.js';
import { getGroundHeight } from './terrain.js';

export const WEATHER_PRESETS = {
  amanhecer: {
    label: 'Amanhecer',
    zenith: '#5b7aa8', horizon: '#f4c6a8', lower: '#8b7a78',
    sunPos: [-9, 4.5, -10], sunColor: '#ffbe8a', sunIntensity: 2.1,
    hemiSky: '#f2c8b8', hemiGround: '#3d2a20', hemiIntensity: 0.72,
    fogColor: '#e8c8b6', fogDensity: 0.017, exposure: 1.05,
    lampsOn: 0.2, wetness: 0.25, rain: 0.0, windMult: 0.65, birdActivity: 1.2
  },
  manha: {
    label: 'Manhã',
    zenith: '#7fb4e8', horizon: '#e8f4fc', lower: '#9cb2be',
    sunPos: [-6.5, 10.5, -7.0], sunColor: '#fff6e4', sunIntensity: 3.1,
    hemiSky: '#d8ecff', hemiGround: '#422c1e', hemiIntensity: 0.85,
    fogColor: '#d4e5ee', fogDensity: 0.012, exposure: 1.06,
    lampsOn: 0.0, wetness: 0.05, rain: 0.0, windMult: 0.85, birdActivity: 1.0
  },
  meio_dia: {
    label: 'Meio-dia',
    zenith: '#5b9ee2', horizon: '#dff0fa', lower: '#9eb2bd',
    sunPos: [-1.8, 15.5, -3.2], sunColor: '#fffdf4', sunIntensity: 3.7,
    hemiSky: '#e4f2ff', hemiGround: '#4c3525', hemiIntensity: 0.92,
    fogColor: '#d9eaf2', fogDensity: 0.010, exposure: 1.02,
    lampsOn: 0.0, wetness: 0.0, rain: 0.0, windMult: 0.95, birdActivity: 0.8
  },
  fim_de_tarde: {
    label: 'Fim de tarde',
    zenith: '#6b94c8', horizon: '#f6d6ad', lower: '#9c8676',
    sunPos: [-5.2, 10.8, -6.2], sunColor: '#ffe9be', sunIntensity: 3.35,
    hemiSky: '#d8e6f8', hemiGround: '#3f281a', hemiIntensity: 0.84,
    fogColor: '#d8d5cc', fogDensity: 0.013, exposure: 1.08,
    lampsOn: 0.0, wetness: 0.0, rain: 0.0, windMult: 1.0, birdActivity: 1.0
  },
  anoitecer: {
    label: 'Anoitecer',
    zenith: '#1d2d4e', horizon: '#8c6b7a', lower: '#2e2a38',
    sunPos: [-11, 2.2, -9], sunColor: '#ff9058', sunIntensity: 0.85,
    hemiSky: '#586c98', hemiGround: '#1c1614', hemiIntensity: 0.48,
    fogColor: '#4c4e64', fogDensity: 0.016, exposure: 1.12,
    lampsOn: 0.95, wetness: 0.0, rain: 0.0, windMult: 0.75, birdActivity: 0.4
  },
  noite: {
    label: 'Noite',
    zenith: '#0a1020', horizon: '#1d283c', lower: '#121620',
    sunPos: [6, 12, -8], sunColor: '#88a8dc', sunIntensity: 0.35,
    hemiSky: '#263858', hemiGround: '#100d0b', hemiIntensity: 0.35,
    fogColor: '#161f30', fogDensity: 0.018, exposure: 1.15,
    lampsOn: 1.0, wetness: 0.0, rain: 0.0, windMult: 0.55, birdActivity: 0.1
  },
  chuva_leve: {
    label: 'Chuva leve',
    zenith: '#647280', horizon: '#9eaab4', lower: '#687278',
    sunPos: [-4, 11, -5], sunColor: '#dce6ee', sunIntensity: 1.35,
    hemiSky: '#a8b8c4', hemiGround: '#2f2822', hemiIntensity: 0.82,
    fogColor: '#98a6b0', fogDensity: 0.022, exposure: 1.0,
    lampsOn: 0.35, wetness: 0.95, rain: 1.0, windMult: 1.45, birdActivity: 0.2
  },
  pos_chuva: {
    label: 'Depois da chuva',
    zenith: '#6ea2d4', horizon: '#dcebf5', lower: '#899ca6',
    sunPos: [-6.5, 9.2, -7.2], sunColor: '#fff2d8', sunIntensity: 2.95,
    hemiSky: '#d4e8f8', hemiGround: '#3c2d24', hemiIntensity: 0.88,
    fogColor: '#c9dce6', fogDensity: 0.014, exposure: 1.08,
    lampsOn: 0.0, wetness: 0.85, rain: 0.0, windMult: 0.8, birdActivity: 1.15
  },
  nublado: {
    label: 'Dia nublado',
    zenith: '#8c9aa6', horizon: '#c8d2da', lower: '#8b949a',
    sunPos: [-3, 13, -4], sunColor: '#eef2f5', sunIntensity: 1.75,
    hemiSky: '#cbd6df', hemiGround: '#3b322a', hemiIntensity: 0.95,
    fogColor: '#bcc6ce', fogDensity: 0.016, exposure: 1.02,
    lampsOn: 0.0, wetness: 0.12, rain: 0.0, windMult: 1.1, birdActivity: 0.7
  }
};

/**
 * Builds procedural sky dome, PMREM environment, sun/bounce/hemisphere lighting,
 * raindrop pool, after-rain tree drips, falling leaves with ground/bench collision,
 * and sunlit dust motes (with zero fake bokeh rings).
 */
export function buildEnvironmentAndWeather(THREE, app) {
  if (!app.leafUniforms) {
    app.leafUniforms = {
      sunDir: { value: new THREE.Vector3(-0.35, 0.85, -0.42).normalize() },
      sunColor: { value: new THREE.Color('#fff2cf') },
      translucency: { value: 0.68 }
    };
  }
  const pmrem = new THREE.PMREMGenerator(app.renderer);
  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(20, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color('#8ec0ea') },
      midColor: { value: new THREE.Color('#eef7ff') },
      groundColor: { value: new THREE.Color('#2c1d13') }
    },
    vertexShader: `varying vec3 vPos; void main() { vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 topColor, midColor, groundColor; varying vec3 vPos; void main() {
      float y = vPos.y;
      vec3 col = y > 0.0 ? mix(midColor, topColor, pow(y, 0.6)) : mix(midColor * 0.55, groundColor, pow(-y, 0.45));
      gl_FragColor = vec4(col, 1.0);
    }`
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));
  const envRT = pmrem.fromScene(envScene, 0.04);
  app.scene.environment = envRT.texture;
  app.envRT = envRT;
  skyGeo.dispose();
  skyMat.dispose();
  pmrem.dispose();

  // Visible atmospheric sky dome with subtle sun glow
  const domeGeo = app.trackGeo(new THREE.SphereGeometry(72, 32, 20));
  const domeMat = app.trackMat(new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new THREE.Color('#6b94c8') },
      horizon: { value: new THREE.Color('#f6d6ad') },
      lower: { value: new THREE.Color('#9c8676') },
      sunDir: { value: new THREE.Vector3(-0.4, 0.7, -0.5).normalize() },
      sunCol: { value: new THREE.Color('#ffe9be') }
    },
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 zenith, horizon, lower, sunDir, sunCol;
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 c = y >= 0.0
          ? mix(horizon, zenith, pow(clamp(y, 0.0, 1.0), 0.52))
          : mix(horizon, lower, clamp(-y * 3.0, 0.0, 1.0));
        float sunAmt = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        c += sunCol * (pow(sunAmt, 24.0) * 0.28 + pow(sunAmt, 220.0) * 0.65);
        gl_FragColor = vec4(c, 1.0);
      }`
  }));
  app.scene.add(new THREE.Mesh(domeGeo, domeMat));

  // Primary sun light
  app.sunLight = new THREE.DirectionalLight('#ffe9be', 3.35);
  app.sunLight.position.set(-5.2, 10.8, -6.2);
  app.sunLight.castShadow = true;
  app.sunLight.shadow.camera.near = 1;
  app.sunLight.shadow.camera.far = 42;
  app.sunLight.shadow.camera.left = -12;
  app.sunLight.shadow.camera.right = 12;
  app.sunLight.shadow.camera.top = 12;
  app.sunLight.shadow.camera.bottom = -12;
  app.sunLight.shadow.bias = -0.0005;
  app.sunLight.shadow.normalBias = 0.024;
  app.scene.add(app.sunLight);

  app.hemiLight = new THREE.HemisphereLight('#d8e6f8', '#3f281a', 0.84);
  app.scene.add(app.hemiLight);

  app.bounceLight = new THREE.DirectionalLight('#ffdfba', 0.68);
  app.bounceLight.position.set(0.4, 2.2, -8.5);
  app.scene.add(app.bounceLight);

  // Raindrop particle pool (InstancedMesh of thin vertical streaks)
  const rainCount = 420;
  const rainGeo = app.trackGeo(new THREE.CylinderGeometry(0.003, 0.003, 0.36, 4));
  const rainMat = app.trackMat(new THREE.MeshBasicMaterial({
    color: '#d4e6f4',
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  }));
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.frustumCulled = false;
  const rng = new SeededRNG(3301);
  const rainDrops = [];
  for (let i = 0; i < rainCount; i++) {
    rainDrops.push({
      x: rng.range(-12, 12),
      y: rng.range(0, 12),
      z: rng.range(-6, 12),
      speed: rng.range(9.5, 13.5)
    });
  }
  app.scene.add(rainMesh);

  // Falling leaves with physics (gravity, air resistance, bench & terrain collision)
  const fLeafTex = app.texGen.createSingleLeafTexture(312);
  const fallLeafGeo = app.trackGeo(new THREE.PlaneGeometry(0.08, 0.11, 2, 2));
  const fallLeafMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: fLeafTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.72,
    color: '#c9a648'
  }));
  const fallCount = 26;
  const fallingMesh = new THREE.InstancedMesh(fallLeafGeo, fallLeafMat, fallCount);
  fallingMesh.castShadow = true;
  const fallState = [];
  const spawnFallingLeaf = (st) => {
    st.x = rng.range(-5.5, 5.5);
    st.y = rng.range(3.5, 5.8);
    st.z = rng.range(-2.0, 5.5);
    st.vx = rng.range(-0.15, 0.15);
    st.vy = rng.range(-0.4, -0.15);
    st.vz = rng.range(-0.15, 0.15);
    st.rx = rng.range(0, 6.28);
    st.ry = rng.range(0, 6.28);
    st.rz = rng.range(0, 6.28);
    st.restTimer = 0;
  };
  for (let i = 0; i < fallCount; i++) {
    const st = {};
    spawnFallingLeaf(st);
    st.y = rng.range(0.5, 5.5);
    fallState.push(st);
  }
  app.scene.add(fallingMesh);

  // Subtle sunlit dust motes in dry weather
  const moteCount = 90;
  const motePos = new Float32Array(moteCount * 3);
  const moteMeta = [];
  for (let i = 0; i < moteCount; i++) {
    const x = rng.range(-5, 5);
    const y = rng.range(0.3, 3.2);
    const z = rng.range(-1.5, 4.5);
    motePos[i * 3] = x;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = z;
    moteMeta.push({ x, y, z, phase: rng.range(0, 6.28) });
  }
  const moteGeo = app.trackGeo(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = app.trackMat(new THREE.PointsMaterial({
    color: '#fff3d6',
    size: 0.022,
    transparent: true,
    opacity: 0.36,
    depthWrite: false
  }));
  const motes = new THREE.Points(moteGeo, moteMat);
  app.scene.add(motes);

  // Weather transition state
  const current = {
    zenith: new THREE.Color('#6b94c8'),
    horizon: new THREE.Color('#f6d6ad'),
    lower: new THREE.Color('#9c8676'),
    sunPos: new THREE.Vector3(-5.2, 10.8, -6.2),
    sunColor: new THREE.Color('#ffe9be'),
    sunIntensity: 3.35,
    hemiSky: new THREE.Color('#d8e6f8'),
    hemiGround: new THREE.Color('#3f281a'),
    hemiIntensity: 0.84,
    fogColor: new THREE.Color('#d8d5cc'),
    fogDensity: 0.013,
    lampsOn: 0.0,
    wetness: 0.0,
    rain: 0.0
  };
  let targetKey = 'fim_de_tarde';
  const dummy = new THREE.Object3D();
  const windSample = { x: 0, y: 0, z: 0 };

  app.weatherSystem = {
    manualLampOverride: null, // null = auto by time-of-day, true/false = user toggle
    getTargetKey() { return targetKey; },
    setPreset(key) {
      if (!WEATHER_PRESETS[key]) return;
      targetKey = key;
      const p = WEATHER_PRESETS[key];
      if (app.wind) app.wind.setWeatherMultiplier(p.windMult);
    },
    update(dt, elapsed, motionEnabled) {
      const target = WEATHER_PRESETS[targetKey];
      const k = Math.min(1, dt * 1.4);

      current.zenith.lerp(new THREE.Color(target.zenith), k);
      current.horizon.lerp(new THREE.Color(target.horizon), k);
      current.lower.lerp(new THREE.Color(target.lower), k);
      current.sunPos.lerp(new THREE.Vector3(...target.sunPos), k);
      current.sunColor.lerp(new THREE.Color(target.sunColor), k);
      current.sunIntensity = lerp(current.sunIntensity, target.sunIntensity, k);
      current.hemiSky.lerp(new THREE.Color(target.hemiSky), k);
      current.hemiGround.lerp(new THREE.Color(target.hemiGround), k);
      current.hemiIntensity = lerp(current.hemiIntensity, target.hemiIntensity, k);
      current.fogColor.lerp(new THREE.Color(target.fogColor), k);
      current.fogDensity = lerp(current.fogDensity, target.fogDensity, k);
      current.lampsOn = lerp(current.lampsOn, target.lampsOn, k);
      current.wetness = lerp(current.wetness, target.wetness, k);
      current.rain = lerp(current.rain, target.rain, k);

      domeMat.uniforms.zenith.value.copy(current.zenith);
      domeMat.uniforms.horizon.value.copy(current.horizon);
      domeMat.uniforms.lower.value.copy(current.lower);
      domeMat.uniforms.sunDir.value.copy(current.sunPos).normalize();
      domeMat.uniforms.sunCol.value.copy(current.sunColor);

      app.sunLight.position.copy(current.sunPos);
      app.sunLight.color.copy(current.sunColor);
      app.sunLight.intensity = current.sunIntensity;
      app.hemiLight.color.copy(current.hemiSky);
      app.hemiLight.groundColor.copy(current.hemiGround);
      app.hemiLight.intensity = current.hemiIntensity;
      app.scene.fog.color.copy(current.fogColor);
      app.scene.fog.density = current.fogDensity;

      if (app.leafUniforms) {
        app.leafUniforms.sunDir.value.copy(current.sunPos).normalize();
        app.leafUniforms.sunColor.value.copy(current.sunColor);
      }

      // Lamps & city windows
      const lampLevel = this.manualLampOverride !== null ? (this.manualLampOverride ? 1.0 : 0.0) : current.lampsOn;
      if (app.lampLights) {
        for (const l of app.lampLights) l.intensity = lampLevel * 6.5;
      }
      if (app.lampBulbs) {
        for (const b of app.lampBulbs) b.emissiveIntensity = lampLevel * 2.2;
      }
      if (app.cityWindowMats) {
        for (const wm of app.cityWindowMats) wm.emissiveIntensity = lampLevel * 0.95;
      }

      // Surface wetness & puddles
      if (app.wettableMaterials) {
        for (const w of app.wettableMaterials) {
          w.mat.roughness = lerp(w.baseRoughness, w.wetRoughness, current.wetness);
        }
      }
      if (app.puddleMat) {
        app.puddleMat.opacity = clamp((current.wetness - 0.35) * 1.1, 0, 0.72);
      }

      // Rain particles
      rainMesh.visible = current.rain > 0.04;
      rainMat.opacity = current.rain * 0.45;
      if (rainMesh.visible && motionEnabled) {
        const windX = app.wind ? app.wind.direction.x * app.wind.currentSpeed * 1.6 : 0;
        const windZ = app.wind ? app.wind.direction.z * app.wind.currentSpeed * 1.6 : 0;
        for (let i = 0; i < rainCount; i++) {
          const rd = rainDrops[i];
          rd.y -= rd.speed * dt;
          rd.x += windX * dt;
          rd.z += windZ * dt;
          if (rd.y < 0) {
            rd.y = 11.5;
            rd.x = (Math.random() - 0.5) * 24;
            rd.z = (Math.random() - 0.5) * 18 + 3;
          }
          dummy.position.set(rd.x, rd.y, rd.z);
          dummy.rotation.set(windZ * 0.06, 0, -windX * 0.06);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          rainMesh.setMatrixAt(i, dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }

      // Falling leaves with gravity, wind, and bench/ground collision
      if (motionEnabled) {
        for (let i = 0; i < fallCount; i++) {
          const st = fallState[i];
          const groundY = getGroundHeight(st.x, st.z) + 0.02;
          // Simple bench seat collider: x in [-0.85, 0.85], z in [-0.22, 0.22], y ~ 0.46
          const onBench = Math.abs(st.x) < 0.85 && Math.abs(st.z) < 0.22 && st.y <= 0.48 && st.y >= 0.43;

          if (st.y > groundY && !onBench) {
            app.wind.sampleAt(st.x, st.y, st.z, windSample);
            st.vx = lerp(st.vx, windSample.x * 1.2 + Math.sin(elapsed * 2 + i) * 0.25, dt * 1.8);
            st.vz = lerp(st.vz, windSample.z * 1.2 + Math.cos(elapsed * 1.7 + i) * 0.25, dt * 1.8);
            st.vy = lerp(st.vy, -0.58, dt * 2.0);
            st.x += st.vx * dt;
            st.y += st.vy * dt;
            st.z += st.vz * dt;
            st.rx += dt * 1.4;
            st.ry += dt * 1.9;
          } else {
            st.restTimer += dt;
            // Gust can lift resting leaf slightly
            if (app.wind.currentSpeed > 0.65 && Math.random() < 0.02) {
              st.vy = 0.35;
              st.y += 0.04;
            }
            if (st.restTimer > 3.5) spawnFallingLeaf(st);
          }

          dummy.position.set(st.x, Math.max(groundY, st.y), st.z);
          dummy.rotation.set(st.rx, st.ry, st.rz);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          fallingMesh.setMatrixAt(i, dummy.matrix);
        }
        fallingMesh.instanceMatrix.needsUpdate = true;

        // Dust motes
        motes.visible = current.rain < 0.15;
        if (motes.visible) {
          const mp = moteGeo.attributes.position;
          for (let i = 0; i < moteCount; i++) {
            const m = moteMeta[i];
            mp.setXYZ(
              i,
              m.x + Math.sin(elapsed * 0.35 + m.phase) * 0.18,
              m.y + Math.cos(elapsed * 0.28 + m.phase) * 0.12,
              m.z + Math.sin(elapsed * 0.31 + m.phase * 1.3) * 0.18
            );
          }
          mp.needsUpdate = true;
        }
      }
    }
  };
}
