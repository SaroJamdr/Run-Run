import { BiomeId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private musicMuted: boolean = false;
  private coinStreak: number = 0;
  private lastCoinTime: number = 0;

  // Procedural background music scheduler state
  private musicPlaying: boolean = false;
  private musicBpm: number = 108;
  private musicStep: number = 0;
  private musicNextNoteTime: number = 0;
  private musicTimerId: number | null = null;
  private musicGain: GainNode | null = null;

  private currentBiome: BiomeId = 'gully';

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

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncMusicGain();
    return this.muted;
  }

  public toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    this.syncMusicGain();
    return this.musicMuted;
  }

  private syncMusicGain(): void {
    if (!this.musicGain || !this.ctx) return;
    const target = this.muted || this.musicMuted || !this.musicPlaying ? 0.0001 : 0.22;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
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
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.syncMusicGain();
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
      const target = this.muted || this.musicMuted ? 0.0001 : 0.06;
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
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
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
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
    gain.connect(ctx.destination);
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
    g.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.14);
    oGain.gain.setValueAtTime(0.075, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
    nGain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
    nGain.connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);

    oGain.gain.setValueAtTime(0.18, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
    sg.connect(ctx.destination);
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
    wg.connect(ctx.destination);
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
      g.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
      g.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + 0.09);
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
      gain.connect(ctx.destination);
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
    g.connect(ctx.destination);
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
      og.connect(ctx.destination);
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
    sg.connect(ctx.destination);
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
    ng.connect(ctx.destination);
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
    g.connect(ctx.destination);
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
    hg.connect(ctx.destination);
    harm.start(now);
    harm.stop(now + 0.54);
  }
}

export const sound = new SoundEngine();
