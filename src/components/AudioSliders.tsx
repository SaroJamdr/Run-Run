import { Music, Volume2, VolumeX } from 'lucide-react';

interface AudioSlidersProps {
  musicVolume: number; // 0..1
  sfxVolume: number;   // 0..1
  musicMuted?: boolean;
  onMusicVolumeChange: (value: number) => void;
  onSfxVolumeChange: (value: number) => void;
  onSfxPreview?: () => void;
  compact?: boolean;
}

export function AudioSliders({
  musicVolume,
  sfxVolume,
  musicMuted = false,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onSfxPreview,
  compact = false,
}: AudioSlidersProps) {
  const effectiveMusic = musicMuted ? 0 : musicVolume;
  const musicPct = Math.round(effectiveMusic * 100);
  const sfxPct = Math.round(sfxVolume * 100);

  return (
    <div className={compact ? 'space-y-2.5 text-left' : 'space-y-3.5 text-left'}>
      {/* Music Volume */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
          <button
            type="button"
            onClick={() => onMusicVolumeChange(musicPct > 0 ? 0 : 0.75)}
            aria-label={musicPct > 0 ? 'Mute music' : 'Restore music volume'}
            className="inline-flex items-center gap-1.5 text-slate-200 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
          >
            <Music className={`h-3.5 w-3.5 ${musicPct > 0 ? 'text-amber-300' : 'text-slate-500'}`} />
            <span>Music</span>
          </button>
          <span className="tabular-nums text-[11px] font-bold text-slate-300">
            {musicPct}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={musicPct}
          onChange={(e) => onMusicVolumeChange(Number(e.target.value) / 100)}
          aria-label="Music volume"
          className="gd-slider w-full"
          style={{
            background: `linear-gradient(to right, #f59e0b 0%, #f97316 ${musicPct}%, rgba(255,255,255,0.16) ${musicPct}%, rgba(255,255,255,0.16) 100%)`,
          }}
        />
      </div>

      {/* Sound Effects Volume */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              const next = sfxPct > 0 ? 0 : 0.85;
              onSfxVolumeChange(next);
              if (next > 0 && onSfxPreview) onSfxPreview();
            }}
            aria-label={sfxPct > 0 ? 'Mute sound effects' : 'Restore sound effects volume'}
            className="inline-flex items-center gap-1.5 text-slate-200 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
          >
            {sfxPct > 0 ? (
              <Volume2 className="h-3.5 w-3.5 text-sky-300" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" />
            )}
            <span>Sound Effects</span>
          </button>
          <span className="tabular-nums text-[11px] font-bold text-slate-300">
            {sfxPct}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={sfxPct}
          onChange={(e) => onSfxVolumeChange(Number(e.target.value) / 100)}
          onPointerUp={() => {
            if (sfxPct > 0 && onSfxPreview) onSfxPreview();
          }}
          aria-label="Sound effects volume"
          className="gd-slider w-full"
          style={{
            background: `linear-gradient(to right, #38bdf8 0%, #0ea5e9 ${sfxPct}%, rgba(255,255,255,0.16) ${sfxPct}%, rgba(255,255,255,0.16) 100%)`,
          }}
        />
      </div>
    </div>
  );
}
