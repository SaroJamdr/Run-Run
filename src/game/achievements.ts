import {
  AchievementCategory,
  AchievementSnapshot,
  AchievementTier,
  WORLD,
} from './types';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  tier: AchievementTier;
  target: number;
  rewardCoins: number;
  unit?: string;
}

export interface StoredAchievementsData {
  lifetimeDistance: number;
  bestRunDistance: number;
  lifetimeCoinsEarned: number;
  lifetimeNearMisses: number;
  bestRunNearMisses: number;
  bestCombo: number;
  totalRuns: number;
  unlockedAt: Record<string, number>; // badgeId -> timestamp ms
  claimedIds: string[];
}

export interface AchievementProgressInput {
  lifetimeDistance: number;
  bestRunDistance: number;
  lifetimeCoinsEarned: number;
  lifetimeNearMisses: number;
  bestRunNearMisses: number;
  bestCombo: number;
  totalRuns: number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  // Distance covered
  {
    id: 'dist_100',
    title: 'First Stride',
    description: 'Cover 250m in a single run',
    category: 'distance',
    tier: 'bronze',
    target: 250,
    rewardCoins: 40,
    unit: 'm',
  },
  {
    id: 'dist_500',
    title: 'Street Sprinter',
    description: 'Cover 750m in a single run',
    category: 'distance',
    tier: 'bronze',
    target: 750,
    rewardCoins: 100,
    unit: 'm',
  },
  {
    id: 'dist_1000',
    title: 'Road Warrior',
    description: 'Reach 1,500m (1.5km) in one run',
    category: 'distance',
    tier: 'silver',
    target: 1500,
    rewardCoins: 200,
    unit: 'm',
  },
  {
    id: 'dist_2000',
    title: 'City Runner',
    description: 'Reach 3,000m (3km) in one run',
    category: 'distance',
    tier: 'gold',
    target: 3000,
    rewardCoins: 350,
    unit: 'm',
  },
  {
    id: 'dist_total_5000',
    title: 'Gully Legend',
    description: 'Run 10,000m total across all runs',
    category: 'distance',
    tier: 'diamond',
    target: 10000,
    rewardCoins: 550,
    unit: 'm',
  },

  // Near misses / close calls
  {
    id: 'nm_total_5',
    title: 'Close Shave',
    description: 'Score 12 total close calls',
    category: 'near_miss',
    tier: 'bronze',
    target: 12,
    rewardCoins: 55,
  },
  {
    id: 'nm_run_10',
    title: 'Reflex Pro',
    description: 'Get 18 close calls in a single run',
    category: 'near_miss',
    tier: 'silver',
    target: 18,
    rewardCoins: 140,
  },
  {
    id: 'nm_total_25',
    title: 'Untouchable',
    description: 'Score 50 total close calls',
    category: 'near_miss',
    tier: 'gold',
    target: 50,
    rewardCoins: 225,
  },
  {
    id: 'nm_total_75',
    title: 'Daredevil',
    description: 'Score 150 total close calls',
    category: 'near_miss',
    tier: 'diamond',
    target: 150,
    rewardCoins: 450,
  },

  // Total coins collected (lifetime)
  {
    id: 'coins_100',
    title: 'Pocket Change',
    description: 'Collect 250 coins in total',
    category: 'coins',
    tier: 'bronze',
    target: 250,
    rewardCoins: 55,
  },
  {
    id: 'coins_500',
    title: 'Coin Magnet',
    description: 'Collect 1,000 coins in total',
    category: 'coins',
    tier: 'silver',
    target: 1000,
    rewardCoins: 175,
  },
  {
    id: 'coins_1500',
    title: 'Gully Rich',
    description: 'Collect 3,000 coins in total',
    category: 'coins',
    tier: 'gold',
    target: 3000,
    rewardCoins: 400,
  },

  // Mastery & streaks
  {
    id: 'combo_5',
    title: 'Combo King',
    description: 'Hit a 5× combo multiplier',
    category: 'mastery',
    tier: 'silver',
    target: 5,
    rewardCoins: 150,
    unit: '×',
  },
  {
    id: 'runs_10',
    title: 'Fir Se Khel',
    description: 'Complete 25 street runs',
    category: 'mastery',
    tier: 'bronze',
    target: 25,
    rewardCoins: 140,
  },
];

export function getAchievementMetric(
  def: AchievementDefinition,
  stats: AchievementProgressInput
): number {
  switch (def.id) {
    case 'dist_100':
    case 'dist_500':
    case 'dist_1000':
    case 'dist_2000':
      return Math.floor(stats.bestRunDistance);
    case 'dist_total_5000':
      return Math.floor(stats.lifetimeDistance);
    case 'nm_total_5':
    case 'nm_total_25':
    case 'nm_total_75':
      return Math.floor(stats.lifetimeNearMisses);
    case 'nm_run_10':
      return Math.floor(stats.bestRunNearMisses);
    case 'coins_100':
    case 'coins_500':
    case 'coins_1500':
      return Math.floor(stats.lifetimeCoinsEarned);
    case 'combo_5':
      return Math.floor(stats.bestCombo);
    case 'runs_10':
      return Math.floor(stats.totalRuns);
    default:
      return 0;
  }
}

