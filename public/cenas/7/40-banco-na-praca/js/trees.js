import { SeededRNG } from './math.js';

/**
 * Creates a tapered, organically furrowed TubeGeometry along a 3D CatmullRomCurve3.
 */
function buildTaperedBranchGeometry(THREE, curve, radialSegments, tubularSegments, rStart, rEnd, furrowAmp = 0.04) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    const rBase = rStart + (rEnd - rStart) * Math.pow(t, 0.82);
    const nVec = frames.normals[i];
    const bVec = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      // Subtle root/trunk fluting near base
      const flute = 1.0 + furrowAmp * (1.0 - t) * Math.sin(v * 5.0 + t * 3.0);
      const r = rBase * flute;

      N.x = cos * nVec.x + sin * bVec.x;
      N.y = cos * nVec.y + sin * bVec.y;
      N.z = cos * nVec.z + sin * bVec.z;
      N.normalize();

      vertex.x = P.x + r * N.x;
      vertex.y = P.y + r * N.y;
      vertex.z = P.z + r * N.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(j / radialSegments, t * 2.5);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = (radialSegments + 1) * i + j;
      const b = (radialSegments + 1) * (i + 1) + j;
      const c = (radialSegments + 1) * (i + 1) + (j + 1);
      const d = (radialSegments + 1) * i + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('uv1', geo.attributes.uv.clone());
  return geo;
}

/**
 * Injects warm subsurface-scattering / backlit translucency into MeshStandardMaterial
 * so leaves never look like flat black silhouettes.
 */
export function applyLeafTranslucency(material, uniformsRef) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = uniformsRef.sunDir;
    shader.uniforms.uSunColor = uniformsRef.sunColor;
    shader.uniforms.uTranslucency = uniformsRef.translucency;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        vWorldPos = wp.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uTranslucency;
        varying vec3 vWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 viewDirW = normalize(cameraPosition - vWorldPos);
        float backLight = pow(clamp(dot(viewDirW, -uSunDir), 0.0, 1.0), 2.4);
        float rimUp = clamp(vWorldPos.y * 0.14, 0.25, 1.0);
        vec3 sss = diffuseColor.rgb * uSunColor * (0.22 + backLight * 0.95) * uTranslucency * rimUp;
        gl_FragColor.rgb += sss;
        #include <dithering_fragment>`
      );
  };
  material.customProgramCacheKey = () => 'leaf_sss_v1';
}

/**
 * Builds the 2 framing hero trees (preserving original composition around the bench),
 * plus 360° Brazilian plaza trees (including flowering Ipê-amarelo & Ipê-roxo) and distant LOD trees.
 */
