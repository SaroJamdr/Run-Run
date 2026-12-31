import {
  AchievementDefinition,
  AchievementProgressInput,
  computeAchievementSnapshot,
  evaluateUnlocks,
  loadAchievementsData,
  saveAchievementsData,
  StoredAchievementsData,
} from './achievements';
import { haptics } from './haptics';
import { memes } from './memes';
import {
  computeMissionsSnapshot,
  DailyProgressStats,
  evaluateMissions,
  loadMissionsData,
  saveMissionsData,
  StoredMissionsData,
} from './missions';
import { sound } from './sound';
import {
  claimTodayReward,
  computeStreakSnapshot,
  loadStreakData,
  StoredStreakData,
  unlockAccessoryInData,
  unlockOutfitInData,
} from './streak';
import {
  ACCESSORIES,
  AccessoryId,
  AchievementToast,
  BiomeId,
  BIOMES,
  BoostPad,
  Cloud,
  Coin,
  DailyReward,
  FloatingText,
  GameState,
  HudSnapshot,
  Lane,
  MemeCaption,
  Obstacle,
  ObstacleKind,
  ONCOMING_BY_SCENARIO,
  ONCOMING_META,
  OncomingVariant,
  OutfitId,
  OUTFITS,
  Particle,
  PlayerState,
  PowerUp,
  PowerUpType,
  SceneryProp,
  ScenarioId,
  SCENARIOS,
  SkillId,
  SPEED_TIERS,
  Star,
  StartHint,
  TimeMode,
  WORLD,
} from './types';

const BUILDING_PALETTES = [
  { body: '#E9C4A8', trim: '#C88D6B' }, // Warm sandstone
  { body: '#B8D4D6', trim: '#5B8F95' }, // Coastal teal
  { body: '#F0D99D', trim: '#C49A3A' }, // Marigold plaster
  { body: '#DCD6CE', trim: '#92887D' }, // Lime limestone
  { body: '#E6B7B0', trim: '#B36961' }, // Soft terracotta
  { body: '#C6D1E0', trim: '#6D819E' }, // Dusty sky stucco
];

const HUT_PALETTES = [
  { body: '#E6C79C', trim: '#9A6324' }, // Mud plaster + thatch
  { body: '#D9A773', trim: '#A24936' }, // Ochre wall + terracotta roof
  { body: '#F1DEC9', trim: '#8B5A2B' }, // Whitewashed clay + straw
  { body: '#D5B895', trim: '#B45309' }, // Golden earth + clay tiles
];

const HILL_HOUSE_PALETTES = [
  { body: '#F8E7D2', trim: '#C2410C' }, // Cream chalet + rust roof
  { body: '#DBEAFE', trim: '#1E40AF' }, // Himalayan blue + slate
  { body: '#FCE7F3', trim: '#BE185D' }, // Rose plaster + berry roof
  { body: '#FEF3C7', trim: '#B45309' }, // Butter yellow + cedar roof
  { body: '#DCFCE7', trim: '#15803D' }, // Sage cottage + pine roof
];

export class GameEngine {
  public state: GameState = 'TITLE_MENU';
  public player: PlayerState;
  public obstacles: Obstacle[] = [];
  public powerUps: PowerUp[] = [];
  public boostPads: BoostPad[] = [];
  public coins: Coin[] = [];
  public floatingTexts: FloatingText[] = [];
  public particles: Particle[] = [];
  public scenery: SceneryProp[] = [];
  public clouds: Cloud[] = [];
  public stars: Star[] = [];

  public speed: number = WORLD.BASE_SPEED;
  public distance: number = 0;
  public bonusScore: number = 0;
  public coinCount: number = 0;
  public score: number = 0;
  public bestScore: number = 0;
  public bestDistance: number = 0;
  public totalCoins: number = 0;
  public isNewBest: boolean = false;
  public roadOffset: number = 0;
  public time: number = 0;
  public shakeTime: number = 0;
  public shakeIntensity: number = 0;
  public hitStopTimer: number = 0;
  public coinFlash: number = 0;
  public timeMode: TimeMode = 'auto';
  public biomeId: BiomeId = 'gully';
  public prevBiomeId: BiomeId = 'gully';
  public biomeBlend: number = 1;
  public scenarioId: ScenarioId = 'village';
  public prevScenarioId: ScenarioId = 'village';
  public scenarioBlend: number = 1;
  private spawnScenarioId: ScenarioId = 'village';
  private scenarioOrder: ScenarioId[] = SCENARIOS.map((s) => s.id);
  private scenarioIndex: number = 0;
  private nextScenarioDist: number = WORLD.SCENARIO_SEGMENT_METERS;
  public revivedThisRun: boolean = false;
  private runCommitted: boolean = false;
  private committedCoins: number = 0;
  private committedDist: number = 0;
  private committedNearMisses: number = 0;
  private committedJumps: number = 0;
  private committedSlides: number = 0;
  public outfitId: OutfitId = 'orange';
  public accessoryId: AccessoryId = 'none';
  private streakData: StoredStreakData;
  private achievementsData: StoredAchievementsData;
  private missionsData: StoredMissionsData;
  private achievementToast: AchievementToast | null = null;
  private achievementToastTimer: number = 0;
  private achievementToastQueue: AchievementToast[] = [];
  private toastNonce: number = 1;
  private runBadgesUnlocked: number = 0;
  private runMissionsCompleted: number = 0;
  private runBestCombo: number = 1;
  private runJumps: number = 0;
  private runSlides: number = 0;
  private memeCaption: MemeCaption | null = null;
  private memeCaptionTimer: number = 0;

  // Power-ups & Combo systems
  public magnetTimer: number = 0;
  public doubleTimer: number = 0;
  public hasShield: boolean = false;
  public skillCharge: number = 0; // 0..100
  public skillUsesLeft: number = WORLD.SKILL_MAX_USES_PER_RUN;
  public activeSkill: SkillId | null = null;
  public skillTimer: number = 0;
  public skillMaxTimer: number = 0;
  public selectedSkill: SkillId = 'dash';
  public shockwaveZ: number = -10;
  public shockwaveAlpha: number = 0;
  private skillReadyPinged: boolean = false;
  public combo: number = 1;
  public comboTimer: number = 0;
  public nearMissCount: number = 0;
  public milestoneBanner: string | null = null;
  private milestoneBannerTimer: number = 0;
  public milestoneConfettiTimer: number = 0;
  public milestoneConfettiMax: number = 2.8;
  public crashMeme: string | null = null;
  public gameOverMeme: string | null = null;
  public startHint: StartHint | null = null;
  private runElapsed: number = 0;
  private hintJumpDone: boolean = false;
  private hintSlideDone: boolean = false;
  private hintDodgeDone: boolean = false;
  private nextMilestone: number = 250;
  private currentTierIndex: number = 0;
  private waveCount: number = 0;
  private lastPowerUpWave: number = -2;
  private lastBoostWave: number = -3;
  private lastRushHourWave: number = -5;
  private lastLightVariant: OncomingVariant | null = null;
  private lastHeavyVariant: OncomingVariant | null = null;
  private bestMarkerPassed: boolean = false;
  public runTurnActive: boolean = false;
  public runTurnTimer: number = 0;
  private runTurnDustFired: boolean = false;
  private pendingSlideOnLand: boolean = false;

  private nextId = 1;
  private spawnDistanceRemaining = 28;
  private dustTimer = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private lastHudEmit = 0;

  constructor(onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.bestScore = this.loadNumber(WORLD.STORAGE_BEST_KEY, 0);
    this.bestDistance = this.loadNumber(WORLD.STORAGE_BEST_DIST_KEY, 0);
    this.totalCoins = this.loadNumber(WORLD.STORAGE_TOTAL_COINS_KEY, 0);
    this.timeMode = this.loadTimeMode();
    this.streakData = loadStreakData();
    this.achievementsData = loadAchievementsData(this.bestDistance, this.totalCoins);
    this.missionsData = loadMissionsData();
    this.outfitId = this.loadOutfitId();
    this.accessoryId = this.loadAccessoryId();
    this.player = this.createInitialPlayer();
    memes.setCaptionListener((caption) => {
      this.memeCaption = caption;
      this.memeCaptionTimer = caption.mood === 'crash' || caption.mood === 'gameover' ? 2.6 : 2.1;
      this.emitHud(true);
    });
    this.seedClouds();
    this.seedStars();
    this.prepareScenarioOrder(false);
    this.seedScenery();
    this.emitHud(true);
  }

