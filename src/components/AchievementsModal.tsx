import { useState } from 'react';
import {
  Award,
  Check,
  Coins,
  Flame,
  Footprints,
  Lock,
  Sparkles,
  Target,
  Trophy,
  Wind,
  X,
} from 'lucide-react';
import {
  AchievementCategory,
  AchievementItem,
  AchievementSnapshot,
  AchievementTier,
  DailyMissionItem,
  DailyMissionsSnapshot,
} from '../game/types';

interface AchievementsModalProps {
  achievements: AchievementSnapshot;
  missions: DailyMissionsSnapshot;
  initialTab?: 'missions' | 'badges';
  onClaim: (id: string) => void;
  onClaimAll: () => void;
  onClaimMission: (id: string) => void;
  onClose: () => void;
}

const FILTER_TABS: { value: 'all' | AchievementCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'distance', label: 'Distance' },
  { value: 'near_miss', label: 'Close Calls' },
  { value: 'coins', label: 'Coins' },
  { value: 'mastery', label: 'Mastery' },
];

const TIER_STYLES: Record<
  AchievementTier,
  { ring: string; badgeBg: string; label: string; text: string }
> = {
  bronze: {
    ring: 'border-amber-700/60',
    badgeBg: 'bg-amber-700/35 text-amber-200',
    label: 'Bronze',
    text: 'text-amber-300',
  },
  silver: {
    ring: 'border-slate-300/60',
    badgeBg: 'bg-slate-400/28 text-slate-100',
    label: 'Silver',
    text: 'text-slate-200',
  },
  gold: {
    ring: 'border-yellow-400/75',
    badgeBg: 'bg-yellow-400/25 text-yellow-200',
    label: 'Gold',
    text: 'text-yellow-300',
  },
  diamond: {
    ring: 'border-cyan-300/75',
    badgeBg: 'bg-cyan-400/25 text-cyan-100',
    label: 'Diamond',
    text: 'text-cyan-300',
  },
};

function CategoryIcon({ item }: { item: AchievementItem }) {
  if (!item.unlocked) {
    return <Lock className="h-4 w-4 text-slate-400" />;
  }
  switch (item.category) {
    case 'distance':
      return <Footprints className="h-4 w-4" />;
    case 'near_miss':
      return <Wind className="h-4 w-4" />;
    case 'coins':
      return <Coins className="h-4 w-4" />;
    case 'mastery':
      return <Flame className="h-4 w-4" />;
    default:
      return <Award className="h-4 w-4" />;
  }
}

