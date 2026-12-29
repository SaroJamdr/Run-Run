import { useState } from 'react';
import {
  Check,
  Coins,
  Gift,
  Lock,
  Moon,
  ShoppingBag,
  Sparkles,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import {
  ACCESSORIES,
  AccessoryId,
  OutfitId,
  OUTFITS,
  TimeMode,
} from '../game/types';

interface CustomizeModalProps {
  outfitId: OutfitId;
  accessoryId: AccessoryId;
  timeMode: TimeMode;
  totalCoins: number;
  unlockedOutfits: OutfitId[];
  unlockedAccessories: AccessoryId[];
  onSelectOutfit: (id: OutfitId) => void;
  onSelectAccessory: (id: AccessoryId) => void;
  onBuyOutfit: (id: OutfitId) => boolean;
  onBuyAccessory: (id: AccessoryId) => boolean;
  onSelectTimeMode: (mode: TimeMode) => void;
  onOpenDaily?: () => void;
  onClose: () => void;
}

type PendingPurchase =
  | {
      kind: 'outfit';
      id: OutfitId;
      name: string;
      price: number;
      unlockDay?: number;
      swatch: string;
    }
  | {
      kind: 'accessory';
      id: AccessoryId;
      name: string;
      price: number;
      unlockDay?: number;
    };

const THEME_OPTIONS: { value: TimeMode; label: string; icon: typeof Sun }[] = [
  { value: 'auto', label: 'Auto', icon: Sparkles },
  { value: 'day', label: 'Day', icon: Sun },
  { value: 'sunset', label: 'Sunset', icon: Sunset },
  { value: 'night', label: 'Night', icon: Moon },
];

export function CustomizeModal({
  outfitId,
  accessoryId,
  timeMode,
  totalCoins,
  unlockedOutfits,
  unlockedAccessories,
  onSelectOutfit,
  onSelectAccessory,
  onBuyOutfit,
  onBuyAccessory,
  onSelectTimeMode,
  onOpenDaily,
  onClose,
}: CustomizeModalProps) {
  const [pendingItem, setPendingItem] = useState<PendingPurchase | null>(null);
  const [purchasedBanner, setPurchasedBanner] = useState<string | null>(null);

  const handleOutfitClick = (outfit: (typeof OUTFITS)[number]) => {
    const unlocked = unlockedOutfits.includes(outfit.id);
    if (unlocked) {
      setPendingItem(null);
      setPurchasedBanner(null);
      onSelectOutfit(outfit.id);
      return;
    }
    if (outfit.price !== undefined) {
      setPurchasedBanner(null);
      setPendingItem({
        kind: 'outfit',
        id: outfit.id,
        name: outfit.name === 'Gold Champion' ? 'Gold Champion Hoodie' : `${outfit.name} Hoodie`,
        price: outfit.price,
        unlockDay: outfit.unlockDay,
        swatch: outfit.swatch,
      });
    } else if (onOpenDaily) {
      onOpenDaily();
    }
  };

  const handleAccessoryClick = (acc: (typeof ACCESSORIES)[number]) => {
    const unlocked = unlockedAccessories.includes(acc.id);
    if (unlocked) {
      setPendingItem(null);
      setPurchasedBanner(null);
      onSelectAccessory(acc.id);
      return;
    }
    if (acc.price !== undefined) {
      setPurchasedBanner(null);
      setPendingItem({
        kind: 'accessory',
        id: acc.id,
        name: acc.name,
        price: acc.price,
        unlockDay: acc.unlockDay,
      });
    } else if (onOpenDaily) {
      onOpenDaily();
    }
  };

  const handleConfirmPurchase = () => {
    if (!pendingItem) return;
    const ok =
      pendingItem.kind === 'outfit'
        ? onBuyOutfit(pendingItem.id)
        : onBuyAccessory(pendingItem.id);
    if (ok) {
      setPurchasedBanner(`Unlocked & equipped ${pendingItem.name}!`);
      setPendingItem(null);
    }
  };

  const canAfford = pendingItem ? totalCoins >= pendingItem.price : false;
  const shortfall = pendingItem ? Math.max(0, pendingItem.price - totalCoins) : 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/28 px-3 pb-3 sm:pb-6 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Customize Runner and Theme"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Anchored at bottom with light scrim so the runner & sky preview LIVE above! */}
      <div className="w-full max-w-md max-h-[82dvh] overflow-y-auto rounded-2xl bg-slate-900/95 p-4 sm:p-5 text-left shadow-2xl border border-white/15 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-white">
              Customize &amp; Shop
            </h2>
            <p className="text-[11px] text-slate-300">
              Buy gear with coins or preview live on the street above
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-amber-300 tabular-nums border border-amber-400/30">
              <Coins className="h-3.5 w-3.5" />
              {totalCoins.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close customize menu"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Inline purchase confirmation banner (no window.alert/confirm) */}
        {purchasedBanner && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/18 px-3 py-2 text-xs font-semibold text-emerald-200">
            <Check className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>{purchasedBanner}</span>
          </div>
        )}

        {pendingItem && (
          <div className="mt-3 rounded-xl border border-amber-400/45 bg-slate-950/75 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {pendingItem.kind === 'outfit' ? (
                  <span
                    className="h-6 w-6 shrink-0 rounded-full border border-white/40 shadow-inner"
                    style={{ backgroundColor: pendingItem.swatch }}
                  />
                ) : (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/25 text-amber-300">
                    <ShoppingBag className="h-3.5 w-3.5" />
                  </span>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-white leading-tight">
                    {pendingItem.name}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-300 leading-tight mt-0.5">
                    <span className="inline-flex items-center gap-0.5 font-semibold text-amber-300 tabular-nums">
                      <Coins className="h-3 w-3" />
                      {pendingItem.price.toLocaleString()}
                    </span>
                    {pendingItem.unlockDay && onOpenDaily && (
                      <button
                        type="button"
                        onClick={onOpenDaily}
                        className="inline-flex items-center gap-0.5 text-sky-300 hover:text-sky-200 underline underline-offset-2"
                      >
                        <Gift className="h-3 w-3" />
                        or free on Day {pendingItem.unlockDay}
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingItem(null)}
                aria-label="Cancel selection"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              {canAfford ? (
                <button
                  type="button"
                  onClick={handleConfirmPurchase}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 transition-colors hover:bg-emerald-400 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>Buy for {pendingItem.price.toLocaleString()} coins</span>
                </button>
              ) : (
                <div className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-800/90 px-3 py-2 text-xs font-bold text-slate-300 border border-white/10 tabular-nums">
                  <Lock className="h-3.5 w-3.5 text-amber-300" />
                  <span>Need {shortfall.toLocaleString()} more coins</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Hoodie & Backpack Outfits (3x3 symmetrical grid) */}
        <div className="mt-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Hoodie &amp; Backpack
          </div>
          <div className="grid grid-cols-3 gap-2">
            {OUTFITS.map((outfit) => {
              const unlocked = unlockedOutfits.includes(outfit.id);
              const selected = outfitId === outfit.id;
              const isPending = pendingItem?.kind === 'outfit' && pendingItem.id === outfit.id;
              const affordable = outfit.price !== undefined && totalCoins >= outfit.price;
              return (
                <button
                  key={outfit.id}
                  type="button"
                  onClick={() => handleOutfitClick(outfit)}
                  className={`relative flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                    selected
                      ? 'border-amber-300 bg-amber-500/18 text-white ring-1 ring-amber-300/60'
                      : isPending
                        ? 'border-emerald-400 bg-emerald-500/15 text-white ring-1 ring-emerald-400/60'
                        : unlocked
                          ? 'border-white/10 bg-slate-800/80 text-slate-200 hover:bg-slate-800 hover:border-white/25'
                          : 'border-white/10 bg-slate-900/75 text-slate-300 hover:border-amber-400/45 hover:text-white'
                  }`}
                >
                  <div
                    className="relative flex h-7 w-7 items-center justify-center rounded-full shadow-inner border border-white/30"
                    style={{ backgroundColor: outfit.swatch }}
                  >
                    {selected && (
                      <Check className="h-3.5 w-3.5 text-white stroke-[3] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
                    )}
                    {!unlocked && (
                      <Lock className="h-3.5 w-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
                    )}
                  </div>
                  <span className="w-full truncate text-[11px] font-semibold leading-none">
                    {outfit.name === 'Gold Champion' ? 'Gold' : outfit.name}
                  </span>
                  {!unlocked && outfit.price !== undefined && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[10px] font-bold leading-none tabular-nums ${
                        affordable ? 'text-emerald-300' : 'text-amber-300/90'
                      }`}
                    >
                      <Coins className="h-2.5 w-2.5" />
                      {outfit.price}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Head & Back Gear Accessories (3x2 symmetrical grid) */}
        <div className="mt-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Gear Accessories
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ACCESSORIES.map((acc) => {
              const unlocked = unlockedAccessories.includes(acc.id);
              const selected = accessoryId === acc.id;
              const isPending = pendingItem?.kind === 'accessory' && pendingItem.id === acc.id;
              const affordable = acc.price !== undefined && totalCoins >= acc.price;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleAccessoryClick(acc)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                    selected
                      ? 'border-amber-300 bg-amber-400 text-slate-950 font-extrabold'
                      : isPending
                        ? 'border-emerald-400 bg-emerald-500/18 text-white ring-1 ring-emerald-400/60'
                        : unlocked
                          ? 'border-white/10 bg-slate-800/80 text-slate-100 hover:bg-slate-800 hover:border-white/25'
                          : 'border-white/10 bg-slate-900/75 text-slate-300 hover:border-amber-400/45 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1 text-xs font-bold leading-none">
                    {!unlocked && <Lock className="h-3 w-3 shrink-0" />}
                    <span>{acc.shortLabel}</span>
                  </div>
                  {!unlocked && acc.price !== undefined && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[10px] font-bold leading-none tabular-nums ${
                        affordable ? 'text-emerald-300' : 'text-amber-300/90'
                      }`}
                    >
                      <Coins className="h-2.5 w-2.5" />
                      {acc.price}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Street Theme (Time of Day) */}
        <div className="mt-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            Street Theme
          </div>
          <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-950/60 p-1 border border-white/10">
            {THEME_OPTIONS.map((t) => {
              const Icon = t.icon;
              const active = timeMode === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => onSelectTimeMode(t.value)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 ${
                    active
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.label}</span>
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