  private loadNumber(key: string, fallback: number): number {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? parseInt(raw, 10) : fallback;
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  private saveNumber(key: string, value: number): void {
    try {
      localStorage.setItem(key, String(Math.floor(value)));
    } catch {
      // Ignore storage failures
    }
  }

  private loadTimeMode(): TimeMode {
    try {
      const raw = localStorage.getItem(WORLD.STORAGE_TIME_MODE_KEY);
      if (raw === 'auto' || raw === 'day' || raw === 'sunset' || raw === 'night') {
        return raw;
      }
    } catch {
      // Ignore
    }
    return 'auto';
  }

  private loadOutfitId(): OutfitId {
    try {
      const raw = localStorage.getItem(WORLD.STORAGE_OUTFIT_KEY);
      if (
        raw &&
        OUTFITS.some((o) => o.id === raw) &&
        this.streakData.unlockedOutfits.includes(raw as OutfitId)
      ) {
        return raw as OutfitId;
      }
    } catch {
      // Ignore
    }
    return 'orange';
  }

  private loadAccessoryId(): AccessoryId {
    try {
      const raw = localStorage.getItem(WORLD.STORAGE_ACCESSORY_KEY);
      if (
        raw &&
        ACCESSORIES.some((a) => a.id === raw) &&
        this.streakData.unlockedAccessories.includes(raw as AccessoryId)
      ) {
        return raw as AccessoryId;
      }
    } catch {
      // Ignore
    }
    return 'none';
  }

  public setTimeMode(mode: TimeMode): void {
    this.timeMode = mode;
    try {
      localStorage.setItem(WORLD.STORAGE_TIME_MODE_KEY, mode);
    } catch {
      // Ignore
    }
    this.emitHud(true);
  }

  public toggleMemesEnabled(): boolean {
    const enabled = memes.toggleEnabled();
    this.emitHud(true);
    return enabled;
  }

  public setOutfit(id: OutfitId): void {
    if (!this.streakData.unlockedOutfits.includes(id)) return;
    this.outfitId = id;
    try {
      localStorage.setItem(WORLD.STORAGE_OUTFIT_KEY, id);
    } catch {
      // Ignore
    }
    this.emitHud(true);
  }

  public setAccessory(id: AccessoryId): void {
    if (!this.streakData.unlockedAccessories.includes(id)) return;
    this.accessoryId = id;
    try {
      localStorage.setItem(WORLD.STORAGE_ACCESSORY_KEY, id);
    } catch {
      // Ignore
    }
    this.emitHud(true);
  }

  public buyOutfit(id: OutfitId): boolean {
    if (this.streakData.unlockedOutfits.includes(id)) return false;
    const outfit = OUTFITS.find((o) => o.id === id);
    if (!outfit || outfit.price === undefined || this.totalCoins < outfit.price) {
      return false;
    }

    this.totalCoins -= outfit.price;
    this.saveNumber(WORLD.STORAGE_TOTAL_COINS_KEY, this.totalCoins);
    this.streakData = unlockOutfitInData(this.streakData, id);
    this.outfitId = id;
    try {
      localStorage.setItem(WORLD.STORAGE_OUTFIT_KEY, id);
    } catch {
      // Ignore
    }

    sound.unlock();
    sound.playPurchase();
    this.spawnConfettiBurst(this.player.x, Math.max(1.6, this.player.y + 1.5), WORLD.PLAYER_Z);
    this.emitHud(true);
    return true;
  }

  public buyAccessory(id: AccessoryId): boolean {
    if (this.streakData.unlockedAccessories.includes(id)) return false;
    const acc = ACCESSORIES.find((a) => a.id === id);
    if (!acc || acc.price === undefined || this.totalCoins < acc.price) {
      return false;
    }

    this.totalCoins -= acc.price;
    this.saveNumber(WORLD.STORAGE_TOTAL_COINS_KEY, this.totalCoins);
    this.streakData = unlockAccessoryInData(this.streakData, id);
    this.accessoryId = id;
    try {
      localStorage.setItem(WORLD.STORAGE_ACCESSORY_KEY, id);
    } catch {
      // Ignore
    }

    sound.unlock();
    sound.playPurchase();
    this.spawnConfettiBurst(this.player.x, Math.max(1.6, this.player.y + 1.5), WORLD.PLAYER_Z);
    this.emitHud(true);
    return true;
  }

  public claimDailyReward(): DailyReward | null {
    const result = claimTodayReward(this.streakData);
    if (!result) return null;
    this.streakData = result.updated;
    this.totalCoins += result.reward.coins;
    this.saveNumber(WORLD.STORAGE_TOTAL_COINS_KEY, this.totalCoins);
    this.achievementsData.lifetimeCoinsEarned += result.reward.coins;
    saveAchievementsData(this.achievementsData);
    this.checkLiveAchievements(false);

    // Auto-equip newly unlocked cosmetic so player sees it live on the runner immediately!
    if (result.reward.outfitId) {
      this.outfitId = result.reward.outfitId;
      try {
        localStorage.setItem(WORLD.STORAGE_OUTFIT_KEY, result.reward.outfitId);
      } catch {
        // Ignore
      }
    }
    if (result.reward.accessoryId) {
      this.accessoryId = result.reward.accessoryId;
      try {
        localStorage.setItem(WORLD.STORAGE_ACCESSORY_KEY, result.reward.accessoryId);
      } catch {
        // Ignore
      }
    }

    sound.unlock();
    sound.playMilestone();
    this.spawnConfettiBurst(this.player.x, Math.max(1.6, this.player.y + 1.5), WORLD.PLAYER_Z);
    this.emitHud(true);
    return result.reward;
  }

  private getLiveAchievementStats(): AchievementProgressInput {
    if (this.state === 'PLAYING' || this.state === 'PAUSED') {
      return {
        lifetimeDistance: this.achievementsData.lifetimeDistance + this.distance,
        bestRunDistance: Math.max(this.achievementsData.bestRunDistance, this.distance),
        lifetimeCoinsEarned: this.achievementsData.lifetimeCoinsEarned + this.coinCount,
        lifetimeNearMisses: this.achievementsData.lifetimeNearMisses + this.nearMissCount,
        bestRunNearMisses: Math.max(this.achievementsData.bestRunNearMisses, this.nearMissCount),
        bestCombo: Math.max(this.achievementsData.bestCombo, this.runBestCombo),
        totalRuns: this.achievementsData.totalRuns,
      };
    }
    return this.achievementsData;
  }

  private enqueueBadgeToasts(newlyUnlocked: AchievementDefinition[], playChime: boolean): void {
    if (newlyUnlocked.length === 0) return;
    for (const def of newlyUnlocked) {
      this.achievementToastQueue.push({
        id: def.id,
        title: def.title,
        tier: def.tier,
        rewardCoins: def.rewardCoins,
        nonce: this.toastNonce++,
      });
    }
    if (!this.achievementToast) {
      this.advanceToastQueue();
    }
    if (playChime) {
      sound.playBadgeUnlock();
    }
  }

  private advanceToastQueue(): void {
    const next = this.achievementToastQueue.shift() ?? null;
    this.achievementToast = next;
    this.achievementToastTimer = next ? 3.2 : 0;
  }

  private getLiveMissionStats(): DailyProgressStats {
    if (this.state === 'PLAYING' || this.state === 'PAUSED') {
      return {
        totalDistance: this.missionsData.stats.totalDistance + this.distance,
        bestRunDistance: Math.max(this.missionsData.stats.bestRunDistance, this.distance),
        coins: this.missionsData.stats.coins + this.coinCount,
        nearMisses: this.missionsData.stats.nearMisses + this.nearMissCount,
        jumps: this.missionsData.stats.jumps + this.runJumps,
        slides: this.missionsData.stats.slides + this.runSlides,
        bestCombo: Math.max(this.missionsData.stats.bestCombo, this.runBestCombo),
        runs: this.missionsData.stats.runs,
      };
    }
    return this.missionsData.stats;
  }

  private checkLiveAchievements(countForRun: boolean): void {
    const newlyUnlocked = evaluateUnlocks(this.achievementsData, this.getLiveAchievementStats());
    if (newlyUnlocked.length > 0) {
      if (countForRun) {
        this.runBadgesUnlocked += newlyUnlocked.length;
      }
      this.enqueueBadgeToasts(newlyUnlocked, true);
      this.emitHud(true);
    }

    const newMissions = evaluateMissions(this.missionsData, this.getLiveMissionStats());
    if (newMissions.length > 0) {
      if (countForRun) {
        this.runMissionsCompleted += newMissions.length;
      }
      for (const m of newMissions) {
        this.achievementToastQueue.push({
          id: m.id,
          title: `Mission: ${m.title}`,
          tier: 'gold',
          rewardCoins: m.rewardCoins,
          nonce: this.toastNonce++,
        });
      }
      if (!this.achievementToast) {
        this.advanceToastQueue();
      }
      sound.playBadgeUnlock();
      this.emitHud(true);
    }
  }

  public claimMission(id: string): number {
    if (!this.missionsData.completedIds.includes(id)) return 0;
    if (this.missionsData.claimedIds.includes(id)) return 0;
    const snap = computeMissionsSnapshot(this.missionsData, this.getLiveMissionStats());
    const item = snap.items.find((i) => i.id === id);
    if (!item) return 0;

    this.missionsData.claimedIds.push(id);
    this.totalCoins += item.rewardCoins;
    this.saveNumber(WORLD.STORAGE_TOTAL_COINS_KEY, this.totalCoins);
    saveMissionsData(this.missionsData);

    sound.unlock();
    sound.playPurchase();
    this.spawnConfettiBurst(this.player.x, Math.max(1.6, this.player.y + 1.5), WORLD.PLAYER_Z);
    this.emitHud(true);
    return item.rewardCoins;
  }

  public claimAchievement(id: string): number {
    if (!this.achievementsData.unlockedAt[id]) return 0;
    if (this.achievementsData.claimedIds.includes(id)) return 0;
    const snapshot = computeAchievementSnapshot(this.achievementsData, this.getLiveAchievementStats());
    const item = snapshot.items.find((i) => i.id === id);
    if (!item) return 0;

    this.achievementsData.claimedIds.push(id);
    this.totalCoins += item.rewardCoins;
    this.saveNumber(WORLD.STORAGE_TOTAL_COINS_KEY, this.totalCoins);
    saveAchievementsData(this.achievementsData);

    sound.unlock();
    sound.playPurchase();
    this.spawnConfettiBurst(this.player.x, Math.max(1.6, this.player.y + 1.5), WORLD.PLAYER_Z);
    this.emitHud(true);
    return item.rewardCoins;
  }

  public claimAllAchievements(): number {
    const snapshot = computeAchievementSnapshot(this.achievementsData, this.getLiveAchievementStats());
    let totalReward = 0;
    for (const item of snapshot.items) {
      if (item.unlocked && !item.claimed) {
        this.achievementsData.claimedIds.push(item.id);
        totalReward += item.rewardCoins;
      }
    }
    if (totalReward === 0) return 0;

    this.totalCoins += totalReward;
    this.saveNumber(WORLD.STORAGE_TOTAL_COINS_KEY, this.totalCoins);
    saveAchievementsData(this.achievementsData);

    sound.unlock();
    sound.playPurchase();
    this.spawnConfettiBurst(this.player.x, Math.max(1.6, this.player.y + 1.5), WORLD.PLAYER_Z);
    this.emitHud(true);
    return totalReward;
  }

  private getTierIndexForDistance(distance: number): number {
    let idx = 0;
    for (let i = 1; i < SPEED_TIERS.length; i++) {
      if (distance >= SPEED_TIERS[i].distance) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }

  private computeTargetSpeed(distance: number): number {
    const idx = this.getTierIndexForDistance(distance);
    return SPEED_TIERS[idx].speed;
  }

  private createInitialPlayer(): PlayerState {
    return {
      targetLane: 0,
      x: 0,
      vx: 0,
      y: 0,
      vy: 0,
      isGrounded: true,
      isSliding: false,
      slideTimer: 0,
      runCycle: 0,
      jumpBuffer: 0,
      coyoteTime: 0,
      tilt: 0,
      squash: 0,
      crashTimer: 0,
      crashReason: null,
      crashVariant: null,
      invulnTimer: 0,
      boostTimer: 0,
    };
  }

  private seedClouds(): void {
    this.clouds = [
      { x: 0.14, y: 0.11, scale: 1.05, speed: 0.008, opacity: 0.88 },
      { x: 0.42, y: 0.08, scale: 0.72, speed: 0.0055, opacity: 0.78 },
      { x: 0.71, y: 0.14, scale: 1.25, speed: 0.0095, opacity: 0.85 },
      { x: 0.91, y: 0.19, scale: 0.68, speed: 0.006, opacity: 0.72 },
      { x: 0.28, y: 0.22, scale: 0.84, speed: 0.007, opacity: 0.65 },
    ];
  }

  private seedStars(): void {
    this.stars = [];
    for (let i = 0; i < 42; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.3,
        size: 1 + Math.random() * 2,
        twinkleOffset: Math.random() * Math.PI * 2,
      });
    }
  }

  private prepareScenarioOrder(persistChoice: boolean): void {
    const allIds = SCENARIOS.map((s) => s.id);
    let lastStart: string | null = null;
    try {
      lastStart = localStorage.getItem(WORLD.STORAGE_LAST_SCENARIO_KEY);
    } catch {
      lastStart = null;
    }

    const candidates = lastStart
      ? allIds.filter((id) => id !== lastStart)
      : allIds;
    const first = candidates[Math.floor(Math.random() * candidates.length)] ?? 'village';
    const rest = allIds.filter((id) => id !== first).sort(() => Math.random() - 0.5);
    this.scenarioOrder = [first, ...rest];
    this.scenarioIndex = 0;
    this.scenarioId = first;
    this.prevScenarioId = first;
    this.scenarioBlend = 1;
    this.spawnScenarioId = first;
    this.nextScenarioDist = WORLD.SCENARIO_SEGMENT_METERS;

    if (persistChoice) {
      try {
        localStorage.setItem(WORLD.STORAGE_LAST_SCENARIO_KEY, first);
      } catch {
        // Ignore storage errors
      }
    }
  }

  private seedScenery(): void {
    this.scenery = [];
    for (let z = 6; z <= WORLD.SPAWN_Z + 12; z += 11) {
      this.spawnSceneryPair(z);
    }
  }

