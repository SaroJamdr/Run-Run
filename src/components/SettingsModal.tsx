import { MessageSquareQuote, Moon, Sparkles, Sun, Sunset, X } from 'lucide-react';
import { TimeMode } from '../game/types';
import { AudioSliders } from './AudioSliders';

interface SettingsModalProps {
  musicVolume: number;
  sfxVolume: number;
  musicMuted: boolean;
  memesEnabled: boolean;
  timeMode: TimeMode;
  onMusicVolumeChange: (value: number) => void;
  onSfxVolumeChange: (value: number) => void;
  onSfxPreview: () => void;
  onToggleMemes: () => void;
  onSelectTimeMode: (mode: TimeMode) => void;
  onClose: () => void;
}

const THEME_OPTIONS: { value: TimeMode; label: string; icon: typeof Sun }[] = [
  { value: 'auto', label: 'Auto', icon: Sparkles },
  { value: 'day', label: 'Day', icon: Sun },
  { value: 'sunset', label: 'Sunset', icon: Sunset },
  { value: 'night', label: 'Night', icon: Moon },
];

export function SettingsModal({
  musicVolume,
  sfxVolume,
  musicMuted,
  memesEnabled,
  timeMode,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onSfxPreview,
  onToggleMemes,
  onSelectTimeMode,
  onClose,
}: SettingsModalProps) {
  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-40 flex items-center justify-center bg-slate-950/68 px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop w-full max-w-sm rounded-2xl bg-slate-900/96 p-5 sm:p-6 text-left shadow-2xl border border-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Audio Volume Sliders */}
        <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/50 p-3.5">
          <p className="mb-2.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
            Audio
          </p>
          <AudioSliders
            musicVolume={musicVolume}
            sfxVolume={sfxVolume}
            musicMuted={musicMuted}
            onMusicVolumeChange={onMusicVolumeChange}
            onSfxVolumeChange={onSfxVolumeChange}
            onSfxPreview={onSfxPreview}
          />
        </div>

        {/* Meme Reactions Toggle */}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/50 px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/18 text-orange-300">
              <MessageSquareQuote className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-white leading-tight">Meme Reactions</p>
              <p className="text-[11px] text-slate-400">Funny Hindi audio lines</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={memesEnabled}
            onClick={onToggleMemes}
            className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 ${
              memesEnabled
                ? 'border-orange-300/60 bg-orange-500'
                : 'border-white/15 bg-slate-800'
            }`}
          >
            <span
              className={`block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
                memesEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* Sky & Lighting Theme */}
        <div className="mt-3 rounded-xl border border-white/10 bg-slate-950/50 p-3.5">
          <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
            Sky Lighting
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
              const active = timeMode === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onSelectTimeMode(value)}
                  className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                    active
                      ? 'border-amber-300/70 bg-amber-400/20 text-amber-200'
                      : 'border-white/10 bg-slate-800/70 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-orange-500 py-2.5 font-display text-base font-extrabold text-white transition-colors hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
        >
          Done
        </button>
      </div>
    </div>
  );
}
