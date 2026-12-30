import { sound } from './sound';
import { BiomeId, MemeCaption, ObstacleKind, WORLD } from './types';

export interface MemeLine {
  text: string;    // Display caption
  clip: string;    // Real audio clip filename in /public/memes/
  mood: MemeCaption['mood'];
  volume?: number; // 0..1 playback gain
  maxMs?: number;  // Optional trim cap for longer meme clips (fades out cleanly)
}

const CRASH_MEMES_GENERAL: MemeLine[] = [
  { text: 'AH! YEH KYA HUA?!', clip: 'ye_kya_hua.mp3', mood: 'crash', volume: 0.88, maxMs: 2600 },
  { text: 'AAYEIN?!', clip: 'aayein.mp3', mood: 'crash', volume: 0.88 },
  { text: 'HEY PRABHU! HEY HARIRAM!', clip: 'he_prabhu.mp3', mood: 'crash', volume: 0.86, maxMs: 2800 },
  { text: 'ARRE BHAI BHAI BHAI!', clip: 'are_bhai.mp3', mood: 'crash', volume: 0.85, maxMs: 2400 },
  { text: 'EMOTIONAL DAMAGE!', clip: 'emotional_damage.mp3', mood: 'crash', volume: 0.86, maxMs: 2200 },
  { text: 'BAIGAN!', clip: 'baigan.mp3', mood: 'crash', volume: 0.88 },
  { text: 'BRUH...', clip: 'bruh.mp3', mood: 'crash', volume: 0.82 },
  { text: 'BOOM! GAYA BHAI!', clip: 'vine_boom.mp3', mood: 'crash', volume: 0.82 },
  { text: 'TU TO GAYA BETE!', clip: 'tu_to_gaya.mp3', mood: 'crash', volume: 0.85, maxMs: 2600 },
];

const CRASH_MEMES_VAN: MemeLine[] = [
  { text: 'AH! YEH KYA HUA?!', clip: 'ye_kya_hua.mp3', mood: 'crash', volume: 0.88, maxMs: 2600 },
  { text: 'HEY PRABHU! GAADI AA GAYI!', clip: 'he_prabhu.mp3', mood: 'crash', volume: 0.86, maxMs: 2800 },
  { text: 'GAADI WALA AAYA! TU GAYA!', clip: 'tu_to_gaya.mp3', mood: 'crash', volume: 0.86, maxMs: 2600 },
  { text: 'GAZAB TOPIBAAZ AADMI HO!', clip: 'gazab_topibaaz.mp3', mood: 'crash', volume: 0.84, maxMs: 2500 },
  { text: 'SIDHA VAN SE TAKKAR!', clip: 'vine_boom.mp3', mood: 'crash', volume: 0.85 },
];

const CRASH_MEMES_AUTO: MemeLine[] = [
  { text: 'AUTO WALE BHAIYA SIDE DO!', clip: 'are_bhai.mp3', mood: 'crash', volume: 0.86, maxMs: 2400 },
  { text: 'OO BAS KARO BHAI!', clip: 'bas_karo_bhai.mp3', mood: 'crash', volume: 0.85, maxMs: 2400 },
  { text: 'METER DOWN! TU GAYA!', clip: 'tu_to_gaya.mp3', mood: 'crash', volume: 0.85, maxMs: 2600 },
  { text: 'AAYEIN?! AUTO SE TAKKAR!', clip: 'aayein.mp3', mood: 'crash', volume: 0.88 },
  { text: 'EMOTIONAL DAMAGE!', clip: 'emotional_damage.mp3', mood: 'crash', volume: 0.85, maxMs: 2200 },
];

