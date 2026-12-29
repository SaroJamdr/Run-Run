import { Check, Coins, Flame, Gift, Sparkles, X } from 'lucide-react';
import {
  DAILY_REWARDS,
  DailyReward,
  getOutfitById,
  StreakSnapshot,
} from '../game/types';

interface DailyCheckInModalProps {
  streak: StreakSnapshot;
  justClaimed: DailyReward | null;
  onClaim: () => void;
  onClose: () => void;
}

export function DailyCheckInModal({
  streak,
  justClaimed,
  onClaim,
  onClose,
}: DailyCheckInModalProps) {
  const readyReward =
    DAILY_REWARDS.find((r) => r.day === streak.nextClaimDay) ?? DAILY_REWARDS[0];
  const regularDays = DAILY_REWARDS.slice(0, 6);
  const grandReward = DAILY_REWARDS[6];
  const grandOutfit = grandReward.outfitId ? getOutfitById(grandReward.outfitId) : null;

  const isDayClaimed = (day: number): boolean => {
    if (streak.canClaimToday) {
      return day < streak.nextClaimDay;
    }
    return day <= streak.cycleDay;
  };

  const renderTile = (reward: DailyReward) => {
    const claimed = isDayClaimed(reward.day);
    const isToday = streak.canClaimToday && reward.day === streak.nextClaimDay;
    const outfit = reward.outfitId ? getOutfitById(reward.outfitId) : null;

    return (
      <div
        key={reward.day}
        className={`relative flex flex-col items-center justify-between rounded-xl border px-2 py-2.5 text-center transition-all ${
          isToday
            ? 'border-amber-300 bg-gradient-to-b from-amber-500/28 to-orange-600/22 ring-2 ring-amber-400/50 shadow-lg shadow-orange-950/40'
            : claimed
              ? 'border-emerald-400/35 bg-emerald-950/38 text-emerald-100'
              : 'border-white/10 bg-slate-800/72 text-slate-200'
        }`}
      >
        <div className="flex w-full items-center justify-between text-[10px] font-bold uppercase tracking-wider">
          <span className={isToday ? 'text-amber-200' : claimed ? 'text-emerald-300' : 'text-slate-400'}>
            Day {reward.day}
          </span>
          {claimed && (
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
              <Check className="h-3 w-3 stroke-[3]" />
            </span>
          )}
        </div>

        <div className="my-1.5 flex items-center justify-center gap-1">
          {outfit ? (
            <span
              className="h-5 w-5 rounded-full border-2 border-white/80 shadow-sm"
              style={{ backgroundColor: outfit.swatch }}
              title={reward.cosmeticLabel}
            />
          ) : reward.accessoryId ? (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-400/25 border border-sky-300/60 text-sky-200">
              <Sparkles className="h-3 w-3" />
            </span>
          ) : null}
          <span className="inline-flex items-center gap-0.5 font-display text-sm font-extrabold tabular-nums text-amber-300">
            <Coins className="h-3.5 w-3.5 shrink-0" />
            {reward.coins}
          </span>
        </div>

        <span
          className={`text-[10px] font-semibold leading-tight truncate w-full ${
            reward.cosmeticLabel
              ? isToday
                ? 'text-white'
                : claimed
                  ? 'text-emerald-200/90'
                  : 'text-slate-300'
              : 'text-slate-400'
          }`}
        >
          {reward.cosmeticLabel ?? 'Bonus Coins'}
        </span>
      </div>
    );
  };

  const grandClaimed = isDayClaimed(7);
  const grandToday = streak.canClaimToday && streak.nextClaimDay === 7;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/68 px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Check-In Streak"
    >
      <div className="w-full max-w-sm rounded-2xl bg-slate-900/96 p-5 sm:p-6 text-left shadow-2xl border border-white/15">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-amber-300">
              <Flame className="h-4 w-4 fill-amber-400 text-amber-300" />
              <span className="text-xs font-bold uppercase tracking-wider tabular-nums">
                {streak.currentStreak > 0
                  ? `${streak.currentStreak}-Day Streak`
                  : 'Start Your Streak'}
              </span>
              {streak.longestStreak > 1 && (
                <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                  · Best {streak.longestStreak}
                </span>
              )}
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-white">
              Daily Check-In
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily rewards"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-300">
          Open the game each day to stack bonus coins and unlock exclusive gear.
        </p>

        {/* Days 1–6 grid */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {regularDays.map(renderTile)}
        </div>

        {/* Day 7 Grand Streak Reward */}
        <div
          className={`mt-2 flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-all ${
            grandToday
              ? 'border-amber-300 bg-gradient-to-r from-amber-500/32 via-yellow-500/24 to-orange-500/28 ring-2 ring-amber-400/55 shadow-lg'
              : grandClaimed
                ? 'border-emerald-400/35 bg-emerald-950/38'
                : 'border-amber-400/25 bg-gradient-to-r from-slate-800/90 to-amber-950/35'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-amber-200 shadow-sm"
              style={{ backgroundColor: grandOutfit?.swatch ?? '#F59E0B' }}
            >
              {grandClaimed ? (
                <Check className="h-4 w-4 text-slate-950 stroke-[3]" />
              ) : (
                <Gift className="h-4 w-4 text-slate-950 stroke-[2.5]" />
              )}
            </span>
            <div className="min-w-0 leading-tight">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                Day 7 Grand Reward
              </div>
              <div className="truncate font-display text-sm font-extrabold text-white">
                {grandReward.cosmeticLabel}
              </div>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1 font-display text-base font-extrabold text-amber-300 tabular-nums">
            <Coins className="h-4 w-4" />+{grandReward.coins}
          </span>
        </div>

        {/* Confirmation feedback when reward was just claimed */}
        {justClaimed && (
          <div className="mt-3 rounded-xl border border-emerald-400/35 bg-emerald-950/45 px-3 py-2 text-center text-xs text-emerald-100">
            <span className="font-bold text-emerald-300">
              +{justClaimed.coins} coins added!
            </span>
            {justClaimed.cosmeticLabel && (
              <span>
                {' '}Unlocked &amp; equipped <strong>{justClaimed.cosmeticLabel}</strong>.
              </span>
            )}
          </div>
        )}

        {/* Primary Action */}
        {streak.canClaimToday ? (
          <button
            type="button"
            onClick={onClaim}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 font-display text-base font-extrabold text-white shadow-lg shadow-orange-950/45 transition-all hover:bg-orange-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 whitespace-nowrap"
          >
            <Gift className="h-5 w-5" />
            <span>
              Claim Day {readyReward.day} (+{readyReward.coins}
              {readyReward.cosmeticLabel ? ` & ${readyReward.cosmeticLabel}` : ''})
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-5 py-3 font-display text-sm font-bold text-white border border-white/15 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 whitespace-nowrap"
          >
            <span>Come Back Tomorrow for Day {streak.nextClaimDay}</span>
          </button>
        )}
      </div>
    </div>
  );
}