export function createEmptyAchievementsData(
  seedBestDistance = 0,
  seedTotalCoins = 0
): StoredAchievementsData {
  return {
    lifetimeDistance: Math.max(0, Math.floor(seedBestDistance)),
    bestRunDistance: Math.max(0, Math.floor(seedBestDistance)),
    lifetimeCoinsEarned: Math.max(0, Math.floor(seedTotalCoins)),
    lifetimeNearMisses: 0,
    bestRunNearMisses: 0,
    bestCombo: 1,
    totalRuns: 0,
    unlockedAt: {},
    claimedIds: [],
  };
}

export function loadAchievementsData(
  seedBestDistance = 0,
  seedTotalCoins = 0
): StoredAchievementsData {
  try {
    const raw = localStorage.getItem(WORLD.STORAGE_ACHIEVEMENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredAchievementsData>;
      const data: StoredAchievementsData = {
        lifetimeDistance: Math.max(0, Math.floor(parsed.lifetimeDistance ?? seedBestDistance)),
        bestRunDistance: Math.max(0, Math.floor(parsed.bestRunDistance ?? seedBestDistance)),
        lifetimeCoinsEarned: Math.max(0, Math.floor(parsed.lifetimeCoinsEarned ?? seedTotalCoins)),
        lifetimeNearMisses: Math.max(0, Math.floor(parsed.lifetimeNearMisses ?? 0)),
        bestRunNearMisses: Math.max(0, Math.floor(parsed.bestRunNearMisses ?? 0)),
        bestCombo: Math.max(1, Math.floor(parsed.bestCombo ?? 1)),
        totalRuns: Math.max(0, Math.floor(parsed.totalRuns ?? 0)),
        unlockedAt: parsed.unlockedAt && typeof parsed.unlockedAt === 'object' ? { ...parsed.unlockedAt } : {},
        claimedIds: Array.isArray(parsed.claimedIds) ? [...parsed.claimedIds] : [],
      };
      // Ensure existing stats immediately credit any newly added milestones
      evaluateUnlocks(data, data);
      return data;
    }
  } catch {
    // Ignore storage failures
  }

  const fresh = createEmptyAchievementsData(seedBestDistance, seedTotalCoins);
  evaluateUnlocks(fresh, fresh);
  saveAchievementsData(fresh);
  return fresh;
}

export function saveAchievementsData(data: StoredAchievementsData): void {
  try {
    localStorage.setItem(WORLD.STORAGE_ACHIEVEMENTS_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage failures
  }
}

export function evaluateUnlocks(
  data: StoredAchievementsData,
  liveStats: AchievementProgressInput
): AchievementDefinition[] {
  const newlyUnlocked: AchievementDefinition[] = [];
  const now = Date.now();

  for (const def of ACHIEVEMENTS) {
    if (data.unlockedAt[def.id]) continue;
    const progress = getAchievementMetric(def, liveStats);
    if (progress >= def.target) {
      data.unlockedAt[def.id] = now;
      newlyUnlocked.push(def);
    }
  }

  if (newlyUnlocked.length > 0) {
    saveAchievementsData(data);
  }
  return newlyUnlocked;
}

export function computeAchievementSnapshot(
  data: StoredAchievementsData,
  liveStats: AchievementProgressInput
): AchievementSnapshot {
  let unlockedCount = 0;
  let unclaimedCount = 0;

  const items = ACHIEVEMENTS.map((def) => {
    const unlocked = Boolean(data.unlockedAt[def.id]);
    const claimed = data.claimedIds.includes(def.id);
    if (unlocked) {
      unlockedCount += 1;
      if (!claimed) unclaimedCount += 1;
    }
    const rawValue = getAchievementMetric(def, liveStats);
    return {
      id: def.id,
      title: def.title,
      description: def.description,
      category: def.category,
      tier: def.tier,
      target: def.target,
      current: Math.min(def.target, rawValue),
      rewardCoins: def.rewardCoins,
      unit: def.unit,
      unlocked,
      claimed,
    };
  });

  return {
    unlockedCount,
    totalCount: ACHIEVEMENTS.length,
    unclaimedCount,
    lifetimeDistance: Math.floor(liveStats.lifetimeDistance),
    lifetimeCoinsEarned: Math.floor(liveStats.lifetimeCoinsEarned),
    lifetimeNearMisses: Math.floor(liveStats.lifetimeNearMisses),
    items,
  };
}
