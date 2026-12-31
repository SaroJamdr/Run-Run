import { BiomeId, ScenarioId, WORLD } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private musicMuted: boolean = false;
  private musicVolume: number = 0.75;
  private sfxVolume: number = 0.85;
  private coinStreak: number = 0;
  private lastCoinTime: number = 0;

  // Procedural background music scheduler state
  private musicPlaying: boolean = false;
  private musicBpm: number = 108;
  private musicStep: number = 0;
  private musicNextNoteTime: number = 0;
  private musicTimerId: number | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private currentBiome: BiomeId = 'gully';

  // Quiet environment-specific ambient audio bed (river, birds, wind, waves, street hum)
  private currentScenario: ScenarioId = 'city';
  private ambientActive: boolean = false;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientLfo: OscillatorNode | null = null;
  private ambientLfoGain: GainNode | null = null;
  private ambientCallTimerId: number | null = null;

  constructor() {
    this.musicVolume = this.loadVolume(WORLD.STORAGE_MUSIC_VOLUME_KEY, 0.75);
    this.sfxVolume = this.loadVolume(WORLD.STORAGE_SFX_VOLUME_KEY, 0.85);
    if (this.musicVolume <= 0.001) this.musicMuted = true;
  }

  private loadVolume(key: string, fallback: number): number {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          return Math.max(0, Math.min(1, parsed));
        }
      }
    } catch {
      // Ignore storage failures
    }
    return fallback;
  }

  private saveVolume(key: string, value: number): void {
    try {
      localStorage.setItem(key, value.toFixed(2));
    } catch {
      // Ignore storage failures
    }
  }

  // Biome-specific musical grooves (Gully, Spice Bazaar, Monsoon Rain, Festival Night)
  private readonly biomeBass: Record<BiomeId, number[]> = {
    gully: [
      130.81, 0, 130.81, 0, 146.83, 0, 130.81, 0,
      98.0, 0, 98.0, 0, 110.0, 0, 98.0, 0,
      110.0, 0, 110.0, 0, 130.81, 0, 110.0, 0,
      87.31, 0, 87.31, 0, 98.0, 0, 110.0, 0,
    ],
    bazaar: [
      146.83, 0, 146.83, 146.83, 0, 164.81, 146.83, 0,
      110.0, 0, 110.0, 0, 130.81, 0, 110.0, 0,
      146.83, 0, 174.61, 0, 164.81, 0, 146.83, 0,
      130.81, 0, 110.0, 0, 146.83, 0, 0, 0,
    ],
    monsoon: [
      110.0, 0, 0, 0, 110.0, 0, 130.81, 0,
      87.31, 0, 0, 0, 87.31, 0, 98.0, 0,
      98.0, 0, 0, 0, 98.0, 0, 110.0, 0,
      82.41, 0, 0, 0, 98.0, 0, 0, 0,
    ],
    festival: [
      130.81, 130.81, 0, 130.81, 146.83, 0, 164.81, 0,
      98.0, 98.0, 0, 98.0, 110.0, 0, 130.81, 0,
      110.0, 110.0, 0, 130.81, 146.83, 0, 130.81, 0,
      130.81, 0, 146.83, 0, 196.0, 0, 164.81, 0,
    ],
  };

  private readonly biomeMelody: Record<BiomeId, number[]> = {
    gully: [
      523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 0,
      587.33, 0, 659.25, 783.99, 659.25, 0, 587.33, 0,
      523.25, 659.25, 783.99, 0, 880.0, 783.99, 659.25, 0,
      698.46, 0, 659.25, 587.33, 523.25, 0, 392.0, 0,
    ],
    bazaar: [
      587.33, 622.25, 659.25, 0, 739.99, 659.25, 587.33, 0,
      440.0, 0, 587.33, 622.25, 659.25, 0, 587.33, 0,
      739.99, 880.0, 739.99, 659.25, 622.25, 587.33, 523.25, 0,
      587.33, 0, 659.25, 587.33, 440.0, 0, 587.33, 0,
    ],
    monsoon: [
      440.0, 0, 523.25, 0, 659.25, 0, 523.25, 0,
      349.23, 0, 440.0, 0, 523.25, 0, 440.0, 0,
      392.0, 0, 493.88, 0, 587.33, 0, 493.88, 0,
      329.63, 0, 392.0, 0, 493.88, 0, 440.0, 0,
    ],
    festival: [
      523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 0,
      587.33, 659.25, 783.99, 880.0, 1046.5, 0, 880.0, 783.99,
      659.25, 783.99, 880.0, 1046.5, 1174.66, 0, 1046.5, 880.0,
      783.99, 0, 880.0, 783.99, 659.25, 0, 523.25, 0,
    ],
  };

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setMusicVolume(value: number): number {
    const clamped = Math.max(0, Math.min(1, value));
    this.musicVolume = clamped;
    this.musicMuted = clamped <= 0.001;
    this.saveVolume(WORLD.STORAGE_MUSIC_VOLUME_KEY, clamped);
    this.syncMusicGain();
    return clamped;
  }

  public setSfxVolume(value: number): number {
    const clamped = Math.max(0, Math.min(1, value));
    this.sfxVolume = clamped;
    this.saveVolume(WORLD.STORAGE_SFX_VOLUME_KEY, clamped);
    this.syncSfxGain();
    return clamped;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncMusicGain();
    this.syncSfxGain();
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    if (!this.musicMuted && this.musicVolume <= 0.001) {
      this.musicVolume = 0.75;
      this.saveVolume(WORLD.STORAGE_MUSIC_VOLUME_KEY, this.musicVolume);
    }
    this.syncMusicGain();
    return this.musicMuted;
  }

  private syncMusicGain(): void {
    if (!this.musicGain || !this.ctx) return;
    const effective = this.muted || this.musicMuted || !this.musicPlaying ? 0.0001 : Math.max(0.0001, 0.24 * this.musicVolume);
    this.musicGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.04);
  }

  private syncSfxGain(): void {
    if (!this.sfxGain || !this.ctx) return;
    const effective = this.muted ? 0.0001 : Math.max(0.0001, this.sfxVolume);
    this.sfxGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.03);
    this.syncAmbientParams();
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0001;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.muted ? 0.0001 : Math.max(0.0001, this.sfxVolume);
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.syncMusicGain();
    this.syncSfxGain();
  }

  public setMusicBpm(bpm: number): void {
    this.musicBpm = Math.max(102, Math.min(138, bpm));
  }

  public setMusicBiome(biome: BiomeId): void {
    this.currentBiome = biome;
  }

  public startMusic(): void {
    this.unlock();
    if (!this.ctx) return;
    this.musicPlaying = true;
    this.syncMusicGain();
    if (this.musicTimerId !== null) return;
    this.musicNextNoteTime = this.ctx.currentTime + 0.05;
    this.musicTimerId = window.setInterval(() => this.scheduleMusic(), 40);
  }

  public pauseMusic(softDuck = true): void {
    if (!this.musicGain || !this.ctx) return;
    if (softDuck && this.musicPlaying) {
      const target = this.muted || this.musicMuted ? 0.0001 : Math.max(0.0001, 0.08 * this.musicVolume);
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    } else {
      this.musicPlaying = false;
      this.syncMusicGain();
    }
  }

  public resumeMusic(): void {
    if (!this.musicPlaying) {
      this.startMusic();
      return;
    }
    this.syncMusicGain();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    this.musicStep = 0;
    this.syncMusicGain();
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private ensureAmbientNodes(): void {
    if (!this.ctx || !this.sfxGain || this.ambientGain) return;
    const ctx = this.ctx;

    // 3-second seamless pink-ish noise buffer for organic wind, river, waves, and street hum
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.06) * 1.4));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 120;

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    src.start();
    lfo.start();

    this.ambientSource = src;
    this.ambientFilter = filter;
    this.ambientGain = gain;
    this.ambientLfo = lfo;
    this.ambientLfoGain = lfoGain;
  }

  private getAmbientProfile(scenario: ScenarioId): {
    type: BiquadFilterType;
    freq: number;
    q: number;
    lfoHz: number;
    lfoDepth: number;
    gain: number;
  } {
    switch (scenario) {
      case 'bridge':
        // Wide rushing river roar + canyon wind gusts
        return { type: 'lowpass', freq: 760, q: 0.8, lfoHz: 0.16, lfoDepth: 220, gain: 0.085 };
      case 'lakeside':
        // Gentle lapping water waves
        return { type: 'lowpass', freq: 520, q: 1.0, lfoHz: 0.24, lfoDepth: 190, gain: 0.068 };
      case 'jungle':
        // Lush leafy canopy rustle
        return { type: 'bandpass', freq: 1120, q: 0.7, lfoHz: 0.19, lfoDepth: 260, gain: 0.056 };
      case 'hillside':
        // Crisp sweeping mountain wind
        return { type: 'bandpass', freq: 560, q: 1.35, lfoHz: 0.15, lfoDepth: 210, gain: 0.072 };
      case 'village':
        // Warm soft countryside breeze
        return { type: 'bandpass', freq: 640, q: 0.85, lfoHz: 0.17, lfoDepth: 150, gain: 0.044 };
      case 'city':
      default:
        // Soft distant urban hum
        return { type: 'lowpass', freq: 360, q: 0.75, lfoHz: 0.09, lfoDepth: 60, gain: 0.046 };
    }
  }

  private syncAmbientParams(): void {
    if (!this.ctx || !this.ambientGain || !this.ambientFilter || !this.ambientLfo || !this.ambientLfoGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const p = this.getAmbientProfile(this.currentScenario);
    this.ambientFilter.type = p.type;
    this.ambientFilter.frequency.setTargetAtTime(p.freq, now, 0.55);
    this.ambientFilter.Q.setTargetAtTime(p.q, now, 0.45);
    this.ambientLfo.frequency.setTargetAtTime(p.lfoHz, now, 0.5);
    this.ambientLfoGain.gain.setTargetAtTime(p.lfoDepth, now, 0.5);
    const targetGain = this.muted || !this.ambientActive || this.sfxVolume <= 0.001 ? 0.0001 : p.gain;
    this.ambientGain.gain.setTargetAtTime(targetGain, now, 0.45);
  }

  private triggerAmbientCall(): void {
    if (!this.ambientActive || this.muted || this.sfxVolume <= 0.001) return;
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const sc = this.currentScenario;
    if (sc !== 'village' && sc !== 'jungle' && sc !== 'hillside' && sc !== 'lakeside') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (sc === 'village' || sc === 'lakeside') {
      // Soft two-note bird chirp far in the distance
      if (Math.random() > 0.65) return;
      const base = sc === 'village' ? 1950 + Math.random() * 600 : 1450 + Math.random() * 450;
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.13;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base + i * 260, t);
        osc.frequency.exponentialRampToValueAtTime(base + 420 + i * 180, t + 0.075);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.018, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.1);
      }
    } else if (sc === 'jungle') {
      // Tropical wood-bird call or gentle soft cricket pulse
      if (Math.random() < 0.55) {
        const freq = 1650 + Math.random() * 900;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.78, now + 0.18);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.015, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.24);
      } else {
        for (let i = 0; i < 3; i++) {
          const t = now + i * 0.065;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(3600 + Math.random() * 250, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.008, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
          osc.connect(g);
          g.connect(this.sfxGain);
          osc.start(t);
          osc.stop(t + 0.05);
        }
      }
    } else if (sc === 'hillside') {
      // Faint distant temple/valley wind-chime harmonic
      if (Math.random() > 0.42) return;
      const notes = [880, 1046.5, 1174.66, 1318.51];
      const f = notes[Math.floor(Math.random() * notes.length)];
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.012, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.9);
    }
  }

  public startAmbience(scenario?: ScenarioId): void {
    if (scenario) this.currentScenario = scenario;
    this.unlock();
    if (!this.ctx) return;
    this.ensureAmbientNodes();
    this.ambientActive = true;
    this.syncAmbientParams();
    if (this.ambientCallTimerId === null) {
      this.ambientCallTimerId = window.setInterval(() => this.triggerAmbientCall(), 2400);
    }
  }

  public setScenarioAmbience(scenario: ScenarioId): void {
    this.currentScenario = scenario;
    if (this.ambientActive) {
      this.syncAmbientParams();
    }
  }

  public pauseAmbience(): void {
    this.ambientActive = false;
    this.syncAmbientParams();
  }

  public stopAmbience(): void {
    this.ambientActive = false;
    this.syncAmbientParams();
    if (this.ambientCallTimerId !== null) {
      window.clearInterval(this.ambientCallTimerId);
      this.ambientCallTimerId = null;
    }
  }

  private scheduleMusic(): void {
    if (!this.ctx || !this.musicGain || !this.musicPlaying || this.ctx.state !== 'running') {
      return;
    }
    const lookahead = 0.14;
    while (this.musicNextNoteTime < this.ctx.currentTime + lookahead) {
      this.playMusicStep(this.musicStep, this.musicNextNoteTime);
      const stepDuration = 60 / this.musicBpm / 2; // Eighth notes
      this.musicNextNoteTime += stepDuration;
      this.musicStep = (this.musicStep + 1) % 32;
    }
  }

  private playMusicStep(step: number, time: number): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out || this.muted || this.musicMuted) return;

    const beatInBar = step % 8;

    // 1. Warm Kick drum on beats 0, 4 (and subtle syncopated 6)
    if (beatInBar === 0 || beatInBar === 4) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
      gain.gain.setValueAtTime(0.46, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(gain);
      gain.connect(out);
      osc.start(time);
      osc.stop(time + 0.17);
    }

    // 2. Soft snappy rim/clap backbeat on 2 and 6
    if (beatInBar === 2 || beatInBar === 6) {
      const bufSize = Math.floor(ctx.sampleRate * 0.065);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1950, time);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
      noise.connect(filter);
      filter.connect(g);
      g.connect(out);
      noise.start(time);
    }

    // 3. Light shaker/hi-hat pulse on every off-beat
    if (step % 2 === 1) {
      const bufSize = Math.floor(ctx.sampleRate * 0.025);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        d[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6500, time);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.065, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.028);
      noise.connect(hp);
      hp.connect(g);
      g.connect(out);
      noise.start(time);
    }

    // 4. Bouncy warm bassline (biome-aware)
    const bassFreq = this.biomeBass[this.currentBiome][step];
    if (bassFreq > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = this.currentBiome === 'monsoon' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(bassFreq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.currentBiome === 'festival' ? 540 : 420, time);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(this.currentBiome === 'monsoon' ? 0.22 : 0.28, time + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, time + (this.currentBiome === 'monsoon' ? 0.34 : 0.24));
      osc.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc.start(time);
      osc.stop(time + 0.36);
    }

    // 5. Biome-specific street-pop pluck melody
    const melFreq = this.biomeMelody[this.currentBiome][step];
    if (melFreq > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = this.currentBiome === 'bazaar' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(melFreq, time);
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(this.currentBiome === 'festival' ? 0.13 : 0.11, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, time + (this.currentBiome === 'monsoon' ? 0.29 : 0.19));
      osc.connect(g);
      g.connect(out);
      osc.start(time);
      osc.stop(time + 0.31);

      // Subtle bright harmonic shimmer
      const harm = ctx.createOscillator();
      const hg = ctx.createGain();
      harm.type = 'triangle';
      harm.frequency.setValueAtTime(
        this.currentBiome === 'bazaar' ? melFreq * 1.5 : melFreq * 0.5,
        time
      );
      hg.gain.setValueAtTime(0.001, time);
      hg.gain.linearRampToValueAtTime(this.currentBiome === 'festival' ? 0.055 : 0.038, time + 0.01);
      hg.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      harm.connect(hg);
      hg.connect(out);
      harm.start(time);
      harm.stop(time + 0.16);
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || this.sfxVolume <= 0.001 || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private sfxDest(ctx: AudioContext): AudioNode {
    return this.sfxGain ?? ctx.destination;
  }

  public playLaneSwitch(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playSlide(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Soft sneaker scuff/whoosh
    const bufferSize = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.7;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxDest(ctx));
    noise.start(now);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.14);
    oGain.gain.setValueAtTime(0.075, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(oGain);
    oGain.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playJump(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(590, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playBoost(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [280, 420, 620, 880];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.032;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.28, t + 0.12);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.075, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxDest(ctx));
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playLand(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.07);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCoin(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (now - this.lastCoinTime < 0.7) {
      this.coinStreak = Math.min(this.coinStreak + 1, 7);
    } else {
      this.coinStreak = 0;
    }
    this.lastCoinTime = now;

    const baseFreq = 680 * Math.pow(1.06, this.coinStreak);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.setValueAtTime(baseFreq * 1.333, now + 0.05);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playPowerUp(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(this.sfxDest(ctx));
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playShieldBreak(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.28);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.31);

    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxDest(ctx));
    noise.start(now);
  }

  public playNearMiss(combo: number): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitch = 440 * Math.pow(1.09, Math.min(combo, 6));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.45, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playMilestone(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain);
      gain.connect(this.sfxDest(ctx));
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public playCrash(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.2);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxDest(ctx));
    noise.start(now);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);

    oGain.gain.setValueAtTime(0.18, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(oGain);
    oGain.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playStart(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392, 523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxDest(ctx));
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playMemeCrash(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Short comedic record scratch
    const bufSize = Math.floor(ctx.sampleRate * 0.16);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    }
    const scratch = ctx.createBufferSource();
    scratch.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.15);
    bp.Q.value = 3.2;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.24, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    scratch.connect(bp);
    bp.connect(sg);
    sg.connect(this.sfxDest(ctx));
    scratch.start(now);

    // 2. Classic comedic descending slide-whistle / wah-wah drop
    const whistle = ctx.createOscillator();
    const wg = ctx.createGain();
    whistle.type = 'triangle';
    whistle.frequency.setValueAtTime(640, now + 0.08);
    whistle.frequency.exponentialRampToValueAtTime(165, now + 0.56);
    wg.gain.setValueAtTime(0.001, now + 0.08);
    wg.gain.linearRampToValueAtTime(0.14, now + 0.12);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    whistle.connect(wg);
    wg.connect(this.sfxDest(ctx));
    whistle.start(now + 0.08);
    whistle.stop(now + 0.6);

    // 3. Dramatic cartoon trombone low thump ("dun-dun!")
    const lowNotes = [
      { f: 146.83, t: 0.24, d: 0.18 },
      { f: 110.0, t: 0.44, d: 0.34 },
    ];
    for (const n of lowNotes) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now + n.t);
      o.frequency.setValueAtTime(n.f, now + n.t);
      o.frequency.linearRampToValueAtTime(n.f * 0.94, now + n.t + n.d);
      g.gain.setValueAtTime(0.001, now + n.t);
      g.gain.linearRampToValueAtTime(0.12, now + n.t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      o.connect(lp);
      lp.connect(g);
      g.connect(this.sfxDest(ctx));
      o.start(now + n.t);
      o.stop(now + n.t + n.d + 0.02);
    }
  }

  public playPurchase(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [880, 1174.66, 1567.98];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxDest(ctx));
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playBadgeUnlock(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx >= 3 ? 'sine' : 'triangle';
      const t = now + idx * 0.05;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(this.sfxDest(ctx));
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public playAutoHorn(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Playful double "beep-beep!" horn for approaching traffic hazards
    for (const startOffset of [0, 0.12]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, now + startOffset);
      osc.frequency.setValueAtTime(490, now + startOffset);
      g.gain.setValueAtTime(0.001, now + startOffset);
      g.gain.linearRampToValueAtTime(0.06, now + startOffset + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + startOffset + 0.085);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxDest(ctx));
      osc.start(now + startOffset);
      osc.stop(now + startOffset + 0.09);
    }
  }

  public playOncomingSound(
    kind:
      | 'bus_horn'
      | 'truck_horn'
      | 'tractor_chug'
      | 'auto_horn'
      | 'taxi_horn'
      | 'scooter_beep'
      | 'bike_rev'
      | 'cycle_bell'
      | 'jeep_horn'
      | 'van_horn'
      | 'elephant'
      | 'rhino'
      | 'cow'
      | 'buffalo'
      | 'bullock'
      | 'yak'
      | 'dog'
      | 'goat'
      | 'deer'
      | 'horse'
      | 'goose'
      | 'boar'
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.sfxDest(ctx);

    const playTone = (
      type: OscillatorType,
      fStart: number,
      fEnd: number,
      startOffset: number,
      dur: number,
      peak: number,
      filterType: BiquadFilterType = 'lowpass',
      filterFreq = 1200,
      filterQ = 1.0
    ) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const t0 = now + startOffset;
      osc.type = type;
      osc.frequency.setValueAtTime(fStart, t0);
      if (fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t0 + dur);
      }
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, t0);
      filter.Q.value = filterQ;
      g.gain.setValueAtTime(0.0005, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.025, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    };

    const playNoiseBurst = (
      startOffset: number,
      dur: number,
      peak: number,
      filterType: BiquadFilterType,
      freq: number,
      Q = 1.2
    ) => {
      const len = Math.max(256, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, now + startOffset);
      filter.Q.value = Q;
      const g = ctx.createGain();
      const t0 = now + startOffset;
      g.gain.setValueAtTime(0.0005, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.02, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(dest);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    };

    switch (kind) {
      case 'bus_horn':
        // Deep dual-tone air horn ("POOOONK!") + gentle air-brake hiss ("psshh")
        playTone('sawtooth', 168, 165, 0, 0.34, 0.048, 'lowpass', 620);
        playTone('sawtooth', 211, 207, 0, 0.34, 0.045, 'lowpass', 680);
        playNoiseBurst(0.28, 0.16, 0.026, 'bandpass', 2400, 1.4);
        break;
      case 'truck_horn':
        // Iconic musical three-note highway truck horn!
        playTone('sawtooth', 196, 196, 0, 0.13, 0.048, 'lowpass', 720);
        playTone('sawtooth', 247, 247, 0, 0.13, 0.04, 'lowpass', 780);
        playTone('sawtooth', 220, 220, 0.16, 0.12, 0.045, 'lowpass', 720);
        playTone('sawtooth', 196, 194, 0.31, 0.24, 0.052, 'lowpass', 680);
        playTone('sawtooth', 247, 244, 0.31, 0.24, 0.042, 'lowpass', 740);
        break;
      case 'tractor_chug':
        // Rhythmic diesel "dug-dug-dug-dug" engine putt-putt
        for (let i = 0; i < 4; i++) {
          playTone('sawtooth', 62 - i * 1.5, 42, i * 0.095, 0.075, 0.068, 'lowpass', 240);
          playNoiseBurst(i * 0.095, 0.045, 0.025, 'lowpass', 360);
        }
        break;
      case 'auto_horn':
        this.playAutoHorn();
        break;
      case 'taxi_horn':
        // Classic two-tone urban car honk ("honk-honk!")
        for (const t0 of [0, 0.18]) {
          playTone('sawtooth', 392, 388, t0, 0.13, 0.042, 'lowpass', 1200);
          playTone('sawtooth', 494, 490, t0, 0.13, 0.036, 'lowpass', 1350);
        }
        break;
      case 'scooter_beep':
        // Crisp high-pitched scooter "beep-beep" + quick zip pass
        playTone('square', 720, 710, 0, 0.075, 0.032, 'bandpass', 1400, 1.5);
        playTone('square', 745, 735, 0.1, 0.085, 0.032, 'bandpass', 1450, 1.5);
        playTone('triangle', 260, 150, 0.16, 0.22, 0.028, 'lowpass', 600);
        break;
      case 'bike_rev':
        // Sport bike throttle rev-pass ("vrrrooom!")
        playTone('sawtooth', 145, 420, 0, 0.2, 0.045, 'bandpass', 900, 1.2);
        playTone('sawtooth', 420, 190, 0.2, 0.24, 0.042, 'bandpass', 680, 1.0);
        break;
      case 'cycle_bell':
        // Bright metallic bicycle bell ("tring-tring!")
        for (const t0 of [0, 0.12]) {
          playTone('sine', 2180, 2140, t0, 0.18, 0.05, 'highpass', 1500);
          playTone('triangle', 4360, 4280, t0, 0.12, 0.022, 'highpass', 2500);
        }
        break;
      case 'jeep_horn':
        // Rugged SUV single deep-mid horn + brief rumble
        playTone('sawtooth', 262, 258, 0, 0.2, 0.052, 'lowpass', 880);
        playTone('sawtooth', 330, 326, 0, 0.2, 0.04, 'lowpass', 980);
        playNoiseBurst(0, 0.26, 0.022, 'lowpass', 280);
        break;
      case 'van_horn':
        // Warm hollow delivery van honk
        playTone('sawtooth', 294, 288, 0, 0.22, 0.048, 'lowpass', 920);
        playTone('square', 370, 364, 0, 0.22, 0.026, 'lowpass', 880);
        break;
      case 'elephant':
        // Expressive brassy trumpeting sweep + tiny rumble
        playTone('sawtooth', 230, 560, 0, 0.16, 0.058, 'bandpass', 920, 2.2);
        playTone('sawtooth', 560, 360, 0.15, 0.26, 0.052, 'bandpass', 780, 2.0);
        playTone('sawtooth', 115, 92, 0.12, 0.28, 0.025, 'lowpass', 300);
        break;
      case 'rhino':
        // Deep snorting grunt + heavy foot stomp
        playNoiseBurst(0, 0.14, 0.05, 'bandpass', 420, 1.8);
        playTone('sawtooth', 98, 56, 0.02, 0.22, 0.068, 'lowpass', 260);
        playTone('sine', 78, 36, 0.2, 0.14, 0.075, 'lowpass', 180);
        break;
      case 'cow':
        // Warm classic moo (gentle rise then dip)
        playTone('sawtooth', 124, 142, 0, 0.16, 0.05, 'lowpass', 410);
        playTone('sawtooth', 142, 98, 0.14, 0.28, 0.05, 'lowpass', 340);
        break;
      case 'buffalo':
        // Deeper, throatier buffalo bellow
        playTone('sawtooth', 88, 72, 0, 0.38, 0.066, 'lowpass', 270);
        playNoiseBurst(0.05, 0.26, 0.02, 'lowpass', 320);
        break;
      case 'bullock':
        // Gentle brass yoke bell jingle + low ox snort
        playTone('sine', 1480, 1460, 0, 0.2, 0.036, 'highpass', 1000);
        playTone('sine', 1760, 1740, 0.14, 0.18, 0.028, 'highpass', 1100);
        playTone('sawtooth', 106, 84, 0.04, 0.28, 0.048, 'lowpass', 310);
        break;
      case 'yak':
        // Gravelly mountain yak grunt + warm copper neck bell
        playTone('sawtooth', 92, 68, 0, 0.26, 0.06, 'lowpass', 250);
        playTone('triangle', 880, 865, 0.08, 0.3, 0.04, 'bandpass', 1200, 3.0);
        playTone('sine', 1320, 1300, 0.16, 0.24, 0.022, 'highpass', 1000);
        break;
      case 'dog':
        // Playful crisp double bark ("woof-woof!")
        playTone('triangle', 430, 170, 0, 0.1, 0.068, 'bandpass', 760, 1.5);
        playTone('triangle', 470, 185, 0.14, 0.11, 0.068, 'bandpass', 800, 1.5);
        break;
      case 'goat':
        // Fluttering authentic tremolo bleat ("meeeh-eh-eh!")
        for (let i = 0; i < 4; i++) {
          playTone('square', 385 + (i % 2) * 35, 365 + (i % 2) * 30, i * 0.055, 0.05, 0.034, 'bandpass', 1020, 2.5);
        }
        break;
      case 'deer':
        // Alert high woodland whistle-bark
        playTone('triangle', 920, 620, 0, 0.14, 0.046, 'bandpass', 1250, 2.4);
        playTone('triangle', 860, 560, 0.19, 0.12, 0.038, 'bandpass', 1180, 2.4);
        break;
      case 'horse':
        // Expressive neigh/whinny + subtle hoof clop
        playTone('sawtooth', 540, 810, 0, 0.09, 0.042, 'bandpass', 1150, 2.2);
        playTone('sawtooth', 810, 320, 0.08, 0.24, 0.042, 'bandpass', 980, 2.2);
        playNoiseBurst(0.24, 0.035, 0.045, 'bandpass', 620, 3.0);
        playNoiseBurst(0.32, 0.035, 0.045, 'bandpass', 700, 3.0);
        break;
      case 'goose':
        // Funny double waddling goose honk ("honk-honk!")
        playTone('sawtooth', 318, 252, 0, 0.12, 0.046, 'bandpass', 940, 3.0);
        playTone('sawtooth', 332, 260, 0.16, 0.12, 0.046, 'bandpass', 980, 3.0);
        break;
      case 'boar':
        // Snappy double wild boar grunt-snort
        playTone('sawtooth', 122, 68, 0, 0.11, 0.062, 'lowpass', 340);
        playTone('sawtooth', 132, 62, 0.14, 0.12, 0.062, 'lowpass', 320);
        playNoiseBurst(0.02, 0.08, 0.028, 'bandpass', 480, 1.5);
        break;
    }
  }

  public playSkillReady(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [659.25, 987.77];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxDest(ctx));
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playSkillDash(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Turbo ignition roar sweep
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.55);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(2800, now + 0.22);
    lp.frequency.exponentialRampToValueAtTime(1000, now + 0.55);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.58);

    // Bright chord punch
    [523.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'triangle';
      const t = now + i * 0.03;
      o.frequency.setValueAtTime(f, t);
      og.gain.setValueAtTime(0.001, t);
      og.gain.linearRampToValueAtTime(0.085, t + 0.015);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(og);
      og.connect(this.sfxDest(ctx));
      o.start(t);
      o.stop(t + 0.36);
    });
  }

  public playSkillShockwave(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep sub-bass pulse drop
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.48);
    sg.gain.setValueAtTime(0.32, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    sub.connect(sg);
    sg.connect(this.sfxDest(ctx));
    sub.start(now);
    sub.stop(now + 0.54);

    // Expanding sonic whoosh noise
    const bufSize = Math.floor(ctx.sampleRate * 0.38);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.45));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(260, now + 0.36);
    bp.Q.value = 1.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxDest(ctx));
    noise.start(now);
  }

  public playSkillSlowMo(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Time-dilation descending shimmer sweep
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.52);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(g);
    g.connect(this.sfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.6);

    const harm = ctx.createOscillator();
    const hg = ctx.createGain();
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(1108.73, now);
    harm.frequency.exponentialRampToValueAtTime(246.94, now + 0.48);
    hg.gain.setValueAtTime(0.001, now);
    hg.gain.linearRampToValueAtTime(0.08, now + 0.03);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    harm.connect(hg);
    hg.connect(this.sfxDest(ctx));
    harm.start(now);
    harm.stop(now + 0.54);
  }

  public playRevive(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(this.sfxDest(ctx));
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }
}

export const sound = new SoundEngine();