const CRASH_MEMES_CHAI: MemeLine[] = [
  { text: 'ARRE MERI CHAI GIRA DI!', clip: 'are_bhai.mp3', mood: 'crash', volume: 0.86, maxMs: 2400 },
  { text: 'ARE KEHNA KYA CHAHTE HO?!', clip: 'kehna_kya.mp3', mood: 'crash', volume: 0.85, maxMs: 2300 },
  { text: 'AH! YEH KYA HUA CHAI KO?!', clip: 'ye_kya_hua.mp3', mood: 'crash', volume: 0.88, maxMs: 2600 },
  { text: 'BAIGAN! CHAI GAYI!', clip: 'baigan.mp3', mood: 'crash', volume: 0.88 },
];

const CRASH_MEMES_OVERHEAD: MemeLine[] = [
  { text: 'ARE KEHNA KYA CHAHTE HO?!', clip: 'kehna_kya.mp3', mood: 'crash', volume: 0.85, maxMs: 2300 },
  { text: 'AH! YEH KYA HUA?!', clip: 'ye_kya_hua.mp3', mood: 'crash', volume: 0.88, maxMs: 2600 },
  { text: 'AAYEIN?! SLIDE KARNA THA!', clip: 'aayein.mp3', mood: 'crash', volume: 0.88 },
  { text: 'DHAM! SIR BACHA KE BHAI!', clip: 'vine_boom.mp3', mood: 'crash', volume: 0.86 },
  { text: 'SAR PHUT GAYA! DAMAGE!', clip: 'emotional_damage.mp3', mood: 'crash', volume: 0.85, maxMs: 2200 },
];

const GAME_OVER_MEMES: MemeLine[] = [
  { text: 'Khatam! Tata! Bye bye!', clip: 'khatam.mp3', mood: 'gameover', volume: 0.86, maxMs: 2800 },
  { text: 'Ruko zara! Sabar karo!', clip: 'ruko_zara.mp3', mood: 'gameover', volume: 0.82, maxMs: 2600 },
  { text: 'Gazab topibaaz aadmi ho!', clip: 'gazab_topibaaz.mp3', mood: 'gameover', volume: 0.84, maxMs: 2600 },
  { text: 'Moye Moye ho gaya bhai!', clip: 'moye_moye.mp3', mood: 'gameover', volume: 0.72, maxMs: 2700 },
  { text: 'Oh no no no! Fir se khel!', clip: 'oh_no_laugh.mp3', mood: 'gameover', volume: 0.72, maxMs: 2500 },
  { text: 'Oo bas karo bhai! Fir se!', clip: 'bas_karo_bhai.mp3', mood: 'gameover', volume: 0.82, maxMs: 2500 },
];

const NEW_BEST_MEMES: MemeLine[] = [
  { text: 'ELVISH BHAI KE AAGE KOI?!', clip: 'elvish_bhai.mp3', mood: 'gameover', volume: 0.82, maxMs: 2900 },
  { text: 'Waah kya scene hai! Legend!', clip: 'waah_kya_scene.mp3', mood: 'gameover', volume: 0.84, maxMs: 2800 },
  { text: 'Maja aaya! Naya best!', clip: 'maja_aaya.mp3', mood: 'gameover', volume: 0.84, maxMs: 2400 },
  { text: 'Shabash beta! Naya best!', clip: 'shabash_beta.mp3', mood: 'gameover', volume: 0.86, maxMs: 2400 },
];

const BOOST_MEMES: MemeLine[] = [
  { text: 'ABHI MAZA AAYEGA NA BHIDU!', clip: 'abhi_maza.mp3', mood: 'hype', volume: 0.68, maxMs: 2100 },
  { text: 'MAJA AAYA!', clip: 'maja_aaya.mp3', mood: 'hype', volume: 0.68, maxMs: 1900 },
  { text: 'WOW! UD GAYA BHAI!', clip: 'wow.mp3', mood: 'hype', volume: 0.65, maxMs: 1800 },
];

