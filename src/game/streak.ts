import {
  ACCESSORIES,
  AccessoryId,
  DAILY_REWARDS,
  DailyReward,
  OutfitId,
  OUTFITS,
  StreakSnapshot,
  WORLD,
} from './types';

interface StoredStreakData {
  currentStreak: number;
  longestStreak: number;
  lastClaimDate: string | null;
  cycleDay: number;
  unlockedOutfits: OutfitId[];
  unlockedAccessories: AccessoryId[];
}

const DEFAULT_UNLOCKED_OUTFITS: OutfitId[] = ['orange', 'mint', 'cobalt', 'crimson', 'berry'];
const DEFAULT_UNLOCKED_ACCESSORIES: AccessoryId[] = ['none'];

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKeyUtcMs(key: string): number | null {
  const parts = key.split('-').map((p) => parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return Date.UTC(parts[0], parts[1] - 1, parts[2]);
}

export function getCalendarDayDiff(fromKey: string, toKey: string): number | null {
  const a = parseDateKeyUtcMs(fromKey);
  const b = parseDateKeyUtcMs(toKey);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 86400000);
}

function sanitizeOutfits(raw: unknown): OutfitId[] {
  const valid = new Set(OUTFITS.map((o) => o.id));
  const merged = new Set<OutfitId>(DEFAULT_UNLOCKED_OUTFITS);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && valid.has(item as OutfitId)) {
        merged.add(item as OutfitId);
      }
    }
  }
  return Array.from(merged);
}

function sanitizeAccessories(raw: unknown): AccessoryId[] {
  const valid = new Set(ACCESSORIES.map((a) => a.id));
  const merged = new Set<AccessoryId>(DEFAULT_UNLOCKED_ACCESSORIES);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && valid.has(item as AccessoryId)) {
        merged.add(item as AccessoryId);
      }
    }
  }
  return Array.from(merged);
}

export function loadStreakData(): StoredStreakData {
  try {
    const raw = localStorage.getItem(WORLD.STORAGE_STREAK_KEY);
    if (!raw) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        lastClaimDate: null,
        cycleDay: 0,
        unlockedOutfits: [...DEFAULT_UNLOCKED_OUTFITS],
        unlockedAccessories: [...DEFAULT_UNLOCKED_ACCESSORIES],
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredStreakData>;
    const currentStreak =
      typeof parsed.currentStreak === 'number' && Number.isFinite(parsed.currentStreak) && parsed.currentStreak >= 0
        ? Math.floor(parsed.currentStreak)
        : 0;
    const longestStreak =
      typeof parsed.longestStreak === 'number' && Number.isFinite(parsed.longestStreak) && parsed.longestStreak >= 0
        ? Math.floor(parsed.longestStreak)
        : currentStreak;
    const cycleDay =
      typeof parsed.cycleDay === 'number' && Number.isFinite(parsed.cycleDay) && parsed.cycleDay >= 0 && parsed.cycleDay <= 7
        ? Math.floor(parsed.cycleDay)
        : 0;
    const lastClaimDate =
      typeof parsed.lastClaimDate === 'string' && parseDateKeyUtcMs(parsed.lastClaimDate) !== null
        ? parsed.lastClaimDate
        : null;

    return {
      currentStreak,
      longestStreak: Math.max(longestStreak, currentStreak),
      lastClaimDate,
      cycleDay,
      unlockedOutfits: sanitizeOutfits(parsed.unlockedOutfits),
      unlockedAccessories: sanitizeAccessories(parsed.unlockedAccessories),
    };
  } catch {
    return {
      currentStreak: 0,
      longestStreak: 0,
      lastClaimDate: null,
      cycleDay: 0,
      unlockedOutfits: [...DEFAULT_UNLOCKED_OUTFITS],
      unlockedAccessories: [...DEFAULT_UNLOCKED_ACCESSORIES],
    };
  }
}