export function buildPlazaTrees(THREE, app) {
  const barkTex = app.texGen.createBarkTextures(303);
  const barkMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: barkTex.map,
    normalMap: barkTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: barkTex.roughnessMap,
    aoMap: barkTex.aoMap,
    aoMapIntensity: 0.85,
    roughness: 0.92,
    metalness: 0.0,
    color: '#6e5c4d'
  }));

  if (!app.leafUniforms) {
    app.leafUniforms = {
      sunDir: { value: new THREE.Vector3(-0.35, 0.85, -0.42).normalize() },
      sunColor: { value: new THREE.Color('#fff2cf') },
      translucency: { value: 0.68 }
    };
  }

  const heroLeafTex = app.texGen.createFoliageClusterTexture(false);
  const bgLeafTex = app.texGen.createFoliageClusterTexture(true);
  const singleLeafTex = app.texGen.createSingleLeafTexture(71);

  const heroLeafMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: heroLeafTex,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.68,
    metalness: 0.0,
    color: '#d8e8c8'
  }));
  applyLeafTranslucency(heroLeafMat, app.leafUniforms);

  const heroLeafDepthMat = app.trackMat(new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: heroLeafTex,
    alphaTest: 0.32
  }));

  const bgLeafMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: bgLeafTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.74,
    metalness: 0.0,
    color: '#cfe2bc'
  }));
  applyLeafTranslucency(bgLeafMat, app.leafUniforms);

  const ipeYellowMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: bgLeafTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.72,
    color: '#f5d24e'
  }));
  applyLeafTranslucency(ipeYellowMat, app.leafUniforms);

  const ipePinkMat = app.trackMat(new THREE.MeshStandardMaterial({
    map: bgLeafTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.72,
    color: '#e888b8'
  }));
  applyLeafTranslucency(ipePinkMat, app.leafUniforms);

  const treeGroup = new THREE.Group();
  treeGroup.name = 'plaza_trees';
  const rng = new SeededRNG(5521);

  const clusterPositions = [];
  const hero3DLeafAnchors = [];
  const epiphyteMat = app.trackMat(new THREE.MeshStandardMaterial({
    color: '#5c8a3c',
    roughness: 0.75,
    side: THREE.DoubleSide
  }));

  /**
   * Recursive hierarchical tree builder
   */
  const buildTree = (spec) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(spec.x, spec.y || 0, spec.z);

    // Main trunk
    const trunkCurve = new THREE.CatmullRomCurve3(spec.trunkPoints);
    const trunkGeo = app.trackGeo(buildTaperedBranchGeometry(
      THREE, trunkCurve, spec.detailed ? 10 : 7, spec.detailed ? 14 : 8,
      spec.trunkRadius, spec.trunkRadius * 0.42, 0.09
    ));
    const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    tGroup.add(trunkMesh);

    // Buttress surface roots penetrating the ground
    const rootCount = spec.detailed ? 5 : 3;
    for (let r = 0; r < rootCount; r++) {
      const ang = (r / rootCount) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const len = spec.trunkRadius * rng.range(3.2, 5.2);
      const rc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * spec.trunkRadius * 0.4, 0.38, Math.sin(ang) * spec.trunkRadius * 0.4),
        new THREE.Vector3(Math.cos(ang) * len * 0.55, 0.09, Math.sin(ang) * len * 0.55),
        new THREE.Vector3(Math.cos(ang) * len, -0.09, Math.sin(ang) * len)
      ]);
      const rGeo = app.trackGeo(buildTaperedBranchGeometry(THREE, rc, 6, 6, spec.trunkRadius * 0.42, 0.025, 0.05));
      const rMesh = new THREE.Mesh(rGeo, barkMat);
      rMesh.castShadow = true;
      rMesh.receiveShadow = true;
      tGroup.add(rMesh);
    }

    // Old branch scar knots on trunk (for hero trees)
    if (spec.detailed) {
      const scarGeo = app.trackGeo(new THREE.SphereGeometry(spec.trunkRadius * 0.34, 8, 6));
      scarGeo.scale(1.1, 1.35, 0.65);
      for (let s = 0; s < 3; s++) {
        const pt = trunkCurve.getPointAt(rng.range(0.28, 0.72));
        const ang = rng.range(0, Math.PI * 2);
        const scar = new THREE.Mesh(scarGeo, barkMat);
        scar.position.set(
          pt.x + Math.cos(ang) * spec.trunkRadius * 0.68,
          pt.y,
          pt.z + Math.sin(ang) * spec.trunkRadius * 0.68
        );
        scar.rotation.y = -ang;
        tGroup.add(scar);
      }
    }

    // Primary, secondary, and tertiary branches
    const spawnBranch = (startPt, dir, length, radius, depth, maxDepth) => {
      const mid = startPt.clone().addScaledVector(dir, length * 0.52);
      mid.y += rng.range(0.08, 0.28) * length;
      mid.x += rng.range(-0.18, 0.18) * length;
      mid.z += rng.range(-0.18, 0.18) * length;

      const end = startPt.clone().addScaledVector(dir, length);
      end.y += rng.range(-0.08, 0.32) * length;

      const curve = new THREE.CatmullRomCurve3([startPt, mid, end]);
      const segsR = depth === 1 ? 7 : 5;
      const segsT = depth === 1 ? 8 : 5;
      const bGeo = app.trackGeo(buildTaperedBranchGeometry(THREE, curve, segsR, segsT, radius, radius * 0.48, 0.02));
      const bMesh = new THREE.Mesh(bGeo, barkMat);
      bMesh.castShadow = true;
      bMesh.receiveShadow = true;
      tGroup.add(bMesh);

      // Epiphyte bromeliad in primary forks of hero trees
      if (spec.detailed && depth === 1 && rng.next() < 0.55) {
        const epiGroup = new THREE.Group();
        epiGroup.position.copy(startPt).add(new THREE.Vector3(0, radius * 0.9, 0));
        const bladeGeo = app.trackGeo(new THREE.ConeGeometry(0.035, 0.16, 4));
        for (let b = 0; b < 6; b++) {
          const blade = new THREE.Mesh(bladeGeo, epiphyteMat);
          const ba = (b / 6) * Math.PI * 2;
          blade.rotation.z = 0.55;
          blade.rotation.y = ba;
          blade.position.set(Math.cos(ba) * 0.03, 0.04, Math.sin(ba) * 0.03);
          epiGroup.add(blade);
        }
        tGroup.add(epiGroup);
      }

      if (depth < maxDepth) {
        const subCount = depth === 1 ? (spec.detailed ? 3 : 2) : 2;
        for (let c = 0; c < subCount; c++) {
          const tAttach = rng.range(0.45, 0.95);
          const attachPt = curve.getPointAt(tAttach);
          const yaw = rng.range(-1.1, 1.1) + (c - 0.5) * 0.9;
          const subDir = dir.clone()
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
            .add(new THREE.Vector3(rng.range(-0.2, 0.2), rng.range(0.08, 0.38), rng.range(-0.2, 0.2)))
            .normalize();
          spawnBranch(attachPt, subDir, length * rng.range(0.58, 0.76), radius * 0.54, depth + 1, maxDepth);
        }
      }

      // Canopy foliage clusters at terminal & sub-terminal branches
      if (depth >= maxDepth - 1) {
        const worldEnd = end.clone().add(tGroup.position);
        const clusterCount = spec.detailed ? 6 : 4;
        for (let k = 0; k < clusterCount; k++) {
          const off = new THREE.Vector3(
            rng.range(-0.85, 0.85),
            rng.range(-0.45, 0.65),
            rng.range(-0.85, 0.85)
          );
          clusterPositions.push({
            pos: worldEnd.clone().add(off),
            scale: rng.range(spec.leafScale[0], spec.leafScale[1]),
            type: spec.foliageType || 'green',
            isHero: !!spec.detailed,
            phase: rng.range(0, Math.PI * 2)
          });
          if (spec.detailed && k < 2 && worldEnd.y < 4.5) {
            hero3DLeafAnchors.push(worldEnd.clone().add(off));
          }
        }
      }
    };

    const primaryCount = spec.primaryBranches.length;
    for (let i = 0; i < primaryCount; i++) {
      const pb = spec.primaryBranches[i];
      const start = trunkCurve.getPointAt(pb.t);
      spawnBranch(start, pb.dir.clone().normalize(), pb.len, spec.trunkRadius * 0.48, 1, spec.detailed ? 3 : 2);
    }

    treeGroup.add(tGroup);
  };

  // 1. LEFT FRAMING HERO TREE (curving organically upward & arching over top-left, preserving original frame)
  buildTree({
    x: -2.42, z: 0.55, trunkRadius: 0.25, detailed: true,
    leafScale: [0.95, 1.55], foliageType: 'hero',
    trunkPoints: [
      new THREE.Vector3(0, -0.1, 0),
      new THREE.Vector3(0.08, 1.05, -0.06),
      new THREE.Vector3(0.24, 2.25, 0.08),
      new THREE.Vector3(0.52, 3.45, 0.14),
      new THREE.Vector3(0.95, 4.35, -0.05)
    ],
    primaryBranches: [
      { t: 0.58, dir: new THREE.Vector3(0.92, 0.45, -0.15), len: 2.3 },
      { t: 0.72, dir: new THREE.Vector3(0.65, 0.68, 0.42), len: 2.2 },
      { t: 0.84, dir: new THREE.Vector3(-0.55, 0.72, 0.35), len: 1.9 },
      { t: 0.96, dir: new THREE.Vector3(0.45, 0.75, -0.35), len: 2.1 }
    ]
  });

  // 2. RIGHT FRAMING HERO TREE (curving inward-upward & arching over top-right)
  buildTree({
    x: 2.52, z: 0.45, trunkRadius: 0.24, detailed: true,
    leafScale: [0.95, 1.55], foliageType: 'hero',
    trunkPoints: [
      new THREE.Vector3(0, -0.1, 0),
      new THREE.Vector3(-0.10, 1.10, -0.04),
      new THREE.Vector3(-0.28, 2.30, 0.06),
      new THREE.Vector3(-0.56, 3.40, 0.12),
      new THREE.Vector3(-0.98, 4.30, -0.08)
    ],
    primaryBranches: [
      { t: 0.60, dir: new THREE.Vector3(-0.90, 0.42, -0.18), len: 2.2 },
      { t: 0.75, dir: new THREE.Vector3(-0.62, 0.72, 0.40), len: 2.1 },
      { t: 0.86, dir: new THREE.Vector3(0.58, 0.74, 0.32), len: 1.9 },
      { t: 0.97, dir: new THREE.Vector3(-0.42, 0.78, -0.30), len: 2.0 }
    ]
  });

  // 3. 360-DEGREE PLAZA TREES (Sibipirunas, Ipês-amarelos, Ipês-roxos)
  const plazaTreeSpecs = [
    { x: -7.8, z: 3.4, r: 0.21, h: 4.8, type: 'green' },
    { x:  8.2, z: 4.2, r: 0.22, h: 5.0, type: 'ipeYellow' },
    { x: -10.5, z: -4.5, r: 0.24, h: 5.4, type: 'ipePink' },
    { x:  10.8, z: -5.2, r: 0.22, h: 5.1, type: 'green' },
    { x: -5.2, z: 11.4, r: 0.20, h: 4.6, type: 'ipeYellow' },
    { x:  6.4, z: 11.8, r: 0.23, h: 5.2, type: 'green' },
    { x:  0.8, z: 14.5, r: 0.22, h: 4.9, type: 'ipePink' },
    { x: -12.6, z: 7.2, r: 0.21, h: 4.7, type: 'green' },
    { x:  13.2, z: 6.5, r: 0.20, h: 4.6, type: 'ipeYellow' },
    // Neighboring yards across the street
    { x: -9.5, z: -15.5, r: 0.22, h: 5.0, type: 'green' },
    { x:  8.8, z: -16.2, r: 0.23, h: 5.2, type: 'ipeYellow' }
  ];

  for (const pt of plazaTreeSpecs) {
    const leanX = rng.range(-0.35, 0.35);
    const leanZ = rng.range(-0.35, 0.35);
    buildTree({
      x: pt.x, z: pt.z, trunkRadius: pt.r, detailed: false,
      leafScale: [1.1, 1.75], foliageType: pt.type,
      trunkPoints: [
        new THREE.Vector3(0, -0.1, 0),
        new THREE.Vector3(leanX * 0.3, pt.h * 0.35, leanZ * 0.3),
        new THREE.Vector3(leanX * 0.7, pt.h * 0.68, leanZ * 0.7),
        new THREE.Vector3(leanX, pt.h, leanZ)
      ],
      primaryBranches: [
        { t: 0.55, dir: new THREE.Vector3(0.8, 0.55, 0.3), len: 2.0 },
        { t: 0.68, dir: new THREE.Vector3(-0.7, 0.6, -0.4), len: 2.1 },
        { t: 0.80, dir: new THREE.Vector3(0.3, 0.72, -0.7), len: 1.9 },
        { t: 0.92, dir: new THREE.Vector3(-0.35, 0.78, 0.65), len: 1.8 }
      ]
    });
  }

  app.scene.add(treeGroup);

  // Build crossed-plane canopy cluster geometry for rich volumetric look
  const p1 = new THREE.PlaneGeometry(1.15, 1.15);
  const p2 = new THREE.PlaneGeometry(1.15, 1.15);
  p2.rotateY(Math.PI * 0.5);
  const clusterGeo = app.trackGeo(mergeSimpleGeometries(THREE, [p1, p2]));
  p1.dispose();
  p2.dispose();

  const createClusterBatch = (items, mat, depthMat, swayAmp) => {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(clusterGeo, mat, items.length);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (depthMat) mesh.customDepthMaterial = depthMat;

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const baseTransforms = [];

    items.forEach((it, idx) => {
      dummy.position.copy(it.pos);
      dummy.rotation.set(rng.range(-0.4, 0.4), rng.range(0, Math.PI * 2), rng.range(-0.35, 0.35));
      dummy.scale.setScalar(it.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);

      // Healthy, sunlit, young, and golden leaf variation (no dark blacks)
      const tone = rng.range(0.84, 1.16);
      const warm = rng.range(-0.06, 0.12);
      col.setRGB(
        Math.min(1, tone + warm),
        Math.min(1, tone * 1.03),
        Math.max(0.5, tone - warm * 0.8)
      );
      mesh.setColorAt(idx, col);

      baseTransforms.push({
        pos: dummy.position.clone(),
        rot: dummy.rotation.clone(),
        scale: it.scale,
        phase: it.phase
      });
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    app.scene.add(mesh);
    app.instancedFoliage.push({ mesh, maxCount: items.length, baseTransforms, swayAmp });
  };

  createClusterBatch(clusterPositions.filter((c) => c.type === 'hero'), heroLeafMat, heroLeafDepthMat, 0.042);
  createClusterBatch(clusterPositions.filter((c) => c.type === 'green'), bgLeafMat, heroLeafDepthMat, 0.036);
  createClusterBatch(clusterPositions.filter((c) => c.type === 'ipeYellow'), ipeYellowMat, heroLeafDepthMat, 0.036);
  createClusterBatch(clusterPositions.filter((c) => c.type === 'ipePink'), ipePinkMat, heroLeafDepthMat, 0.036);

  // 3D curved hero leaves near camera on lower framing branches
  if (hero3DLeafAnchors.length) {
    const leaf3DGeo = app.trackGeo(new THREE.PlaneGeometry(0.11, 0.16, 2, 3));
    const lp = leaf3DGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const x = lp.getX(i);
      const y = lp.getY(i);
      lp.setZ(i, Math.sin(y * 16) * 0.014 - Math.abs(x) * 0.18);
    }
    leaf3DGeo.computeVertexNormals();

    const leaf3DMat = app.trackMat(new THREE.MeshStandardMaterial({
      map: singleLeafTex,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      roughness: 0.56
    }));
    applyLeafTranslucency(leaf3DMat, app.leafUniforms);

    const count3D = Math.min(360, hero3DLeafAnchors.length * 14);
    const mesh3D = new THREE.InstancedMesh(leaf3DGeo, leaf3DMat, count3D);
    mesh3D.castShadow = true;
    mesh3D.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const baseTransforms = [];

    for (let i = 0; i < count3D; i++) {
      const anchor = hero3DLeafAnchors[i % hero3DLeafAnchors.length];
      dummy.position.set(
        anchor.x + rng.range(-0.65, 0.65),
        anchor.y + rng.range(-0.45, 0.45),
        anchor.z + rng.range(-0.65, 0.65)
      );
      dummy.rotation.set(rng.range(-0.9, 0.9), rng.range(0, Math.PI * 2), rng.range(-0.8, 0.8));
      const sc = rng.range(0.85, 1.35);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      mesh3D.setMatrixAt(i, dummy.matrix);

      const age = rng.next();
      if (age < 0.2) col.set('#b8d462'); // young leaf
      else if (age < 0.78) col.set('#78a646'); // mature
      else col.set('#cfa646'); // golden/dry
      mesh3D.setColorAt(i, col);

      baseTransforms.push({
        pos: dummy.position.clone(),
        rot: dummy.rotation.clone(),
        scale: sc,
        phase: rng.range(0, Math.PI * 2)
      });
    }
    mesh3D.instanceMatrix.needsUpdate = true;
    if (mesh3D.instanceColor) mesh3D.instanceColor.needsUpdate = true;
    app.scene.add(mesh3D);
    app.instancedFoliage.push({ mesh: mesh3D, maxCount: count3D, baseTransforms, swayAmp: 0.065 });
  }
}

function mergeSimpleGeometries(THREE, geos) {
  const posList = [];
  const normList = [];
  const uvList = [];
  const idxList = [];
  let offset = 0;

  for (const g of geos) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const u = g.attributes.uv.array;
    const idx = g.index ? g.index.array : null;

    for (let i = 0; i < p.length; i++) posList.push(p[i]);
    for (let i = 0; i < n.length; i++) normList.push(n[i]);
    for (let i = 0; i < u.length; i++) uvList.push(u[i]);

    if (idx) {
      for (let i = 0; i < idx.length; i++) idxList.push(idx[i] + offset);
    } else {
      for (let i = 0; i < p.length / 3; i++) idxList.push(i + offset);
    }
    offset += p.length / 3;
  }

  const out = new THREE.BufferGeometry();
  out.setIndex(idxList);
  out.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normList, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvList, 2));
  return out;
}