const SHIELD_MEMES: MemeLine[] = [
  { text: 'MIRACLE! MIRACLE!', clip: 'miracle.mp3', mood: 'save', volume: 0.82, maxMs: 2200 },
  { text: 'ARE WAAH! BACH GAYA!', clip: 'are_waah.mp3', mood: 'save', volume: 0.78, maxMs: 1800 },
  { text: 'SHABASH BETA! SHIELD OP!', clip: 'shabash_beta.mp3', mood: 'save', volume: 0.78, maxMs: 1800 },
];

const COMBO_MEMES: MemeLine[] = [
  { text: 'MAJA AAYA!', clip: 'maja_aaya.mp3', mood: 'hype', volume: 0.62, maxMs: 1600 },
  { text: 'ARE WAAH!', clip: 'are_waah.mp3', mood: 'hype', volume: 0.62, maxMs: 1500 },
  { text: 'WOW! PRO PLAYER!', clip: 'wow.mp3', mood: 'hype', volume: 0.58, maxMs: 1500 },
  { text: 'WAAH KYA SCENE HAI!', clip: 'waah_kya_scene.mp3', mood: 'hype', volume: 0.62, maxMs: 1700 },
];

const MILESTONE_MEMES: MemeLine[] = [
  { text: 'RUKO ZARA! SABAR KARO!', clip: 'ruko_zara.mp3', mood: 'hype', volume: 0.68, maxMs: 2200 },
  { text: 'ABHI MAZA AAYEGA NA BHIDU!', clip: 'abhi_maza.mp3', mood: 'hype', volume: 0.68, maxMs: 2200 },
  { text: 'PAISA HI PAISA HOGA!', clip: 'paisa_hi_paisa.mp3', mood: 'hype', volume: 0.7, maxMs: 2200 },
];

const NEW_RECORD_MEMES: MemeLine[] = [
  { text: 'ELVISH BHAI! SYSTUMM!', clip: 'elvish_bhai.mp3', mood: 'hype', volume: 0.76, maxMs: 2600 },
  { text: 'PAISA HI PAISA! NAYA RECORD!', clip: 'paisa_hi_paisa.mp3', mood: 'hype', volume: 0.78, maxMs: 2400 },
  { text: 'MIRACLE! MIRACLE! BEST!', clip: 'miracle.mp3', mood: 'hype', volume: 0.78, maxMs: 2200 },
  { text: 'WAAH KYA SCENE HAI! NEW BEST!', clip: 'waah_kya_scene.mp3', mood: 'hype', volume: 0.78, maxMs: 2400 },
];

const BIOME_MEMES: Record<Exclude<BiomeId, 'gully'>, MemeLine> = {
  bazaar: {
    text: 'BAZAAR MEIN FULL RUSH HAI!',
    clip: 'abhi_maza.mp3',
    mood: 'biome',
    volume: 0.64,
    maxMs: 2100,
  },
  monsoon: {
    text: 'HEY PRABHU! BAARISH AA GAYI!',
    clip: 'he_prabhu.mp3',
    mood: 'biome',
    volume: 0.64,
    maxMs: 2200,
  },
  festival: {
    text: 'DIWALI VIBES! KYA SCENE HAI!',
    clip: 'waah_kya_scene.mp3',
    mood: 'biome',
    volume: 0.68,
    maxMs: 2200,
  },
};

const ALL_CLIPS = Array.from(
  new Set([
    ...CRASH_MEMES_GENERAL,
    ...CRASH_MEMES_VAN,
    ...CRASH_MEMES_AUTO,
    ...CRASH_MEMES_CHAI,
    ...CRASH_MEMES_OVERHEAD,
    ...GAME_OVER_MEMES,
    ...NEW_BEST_MEMES,
    ...BOOST_MEMES,
    ...SHIELD_MEMES,
    ...COMBO_MEMES,
    ...MILESTONE_MEMES,
    ...NEW_RECORD_MEMES,
    ...Object.values(BIOME_MEMES),
  ].map((m) => m.clip))
);