export function saveStreakData(data: StoredStreakData): void {
  try {
    localStorage.setItem(WORLD.STORAGE_STREAK_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage failures
  }
}

export function computeStreakSnapshot(data: StoredStreakData, todayKey: string = getLocalDateKey()): StreakSnapshot {
  if (!data.lastClaimDate) {
    return {
      currentStreak: 0,
      longestStreak: data.longestStreak,
      lastClaimDate: null,
      cycleDay: 0,
      canClaimToday: true,
      nextClaimDay: 1,
      unlockedOutfits: data.unlockedOutfits,
      unlockedAccessories: data.unlockedAccessories,
    };
  }

  const diff = getCalendarDayDiff(data.lastClaimDate, todayKey);

  if (diff === null || diff > 1) {
    // Missed at least one full calendar day -> streak cycle resets to Day 1 (unlocked cosmetics stay!)
    return {
      currentStreak: 0,
      longestStreak: data.longestStreak,
      lastClaimDate: data.lastClaimDate,
      cycleDay: 0,
      canClaimToday: true,
      nextClaimDay: 1,
      unlockedOutfits: data.unlockedOutfits,
      unlockedAccessories: data.unlockedAccessories,
    };
  }

  if (diff <= 0) {
    // Already claimed today
    const nextDay = data.cycleDay >= 7 ? 1 : data.cycleDay + 1;
    return {
      currentStreak: data.currentStreak,
      longestStreak: data.longestStreak,
      lastClaimDate: data.lastClaimDate,
      cycleDay: data.cycleDay,
      canClaimToday: false,
      nextClaimDay: nextDay,
      unlockedOutfits: data.unlockedOutfits,
      unlockedAccessories: data.unlockedAccessories,
    };
  }

  // diff === 1 -> consecutive day ready to claim!
  const nextDay = data.cycleDay >= 7 ? 1 : data.cycleDay + 1;
  return {
    currentStreak: data.currentStreak,
    longestStreak: data.longestStreak,
    lastClaimDate: data.lastClaimDate,
    cycleDay: data.cycleDay >= 7 ? 0 : data.cycleDay,
    canClaimToday: true,
    nextClaimDay: nextDay,
    unlockedOutfits: data.unlockedOutfits,
    unlockedAccessories: data.unlockedAccessories,
  };
}

export function claimTodayReward(
  data: StoredStreakData,
  todayKey: string = getLocalDateKey()
): { updated: StoredStreakData; reward: DailyReward } | null {
  const snap = computeStreakSnapshot(data, todayKey);
  if (!snap.canClaimToday) return null;

  const rewardDay = snap.nextClaimDay;
  const reward = DAILY_REWARDS.find((r) => r.day === rewardDay) ?? DAILY_REWARDS[0];
  const nextStreak = snap.currentStreak + 1;
  const nextLongest = Math.max(data.longestStreak, nextStreak);

  const unlockedOutfits = new Set<OutfitId>(data.unlockedOutfits);
  if (reward.outfitId) unlockedOutfits.add(reward.outfitId);

  const unlockedAccessories = new Set<AccessoryId>(data.unlockedAccessories);
  if (reward.accessoryId) unlockedAccessories.add(reward.accessoryId);

  const updated: StoredStreakData = {
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    lastClaimDate: todayKey,
    cycleDay: rewardDay,
    unlockedOutfits: Array.from(unlockedOutfits),
    unlockedAccessories: Array.from(unlockedAccessories),
  };

  saveStreakData(updated);
  return { updated, reward };
}

export function unlockOutfitInData(data: StoredStreakData, id: OutfitId): StoredStreakData {
  if (data.unlockedOutfits.includes(id)) return data;
  const updated: StoredStreakData = {
    ...data,
    unlockedOutfits: [...data.unlockedOutfits, id],
  };
  saveStreakData(updated);
  return updated;
}

export function unlockAccessoryInData(data: StoredStreakData, id: AccessoryId): StoredStreakData {
  if (data.unlockedAccessories.includes(id)) return data;
  const updated: StoredStreakData = {
    ...data,
    unlockedAccessories: [...data.unlockedAccessories, id],
  };
  saveStreakData(updated);
  return updated;
}

export type { StoredStreakData };
