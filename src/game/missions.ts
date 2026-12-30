import { DailyMissionsSnapshot, MissionMetric, WORLD } from './types';

export interface DailyMissionDef {
  id: string;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  rewardCoins: number;
  unit?: string;
}

export interface DailyProgressStats {
  totalDistance: number;
  bestRunDistance: number;
  coins: number;
  nearMisses: number;
  jumps: number;
  slides: number;
  bestCombo: number;
  runs: number;
}

export interface StoredMissionsData {
  date: string;
  missionIds: string[];
  stats: DailyProgressStats;
  completedIds: string[];
  claimedIds: string[];
}

export const MISSION_POOL: DailyMissionDef[] = [
  {
    id: 'm_run_dist_300',
    title: 'Long Sprint',
    description: 'Reach 600m in a single run',
    metric: 'run_distance',
    target: 600,
    rewardCoins: 85,
    unit: 'm',
  },
  {
    id: 'm_total_dist_750',
    title: 'Daily Runner',
    description: 'Cover 1,600m total today',
    metric: 'total_distance',
    target: 1600,
    rewardCoins: 115,
    unit: 'm',
  },
  {
    id: 'm_coins_40',
    title: 'Coin Collector',
    description: 'Grab 85 coins today',
    metric: 'coins',
    target: 85,
    rewardCoins: 75,
  },
  {
    id: 'm_coins_90',
    title: 'Gold Rush',
    description: 'Grab 180 coins today',
    metric: 'coins',
    target: 180,
    rewardCoins: 135,
  },
  {
    id: 'm_nm_5',
    title: 'Narrow Escape',
    description: 'Score 10 close calls today',
    metric: 'near_miss',
    target: 10,
    rewardCoins: 85,
  },
  {
    id: 'm_nm_12',
    title: 'Street Dodger',
    description: 'Score 24 close calls today',
    metric: 'near_miss',
    target: 24,
    rewardCoins: 145,
  },
  {
    id: 'm_jumps_12',
    title: 'Hurdle Hopper',
    description: 'Jump over 24 low obstacles',
    metric: 'jumps',
    target: 24,
    rewardCoins: 75,
  },
  {
    id: 'm_slides_10',
    title: 'Smooth Slider',
    description: 'Slide under 20 overhead signs',
    metric: 'slides',
    target: 20,
    rewardCoins: 80,
  },
  {
    id: 'm_combo_3',
    title: 'Heat Wave',
    description: 'Hit a 4× combo multiplier',
    metric: 'combo',
    target: 4,
    rewardCoins: 95,
    unit: '×',
  },
  {
    id: 'm_runs_3',
    title: 'Warm Up',
    description: 'Complete 6 runs today',
    metric: 'runs',
    target: 6,
    rewardCoins: 70,
  },
];

function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickDailyMissionIds(dateKey: string): string[] {
  const seed = hashString(dateKey);
  // Guarantee variety: 1 distance/coins, 1 skill (near_miss/jumps/slides/combo), 1 mixed
  const bucketA = MISSION_POOL.filter((m) =>
    ['run_distance', 'total_distance', 'coins'].includes(m.metric)
  );
  const bucketB = MISSION_POOL.filter((m) =>
    ['near_miss', 'jumps', 'slides'].includes(m.metric)
  );
  const bucketC = MISSION_POOL.filter((m) =>
    ['combo', 'runs', 'coins', 'near_miss'].includes(m.metric)
  );

  const chosen: string[] = [];
  const pickA = bucketA[seed % bucketA.length];
  chosen.push(pickA.id);

  const pickB = bucketB[(seed >> 3) % bucketB.length];
  chosen.push(pickB.id);

  for (let i = 0; i < bucketC.length; i++) {
    const candidate = bucketC[((seed >> 6) + i) % bucketC.length];
    if (!chosen.includes(candidate.id)) {
      chosen.push(candidate.id);
      break;
    }
  }
  return chosen;
}

function emptyStats(): DailyProgressStats {
  return {
    totalDistance: 0,
    bestRunDistance: 0,
    coins: 0,
    nearMisses: 0,
    jumps: 0,
    slides: 0,
    bestCombo: 1,
    runs: 0,
  };
}

export function loadMissionsData(): StoredMissionsData {
  const today = getLocalDateKey();
  try {
    const raw = localStorage.getItem(WORLD.STORAGE_MISSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredMissionsData>;
      if (parsed.date === today && Array.isArray(parsed.missionIds) && parsed.missionIds.length === 3) {
        return {
          date: today,
          missionIds: parsed.missionIds,
          stats: { ...emptyStats(), ...(parsed.stats ?? {}) },
          completedIds: Array.isArray(parsed.completedIds) ? [...parsed.completedIds] : [],
          claimedIds: Array.isArray(parsed.claimedIds) ? [...parsed.claimedIds] : [],
        };
      }
    }
  } catch {
    // Ignore storage errors
  }

  const fresh: StoredMissionsData = {
    date: today,
    missionIds: pickDailyMissionIds(today),
    stats: emptyStats(),
    completedIds: [],
    claimedIds: [],
  };
  saveMissionsData(fresh);
  return fresh;
}

export function saveMissionsData(data: StoredMissionsData): void {
  try {
    localStorage.setItem(WORLD.STORAGE_MISSIONS_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function getMissionMetricValue(
  metric: MissionMetric,
  stats: DailyProgressStats
): number {
  switch (metric) {
    case 'run_distance':
      return Math.floor(stats.bestRunDistance);
    case 'total_distance':
      return Math.floor(stats.totalDistance);
    case 'coins':
      return Math.floor(stats.coins);
    case 'near_miss':
      return Math.floor(stats.nearMisses);
    case 'jumps':
      return Math.floor(stats.jumps);
    case 'slides':
      return Math.floor(stats.slides);
    case 'combo':
      return Math.floor(stats.bestCombo);
    case 'runs':
      return Math.floor(stats.runs);
    default:
      return 0;
  }
}

export function evaluateMissions(
  data: StoredMissionsData,
  liveStats: DailyProgressStats
): DailyMissionDef[] {
  const newlyCompleted: DailyMissionDef[] = [];
  for (const id of data.missionIds) {
    if (data.completedIds.includes(id)) continue;
    const def = MISSION_POOL.find((m) => m.id === id);
    if (!def) continue;
    if (getMissionMetricValue(def.metric, liveStats) >= def.target) {
      data.completedIds.push(id);
      newlyCompleted.push(def);
    }
  }
  if (newlyCompleted.length > 0) {
    saveMissionsData(data);
  }
  return newlyCompleted;
}

export function computeMissionsSnapshot(
  data: StoredMissionsData,
  liveStats: DailyProgressStats
): DailyMissionsSnapshot {
  let unclaimedCount = 0;
  let completedCount = 0;

  const items = data.missionIds
    .map((id) => MISSION_POOL.find((m) => m.id === id))
    .filter((m): m is DailyMissionDef => Boolean(m))
    .map((def) => {
      const completed = data.completedIds.includes(def.id);
      const claimed = data.claimedIds.includes(def.id);
      if (completed) {
        completedCount += 1;
        if (!claimed) unclaimedCount += 1;
      }
      const raw = getMissionMetricValue(def.metric, liveStats);
      return {
        id: def.id,
        title: def.title,
        description: def.description,
        metric: def.metric,
        target: def.target,
        current: Math.min(def.target, raw),
        rewardCoins: def.rewardCoins,
        unit: def.unit,
        completed,
        claimed,
      };
    });

  return {
    date: data.date,
    unclaimedCount,
    completedCount,
    items,
  };
}