class MemeEngine {
  private lastPlayedAt = 0;
  private lastClipByCategory = new Map<string, string>();
  private lastGlobalClip: string | null = null;
  private lastGameOverLine: MemeLine = GAME_OVER_MEMES[0];
  private gameOverTimer: number | null = null;
  private clipStopTimer: number | null = null;
  private fadeTimer: number | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private audioCache = new Map<string, HTMLAudioElement>();
  private preloaded = false;
  private enabled = true;
  private captionNonce = 1;
  private onCaption: ((caption: MemeCaption) => void) | null = null;

  constructor() {
    this.enabled = this.loadEnabled();
  }

  private loadEnabled(): boolean {
    try {
      const raw = localStorage.getItem(WORLD.STORAGE_MEMES_ENABLED_KEY);
      if (raw === '0' || raw === 'false') return false;
    } catch {
      // Ignore storage errors
    }
    return true;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggleEnabled(): boolean {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(WORLD.STORAGE_MEMES_ENABLED_KEY, this.enabled ? '1' : '0');
    } catch {
      // Ignore
    }
    if (!this.enabled) {
      this.cancel();
    }
    return this.enabled;
  }

  public setCaptionListener(cb: ((caption: MemeCaption) => void) | null): void {
    this.onCaption = cb;
  }

  public preload(): void {
    if (this.preloaded || typeof Audio === 'undefined') return;
    this.preloaded = true;
    for (const clip of ALL_CLIPS) {
      this.getAudioElement(clip);
    }
  }

  private getAudioElement(clip: string): HTMLAudioElement {
    let el = this.audioCache.get(clip);
    if (!el) {
      el = new Audio(`/memes/${clip}`);
      el.preload = 'auto';
      this.audioCache.set(clip, el);
    }
    return el;
  }

  private pickFresh(arr: MemeLine[], category: string): MemeLine {
    if (arr.length <= 1) return arr[0];
    const lastCat = this.lastClipByCategory.get(category);
    let candidates = arr.filter((m) => m.clip !== lastCat && m.clip !== this.lastGlobalClip);
    if (candidates.length === 0) {
      candidates = arr.filter((m) => m.clip !== lastCat);
    }
    const pool = candidates.length > 0 ? candidates : arr;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.lastClipByCategory.set(category, chosen.clip);
    this.lastGlobalClip = chosen.clip;
    return chosen;
  }

  private emitCaption(line: MemeLine): void {
    if (!this.onCaption) return;
    this.onCaption({
      text: line.text,
      mood: line.mood,
      nonce: this.captionNonce++,
    });
  }