export function AchievementsModal({
  achievements,
  missions,
  initialTab = 'missions',
  onClaim,
  onClaimAll,
  onClaimMission,
  onClose,
}: AchievementsModalProps) {
  const [section, setSection] = useState<'missions' | 'badges'>(initialTab);
  const [filter, setFilter] = useState<'all' | AchievementCategory>('all');
  const [claimBanner, setClaimBanner] = useState<string | null>(null);

  const pct =
    achievements.totalCount > 0
      ? Math.round((achievements.unlockedCount / achievements.totalCount) * 100)
      : 0;

  const visibleItems =
    filter === 'all'
      ? achievements.items
      : achievements.items.filter((item) => item.category === filter);

  const handleClaimBadge = (item: AchievementItem) => {
    onClaim(item.id);
    setClaimBanner(`+${item.rewardCoins} coins claimed for "${item.title}"!`);
  };

  const handleClaimAllBadges = () => {
    const total = achievements.items
      .filter((i) => i.unlocked && !i.claimed)
      .reduce((acc, i) => acc + i.rewardCoins, 0);
    onClaimAll();
    if (total > 0) {
      setClaimBanner(`+${total.toLocaleString()} coins claimed from badges!`);
    }
  };

  const handleClaimMission = (mission: DailyMissionItem) => {
    onClaimMission(mission.id);
    setClaimBanner(`+${mission.rewardCoins} coins claimed for "${mission.title}"!`);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/68 px-3 py-4 sm:px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Missions and Achievements"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex w-full max-w-md max-h-[86dvh] flex-col rounded-2xl bg-slate-900/96 p-4 sm:p-5 text-left shadow-2xl border border-white/15">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
          <div>
            <div className="flex items-center gap-1.5 text-amber-300">
              {section === 'missions' ? (
                <Target className="h-4 w-4" />
              ) : (
                <Trophy className="h-4 w-4" />
              )}
              <span className="text-xs font-bold uppercase tracking-wider tabular-nums">
                {section === 'missions'
                  ? `${missions.completedCount} / 3 Completed Today`
                  : `${achievements.unlockedCount} / ${achievements.totalCount} Badges · ${pct}%`}
              </span>
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-white">
              {section === 'missions' ? 'Daily Missions' : 'Achievements'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Section switcher: Daily Missions | Badges */}
        <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950/65 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setSection('missions');
              setClaimBanner(null);
            }}
            className={`relative flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
              section === 'missions'
                ? 'bg-orange-500 text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Target className="h-3.5 w-3.5" />
            <span>Daily Missions</span>
            {missions.unclaimedCount > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-400 px-1 text-[9px] font-extrabold text-slate-950 tabular-nums">
                {missions.unclaimedCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setSection('badges');
              setClaimBanner(null);
            }}
            className={`relative flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
              section === 'badges'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>Badges</span>
            {achievements.unclaimedCount > 0 && (
              <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-400 px-1 text-[9px] font-extrabold text-slate-950 tabular-nums">
                {achievements.unclaimedCount}
              </span>
            )}
          </button>
        </div>

        {/* Claim feedback banner */}
        {claimBanner && (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/16 px-3 py-1.5 text-xs font-semibold text-emerald-200">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span>{claimBanner}</span>
          </div>
        )}

        {section === 'missions' ? (
          <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            <p className="text-[11px] text-slate-400">
              3 fresh missions rotate every day. Finish them to earn bonus coins!
            </p>
            {missions.items.map((m) => {
              const ratio = Math.min(100, Math.round((m.current / m.target) * 100));
              const canClaim = m.completed && !m.claimed;
              return (
                <div
                  key={m.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 transition-all ${
                    canClaim
                      ? 'border-amber-300/80 bg-amber-500/14 ring-1 ring-amber-300/45'
                      : m.completed
                        ? 'border-emerald-400/40 bg-emerald-950/32'
                        : 'border-white/10 bg-slate-800/75'
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      m.completed
                        ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-300'
                        : 'bg-slate-900 border-white/10 text-orange-300'
                    }`}
                  >
                    {m.completed ? (
                      <Check className="h-5 w-5 stroke-[2.75]" />
                    ) : (
                      <Target className="h-4 w-4" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-sm font-extrabold text-white leading-tight">
                      {m.title}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      {m.description}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950/70">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            m.completed
                              ? 'bg-emerald-400'
                              : 'bg-gradient-to-r from-orange-400 to-amber-300'
                          }`}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-slate-300 tabular-nums shrink-0">
                        {m.current.toLocaleString()}/{m.target.toLocaleString()}
                        {m.unit ?? ''}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {canClaim ? (
                      <button
                        type="button"
                        onClick={() => handleClaimMission(m)}
                        className="flex flex-col items-center justify-center rounded-lg bg-emerald-400 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 transition-colors hover:bg-emerald-300 active:scale-95 whitespace-nowrap"
                      >
                        <span>Claim</span>
                        <span className="inline-flex items-center gap-0.5 text-[10px] tabular-nums">
                          <Coins className="h-2.5 w-2.5" />+{m.rewardCoins}
                        </span>
                      </button>
                    ) : m.claimed ? (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                        <Check className="h-4 w-4 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 rounded-lg bg-slate-900/90 px-2 py-1 text-[10px] font-bold text-amber-300 tabular-nums border border-white/10">
                        <Coins className="h-2.5 w-2.5" />+{m.rewardCoins}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            {/* Overall progress & lifetime stats */}
            <div className="mt-3">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800 border border-white/5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-yellow-300 transition-[width] duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-slate-950/60 p-2 border border-white/8 text-center">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Total Run
                  </div>
                  <div className="font-display text-sm font-extrabold text-white tabular-nums">
                    {achievements.lifetimeDistance.toLocaleString()}m
                  </div>
                </div>
                <div className="border-x border-white/10">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Close Calls
                  </div>
                  <div className="font-display text-sm font-extrabold text-sky-300 tabular-nums">
                    {achievements.lifetimeNearMisses.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Coins Earned
                  </div>
                  <div className="font-display text-sm font-extrabold text-amber-300 tabular-nums">
                    {achievements.lifetimeCoinsEarned.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {achievements.unclaimedCount > 0 && (
              <button
                type="button"
                onClick={handleClaimAllBadges}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 font-display text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-300 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                <Coins className="h-4 w-4" />
                <span>
                  Claim All Rewards ({achievements.unclaimedCount} badge
                  {achievements.unclaimedCount > 1 ? 's' : ''})
                </span>
              </button>
            )}

            {/* Filter tabs */}
            <div className="mt-3 flex gap-1 overflow-x-auto pb-1">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setFilter(tab.value)}
                    className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                      active
                        ? 'bg-white text-slate-950'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Badge list */}
            <div className="mt-2 flex-1 space-y-2 overflow-y-auto pr-0.5">
              {visibleItems.map((item) => {
                const tierStyle = TIER_STYLES[item.tier];
                const ratio = Math.min(100, Math.round((item.current / item.target) * 100));
                const canClaim = item.unlocked && !item.claimed;

                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 transition-all ${
                      canClaim
                        ? 'border-amber-300/80 bg-amber-500/14 ring-1 ring-amber-300/45'
                        : item.unlocked
                          ? `${tierStyle.ring} bg-slate-800/82`
                          : 'border-white/8 bg-slate-900/75 opacity-90'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                        item.unlocked
                          ? `${tierStyle.badgeBg} ${tierStyle.ring}`
                          : 'bg-slate-800/70 border-white/10'
                      }`}
                    >
                      <CategoryIcon item={item} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-display text-sm font-extrabold text-white leading-tight">
                          {item.title}
                        </span>
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                            item.unlocked ? tierStyle.text : 'text-slate-500'
                          }`}
                        >
                          {tierStyle.label}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 leading-snug">
                        {item.description}
                      </p>

                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950/70">
                          <div
                            className={`h-full rounded-full transition-[width] duration-300 ${
                              item.unlocked
                                ? 'bg-emerald-400'
                                : 'bg-gradient-to-r from-orange-400 to-amber-300'
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-slate-300 tabular-nums shrink-0">
                          {item.current.toLocaleString()}/{item.target.toLocaleString()}
                          {item.unit ?? ''}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {canClaim ? (
                        <button
                          type="button"
                          onClick={() => handleClaimBadge(item)}
                          className="flex flex-col items-center justify-center rounded-lg bg-emerald-400 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 transition-colors hover:bg-emerald-300 active:scale-95 whitespace-nowrap"
                        >
                          <span>Claim</span>
                          <span className="inline-flex items-center gap-0.5 text-[10px] tabular-nums">
                            <Coins className="h-2.5 w-2.5" />+{item.rewardCoins}
                          </span>
                        </button>
                      ) : item.claimed ? (
                        <span
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                          title="Badge earned & claimed"
                        >
                          <Check className="h-4 w-4 stroke-[3]" />
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 rounded-lg bg-slate-800/80 px-2 py-1 text-[10px] font-bold text-amber-300/90 tabular-nums border border-white/8">
                          <Coins className="h-2.5 w-2.5" />+{item.rewardCoins}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
