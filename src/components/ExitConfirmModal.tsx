import { Coins, Home, LogOut, Play, ShieldCheck, Trophy } from 'lucide-react';

export type ExitConfirmMode = 'exit_game' | 'quit_run';

interface ExitConfirmModalProps {
  mode: ExitConfirmMode;
  score: number;
  distance: number;
  coins: number;
  bestScore: number;
  totalCoins: number;
  unlockedBadges: number;
  totalBadges: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ExitConfirmModal({
  mode,
  score,
  distance,
  coins,
  bestScore,
  totalCoins,
  unlockedBadges,
  totalBadges,
  onConfirm,
  onCancel,
}: ExitConfirmModalProps) {
  const isExitGame = mode === 'exit_game';

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 px-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="exit-confirm-title"
      aria-describedby="exit-confirm-desc"
      onClick={onCancel}
    >
      <div
        className="animate-modal-pop relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-slate-800/98 via-slate-900/98 to-slate-950/98 p-6 sm:p-7 text-center shadow-[0_28px_70px_rgba(2,6,23,0.78)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle top accent bar */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-1 ${
            isExitGame
              ? 'bg-gradient-to-r from-rose-500 via-orange-400 to-amber-400'
              : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-400'
          }`}
        />

        {/* Ambient radial glow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-16 left-1/2 h-36 w-56 -translate-x-1/2 rounded-full blur-3xl ${
            isExitGame ? 'bg-rose-500/20' : 'bg-amber-400/20'
          }`}
        />

        {/* Center icon emblem */}
        <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-b from-slate-800 to-slate-950 shadow-xl">
          <div
            aria-hidden="true"
            className={`absolute inset-1 rounded-xl ${
              isExitGame ? 'bg-rose-500/18' : 'bg-amber-400/18'
            }`}
          />
          {isExitGame ? (
            <LogOut className="relative h-7 w-7 text-rose-300 stroke-[2.25]" />
          ) : (
            <Home className="relative h-7 w-7 text-amber-300 stroke-[2.25]" />
          )}
        </div>

        {/* Title & subtitle */}
        <h2
          id="exit-confirm-title"
          className="relative mt-4 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white"
        >
          {isExitGame ? 'Exit Gully Dash?' : 'Leave This Run?'}
        </h2>
        <p
          id="exit-confirm-desc"
          className="relative mt-1.5 text-xs sm:text-sm font-medium text-slate-300/90"
        >
          {isExitGame
            ? 'Your coins, streaks & badges are safely stored.'
            : 'Current run score and unbanked coins will be lost.'}
        </p>

        {/* Stats strip */}
        <div className="relative mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-slate-950/55 px-3 py-3.5">
          {isExitGame ? (
            <>
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Best
                </span>
                <span className="mt-0.5 font-display text-lg font-extrabold text-white tabular-nums">
                  {bestScore.toLocaleString()}
                </span>
              </div>
              <div className="flex flex-col items-center border-x border-white/10 px-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Coins
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1 font-display text-lg font-extrabold text-amber-300 tabular-nums">
                  <Coins className="h-3.5 w-3.5 shrink-0" />
                  {totalCoins.toLocaleString()}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Badges
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1 font-display text-lg font-extrabold text-emerald-300 tabular-nums">
                  <Trophy className="h-3.5 w-3.5 shrink-0" />
                  {unlockedBadges}/{totalBadges}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Score
                </span>
                <span className="mt-0.5 font-display text-lg font-extrabold text-white tabular-nums">
                  {score.toLocaleString()}
                </span>
              </div>
              <div className="flex flex-col items-center border-x border-white/10 px-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Distance
                </span>
                <span className="mt-0.5 font-display text-lg font-extrabold text-white tabular-nums">
                  {distance}m
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Coins
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1 font-display text-lg font-extrabold text-amber-300 tabular-nums">
                  <Coins className="h-3.5 w-3.5 shrink-0" />
                  {coins}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Saved indicator line for exit game */}
        {isExitGame && (
          <div className="relative mt-3 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-300/90">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Progress auto-saved locally</span>
          </div>
        )}

        {/* Action buttons */}
        <div className="relative mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-orange-400 to-orange-500 px-5 py-3.5 font-display text-base font-extrabold text-white shadow-[0_8px_22px_rgba(249,115,22,0.35)] ring-1 ring-orange-200/40 transition-all hover:from-orange-300 hover:to-orange-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-300/70 whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{isExitGame ? 'Stay & Play' : 'Keep Playing'}</span>
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border px-5 py-3 font-display text-sm font-bold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 whitespace-nowrap ${
              isExitGame
                ? 'border-rose-400/35 bg-rose-500/16 text-rose-200 hover:bg-rose-500/26 hover:text-white focus-visible:ring-rose-300'
                : 'border-white/12 bg-slate-800/80 text-slate-200 hover:bg-slate-700 hover:text-white focus-visible:ring-white/40'
            }`}
          >
            {isExitGame ? (
              <>
                <LogOut className="h-4 w-4" />
                <span>Exit Game</span>
              </>
            ) : (
              <>
                <Home className="h-4 w-4" />
                <span>Exit to Menu</span>
              </>
            )}
          </button>
        </div>

        <p className="relative mt-3.5 text-[11px] font-medium text-slate-500">
          Press <span className="font-semibold text-slate-400">Esc</span> to cancel
        </p>
      </div>
    </div>
  );
}