  private stopActiveAudio(): void {
    if (this.clipStopTimer !== null) {
      window.clearTimeout(this.clipStopTimer);
      this.clipStopTimer = null;
    }
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeAudio = null;
    }
  }

  public play(line: MemeLine, force = false, cooldownMs = 3600, showCaption = false): void {
    const sfxVol = sound.getSfxVolume();
    if (!this.enabled || sound.isMuted() || sfxVol <= 0.001) return;
    if (typeof Audio === 'undefined') return;

    const now = performance.now();
    if (!force && now - this.lastPlayedAt < cooldownMs) return;
    if (!force && this.activeAudio && !this.activeAudio.paused && !this.activeAudio.ended) {
      return;
    }
    this.lastPlayedAt = now;
    if (showCaption) {
      this.emitCaption(line);
    }

    if (force) {
      this.stopActiveAudio();
    }

    try {
      const audio = this.getAudioElement(line.clip);
      audio.currentTime = 0;
      const targetVol = Math.max(0, Math.min(1, (line.volume ?? 0.78) * sfxVol));
      audio.volume = targetVol;
      this.activeAudio = audio;

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Ignore browser autoplay restrictions before first gesture
        });
      }

      if (line.maxMs && line.maxMs > 300) {
        const fadeStartMs = Math.max(200, line.maxMs - 280);
        this.clipStopTimer = window.setTimeout(() => {
          this.clipStopTimer = null;
          if (this.activeAudio !== audio || audio.paused) return;
          const steps = 6;
          let step = 0;
          const startVol = audio.volume;
          this.fadeTimer = window.setInterval(() => {
            step += 1;
            const nextVol = Math.max(0, startVol * (1 - step / steps));
            audio.volume = nextVol;
            if (step >= steps) {
              if (this.fadeTimer !== null) {
                window.clearInterval(this.fadeTimer);
                this.fadeTimer = null;
              }
              try {
                audio.pause();
                audio.currentTime = 0;
              } catch {
                // Ignore
              }
              if (this.activeAudio === audio) {
                this.activeAudio = null;
              }
            }
          }, 45);
        }, fadeStartMs);
      }
    } catch {
      // Ignore playback errors
    }
  }

  public cancel(): void {
    if (this.gameOverTimer !== null) {
      window.clearTimeout(this.gameOverTimer);
      this.gameOverTimer = null;
    }
    this.stopActiveAudio();
  }

  public playCrash(kind: ObstacleKind | null): MemeLine {
    let pool: MemeLine[];
    let category: string;
    if (kind === 'van_moving') {
      pool = CRASH_MEMES_VAN;
      category = 'crash_van';
    } else if (kind === 'auto_rickshaw' || kind === 'auto_moving') {
      pool = CRASH_MEMES_AUTO;
      category = 'crash_auto';
    } else if (kind === 'chai_stall') {
      pool = CRASH_MEMES_CHAI;
      category = 'crash_chai';
    } else if (kind === 'sign_high' || kind === 'awning_high') {
      pool = CRASH_MEMES_OVERHEAD;
      category = 'crash_overhead';
    } else {
      pool = CRASH_MEMES_GENERAL;
      category = 'crash_general';
    }
    const line = this.pickFresh(pool, category);
    this.play(line, true, 0, false);
    return line;
  }

  public scheduleGameOver(isNewBest: boolean): MemeLine {
    const line = isNewBest
      ? this.pickFresh(NEW_BEST_MEMES, 'gameover_best')
      : this.pickFresh(GAME_OVER_MEMES, 'gameover');
    this.lastGameOverLine = line;
    if (this.gameOverTimer !== null) {
      window.clearTimeout(this.gameOverTimer);
    }
    this.gameOverTimer = window.setTimeout(() => {
      this.gameOverTimer = null;
      this.play(line, true, 0, false);
    }, 1150);
    return line;
  }

  public replayGameOver(isNewBest: boolean): void {
    const pool = isNewBest ? NEW_BEST_MEMES : GAME_OVER_MEMES;
    const line = this.pickFresh(pool, isNewBest ? 'gameover_best' : 'gameover') ?? this.lastGameOverLine;
    this.lastGameOverLine = line;
    this.play(line, true, 0, false);
  }

  public playBoost(): MemeLine {
    const line = this.pickFresh(BOOST_MEMES, 'boost');
    this.play(line, false, 4200, false);
    return line;
  }

  public playShieldSave(): MemeLine {
    const line = this.pickFresh(SHIELD_MEMES, 'shield');
    this.play(line, true, 1400, false);
    return line;
  }

  public playCombo(): MemeLine {
    const line = this.pickFresh(COMBO_MEMES, 'combo');
    this.play(line, false, 5200, false);
    return line;
  }

  public playMilestone(): MemeLine {
    const line = this.pickFresh(MILESTONE_MEMES, 'milestone');
    this.play(line, false, 3500, false);
    return line;
  }

  public playBiome(biome: Exclude<BiomeId, 'gully'>): MemeLine {
    const line = BIOME_MEMES[biome];
    this.play(line, false, 2400, false);
    return line;
  }

  public playNewRecord(): MemeLine {
    const line = this.pickFresh(NEW_RECORD_MEMES, 'record');
    this.play(line, true, 1400, true);
    return line;
  }
}

export const memes = new MemeEngine();
