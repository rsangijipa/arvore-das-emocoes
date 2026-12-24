import { clamp } from './math.js';

/**
 * Spatial Web Audio soundscape:
 * - Foliage wind (modulated by wind.currentSpeed)
 * - Fountain water (attenuated by distance from camera to fountain)
 * - Birds (near & distant, modulated by weather/time-of-day)
 * - Insects / cicadas
 * - Rain & after-rain drips
 * - Distant urban traffic hum
 * - Footstep & leaf-rustle one-shots
 */
export class AmbientAudioSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.volume = 0.35;

    this.windGain = null;
    this.windFilter = null;
    this.fountainGain = null;
    this.rainGain = null;
    this.insectGain = null;
    this.trafficGain = null;

    this.birdTimer = null;
    this.dripTimer = null;
    this.birdActivity = 1.0;
    this.isRaining = false;
    this.isWet = false;
  }

  _initGraph() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;
    this.master.connect(this.ctx.destination);

    // Shared 3-second pink-ish noise buffer
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, sr * 3, sr);
    const ch = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < ch.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      ch[i] = (b0 + b1 + b2 + w * 0.14) * 0.28;
    }

    const makeLoop = (filterType, freq, q = 0.7, initGain = 0.1) => {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = this.ctx.createBiquadFilter();
      filt.type = filterType;
      filt.frequency.value = freq;
      filt.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.value = initGain;
      src.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      src.start();
      return { src, filt, gain: g };
    };

    // 1. Foliage wind layer
    const wind = makeLoop('bandpass', 420, 0.75, 0.18);
    this.windFilter = wind.filt;
    this.windGain = wind.gain;

    // 2. Spatial fountain water layer
    const fnt = makeLoop('bandpass', 1150, 0.55, 0.06);
    this.fountainGain = fnt.gain;

    // 3. Rain layer
    const rain = makeLoop('lowpass', 2400, 0.5, 0.0);
    this.rainGain = rain.gain;

    // 4. Distant urban traffic hum
    const traf = makeLoop('lowpass', 150, 0.7, 0.07);
    this.trafficGain = traf.gain;

    // 5. Insect / cicada shimmer
    const ins = makeLoop('highpass', 3600, 1.2, 0.03);
    this.insectGain = ins.gain;
  }

  _scheduleBirds() {
    if (!this.enabled || !this.ctx) return;
    const delay = (1800 + Math.random() * 3200) / Math.max(0.25, this.birdActivity);
    this.birdTimer = setTimeout(() => {
      if (!this.enabled || !this.ctx) return;
      if (this.birdActivity > 0.15) this._playBirdChirp();
      this._scheduleBirds();
    }, delay);
  }

  _scheduleDrips() {
    if (!this.enabled || !this.ctx) return;
    this.dripTimer = setTimeout(() => {
      if (!this.enabled || !this.ctx) return;
      if (this.isWet && !this.isRaining) this._playWaterDrip();
      this._scheduleDrips();
    }, 650 + Math.random() * 1400);
  }

  _playBirdChirp() {
    const now = this.ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 3);
    const baseFreq = 2100 + Math.random() * 1400;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.master);

    for (let i = 0; i < notes; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq + i * 180, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq + 580, t + 0.07);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055 * this.birdActivity, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(g);
      g.connect(pan);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  _playWaterDrip() {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900 + Math.random() * 600, now);
    osc.frequency.exponentialRampToValueAtTime(1600, now + 0.04);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.03, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playFootstep(surface = 'dirt') {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(surface === 'stone' ? 185 : 115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.06);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playLeafRustle() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(720, now);
    g.gain.setValueAtTime(0.018, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  updateSpatial(windSpeed, camPos, fountainPos, weatherKey) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Wind foliage volume & filter pitch
    if (this.windGain && this.windFilter) {
      this.windGain.gain.setTargetAtTime(0.06 + windSpeed * 0.34, now, 0.15);
      this.windFilter.frequency.setTargetAtTime(320 + windSpeed * 520, now, 0.15);
    }

    // Distance-attenuated fountain water
    if (this.fountainGain && camPos && fountainPos) {
      const dist = camPos.distanceTo(fountainPos);
      const atten = clamp(1.0 - (dist - 1.5) / 16.0, 0.02, 1.0);
      this.fountainGain.gain.setTargetAtTime(atten * 0.24, now, 0.12);
    }

    this.isRaining = weatherKey === 'chuva_leve';
    this.isWet = weatherKey === 'chuva_leve' || weatherKey === 'pos_chuva';
    this.birdActivity = weatherKey === 'noite' ? 0.1 : weatherKey === 'chuva_leve' ? 0.2 : 1.0;

    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(this.isRaining ? 0.28 : 0.0, now, 0.25);
    }
    if (this.insectGain) {
      const ins = (!this.isRaining && weatherKey !== 'noite') ? 0.035 : 0.008;
      this.insectGain.gain.setTargetAtTime(ins, now, 0.3);
    }
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master && this.ctx && this.enabled) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  async setEnabled(on) {
    this.enabled = on;
    if (on) {
      this._initGraph();
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.12);
      }
      this._scheduleBirds();
      this._scheduleDrips();
    } else {
      clearTimeout(this.birdTimer);
      clearTimeout(this.dripTimer);
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
    }
  }

  dispose() {
    clearTimeout(this.birdTimer);
    clearTimeout(this.dripTimer);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
