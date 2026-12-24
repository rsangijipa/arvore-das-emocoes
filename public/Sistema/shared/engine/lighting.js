import * as THREE from '../vendor/three.module.js';

/**
 * shared/engine/lighting.js
 * Configuração de iluminação cinemática e presets de atmosfera
 */

export class LightingRig {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.options = Object.assign({
      preset: 'warm_studio',
      ambientIntensity: 0.45,
      mainIntensity: 1.4,
      rimIntensity: 0.45,
      castShadows: true,
      shadowRange: 6,
      quality: 'HIGH'
    }, options);

    const q = String(this.options.quality || 'HIGH').toUpperCase();
    const shadowSize = q === 'ULTRA' ? 2048 : q === 'LOW' ? 512 : 1024;
    const range = Number(this.options.shadowRange) || 6;

    this.ambientLight = new THREE.HemisphereLight(0xfff7ed, 0x4a3b32, this.options.ambientIntensity);
    this.scene.add(this.ambientLight);

    this.mainLight = new THREE.DirectionalLight(0xfff3db, this.options.mainIntensity);
    this.mainLight.position.set(6, 10, 8);
    if (this.options.castShadows) {
      this.mainLight.castShadow = true;
      this.mainLight.shadow.mapSize.width = shadowSize;
      this.mainLight.shadow.mapSize.height = shadowSize;
      this.mainLight.shadow.camera.near = 0.5;
      this.mainLight.shadow.camera.far = Math.max(30, range * 5);
      this.mainLight.shadow.camera.left = -range;
      this.mainLight.shadow.camera.right = range;
      this.mainLight.shadow.camera.top = range;
      this.mainLight.shadow.camera.bottom = -range;
      this.mainLight.shadow.bias = -0.0004;
      this.mainLight.shadow.normalBias = 0.02;
      this.mainLight.shadow.radius = 2.5;
    }
    this.scene.add(this.mainLight);

    // Rim / Back light suave
    this.rimLight = new THREE.DirectionalLight(0xbad2e8, this.options.rimIntensity);
    this.rimLight.position.set(-6, 6, -8);
    this.scene.add(this.rimLight);

    if (this.options.preset && this.options.preset !== 'warm_studio') {
      this.setPreset(this.options.preset);
    }
  }

  setPreset(preset) {
    const baseAmb = this.options.ambientIntensity;
    const baseMain = this.options.mainIntensity;
    const baseRim = this.options.rimIntensity;

    switch (preset) {
      case 'sunset':
      case 'golden_hour':
        this.ambientLight.color.setHex(0xffcb99);
        this.ambientLight.groundColor.setHex(0x542918);
        this.ambientLight.intensity = baseAmb * 0.95;
        this.mainLight.color.setHex(0xff8444);
        this.mainLight.intensity = baseMain * 1.05;
        this.mainLight.position.set(8, 4, 6);
        this.rimLight.color.setHex(0x6d5488);
        this.rimLight.intensity = baseRim * 1.1;
        break;
      case 'night':
        this.ambientLight.color.setHex(0x2b3e54);
        this.ambientLight.groundColor.setHex(0x0a0f18);
        this.ambientLight.intensity = baseAmb * 0.75;
        this.mainLight.color.setHex(0x88a8c7);
        this.mainLight.intensity = baseMain * 0.65;
        this.mainLight.position.set(4, 8, 4);
        this.rimLight.color.setHex(0x283852);
        this.rimLight.intensity = baseRim * 0.85;
        break;
      case 'dawn':
        this.ambientLight.color.setHex(0xffe6d5);
        this.ambientLight.groundColor.setHex(0x403126);
        this.ambientLight.intensity = baseAmb * 0.9;
        this.mainLight.color.setHex(0xffbe85);
        this.mainLight.intensity = baseMain * 0.95;
        this.mainLight.position.set(-8, 5, 6);
        this.rimLight.color.setHex(0x7ea0b7);
        this.rimLight.intensity = baseRim;
        break;
      case 'overcast':
        this.ambientLight.color.setHex(0xd8e2eb);
        this.ambientLight.groundColor.setHex(0x565c63);
        this.ambientLight.intensity = baseAmb * 1.35;
        this.mainLight.color.setHex(0xeef4fa);
        this.mainLight.intensity = baseMain * 0.7;
        this.mainLight.position.set(3, 12, 5);
        this.rimLight.color.setHex(0xb8c7d4);
        this.rimLight.intensity = baseRim * 0.7;
        break;
      case 'warm_studio':
      default:
        this.ambientLight.color.setHex(0xfff7ed);
        this.ambientLight.groundColor.setHex(0x4a3b32);
        this.ambientLight.intensity = baseAmb;
        this.mainLight.color.setHex(0xfff3db);
        this.mainLight.intensity = baseMain;
        this.mainLight.position.set(6, 10, 8);
        this.rimLight.color.setHex(0xbad2e8);
        this.rimLight.intensity = baseRim;
        break;
    }
  }

  dispose() {
    for (const light of [this.ambientLight, this.mainLight, this.rimLight]) {
      if (!light) continue;
      this.scene.remove(light);
      if (light.shadow?.map && typeof light.shadow.map.dispose === 'function') {
        try { light.shadow.map.dispose(); } catch {}
      }
      if (typeof light.dispose === 'function') {
        try { light.dispose(); } catch {}
      }
    }
  }
}