  private spawnSceneryPair(z: number): void {
    const scenario = this.spawnScenarioId;

    if (scenario === 'bridge') {
      // Sweeping steel cable bridge arch spanning all 3 lanes + slender bridge deck lamps
      this.scenery.push({
        id: this.nextId++,
        side: 1,
        z,
        kind: 'bridge_arch',
        height: 9.8,
        width: WORLD.ROAD_HALF_WIDTH * 2 + 1.8,
        depth: 1.4,
        color: '#94A3B8',
        trimColor: '#475569',
        windowRows: 0,
        windowCols: 0,
        seed: Math.random(),
      });
      for (const side of [-1, 1] as const) {
        this.scenery.push({
          id: this.nextId++,
          side,
          z: z + 5.5,
          kind: 'lamp',
          height: 5.0,
          width: 0.4,
          depth: 0.4,
          color: '#334155',
          trimColor: '#FDE68A',
          windowRows: 0,
          windowCols: 0,
          seed: Math.random(),
        });
      }
      return;
    }

    for (const side of [-1, 1] as const) {
      const roll = Math.random();
      const zJitter = z + (Math.random() * 2 - 1);

      if (scenario === 'village') {
        const hutPal = HUT_PALETTES[Math.floor(Math.random() * HUT_PALETTES.length)];
        if (roll < 0.42) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'hut',
            height: 3.4 + Math.random() * 1.4,
            width: 4.2 + Math.random() * 1.5,
            depth: 5.2 + Math.random() * 1.4,
            color: hutPal.body,
            trimColor: hutPal.trim,
            windowRows: 1,
            windowCols: 1,
            seed: Math.random(),
          });
        } else if (roll < 0.62) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'haystack',
            height: 2.3 + Math.random() * 0.9,
            width: 2.8 + Math.random() * 0.9,
            depth: 2.8,
            color: '#EAB308',
            trimColor: '#A16207',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        } else {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'tree',
            height: 4.8 + Math.random() * 2.4,
            width: 2.5 + Math.random() * 0.9,
            depth: 2.4,
            color: Math.random() > 0.4 ? '#3F8F4F' : '#5EA84D',
            trimColor: '#256035',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        }

        // Low rustic wooden fence along the village edge
        this.scenery.push({
          id: this.nextId++,
          side,
          z: z + 5.0,
          kind: 'fence',
          height: 1.05,
          width: 0.25,
          depth: 4.2,
          color: '#92400E',
          trimColor: '#78350F',
          windowRows: 0,
          windowCols: 0,
          seed: Math.random(),
        });
      } else if (scenario === 'jungle') {
        if (roll < 0.38) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'palm',
            height: 6.2 + Math.random() * 3.0,
            width: 2.8 + Math.random() * 0.9,
            depth: 2.2,
            color: '#16A34A',
            trimColor: '#14532D',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        } else if (roll < 0.68) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'tree',
            height: 5.4 + Math.random() * 3.2,
            width: 2.9 + Math.random() * 1.1,
            depth: 2.8,
            color: Math.random() > 0.5 ? '#15803D' : '#166534',
            trimColor: '#052E16',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        } else if (roll < 0.85) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'bamboo',
            height: 5.8 + Math.random() * 2.5,
            width: 1.8,
            depth: 1.8,
            color: '#4D7C0F',
            trimColor: '#365314',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        } else {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'rock',
            height: 1.6 + Math.random() * 1.4,
            width: 2.4 + Math.random() * 1.1,
            depth: 2.2,
            color: '#64748B',
            trimColor: '#334155',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        }
      } else if (scenario === 'lakeside') {
        if (roll < 0.34) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'palm',
            height: 5.8 + Math.random() * 2.2,
            width: 2.5 + Math.random() * 0.7,
            depth: 2.0,
            color: '#22C55E',
            trimColor: '#166534',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        } else if (roll < 0.52) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'pavilion',
            height: 3.9 + Math.random() * 0.8,
            width: 3.4,
            depth: 3.8,
            color: '#FEF3C7',
            trimColor: '#B45309',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        } else if (roll < 0.78) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'boat',
            height: 2.4 + Math.random() * 0.9,
            width: 2.4 + Math.random() * 0.6,
            depth: 3.2,
            color: Math.random() > 0.5 ? '#FFFFFF' : '#FEF3C7',
            trimColor: Math.random() > 0.5 ? '#DC2626' : '#0284C7',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        }
        if (Math.random() > 0.3) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: z + 5.2,
            kind: 'lamp',
            height: 4.8,
            width: 0.4,
            depth: 0.4,
            color: '#334155',
            trimColor: '#FDE68A',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        }
      } else if (scenario === 'hillside') {
        const hillPal = HILL_HOUSE_PALETTES[Math.floor(Math.random() * HILL_HOUSE_PALETTES.length)];
        if (roll < 0.54) {
          const height = 4.6 + Math.random() * 3.8;
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'hill_house',
            height,
            width: 4.3 + Math.random() * 2.0,
            depth: 5.8 + Math.random() * 1.8,
            color: hillPal.body,
            trimColor: hillPal.trim,
            windowRows: Math.max(2, Math.floor(height / 2.4)),
            windowCols: 2,
            seed: Math.random(),
          });
        } else if (roll < 0.88) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'pine',
            height: 5.6 + Math.random() * 3.2,
            width: 2.3 + Math.random() * 0.8,
            depth: 2.2,
            color: Math.random() > 0.4 ? '#15803D' : '#0F766E',
            trimColor: '#064E3B',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        } else {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'rock',
            height: 2.0 + Math.random() * 1.5,
            width: 2.8 + Math.random() * 1.0,
            depth: 2.4,
            color: '#64748B',
            trimColor: '#334155',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        }
        if (Math.random() > 0.35) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: z + 5.2,
            kind: 'lamp',
            height: 5.1,
            width: 0.4,
            depth: 0.4,
            color: '#334155',
            trimColor: '#FDE68A',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        }
      } else {
        // 'city' — Classic colorful buildings, occasional trees & street lamps
        const palette = BUILDING_PALETTES[Math.floor(Math.random() * BUILDING_PALETTES.length)];
        if (roll < 0.72) {
          const height = 6.5 + Math.random() * 8.5;
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'building',
            height,
            width: 4.5 + Math.random() * 2.5,
            depth: 6.5 + Math.random() * 2.2,
            color: palette.body,
            trimColor: palette.trim,
            windowRows: Math.max(2, Math.floor(height / 2.6)),
            windowCols: 2 + Math.floor(Math.random() * 2),
            seed: Math.random(),
          });
        } else {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: zJitter,
            kind: 'tree',
            height: 4.2 + Math.random() * 2.2,
            width: 2.2 + Math.random() * 0.8,
            depth: 2.2,
            color: Math.random() > 0.4 ? '#3F8F5F' : '#4D9E63',
            trimColor: '#2B6945',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        }

        if (Math.random() > 0.25) {
          this.scenery.push({
            id: this.nextId++,
            side,
            z: z + 5.2,
            kind: 'lamp',
            height: 5.4,
            width: 0.4,
            depth: 0.4,
            color: '#334155',
            trimColor: '#FDE68A',
            windowRows: 0,
            windowCols: 0,
            seed: Math.random(),
          });
        }
      }
    }
  }

  public startGame(): void {
    sound.unlock();
    memes.preload();
    sound.playStart();
    sound.setMusicBpm(106);
    sound.setMusicBiome('gully');
    sound.startMusic();
    const startedFromTitle = this.state === 'TITLE_MENU';
    this.state = 'PLAYING';
    this.runTurnActive = startedFromTitle;
    this.runTurnTimer = 0;
    this.runTurnDustFired = false;
    this.player = this.createInitialPlayer();
    this.obstacles = [];
    this.powerUps = [];
    this.boostPads = [];
    this.coins = [];
    this.floatingTexts = [];
    this.particles = [];
    this.speed = WORLD.BASE_SPEED;
    this.distance = 0;
    this.bonusScore = 0;
    this.coinCount = 0;
    this.score = 0;
    this.isNewBest = false;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.hitStopTimer = 0;
    this.coinFlash = 0;
    this.magnetTimer = 0;
    this.doubleTimer = 0;
    this.hasShield = false;
    this.skillCharge = 0;
    this.skillUsesLeft = WORLD.SKILL_MAX_USES_PER_RUN;
    this.activeSkill = null;
    this.skillTimer = 0;
    this.skillMaxTimer = 0;
    this.shockwaveZ = -10;
    this.shockwaveAlpha = 0;
    this.skillReadyPinged = false;
    this.combo = 1;
    this.comboTimer = 0;
    this.nearMissCount = 0;
    this.runBadgesUnlocked = 0;
    this.runMissionsCompleted = 0;
    this.runBestCombo = 1;
    this.runJumps = 0;
    this.runSlides = 0;
    this.biomeId = 'gully';
    this.prevBiomeId = 'gully';
    this.biomeBlend = 1;
    if (startedFromTitle) {
      // Keep the exact environment & scenery visible on the start page for a seamless launch
      this.prevScenarioId = this.scenarioId;
      this.scenarioBlend = 1;
      this.spawnScenarioId = this.scenarioId;
      this.scenarioIndex = 0;
      this.nextScenarioDist = WORLD.SCENARIO_SEGMENT_METERS;
      try {
        localStorage.setItem(WORLD.STORAGE_LAST_SCENARIO_KEY, this.scenarioId);
      } catch {
        // Ignore storage errors
      }
    } else {
      this.prepareScenarioOrder(true);
      this.seedScenery();
    }
    this.revivedThisRun = false;
    this.runCommitted = false;
    this.committedCoins = 0;
    this.committedDist = 0;
    this.committedNearMisses = 0;
    this.committedJumps = 0;
    this.committedSlides = 0;
    sound.startAmbience(this.scenarioId);
    this.milestoneBanner = null;
    this.milestoneBannerTimer = 0;
    this.milestoneConfettiTimer = 0;
    this.crashMeme = null;
    this.gameOverMeme = null;
    this.memeCaption = null;
    this.memeCaptionTimer = 0;
    memes.cancel();
    this.startHint = { kind: 'lane', title: 'Get Ready', action: 'Switch lanes · Jump · Slide' };
    this.runElapsed = 0;
    this.hintJumpDone = false;
    this.hintSlideDone = false;
    this.hintDodgeDone = false;
    this.nextMilestone = 250;
    this.currentTierIndex = 0;
    this.waveCount = 0;
    this.lastPowerUpWave = -2;
    this.lastBoostWave = -3;
    this.lastRushHourWave = -5;
    this.bestMarkerPassed = false;
    this.pendingSlideOnLand = false;
    this.spawnDistanceRemaining = 26;
    this.dustTimer = 0;
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      sound.pauseMusic(true);
      sound.pauseAmbience();
      memes.cancel();
      this.emitHud(true);
    } else if (this.state === 'PAUSED') {
      sound.unlock();
      sound.resumeMusic();
      sound.startAmbience(this.scenarioId);
      this.state = 'PLAYING';
      this.emitHud(true);
    }
  }

  public goToTitle(): void {
    sound.stopMusic();
    sound.stopAmbience();
    this.state = 'TITLE_MENU';
    this.runTurnActive = false;
    this.runTurnTimer = 0;
    this.runTurnDustFired = false;
    this.player = this.createInitialPlayer();
    this.obstacles = [];
    this.powerUps = [];
    this.boostPads = [];
    this.coins = [];
    this.floatingTexts = [];
    this.particles = [];
    this.speed = WORLD.BASE_SPEED;
    this.distance = 0;
    this.bonusScore = 0;
    this.coinCount = 0;
    this.score = 0;
    this.isNewBest = false;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.hitStopTimer = 0;
    this.coinFlash = 0;
    this.magnetTimer = 0;
    this.doubleTimer = 0;
    this.hasShield = false;
    this.skillCharge = 0;
    this.skillUsesLeft = WORLD.SKILL_MAX_USES_PER_RUN;
    this.activeSkill = null;
    this.skillTimer = 0;
    this.skillMaxTimer = 0;
    this.shockwaveZ = -10;
    this.shockwaveAlpha = 0;
    this.skillReadyPinged = false;
    this.combo = 1;
    this.comboTimer = 0;
    this.biomeId = 'gully';
    this.prevBiomeId = 'gully';
    this.biomeBlend = 1;
    sound.setMusicBiome('gully');
    this.prepareScenarioOrder(false);
    this.seedScenery();
    this.milestoneBanner = null;
    this.milestoneBannerTimer = 0;
    this.milestoneConfettiTimer = 0;
    this.crashMeme = null;
    this.gameOverMeme = null;
    this.memeCaption = null;
    this.memeCaptionTimer = 0;
    memes.cancel();
    this.startHint = null;
    this.emitHud(true);
  }

  public setSelectedSkill(id: SkillId): void {
    this.selectedSkill = id;
    this.emitHud(true);
  }

  public activateSkill(id?: SkillId): boolean {
    if (this.state !== 'PLAYING') return false;
    if (this.skillUsesLeft <= 0 || this.skillCharge < 100 || this.activeSkill !== null) return false;

    const chosen: SkillId = id ?? this.selectedSkill;
    this.selectedSkill = chosen;
    this.activeSkill = chosen;
    this.skillCharge = 0;
    this.skillUsesLeft = Math.max(0, this.skillUsesLeft - 1);
    this.skillReadyPinged = false;
    sound.unlock();

    if (chosen === 'dash') {
      this.skillTimer = WORLD.SKILL_DASH_DURATION;
      this.skillMaxTimer = WORLD.SKILL_DASH_DURATION;
      this.player.invulnTimer = Math.max(this.player.invulnTimer, WORLD.SKILL_DASH_DURATION + 0.45);
      this.player.boostTimer = Math.max(this.player.boostTimer, WORLD.SKILL_DASH_DURATION);
      this.shakeTime = 0.22;
      this.shakeIntensity = 7.5;
      sound.playSkillDash();
      haptics.boost();
      this.spawnFloatingText(this.player.x, 2.85, WORLD.PLAYER_Z, 'NITRO DASH!', '#FB923C', 1.24);
      this.spawnPowerUpBurst(this.player.x, Math.max(1.0, this.player.y + 1.0), WORLD.PLAYER_Z, '#FB923C');
      this.spawnPowerUpBurst(this.player.x, Math.max(1.0, this.player.y + 1.0), WORLD.PLAYER_Z, '#FDE047');
    } else if (chosen === 'shockwave') {
      this.skillTimer = WORLD.SKILL_SHOCKWAVE_DURATION;
      this.skillMaxTimer = WORLD.SKILL_SHOCKWAVE_DURATION;
      this.shockwaveZ = WORLD.PLAYER_Z;
      this.shockwaveAlpha = 1;
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 1.2);
      this.hitStopTimer = 0.045;
      this.shakeTime = 0.3;
      this.shakeIntensity = 12;
      sound.playSkillShockwave();
      haptics.shieldBreak();
      this.spawnFloatingText(this.player.x, 2.85, WORLD.PLAYER_Z, 'SHOCKWAVE!', '#22D3EE', 1.26);
      this.spawnPowerUpBurst(this.player.x, Math.max(1.0, this.player.y + 1.0), WORLD.PLAYER_Z, '#22D3EE');
      this.spawnPowerUpBurst(this.player.x, Math.max(1.0, this.player.y + 1.0), WORLD.PLAYER_Z, '#F8FAFC');
    } else {
      this.skillTimer = WORLD.SKILL_SLOWMO_DURATION;
      this.skillMaxTimer = WORLD.SKILL_SLOWMO_DURATION;
      this.shakeTime = 0.14;
      this.shakeIntensity = 4;
      sound.playSkillSlowMo();
      haptics.boost();
      this.spawnFloatingText(this.player.x, 2.85, WORLD.PLAYER_Z, 'SLOW-MO!', '#C4B5FD', 1.24);
      this.spawnPowerUpBurst(this.player.x, Math.max(1.0, this.player.y + 1.0), WORLD.PLAYER_Z, '#A78BFA');
    }

    this.emitHud(true);
    return true;
  }

  private chargeSkill(amount: number): void {
    if (this.state !== 'PLAYING' || this.activeSkill !== null) return;
    if (this.skillUsesLeft <= 0) return;
    if (this.skillCharge >= 100) return;
    this.skillCharge = Math.min(100, this.skillCharge + amount);
    if (this.skillCharge >= 100 && !this.skillReadyPinged) {
      this.skillReadyPinged = true;
      sound.playSkillReady();
      haptics.tap();
      this.spawnFloatingText(
        this.player.x,
        Math.max(2.65, this.player.y + 2.3),
        WORLD.PLAYER_Z,
        'SKILL READY!',
        '#FDE047',
        1.08
      );
      this.emitHud(true);
    }
  }

  public moveLeft(): void {
    if (this.state !== 'PLAYING') return;
    sound.unlock();
    if (this.player.targetLane > -1) {
      this.player.targetLane = (this.player.targetLane - 1) as Lane;
      if (this.waveCount >= 3) this.hintDodgeDone = true;
      sound.playLaneSwitch();
      haptics.tap();
      this.spawnLaneDust(this.player.x, 1);
    }
  }

  public moveRight(): void {
    if (this.state !== 'PLAYING') return;
    sound.unlock();
    if (this.player.targetLane < 1) {
      this.player.targetLane = (this.player.targetLane + 1) as Lane;
      if (this.waveCount >= 3) this.hintDodgeDone = true;
      sound.playLaneSwitch();
      haptics.tap();
      this.spawnLaneDust(this.player.x, -1);
    }
  }

  public jump(): void {
    if (this.state !== 'PLAYING') return;
    sound.unlock();
    this.pendingSlideOnLand = false;
    this.player.jumpBuffer = 0.14;
    this.tryExecuteJump();
  }

  public slide(): void {
    if (this.state !== 'PLAYING') return;
    sound.unlock();

    if (!this.player.isGrounded) {
      // Snappy fast-drop right into a slide on landing!
      this.player.vy = Math.min(this.player.vy, WORLD.FAST_DROP_VELOCITY);
      this.pendingSlideOnLand = true;
      sound.playSlide();
      return;
    }

    this.startSlide();
  }

  private startSlide(): void {
    this.player.isSliding = true;
    this.player.slideTimer = WORLD.SLIDE_DURATION;
    this.player.squash = 0;
    this.runSlides += 1;
    if (this.obstacles.some((o) => o.slideable && o.z > WORLD.PLAYER_Z && o.z < 55)) {
      this.hintSlideDone = true;
    }
    this.checkLiveAchievements(true);
    sound.playSlide();
    haptics.tap();
    this.spawnJumpPuff(this.player.x);
  }

  private tryExecuteJump(): void {
    if (this.player.jumpBuffer > 0 && (this.player.isGrounded || this.player.coyoteTime > 0)) {
      this.player.isSliding = false;
      this.player.slideTimer = 0;
      this.player.vy = WORLD.JUMP_VELOCITY;
      this.player.isGrounded = false;
      this.player.y = Math.max(this.player.y, 0.01);
      this.player.jumpBuffer = 0;
      this.player.coyoteTime = 0;
      this.player.squash = 0.35;
      this.runJumps += 1;
      if (this.obstacles.some((o) => o.jumpable && o.z > WORLD.PLAYER_Z && o.z < 55)) {
        this.hintJumpDone = true;
      }
      this.checkLiveAchievements(true);
      sound.playJump();
      haptics.tap();
      this.spawnJumpPuff(this.player.x);
    }
  }

  private addScore(points: number): void {
    const mult = this.doubleTimer > 0 ? 2 : 1;
    this.bonusScore += points * mult;
  }

  private spawnFloatingText(x: number, y: number, z: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      id: this.nextId++,
      x,
      y,
      z,
      text,
      color,
      life: 0,
      maxLife: 0.92,
      scale,
    });
  }

  public update(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    if (this.achievementToastTimer > 0) {
      this.achievementToastTimer -= dt;
      if (this.achievementToastTimer <= 0) {
        this.advanceToastQueue();
        this.emitHud(true);
      }
    }

    if (this.memeCaptionTimer > 0) {
      this.memeCaptionTimer -= dt;
      if (this.memeCaptionTimer <= 0) {
        this.memeCaption = null;
        this.emitHud(true);
      }
    }

    for (const c of this.clouds) {
      c.x += c.speed * dt * (this.state === 'PLAYING' ? 1.15 : 0.65);
      if (c.x > 1.2) c.x = -0.2;
    }

    if (this.state === 'PAUSED') {
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      this.updateShake(dt);
      this.updateParticles(dt * 0.3);
      return;
    }

    if (this.state === 'TITLE_MENU') {
      this.player.x = 0;
      this.player.targetLane = 0;
      this.player.tilt = 0;
      this.player.y = 0;
      this.player.vy = 0;
      this.player.isGrounded = true;
      this.player.isSliding = false;
      this.updateParticles(dt);
      return;
    }

    if (this.state === 'GAME_OVER') {
      this.player.crashTimer += dt;
      this.updateShake(dt);
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      if (this.player.y > 0 || this.player.vy > 0) {
        this.player.vy -= WORLD.GRAVITY * dt;
        this.player.y = Math.max(0, this.player.y + this.player.vy * dt);
      }
      return;
    }

    // PLAYING state — Stepwise speed based strictly on distance milestones (100m, 200m, 500m, 1km, 2km, 5km, 10km)
    this.runElapsed += dt;
    const isDash = this.activeSkill === 'dash';
    const isSlowMo = this.activeSkill === 'slowmo';
    const worldScale = isSlowMo ? 0.46 : 1;
    const dashBonus = isDash ? 16.5 : 0;
    const boostBonus = this.player.boostTimer > 0 && !isDash ? 9.5 : 0;
    const prevDist = this.distance;
    const targetSpeed = this.computeTargetSpeed(this.distance);
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 1.9);
    const speedRatio = Math.max(
      0,
      Math.min(1, (this.speed - WORLD.BASE_SPEED) / (WORLD.MAX_SPEED - WORLD.BASE_SPEED))
    );
    sound.setMusicBpm(isSlowMo ? 84 : isDash ? Math.min(138, 124 + speedRatio * 14) : 104 + speedRatio * 28);

    // Smoothly turn around from front-facing idle pose into full running stride (0.56s)
    let startRamp = 1;
    if (this.runTurnActive) {
      this.runTurnTimer += dt;
      const turnProgress = Math.min(1, this.runTurnTimer / 0.56);
      startRamp = 0.24 + 0.76 * (turnProgress * turnProgress * (3 - 2 * turnProgress));
      if (!this.runTurnDustFired && turnProgress >= 0.52) {
        this.runTurnDustFired = true;
        this.spawnJumpPuff(this.player.x);
      }
      if (this.runTurnTimer >= 0.56) {
        this.runTurnActive = false;
      }
    }

    const effectiveSpeed = (this.speed + boostBonus + dashBonus) * startRamp * worldScale;
    const dz = effectiveSpeed * dt;
    this.roadOffset = (this.roadOffset + dz) % 10000;

    this.distance += dz * 0.55;
    const distDelta = this.distance - prevDist;
    const scoreMult = (this.doubleTimer > 0 ? 2 : 1) * (isSlowMo ? 2 : 1);
    this.bonusScore += distDelta * 2 * (scoreMult - 1);
    this.score = Math.floor(this.distance * 2 + this.bonusScore);

    // Stepwise speed-up milestones (100m, 200m, 500m, 1km, 2km, 5km, 10km)
    const newTierIndex = this.getTierIndexForDistance(this.distance);
    if (newTierIndex > this.currentTierIndex) {
      this.currentTierIndex = newTierIndex;
      const tier = SPEED_TIERS[newTierIndex];
      this.milestoneBanner = `${tier.label} · Speed Up!`;
      this.milestoneBannerTimer = 2.2;
      this.milestoneConfettiTimer = 2.8;
      this.milestoneConfettiMax = 2.8;
      this.addScore(100);
      sound.playMilestone();
      memes.playMilestone();
      this.spawnConfettiBurst(this.player.x, Math.max(1.8, this.player.y + 1.5), WORLD.PLAYER_Z);
    } else if (this.distance >= this.nextMilestone) {
      const m = this.nextMilestone;
      this.nextMilestone += 250;
      if (m !== 500 && m !== 1000 && m !== 2000 && m !== 5000 && m !== 10000) {
        this.milestoneBanner = `${m}m Milestone!`;
        this.milestoneBannerTimer = 2.0;
        this.milestoneConfettiTimer = 2.4;
        this.milestoneConfettiMax = 2.4;
        this.addScore(75);
        sound.playMilestone();
        this.spawnConfettiBurst(this.player.x, Math.max(1.8, this.player.y + 1.5), WORLD.PLAYER_Z);
      }
    }

    if (this.milestoneBannerTimer > 0) {
      this.milestoneBannerTimer -= dt;
      if (this.milestoneBannerTimer <= 0) {
        this.milestoneBanner = null;
      }
    }
    if (this.milestoneConfettiTimer > 0) {
      this.milestoneConfettiTimer = Math.max(0, this.milestoneConfettiTimer - dt);
    }

    // Crossing prior Best Distance road marker!
    if (!this.bestMarkerPassed && this.bestDistance > 25 && this.distance >= this.bestDistance) {
      this.bestMarkerPassed = true;
      this.milestoneBanner = 'NEW RECORD!';
      this.milestoneBannerTimer = 2.4;
      this.milestoneConfettiTimer = 3.4;
      this.milestoneConfettiMax = 3.4;
      sound.playMilestone();
      haptics.newBest();
      memes.playNewRecord();
      this.spawnConfettiBurst(this.player.x, Math.max(2.0, this.player.y + 1.6), WORLD.PLAYER_Z);
    }

    // Advance smooth cross-fade blends for both environment scenario and biome lighting
    if (this.scenarioBlend < 1) {
      this.scenarioBlend = Math.min(1, this.scenarioBlend + dt / 3.4);
    }
    if (this.biomeBlend < 1) {
      this.biomeBlend = Math.min(1, this.biomeBlend + dt / 2.6);
    }

    // Pre-spawn incoming scenario props 48m ahead so they naturally roll in from the horizon
    const upcomingScenario =
      this.scenarioOrder[(this.scenarioIndex + 1) % this.scenarioOrder.length];
    if (
      this.spawnScenarioId === this.scenarioId &&
      this.distance >= this.nextScenarioDist - 48
    ) {
      this.spawnScenarioId = upcomingScenario;
    }

    // Dynamic world scenario rotation with smooth cross-fade transition
    if (this.distance >= this.nextScenarioDist) {
      this.nextScenarioDist += WORLD.SCENARIO_SEGMENT_METERS;
      this.prevScenarioId = this.scenarioId;
      this.scenarioIndex = (this.scenarioIndex + 1) % this.scenarioOrder.length;
      this.scenarioId = this.scenarioOrder[this.scenarioIndex];
      this.spawnScenarioId = this.scenarioId;
      this.scenarioBlend = 0;
      sound.setScenarioAmbience(this.scenarioId);
      const scfg = SCENARIOS.find((s) => s.id === this.scenarioId);
      if (scfg) {
        this.milestoneBanner = `${scfg.name}!`;
        this.milestoneBannerTimer = 2.4;
        this.milestoneConfettiTimer = 2.5;
        this.milestoneConfettiMax = 2.5;
        this.spawnConfettiBurst(this.player.x, Math.max(1.8, this.player.y + 1.5), WORLD.PLAYER_Z);
        sound.playMilestone();
        haptics.boost();
      }
    }

    // Auto-shift street biome lighting/weather/music with smooth sky cross-fade
    let nextBiome: BiomeId = 'gully';
    for (const b of BIOMES) {
      if (this.distance >= b.minDistance) {
        nextBiome = b.id;
      }
    }
    if (nextBiome !== this.biomeId) {
      this.prevBiomeId = this.biomeId;
      this.biomeId = nextBiome;
      this.biomeBlend = 0;
      sound.setMusicBiome(nextBiome);
      const cfg = BIOMES.find((b) => b.id === nextBiome);
      if (cfg && nextBiome !== 'gully') {
        if (this.milestoneBannerTimer <= 0.2) {
          this.milestoneBanner = `${cfg.name}!`;
          this.milestoneBannerTimer = 2.2;
        }
        this.milestoneConfettiTimer = Math.max(this.milestoneConfettiTimer, 2.4);
        this.milestoneConfettiMax = Math.max(this.milestoneConfettiMax, 2.4);
        memes.playBiome(nextBiome);
      }
    }

    // Check distance milestone achievements live as player runs
    if (Math.floor(this.distance) !== Math.floor(prevDist)) {
      this.checkLiveAchievements(true);
    }

    // Active power-up timers
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.doubleTimer > 0) this.doubleTimer = Math.max(0, this.doubleTimer - dt);
    if (this.player.invulnTimer > 0) this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    if (this.player.boostTimer > 0) this.player.boostTimer = Math.max(0, this.player.boostTimer - dt);
    if (this.coinFlash > 0) this.coinFlash = Math.max(0, this.coinFlash - dt * 4);

    // Special skill active timer, charging & expanding shockwave physics
    if (this.activeSkill !== null) {
      this.skillTimer -= dt;
      if (this.activeSkill === 'dash' && Math.random() < 0.72) {
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 0.55,
          y: Math.max(0.2, this.player.y + 0.4 + Math.random() * 1.15),
          z: WORLD.PLAYER_Z + 0.45,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 0.6 + Math.random() * 1.6,
          vz: 4.5 + Math.random() * 2.5,
          size: 0.16 + Math.random() * 0.14,
          color: Math.random() < 0.5 ? '#FB923C' : '#FDE047',
          life: 0,
          maxLife: 0.28 + Math.random() * 0.12,
          gravity: 1.5,
          shape: 'spark',
        });
      }
      if (this.activeSkill === 'shockwave') {
        const progress = Math.max(0, Math.min(1, 1 - this.skillTimer / WORLD.SKILL_SHOCKWAVE_DURATION));
        this.shockwaveZ = WORLD.PLAYER_Z + progress * WORLD.SKILL_SHOCKWAVE_RANGE;
        this.shockwaveAlpha = Math.max(0, 1 - progress * 0.85);
      }
      if (this.skillTimer <= 0) {
        this.activeSkill = null;
        this.skillTimer = 0;
        this.skillMaxTimer = 0;
        this.shockwaveAlpha = 0;
        this.shockwaveZ = -10;
        this.emitHud(true);
      }
    } else {
      this.chargeSkill(1.65 * dt);
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) {
        this.combo = 1;
      }
    }

    // Player horizontal lane switching
    const prevX = this.player.x;
    const lerpFactor = 1 - Math.exp(-WORLD.LANE_LERP_SPEED * dt);
    this.player.x += (this.player.targetLane - this.player.x) * lerpFactor;
    if (Math.abs(this.player.targetLane - this.player.x) < 0.002) {
      this.player.x = this.player.targetLane;
    }
    this.player.vx = (this.player.x - prevX) / Math.max(dt, 0.0001);
    const targetTilt = Math.max(-0.34, Math.min(0.34, this.player.vx * 0.042));
    this.player.tilt += (targetTilt - this.player.tilt) * Math.min(1, dt * 16);

    // Slide timer
    if (this.player.isSliding) {
      this.player.slideTimer -= dt;
      if (this.player.slideTimer <= 0) {
        this.player.isSliding = false;
        this.player.slideTimer = 0;
        this.player.squash = 0.16;
      }
    }

    // Player jump & vertical physics
    if (this.player.jumpBuffer > 0) {
      this.player.jumpBuffer = Math.max(0, this.player.jumpBuffer - dt);
    }
    if (this.player.isGrounded) {
      this.player.coyoteTime = 0.06;
    } else {
      this.player.coyoteTime = Math.max(0, this.player.coyoteTime - dt);
    }
    this.tryExecuteJump();

    if (!this.player.isGrounded) {
      this.player.vy -= WORLD.GRAVITY * dt;
      this.player.y += this.player.vy * dt;
      if (this.player.y <= 0) {
        this.player.y = 0;
        this.player.vy = 0;
        this.player.isGrounded = true;
        if (this.pendingSlideOnLand) {
          this.pendingSlideOnLand = false;
          this.startSlide();
        } else {
          this.player.squash = -0.32;
          sound.playLand();
          this.spawnJumpPuff(this.player.x);
        }
      }
    }

    this.player.squash += (0 - this.player.squash) * Math.min(1, dt * 13);

    const strideRate = 10.5 + (effectiveSpeed - WORLD.BASE_SPEED) * 0.25;
    this.player.runCycle += dt * (this.player.isGrounded && !this.player.isSliding ? strideRate : 4.2);

    if (this.player.isGrounded) {
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = this.player.isSliding
          ? 0.055
          : Math.max(0.08, 0.2 - (effectiveSpeed - WORLD.BASE_SPEED) * 0.0035);
        this.spawnRunDust(this.player.x, this.player.isSliding);
      }
    } else if (this.player.boostTimer > 0) {
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.04;
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 0.2,
          y: this.player.y + 0.4,
          z: WORLD.PLAYER_Z - 0.1,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.4,
          vz: -4,
          size: 0.2,
          color: Math.random() > 0.5 ? '#FB923C' : '#FDE047',
          life: 0,
          maxLife: 0.28,
          gravity: 1,
          shape: 'spark',
        });
      }
    }

    this.advanceScenery(dz);

    // Spawn guaranteed-solvable obstacle waves (wider & friendlier at low scores!)
    this.spawnDistanceRemaining -= dz;
    if (this.spawnDistanceRemaining <= 0) {
      this.spawnWave();
      const minGap = 26 - speedRatio * 7.5;
      const maxGap = 34 - speedRatio * 9.0;
      this.spawnDistanceRemaining = minGap + Math.random() * (maxGap - minGap);
    }

    // Update boost pads
    for (const pad of this.boostPads) {
      pad.z -= dz;
      if (
        !pad.triggered &&
        this.player.isGrounded &&
        Math.abs(pad.z - WORLD.PLAYER_Z) < pad.length * 0.55 &&
        Math.abs(this.player.x - pad.lane) < 0.58
      ) {
        pad.triggered = true;
        this.player.isSliding = false;
        this.player.slideTimer = 0;
        this.player.vy = WORLD.BOOST_JUMP_VELOCITY;
        this.player.isGrounded = false;
        this.player.y = 0.05;
        this.player.boostTimer = 1.25;
        this.player.squash = 0.45;
        this.addScore(60);
        this.shakeTime = 0.14;
        this.shakeIntensity = 5;
        sound.playBoost();
        haptics.boost();
        this.chargeSkill(4.5);
        memes.playBoost();
        this.spawnFloatingText(this.player.x, 2.7, WORLD.PLAYER_Z, 'BOOST! +60', '#FDE047', 1.05);
        this.spawnBoostBurst(this.player.x);
      }
    }
    this.boostPads = this.boostPads.filter((b) => b.z > WORLD.DESPAWN_Z - 2);

    // Update obstacles, moving vans, near-misses, and collisions
    for (const obs of this.obstacles) {
      if (obs.shattered) {
        obs.z -= dz;
        continue;
      }

      const prevZ = obs.z;
      obs.z -= dz + obs.speedOffset * dt * worldScale;

      // Shockwave sweeps all 3 lanes ahead and blasts obstacles into cyan/amber sparks
      if (
        this.activeSkill === 'shockwave' &&
        obs.z >= WORLD.PLAYER_Z - 1.0 &&
        obs.z <= this.shockwaveZ + 2.2
      ) {
        obs.shattered = true;
        this.addScore(35);
        const fxLane = obs.smoothX ?? obs.lane;
        this.spawnPowerUpBurst(fxLane, Math.max(0.8, obs.height * 0.55), obs.z, '#22D3EE');
        this.spawnPowerUpBurst(fxLane, Math.max(0.8, obs.height * 0.55), obs.z, '#FDE047');
        this.spawnFloatingText(fxLane, Math.max(1.8, obs.height + 0.4), obs.z, 'BLAST +35', '#67E8F9', 0.92);
        continue;
      }

      // Oncoming horn / animal cue so moving vehicles and wildlife feel alive and telegraph fairly
      if (
        (obs.kind === 'van_moving' || obs.kind === 'auto_moving') &&
        !obs.honked &&
        obs.z < 58 &&
        obs.z > 20
      ) {
        obs.honked = true;
        const meta = obs.variant ? ONCOMING_META[obs.variant] : null;
        if (meta) {
          sound.playOncomingSound(meta.soundKind);
        } else {
          sound.playAutoHorn();
        }
      }

      // Smooth lane weaving for moving light vehicles/animals AFTER turn indicator flashes
      if (
        obs.kind === 'auto_moving' &&
        obs.targetLane !== undefined &&
        obs.shiftStartZ !== undefined &&
        obs.z <= obs.shiftStartZ - 6
      ) {
        const curX = obs.smoothX ?? obs.lane;
        const shiftRate = 1 - Math.exp(-3.4 * dt * worldScale);
        const nextX = curX + (obs.targetLane - curX) * shiftRate;
        obs.smoothX = Math.abs(obs.targetLane - nextX) < 0.015 ? obs.targetLane : nextX;
        if (obs.smoothX === obs.targetLane) {
          obs.lane = obs.targetLane;
        }
      }

      const obsX = obs.smoothX ?? obs.lane;
      if (
        (obs.kind === 'van_moving' || obs.kind === 'auto_moving') &&
        obs.z > 8 &&
        obs.z < 75 &&
        Math.random() < 0.2
      ) {
        const isAnimal = obs.variant ? ONCOMING_META[obs.variant].category === 'animal' : false;
        this.particles.push({
          x: obsX + (Math.random() - 0.5) * (isAnimal ? 0.55 : 0.25),
          y: isAnimal ? 0.14 : 0.4,
          z: obs.z + obs.depth * (isAnimal ? 0.45 : 0.65),
          vx: (Math.random() - 0.5) * (isAnimal ? 0.7 : 0.4),
          vy: (isAnimal ? 0.45 : 0.8) + Math.random() * 0.5,
          vz: 1.0,
          size: isAnimal ? 0.24 : 0.2,
          color: isAnimal ? 'rgba(217, 179, 130, 0.52)' : 'rgba(203, 213, 225, 0.5)',
          life: 0,
          maxLife: isAnimal ? 0.42 : 0.35,
          gravity: isAnimal ? -0.25 : -0.6,
          shape: 'dust',
        });
      }

      if (this.checkObstacleCollision(obs)) {
        if (this.activeSkill === 'dash') {
          obs.shattered = true;
          this.addScore(40);
          this.shakeTime = Math.max(this.shakeTime, 0.12);
          this.shakeIntensity = Math.max(this.shakeIntensity, 6.5);
          haptics.tap();
          const fxLane = obs.smoothX ?? obs.lane;
          this.spawnPowerUpBurst(fxLane, Math.max(0.8, obs.height * 0.55), obs.z, '#FB923C');
          this.spawnPowerUpBurst(fxLane, Math.max(0.8, obs.height * 0.55), obs.z, '#FDE047');
          this.spawnFloatingText(fxLane, Math.max(1.9, obs.height + 0.5), obs.z, 'SMASH +40', '#FDE047', 0.96);
          continue;
        }
        if (this.player.invulnTimer > 0) {
          continue;
        }
        if (this.hasShield) {
          this.breakShield(obs);
          continue;
        }
        this.triggerGameOver(obs);
        return;
      }

      // Near-Miss / Clean Jump / Smooth Slide bonus!
      if (!obs.nearMissAwarded && prevZ > WORLD.PLAYER_Z - 0.1 && obs.z <= WORLD.PLAYER_Z - 0.1) {
        const laneDelta = Math.abs(this.player.x - obsX);
        if (obs.slideable && laneDelta < 0.58 && this.player.isSliding) {
          obs.nearMissAwarded = true;
          this.awardNearMiss('SMOOTH SLIDE!', obsX);
        } else if (obs.jumpable && laneDelta < 0.58 && this.player.y >= obs.height - 0.24) {
          obs.nearMissAwarded = true;
          this.awardNearMiss('CLEAN JUMP!', obsX);
        } else if (laneDelta >= 0.58 && laneDelta <= 1.24) {
          obs.nearMissAwarded = true;
          this.awardNearMiss('CLOSE CALL!', this.player.x);
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.z > WORLD.DESPAWN_Z && !o.shattered);

    // Update power-ups
    for (const pu of this.powerUps) {
      if (pu.collected) {
        pu.collectAnim += dt * 4.5;
        continue;
      }
      pu.z -= dz;
      const zDiff = Math.abs(pu.z - WORLD.PLAYER_Z);
      const laneDiff = Math.abs(pu.lane - this.player.x);
      const yDiff = Math.abs(pu.y - (this.player.y + (this.player.isSliding ? 0.55 : 1.0)));
      if (zDiff < 1.35 && laneDiff < 0.68 && yDiff < 1.7) {
        pu.collected = true;
        this.activatePowerUp(pu);
      }
    }
    this.powerUps = this.powerUps.filter((p) => p.z > WORLD.DESPAWN_Z && (!p.collected || p.collectAnim < 1));

    // Update coins (including Magnet pull!)
    for (const coin of this.coins) {
      if (coin.collected) {
        coin.collectAnim += dt * 4.5;
        continue;
      }
      coin.z -= dz;

      if (
        (this.magnetTimer > 0 || this.activeSkill === 'dash') &&
        coin.z < WORLD.PLAYER_Z + (this.magnetTimer > 0 ? 17 : 12) &&
        coin.z > WORLD.PLAYER_Z - 1.5
      ) {
        const pull = 1 - Math.exp(-13 * dt);
        coin.x += (this.player.x - coin.x) * pull;
        coin.y += (this.player.y + (this.player.isSliding ? 0.55 : 1.05) - coin.y) * pull;
        coin.z += (WORLD.PLAYER_Z - coin.z) * (pull * 0.45);
      }

      if (this.checkCoinPickup(coin)) {
        coin.collected = true;
        this.coinCount += 1;
        this.coinFlash = 1;
        this.addScore(15);
        sound.playCoin();
        haptics.coin();
        this.chargeSkill(2.0);
        this.spawnCoinBurst(coin.x, coin.y, coin.z);
        this.checkLiveAchievements(true);
        if (this.doubleTimer > 0 || this.activeSkill === 'slowmo') {
          this.spawnFloatingText(coin.x, coin.y + 0.5, coin.z, this.doubleTimer > 0 && this.activeSkill === 'slowmo' ? '+60' : '+30', '#4ADE80', 0.85);
        }
      }
    }
    this.coins = this.coins.filter((c) => c.z > WORLD.DESPAWN_Z && (!c.collected || c.collectAnim < 1));

    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateShake(dt);
    this.updateStartHint();

    if (this.time - this.lastHudEmit >= 0.065) {
      this.emitHud(false);
    }
  }

  private awardNearMiss(label: string, fxX: number): void {
    this.nearMissCount += 1;
    this.combo = Math.min(5, this.combo + 1);
    if (this.combo > this.runBestCombo) {
      this.runBestCombo = this.combo;
    }
    this.comboTimer = WORLD.COMBO_DURATION;
    const pts = 50 * this.combo;
    this.addScore(pts);
    sound.playNearMiss(this.combo);
    this.chargeSkill(5.0);
    this.checkLiveAchievements(true);
    const text = `${label} +${pts}`;
    if (this.combo >= 3) {
      memes.playCombo();
    }
    this.spawnFloatingText(
      fxX,
      Math.max(2.15, this.player.y + 1.9),
      WORLD.PLAYER_Z,
      text,
      this.combo >= 3 ? '#FDE047' : '#38BDF8',
      this.combo >= 3 ? 1.12 : 0.98
    );
  }

  private activatePowerUp(pu: PowerUp): void {
    sound.playPowerUp();
    this.addScore(40);
    if (pu.type === 'magnet') {
      this.magnetTimer = WORLD.MAGNET_DURATION;
      this.spawnFloatingText(this.player.x, 2.75, WORLD.PLAYER_Z, 'MAGNET!', '#FB7185', 1.15);
      this.spawnPowerUpBurst(pu.lane, pu.y, pu.z, '#FB7185');
    } else if (pu.type === 'double') {
      this.doubleTimer = WORLD.DOUBLE_DURATION;
      this.spawnFloatingText(this.player.x, 2.75, WORLD.PLAYER_Z, '2× SCORE!', '#4ADE80', 1.15);
      this.spawnPowerUpBurst(pu.lane, pu.y, pu.z, '#4ADE80');
    } else {
      this.hasShield = true;
      this.spawnFloatingText(this.player.x, 2.75, WORLD.PLAYER_Z, 'SHIELD ON!', '#38BDF8', 1.15);
      this.spawnPowerUpBurst(pu.lane, pu.y, pu.z, '#38BDF8');
    }
    this.emitHud(true);
  }

  private breakShield(obs: Obstacle): void {
    this.hasShield = false;
    this.player.invulnTimer = 1.15;
    obs.shattered = true;
    this.hitStopTimer = 0.06;
    this.shakeTime = 0.28;
    this.shakeIntensity = 12;
    sound.playShieldBreak();
    haptics.shieldBreak();
    memes.playShieldSave();
    this.spawnFloatingText(this.player.x, 2.7, WORLD.PLAYER_Z, 'SAVED!', '#38BDF8', 1.12);
    const fxLane = obs.smoothX ?? obs.lane;
    this.spawnPowerUpBurst(fxLane, Math.max(1.0, obs.height * 0.55), obs.z, '#38BDF8');
    this.spawnPowerUpBurst(fxLane, Math.max(1.0, obs.height * 0.55), obs.z, '#F8FAFC');
    this.emitHud(true);
  }

  private advanceScenery(dz: number): void {
    let farthestZ = 0;
    for (const prop of this.scenery) {
      prop.z -= dz;
      if (prop.z > farthestZ) farthestZ = prop.z;
    }
    this.scenery = this.scenery.filter((p) => {
      const hasDepth =
        p.kind === 'building' ||
        p.kind === 'hut' ||
        p.kind === 'hill_house' ||
        p.kind === 'pavilion' ||
        p.kind === 'fence';
      return p.z + (hasDepth ? p.depth : 2.0) > -2.5;
    });
    while (farthestZ < WORLD.SPAWN_Z + 8) {
      farthestZ += 11;
      this.spawnSceneryPair(farthestZ);
    }
  }

  private spawnWave(): void {
    this.waveCount += 1;
    const difficulty = Math.min(1, this.score / 2200);
    const lanes: Lane[] = [-1, 0, 1];
    const shuffled = [...lanes].sort(() => Math.random() - 0.5);

    const patternRoll = Math.random();
    let freeLane: Lane = shuffled[0];

    // Gentle onboarding waves: Wave 1 = low jump hurdle, Wave 2 = overhead slide sign!
    if (this.waveCount === 1) {
      const lane = 0 as Lane;
      this.pushObstacle(lane, WORLD.SPAWN_Z, 'barrier_low');
      this.spawnCoinArcOver(lane, WORLD.SPAWN_Z);
      return;
    }
    if (this.waveCount === 2) {
      const lane = 0 as Lane;
      this.pushObstacle(lane, WORLD.SPAWN_Z, 'sign_high');
      this.spawnCoinLine(lane, WORLD.SPAWN_Z - 3.6, 4, 2.4, 0.42);
      return;
    }

    if (patternRoll < 0.24) {
      // Single low jumpable barrier with coin arc
      const lane = shuffled[0];
      freeLane = shuffled[1];
      const kind: ObstacleKind = Math.random() > 0.45 ? 'barrier_low' : 'drum_low';
      this.pushObstacle(lane, WORLD.SPAWN_Z, kind);
      this.spawnCoinArcOver(lane, WORLD.SPAWN_Z);
      if (difficulty > 0.28 && Math.random() < 0.55) {
        this.pushObstacle(shuffled[2], WORLD.SPAWN_Z + (Math.random() * 2 - 1), 'crate_tall');
      }
    } else if (patternRoll < 0.48) {
      // Overhead slideable barrier with low hugging coin line underneath!
      const lane = shuffled[0];
      freeLane = shuffled[1];
      const highKind: ObstacleKind = Math.random() > 0.48 ? 'sign_high' : 'awning_high';
      this.pushObstacle(lane, WORLD.SPAWN_Z, highKind);
      this.spawnCoinLine(lane, WORLD.SPAWN_Z - 3.6, 4, 2.4, 0.42);
      if (difficulty > 0.2 && Math.random() < 0.6) {
        this.pushObstacle(shuffled[2], WORLD.SPAWN_Z + (Math.random() * 2 - 1), 'crate_tall');
      }
    } else if (patternRoll < 0.68) {
      // Two blocked lanes: guaranteed 1 open lane (with coins) or 1 jump/slide lane
      const openLane = shuffled[0];
      freeLane = openLane;
      const laneB = shuffled[1];
      const laneC = shuffled[2];

      const tallRoll = Math.random();
      const kindB: ObstacleKind =
        tallRoll < 0.28
          ? 'auto_rickshaw'
          : tallRoll < 0.52
            ? 'chai_stall'
            : tallRoll < 0.78
              ? 'crate_tall'
              : 'cart_tall';
      const rollC = Math.random();
      const kindC: ObstacleKind =
        rollC < 0.35
          ? 'barrier_low'
          : rollC < 0.65
            ? 'sign_high'
            : 'crate_tall';

      this.pushObstacle(laneB, WORLD.SPAWN_Z, kindB);
      if (difficulty > 0.12) {
        this.pushObstacle(laneC, WORLD.SPAWN_Z, kindC);
      }
      this.spawnCoinLine(openLane, WORLD.SPAWN_Z - 3.5, 4, 2.3, 0.72);
    } else if (patternRoll < 0.9 && this.score > 65) {
      // Rush Hour chase event (starting 240m+) or varied oncoming vehicle / animal
      if (this.distance >= 240 && this.waveCount - this.lastRushHourWave >= 5) {
        this.lastRushHourWave = this.waveCount;
        const escapeLane = shuffled[0];
        freeLane = escapeLane;
        const laneAuto = shuffled[1];
        const laneVan = shuffled[2];
        // Staggered oncoming vehicles/animals leaving 1 guaranteed safe escape lane full of coins!
        this.pushObstacle(laneAuto, WORLD.SPAWN_Z + 10, 'auto_moving');
        this.pushObstacle(laneVan, WORLD.SPAWN_Z + 22, 'van_moving');
        this.spawnCoinLine(escapeLane, WORLD.SPAWN_Z - 2, 5, 2.6, 0.72);
        const s = this.spawnScenarioId;
        this.milestoneBanner =
          s === 'jungle'
            ? 'STAMPEDE!'
            : s === 'village' || s === 'hillside'
              ? 'WATCH AHEAD!'
              : 'RUSH HOUR!';
        this.milestoneBannerTimer = 1.65;
      } else if (Math.random() < 0.54) {
        // Oncoming nimble vehicle or animal (may signal & weave into an adjacent lane)
        const autoLane = shuffled[0];
        const shouldWeave = Math.random() < 0.55;
        let shiftTo: Lane | undefined;
        if (shouldWeave) {
          const possibleTargets: Lane[] = [];
          if (autoLane > -1) possibleTargets.push((autoLane - 1) as Lane);
          if (autoLane < 1) possibleTargets.push((autoLane + 1) as Lane);
          shiftTo = possibleTargets[Math.floor(Math.random() * possibleTargets.length)];
          freeLane = lanes.find((l) => l !== autoLane && l !== shiftTo) ?? (autoLane === 0 ? 1 : (-autoLane as Lane));
        } else {
          freeLane = shuffled[1];
        }
        this.pushObstacle(autoLane, WORLD.SPAWN_Z + 12, 'auto_moving', shiftTo, shiftTo !== undefined ? 60 : undefined);
        this.spawnCoinLine(freeLane, WORLD.SPAWN_Z - 3, 4, 2.4, 0.72);
      } else {
        // Heavy oncoming vehicle or large animal
        const vanLane = shuffled[0];
        freeLane = shuffled[1];
        this.pushObstacle(vanLane, WORLD.SPAWN_Z + 12, 'van_moving');
        this.spawnCoinLine(freeLane, WORLD.SPAWN_Z - 3, 4, 2.4, 0.72);
        if (difficulty > 0.2 && Math.random() < 0.62) {
          const extraKind: ObstacleKind = Math.random() > 0.5 ? 'sign_high' : 'barrier_low';
          this.pushObstacle(shuffled[2], WORLD.SPAWN_Z + 1, extraKind);
        }
      }
    } else {
      // Staggered slalom or wide slide/jump challenge
      if (difficulty > 0.48 && Math.random() < 0.35) {
        // All 3 lanes have overhead signs -> guaranteed fun slide across any lane!
        for (const l of lanes) {
          this.pushObstacle(l, WORLD.SPAWN_Z, l === 0 ? 'sign_high' : 'awning_high');
        }
        this.spawnCoinLine(shuffled[0], WORLD.SPAWN_Z - 3.4, 4, 2.2, 0.42);
        freeLane = shuffled[0];
      } else {
        this.pushObstacle(shuffled[0], WORLD.SPAWN_Z, 'crate_tall');
        this.pushObstacle(
          shuffled[1],
          WORLD.SPAWN_Z + 9.5,
          Math.random() > 0.5 ? 'sign_high' : 'barrier_low'
        );
        this.spawnCoinLine(shuffled[2], WORLD.SPAWN_Z, 3, 2.5, 0.72);
        freeLane = shuffled[2];
      }
    }

    // Power-ups & Boost Jump Pads
    if (this.waveCount - this.lastPowerUpWave >= 4 && Math.random() < 0.56) {
      this.lastPowerUpWave = this.waveCount;
      const pool: PowerUpType[] = [];
      if (this.magnetTimer <= 0) pool.push('magnet');
      if (this.doubleTimer <= 0) pool.push('double');
      if (!this.hasShield) pool.push('shield');
      const pick = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : 'double';

      this.powerUps.push({
        id: this.nextId++,
        lane: freeLane,
        z: WORLD.SPAWN_Z - 7.5,
        y: 1.05,
        type: pick,
        collected: false,
        collectAnim: 0,
      });
    } else if (this.waveCount - this.lastBoostWave >= 5 && this.score > 120 && Math.random() < 0.48) {
      this.lastBoostWave = this.waveCount;
      this.boostPads.push({
        id: this.nextId++,
        lane: freeLane,
        z: WORLD.SPAWN_Z - 7.2,
        length: 3.4,
        triggered: false,
      });
    }
  }

  private pushObstacle(
    lane: Lane,
    z: number,
    kind: ObstacleKind,
    targetLane?: Lane,
    shiftStartZ?: number
  ): void {
    let jumpable = false;
    let slideable = false;
    let clearanceBottom = 0;
    let height = 1.18;
    let width = 0.78;
    let depth = 1.05;
    let accent = '#DC2626';
    let speedOffset = 0;

    switch (kind) {
      case 'barrier_low':
        jumpable = true;
        height = 1.18;
        width = 0.84;
        depth = 0.85;
        accent = '#DC2626';
        break;
      case 'drum_low':
        jumpable = true;
        height = 1.12;
        width = 0.82;
        depth = 1.05;
        accent = '#EAB308';
        break;
      case 'crate_tall':
        height = 3.1;
        width = 0.84;
        depth = 1.7;
        accent = '#7C5A43';
        break;
      case 'cart_tall':
        height = 3.35;
        width = 0.86;
        depth = 2.0;
        accent = '#0F766E';
        break;
      case 'auto_rickshaw':
        height = 2.95;
        width = 0.84;
        depth = 2.3;
        accent = '#15803D';
        break;
      case 'chai_stall':
        height = 3.2;
        width = 0.88;
        depth = 1.9;
        accent = '#F97316';
        break;
      case 'auto_moving':
        height = 2.95;
        width = 0.84;
        depth = 2.3;
        accent = '#15803D';
        speedOffset = 7.2;
        break;
      case 'van_moving':
        height = 3.1;
        width = 0.84;
        depth = 3.0;
        accent = '#BE123C';
        speedOffset = 8.0;
        break;
      case 'sign_high':
        slideable = true;
        clearanceBottom = 1.5;
        height = 3.25;
        width = 0.9;
        depth = 0.8;
        accent = '#FACC15';
        break;
      case 'awning_high':
        slideable = true;
        clearanceBottom = 1.48;
        height = 3.4;
        width = 0.9;
        depth = 1.15;
        accent = '#DC2626';
        break;
    }

    let variant: OncomingVariant | undefined;
    if (kind === 'auto_moving' || kind === 'van_moving') {
      const poolGroup = ONCOMING_BY_SCENARIO[this.spawnScenarioId];
      const basePool = kind === 'auto_moving' ? poolGroup.light : poolGroup.heavy;
      // Avoid spawning a jumpable low animal when it's going to weave lanes so telegraph stays crystal clear
      const filteredPool =
        targetLane !== undefined
          ? basePool.filter((v) => !ONCOMING_META[v].jumpable)
          : basePool;
      const pool = filteredPool.length > 0 ? filteredPool : basePool;
      const prev = kind === 'auto_moving' ? this.lastLightVariant : this.lastHeavyVariant;
      const fresh = pool.filter((v) => v !== prev);
      const pickList = fresh.length > 0 ? fresh : pool;
      variant = pickList[Math.floor(Math.random() * pickList.length)];
      if (kind === 'auto_moving') {
        this.lastLightVariant = variant;
      } else {
        this.lastHeavyVariant = variant;
      }
      const meta = ONCOMING_META[variant];
      if (meta.height !== undefined) height = meta.height;
      if (meta.width !== undefined) width = meta.width;
      if (meta.depth !== undefined) depth = meta.depth;
      if (meta.speedOffset !== undefined) speedOffset = meta.speedOffset;
      if (meta.jumpable && targetLane === undefined) {
        jumpable = true;
      }
    }

    this.obstacles.push({
      id: this.nextId++,
      lane,
      z,
      kind,
      jumpable,
      slideable,
      clearanceBottom,
      height,
      width,
      depth,
      accent,
      speedOffset,
      nearMissAwarded: false,
      shattered: false,
      smoothX: lane,
      targetLane,
      shiftStartZ,
      honked: false,
      scenario: this.spawnScenarioId,
      variant,
    });
  }

  private spawnCoinArcOver(lane: Lane, centerZ: number): void {
    const offsets = [-4.2, -2.1, 0, 2.1, 4.2];
    const heights = [1.28, 2.18, 2.68, 2.18, 1.28];
    offsets.forEach((dz, i) => {
      this.coins.push({
        id: this.nextId++,
        lane,
        x: lane,
        z: centerZ + dz,
        y: heights[i],
        collected: false,
        collectAnim: 0,
      });
    });
  }

  private spawnCoinLine(lane: Lane, startZ: number, count: number, spacing: number, height: number): void {
    for (let i = 0; i < count; i++) {
      this.coins.push({
        id: this.nextId++,
        lane,
        x: lane,
        z: startZ + i * spacing,
        y: height,
        collected: false,
        collectAnim: 0,
      });
    }
  }

  private checkObstacleCollision(obs: Obstacle): boolean {
    const playerZ = WORLD.PLAYER_Z;
    const obsFront = obs.z - obs.depth * 0.42;
    const obsBack = obs.z + obs.depth * 0.42;
    if (obsBack < playerZ - 0.36 || obsFront > playerZ + 0.36) {
      return false;
    }

    const obsX = obs.smoothX ?? obs.lane;
    const laneDelta = Math.abs(this.player.x - obsX);
    if (laneDelta > 0.56) {
      return false;
    }

    const playerBottom = this.player.y;
    const playerTop = this.player.y + (this.player.isSliding ? 0.98 : 2.1);

    if (obs.slideable) {
      // Overhead beam: safe ONLY if top of player fits cleanly below bottom clearance!
      if (playerTop <= obs.clearanceBottom + 0.14) {
        return false;
      }
      return playerBottom < obs.height;
    }

    const clearance = obs.jumpable ? obs.height - 0.24 : obs.height;
    if (playerBottom >= clearance) {
      return false;
    }

    return true;
  }

  private checkCoinPickup(coin: Coin): boolean {
    const zDiff = Math.abs(coin.z - WORLD.PLAYER_Z);
    if (zDiff > 1.35) return false;
    const laneDiff = Math.abs(coin.x - this.player.x);
    if (laneDiff > 0.68) return false;
    const playerCenterY = this.player.y + (this.player.isSliding ? 0.52 : 1.0);
    const yDiff = Math.abs(coin.y - playerCenterY);
    return yDiff < 1.65;
  }

  private triggerGameOver(obs: Obstacle): void {
    this.state = 'GAME_OVER';
    this.player.crashReason = obs.kind;
    this.player.crashVariant = obs.variant ?? null;
    this.player.crashTimer = 0;
    this.player.isSliding = false;
    this.player.vy = 7.5;
    this.hitStopTimer = 0.08;
    this.shakeTime = 0.42;
    this.shakeIntensity = 18;
    sound.stopMusic();
    sound.stopAmbience();
    sound.playCrash();
    haptics.crash();
    const crashLine = memes.playCrash(obs.kind);
    this.crashMeme = crashLine.text;

    const colors = ['#F97316', '#FDE047', '#FFFFFF', '#EF4444'];
    for (let i = 0; i < 28; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 8;
      this.particles.push({
        x: this.player.x,
        y: Math.max(0.6, this.player.y + 1.1),
        z: WORLD.PLAYER_Z,
        vx: Math.cos(angle) * spd * 0.45,
        vy: 3 + Math.random() * 8,
        vz: Math.sin(angle) * spd * 0.5,
        size: 0.14 + Math.random() * 0.2,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        gravity: 22,
        shape: i % 2 === 0 ? 'spark' : 'circle',
      });
    }

    // Commit only uncommitted deltas so a one-time coin revive never double-counts coins or stats
    const deltaCoins = Math.max(0, this.coinCount - this.committedCoins);
    const roundedDist = Math.floor(this.distance);
    const deltaDist = Math.max(0, roundedDist - this.committedDist);
    const deltaNearMisses = Math.max(0, this.nearMissCount - this.committedNearMisses);
    const deltaJumps = Math.max(0, this.runJumps - this.committedJumps);
    const deltaSlides = Math.max(0, this.runSlides - this.committedSlides);

    this.committedCoins = this.coinCount;
    this.committedDist = roundedDist;
    this.committedNearMisses = this.nearMissCount;
    this.committedJumps = this.runJumps;
    this.committedSlides = this.runSlides;

    this.totalCoins += deltaCoins;
    this.saveNumber(WORLD.STORAGE_TOTAL_COINS_KEY, this.totalCoins);

    if (roundedDist > this.bestDistance) {
      this.bestDistance = roundedDist;
      this.saveNumber(WORLD.STORAGE_BEST_DIST_KEY, this.bestDistance);
    }

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      this.saveNumber(WORLD.STORAGE_BEST_KEY, this.bestScore);
    }

    const isFirstCommit = !this.runCommitted;
    this.runCommitted = true;

    // Commit run stats to persistent achievements ledger and unlock run-end badges
    this.achievementsData.lifetimeDistance += deltaDist;
    this.achievementsData.bestRunDistance = Math.max(this.achievementsData.bestRunDistance, roundedDist);
    this.achievementsData.lifetimeCoinsEarned += deltaCoins;
    this.achievementsData.lifetimeNearMisses += deltaNearMisses;
    this.achievementsData.bestRunNearMisses = Math.max(
      this.achievementsData.bestRunNearMisses,
      this.nearMissCount
    );
    this.achievementsData.bestCombo = Math.max(this.achievementsData.bestCombo, this.runBestCombo);
    if (isFirstCommit) {
      this.achievementsData.totalRuns += 1;
    }
    saveAchievementsData(this.achievementsData);
    const runEndBadges = evaluateUnlocks(this.achievementsData, this.achievementsData);
    if (runEndBadges.length > 0) {
      this.runBadgesUnlocked += runEndBadges.length;
      this.enqueueBadgeToasts(runEndBadges, false);
    }

    // Commit run stats to daily rotating missions ledger
    this.missionsData.stats.totalDistance += deltaDist;
    this.missionsData.stats.bestRunDistance = Math.max(this.missionsData.stats.bestRunDistance, roundedDist);
    this.missionsData.stats.coins += deltaCoins;
    this.missionsData.stats.nearMisses += deltaNearMisses;
    this.missionsData.stats.jumps += deltaJumps;
    this.missionsData.stats.slides += deltaSlides;
    this.missionsData.stats.bestCombo = Math.max(this.missionsData.stats.bestCombo, this.runBestCombo);
    if (isFirstCommit) {
      this.missionsData.stats.runs += 1;
    }
    saveMissionsData(this.missionsData);
    const runEndMissions = evaluateMissions(this.missionsData, this.missionsData.stats);
    if (runEndMissions.length > 0) {
      this.runMissionsCompleted += runEndMissions.length;
      for (const m of runEndMissions) {
        this.achievementToastQueue.push({
          id: m.id,
          title: `Mission: ${m.title}`,
          tier: 'gold',
          rewardCoins: m.rewardCoins,
          nonce: this.toastNonce++,
        });
      }
      if (!this.achievementToast) {
        this.advanceToastQueue();
      }
    }

    const overLine = memes.scheduleGameOver(this.isNewBest);
    this.gameOverMeme = overLine.text;

    this.emitHud(true);
  }

  public reviveRun(): boolean {
    if (this.state !== 'GAME_OVER' || this.revivedThisRun) return false;
    if (this.totalCoins < WORLD.REVIVE_COST) return false;

    this.totalCoins -= WORLD.REVIVE_COST;
    this.saveNumber(WORLD.STORAGE_TOTAL_COINS_KEY, this.totalCoins);
    this.revivedThisRun = true;

    // Clear nearby obstacles so the player lands in a completely safe lane stretch
    this.obstacles = this.obstacles.filter(
      (obs) => obs.z < WORLD.PLAYER_Z - 2 || obs.z > WORLD.PLAYER_Z + 30
    );

    this.state = 'PLAYING';
    this.player.y = 0;
    this.player.vy = 0;
    this.player.isGrounded = true;
    this.player.isSliding = false;
    this.player.slideTimer = 0;
    this.player.invulnTimer = 2.8;
    this.player.boostTimer = 0.85;
    this.player.crashReason = null;
    this.player.crashVariant = null;
    this.player.crashTimer = 0;
    this.player.squash = -0.25;
    this.hitStopTimer = 0;
    this.shakeTime = 0.16;
    this.shakeIntensity = 6;

    this.crashMeme = null;
    this.gameOverMeme = null;
    this.memeCaption = null;
    this.memeCaptionTimer = 0;
    memes.cancel();

    this.spawnFloatingText(this.player.x, 2.85, WORLD.PLAYER_Z, 'SECOND CHANCE!', '#4ADE80', 1.2);
    this.spawnPowerUpBurst(this.player.x, 1.3, WORLD.PLAYER_Z, '#4ADE80');
    this.spawnPowerUpBurst(this.player.x, 1.3, WORLD.PLAYER_Z, '#FDE047');

    sound.unlock();
    sound.playRevive();
    haptics.shieldBreak();
    sound.startMusic();
    sound.startAmbience(this.scenarioId);
    this.emitHud(true);
    return true;
  }

  private spawnRunDust(x: number, sliding = false): void {
    this.particles.push({
      x: x + (Math.random() * (sliding ? 0.34 : 0.16) - (sliding ? 0.17 : 0.08)),
      y: 0.08,
      z: WORLD.PLAYER_Z - 0.15,
      vx: (Math.random() - 0.5) * (sliding ? 1.4 : 0.6),
      vy: sliding ? 0.9 + Math.random() * 0.8 : 0.7 + Math.random() * 0.7,
      vz: sliding ? -2.8 : -1.8,
      size: sliding ? 0.28 + Math.random() * 0.14 : 0.22 + Math.random() * 0.14,
      color: sliding ? 'rgba(254, 240, 138, 0.78)' : 'rgba(226, 232, 240, 0.75)',
      life: 0,
      maxLife: 0.34,
      gravity: 0.8,
      shape: 'dust',
    });
  }

  private spawnLaneDust(x: number, dir: number): void {
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.15,
        y: 0.12,
        z: WORLD.PLAYER_Z,
        vx: dir * (1.2 + Math.random() * 1.4),
        vy: 0.9 + Math.random() * 1.2,
        vz: -1.2,
        size: 0.24 + Math.random() * 0.14,
        color: 'rgba(241, 245, 249, 0.85)',
        life: 0,
        maxLife: 0.3,
        gravity: 2,
        shape: 'dust',
      });
    }
  }

  private spawnJumpPuff(x: number): void {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.particles.push({
        x,
        y: 0.08,
        z: WORLD.PLAYER_Z,
        vx: Math.cos(a) * 1.15,
        vy: 0.8 + Math.random() * 0.9,
        vz: Math.sin(a) * 1.1,
        size: 0.24 + Math.random() * 0.12,
        color: 'rgba(248, 250, 252, 0.8)',
        life: 0,
        maxLife: 0.32,
        gravity: 2.5,
        shape: 'dust',
      });
    }
  }

  private spawnBoostBurst(x: number): void {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.particles.push({
        x,
        y: 0.2,
        z: WORLD.PLAYER_Z,
        vx: Math.cos(a) * 1.8,
        vy: 2.5 + Math.random() * 4.0,
        vz: Math.sin(a) * 1.8,
        size: 0.18 + Math.random() * 0.12,
        color: i % 2 === 0 ? '#FDE047' : '#F97316',
        life: 0,
        maxLife: 0.45,
        gravity: 10,
        shape: 'spark',
      });
    }
  }

  private spawnCoinBurst(x: number, y: number, z: number): void {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * 1.4,
        vy: Math.sin(a) * 2.2 + 2.0,
        vz: -0.5,
        size: 0.14 + Math.random() * 0.08,
        color: i % 2 === 0 ? '#FDE047' : '#FFFFFF',
        life: 0,
        maxLife: 0.36,
        gravity: 6,
        shape: 'spark',
      });
    }
  }

  private spawnPowerUpBurst(x: number, y: number, z: number, color: string): void {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * 2.1,
        vy: Math.sin(a) * 2.8 + 1.8,
        vz: (Math.random() - 0.5) * 2,
        size: 0.16 + Math.random() * 0.12,
        color: i % 3 === 0 ? '#FFFFFF' : color,
        life: 0,
        maxLife: 0.5,
        gravity: 8,
        shape: 'spark',
      });
    }
  }

  private spawnConfettiBurst(x: number, y: number, z: number): void {
    const colors = ['#FDE047', '#F97316', '#38BDF8', '#4ADE80', '#FB7185'];
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.4;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * spd * 0.65,
        vy: 3.5 + Math.random() * 4.5,
        vz: Math.sin(a) * spd * 0.4,
        size: 0.18 + Math.random() * 0.1,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 0.95,
        gravity: 11,
        shape: 'spark',
      });
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.life += dt;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
  }

  private updateFloatingTexts(dt: number): void {
    for (const ft of this.floatingTexts) {
      ft.life += dt;
      ft.y += dt * 1.45;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life < ft.maxLife);
  }

  private updateShake(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }
  }

  private emitHud(force: boolean): void {
    if (!force && this.time - this.lastHudEmit < 0.065) return;
    this.lastHudEmit = this.time;
    const speedPct = Math.round(
      ((this.speed - WORLD.BASE_SPEED) / (WORLD.MAX_SPEED - WORLD.BASE_SPEED)) * 100
    );
    this.onHudUpdate({
      state: this.state,
      score: this.score,
      distance: Math.floor(this.distance),
      coins: this.coinCount,
      bestScore: this.bestScore,
      bestDistance: this.bestDistance,
      totalCoins: this.totalCoins,
      canRevive: !this.revivedThisRun && this.totalCoins >= WORLD.REVIVE_COST,
      revivedThisRun: this.revivedThisRun,
      reviveCost: WORLD.REVIVE_COST,
      isNewBest: this.isNewBest,
      speedPct: Math.max(0, Math.min(100, speedPct)),
      crashReason: this.player.crashReason,
      crashVariant: this.player.crashVariant,
      combo: this.combo,
      comboProgress: this.comboTimer / WORLD.COMBO_DURATION,
      nearMissCount: this.nearMissCount,
      powerUps: {
        magnetTime: this.magnetTimer,
        magnetMax: WORLD.MAGNET_DURATION,
        doubleTime: this.doubleTimer,
        doubleMax: WORLD.DOUBLE_DURATION,
        hasShield: this.hasShield,
      },
      skills: {
        charge: Math.round(this.skillCharge),
        ready: this.skillUsesLeft > 0 && this.skillCharge >= 100 && this.activeSkill === null,
        activeSkill: this.activeSkill,
        activeTime: Math.max(0, this.skillTimer),
        activeMax: this.skillMaxTimer,
        selectedSkill: this.selectedSkill,
        usesLeft: this.skillUsesLeft,
        maxUses: WORLD.SKILL_MAX_USES_PER_RUN,
      },
      timeMode: this.timeMode,
      biomeId: this.biomeId,
      scenarioId: this.scenarioId,
      outfitId: this.outfitId,
      accessoryId: this.accessoryId,
      milestoneBanner: this.milestoneBanner,
      startHint: this.startHint,
      crashMeme: this.crashMeme,
      gameOverMeme: this.gameOverMeme,
      memeCaption: this.memeCaption,
      memesEnabled: memes.isEnabled(),
      streak: computeStreakSnapshot(this.streakData),
      achievements: computeAchievementSnapshot(
        this.achievementsData,
        this.getLiveAchievementStats()
      ),
      achievementToast: this.achievementToast,
      runBadgesUnlocked: this.runBadgesUnlocked,
      missions: computeMissionsSnapshot(this.missionsData, this.getLiveMissionStats()),
      runMissionsCompleted: this.runMissionsCompleted,
    });
  }

  private updateStartHint(): void {
    if (this.waveCount > 5 || (this.hintJumpDone && this.hintSlideDone && this.hintDodgeDone)) {
      this.startHint = null;
      return;
    }

    // Check closest approaching obstacle inside the readable hint window
    let nearestObs: Obstacle | null = null;
    for (const obs of this.obstacles) {
      if (obs.shattered || obs.z <= WORLD.PLAYER_Z + 0.8 || obs.z > 68) continue;
      if (!nearestObs || obs.z < nearestObs.z) {
        nearestObs = obs;
      }
    }

    if (nearestObs) {
      if (nearestObs.jumpable && !this.hintJumpDone) {
        this.startHint = { kind: 'jump', title: 'Jump', action: 'Clear low barriers' };
        return;
      }
      if (nearestObs.slideable && !this.hintSlideDone) {
        this.startHint = { kind: 'slide', title: 'Slide', action: 'Duck under overhead signs' };
        return;
      }
      if (!nearestObs.jumpable && !nearestObs.slideable && !this.hintDodgeDone) {
        this.startHint = { kind: 'dodge', title: 'Dodge', action: 'Switch lanes around tall obstacles' };
        return;
      }
    }

    // Brief opening welcome tip before the first obstacle comes into view
    if (this.runElapsed < 2.2 && !this.hintJumpDone) {
      this.startHint = { kind: 'lane', title: 'Get Ready', action: 'Dodge · Jump · Slide to survive' };
      return;
    }

    this.startHint = null;
  }
}
