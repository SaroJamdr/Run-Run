import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clock,
  Coins,
  Flame,
  Gift,
  Heart,
  HelpCircle,
  Home,
  LogOut,
  Magnet,
  MessageSquareQuote,
  Music,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Shirt,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { AchievementsModal } from './components/AchievementsModal';
import { AudioSliders } from './components/AudioSliders';
import { CustomizeModal } from './components/CustomizeModal';
import { DailyCheckInModal } from './components/DailyCheckInModal';
import { ExitConfirmModal, ExitConfirmMode } from './components/ExitConfirmModal';
import { SettingsModal } from './components/SettingsModal';
import { GameEngine } from './game/engine';
import { haptics } from './game/haptics';
import { memes } from './game/memes';
import { GameRenderer } from './game/renderer';
import { sound } from './game/sound';
import {
  AccessoryId,
  DailyReward,
  HudSnapshot,
  ONCOMING_META,
  OutfitId,
  SCENARIOS,
  SkillId,
  SKILLS,
  TimeMode,
  WORLD,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  state: 'TITLE_MENU',
  score: 0,
  distance: 0,
  coins: 0,
  bestScore: 0,
  bestDistance: 0,
  totalCoins: 0,
  canRevive: false,
  revivedThisRun: false,
  reviveCost: WORLD.REVIVE_COST,
  isNewBest: false,
  speedPct: 0,
  crashReason: null,
  crashVariant: null,
  combo: 1,
  comboProgress: 0,
  nearMissCount: 0,
  powerUps: {
    magnetTime: 0,
    magnetMax: WORLD.MAGNET_DURATION,
    doubleTime: 0,
    doubleMax: WORLD.DOUBLE_DURATION,
    hasShield: false,
  },
  skills: {
    charge: 0,
    ready: false,
    activeSkill: null,
    activeTime: 0,
    activeMax: 0,
    selectedSkill: 'dash',
    usesLeft: WORLD.SKILL_MAX_USES_PER_RUN,
    maxUses: WORLD.SKILL_MAX_USES_PER_RUN,
  },
  timeMode: 'auto',
  biomeId: 'gully',
  scenarioId: 'village',
  outfitId: 'orange',
  accessoryId: 'none',
  milestoneBanner: null,
  startHint: null,
  crashMeme: null,
  gameOverMeme: null,
  memeCaption: null,
  memesEnabled: true,
  streak: {
    currentStreak: 0,
    longestStreak: 0,
    lastClaimDate: null,
    cycleDay: 0,
    canClaimToday: false,
    nextClaimDay: 1,
    unlockedOutfits: ['orange', 'mint', 'cobalt', 'crimson', 'berry'],
    unlockedAccessories: ['none'],
  },
  achievements: {
    unlockedCount: 0,
    totalCount: 14,
    unclaimedCount: 0,
    lifetimeDistance: 0,
    lifetimeCoinsEarned: 0,
    lifetimeNearMisses: 0,
    items: [],
  },
  achievementToast: null,
  runBadgesUnlocked: 0,
  missions: {
    date: '',
    unclaimedCount: 0,
    completedCount: 0,
    items: [],
  },
  runMissionsCompleted: 0,
};

type ActiveControl = 'left' | 'right' | 'jump' | 'slide' | null;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; fired: boolean } | null>(null);
  const keyFlashTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(() => sound.isMusicMuted());
  const [musicVolume, setMusicVolume] = useState(() => sound.getMusicVolume());
  const [sfxVolume, setSfxVolume] = useState(() => sound.getSfxVolume());
  const [activeControl, setActiveControl] = useState<ActiveControl>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [exitConfirmMode, setExitConfirmMode] = useState<ExitConfirmMode | null>(null);
  const [hasExited, setHasExited] = useState(false);
  const [justClaimedReward, setJustClaimedReward] = useState<DailyReward | null>(null);
  const guidePausedGameRef = useRef(false);
  const dailyPausedGameRef = useRef(false);
  const achievementsPausedGameRef = useRef(false);
  const exitPausedGameRef = useRef(false);
  const isExitingRef = useRef(false);
  const hasAutoPromptedRef = useRef(false);

  const flashControl = useCallback((control: Exclude<ActiveControl, null>) => {
    setActiveControl(control);
    if (keyFlashTimerRef.current) {
      window.clearTimeout(keyFlashTimerRef.current);
    }
    keyFlashTimerRef.current = window.setTimeout(() => {
      setActiveControl(null);
    }, 150);
  }, []);

  const triggerLeft = useCallback(() => {
    engineRef.current?.moveLeft();
    flashControl('left');
  }, [flashControl]);

  const triggerRight = useCallback(() => {
    engineRef.current?.moveRight();
    flashControl('right');
  }, [flashControl]);

  const triggerJump = useCallback(() => {
    engineRef.current?.jump();
    flashControl('jump');
  }, [flashControl]);

  const triggerSlide = useCallback(() => {
    engineRef.current?.slide();
    flashControl('slide');
  }, [flashControl]);

  const handleActivateSkill = useCallback((id?: SkillId) => {
    engineRef.current?.activateSkill(id);
  }, []);

  const handleStart = useCallback(() => {
    setShowCustomize(false);
    setShowGuide(false);
    setShowDailyModal(false);
    setShowAchievements(false);
    setShowSettings(false);
    engineRef.current?.startGame();
  }, []);

  const handleRevive = useCallback(() => {
    haptics.tap();
    engineRef.current?.reviveRun();
  }, []);

  const handleGoToTitle = useCallback(() => {
    setShowGuide(false);
    setShowCustomize(false);
    setShowAchievements(false);
    setShowSettings(false);
    setExitConfirmMode(null);
    dailyPausedGameRef.current = false;
    guidePausedGameRef.current = false;
    achievementsPausedGameRef.current = false;
    exitPausedGameRef.current = false;
    engineRef.current?.goToTitle();
  }, []);

  const handleRequestQuitRun = useCallback(() => {
    haptics.tap();
    if (engineRef.current?.state === 'PLAYING') {
      engineRef.current.togglePause();
      exitPausedGameRef.current = true;
    } else {
      exitPausedGameRef.current = false;
    }
    setExitConfirmMode('quit_run');
  }, []);

  const handleRequestExitGame = useCallback(() => {
    haptics.tap();
    if (engineRef.current?.state === 'PLAYING') {
      engineRef.current.togglePause();
      exitPausedGameRef.current = true;
    } else {
      exitPausedGameRef.current = false;
    }
    setExitConfirmMode('exit_game');
  }, []);

  const handleCancelExit = useCallback(() => {
    haptics.tap();
    setExitConfirmMode(null);
    if (exitPausedGameRef.current && engineRef.current?.state === 'PAUSED') {
      engineRef.current.togglePause();
    }
    exitPausedGameRef.current = false;
  }, []);

  const handleConfirmExit = useCallback(() => {
    haptics.tap();
    if (exitConfirmMode === 'quit_run') {
      handleGoToTitle();
      return;
    }
    sound.stopMusic();
    sound.stopAmbience();
    memes.cancel();
    setShowGuide(false);
    setShowCustomize(false);
    setShowDailyModal(false);
    setShowAchievements(false);
    setExitConfirmMode(null);
    dailyPausedGameRef.current = false;
    guidePausedGameRef.current = false;
    achievementsPausedGameRef.current = false;
    exitPausedGameRef.current = false;
    engineRef.current?.goToTitle();

    // Never close the tab — navigate cleanly back to the page the user came from.
    isExitingRef.current = true;
    const hadGuard = Boolean(window.history.state?.gullyDashGuard);
    const stepsBack = hadGuard ? -2 : -1;
    const canGoBack = window.history.length > (hadGuard ? 2 : 1);

    if (canGoBack) {
      try {
        window.history.go(stepsBack);
      } catch {
        // Fallback screen shown below if history navigation is restricted.
      }
      // If the browser stays on this page (e.g., sandboxed iframe), show the return screen.
      window.setTimeout(() => {
        if (isExitingRef.current) {
          setHasExited(true);
        }
      }, 300);
      return;
    }

    // No prior history entry: return to referrer page if available, else show in-tab screen.
    const ref = document.referrer;
    if (ref && ref !== window.location.href) {
      try {
        const refUrl = new URL(ref);
        if (refUrl.protocol === 'http:' || refUrl.protocol === 'https:') {
          window.location.href = ref;
          return;
        }
      } catch {
        // Invalid referrer URL; fall back cleanly.
      }
    }

    setHasExited(true);
  }, [exitConfirmMode, handleGoToTitle]);

  const handleRejoinGame = useCallback(() => {
    haptics.tap();
    isExitingRef.current = false;
    setHasExited(false);
    setExitConfirmMode(null);
    engineRef.current?.goToTitle();
    try {
      if (!window.history.state?.gullyDashGuard) {
        window.history.pushState({ gullyDashGuard: true }, '');
      }
    } catch {
      // Ignore restricted history APIs
    }
  }, []);

  const handleOpenCustomize = useCallback(() => {
    if (engineRef.current?.state === 'GAME_OVER' || engineRef.current?.state === 'PAUSED') {
      engineRef.current.goToTitle();
    }
    setShowGuide(false);
    setShowDailyModal(false);
    setShowCustomize(true);
  }, []);

  const handleCloseCustomize = useCallback(() => {
    setShowCustomize(false);
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = sound.toggleMute();
    if (next) {
      memes.cancel();
    }
    setMuted(next);
  }, []);

  const handleToggleMusic = useCallback(() => {
    const next = sound.toggleMusic();
    setMusicMuted(next);
    setMusicVolume(sound.getMusicVolume());
  }, []);

  const handleMusicVolumeChange = useCallback((value: number) => {
    const clamped = sound.setMusicVolume(value);
    setMusicVolume(clamped);
    setMusicMuted(sound.isMusicMuted());
    if (clamped > 0 && muted) {
      sound.toggleMute();
      setMuted(false);
    }
  }, [muted]);

  const handleSfxVolumeChange = useCallback((value: number) => {
    const clamped = sound.setSfxVolume(value);
    setSfxVolume(clamped);
    if (clamped <= 0.001) {
      memes.cancel();
    } else if (muted) {
      sound.toggleMute();
      setMuted(false);
    }
  }, [muted]);

  const handleSfxPreview = useCallback(() => {
    sound.unlock();
    sound.playCoin();
  }, []);

  const handleOpenSettings = useCallback(() => {
    setShowCustomize(false);
    setShowGuide(false);
    setShowDailyModal(false);
    setShowAchievements(false);
    setShowSettings(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setShowSettings(false);
  }, []);

  const handleToggleMemes = useCallback(() => {
    engineRef.current?.toggleMemesEnabled();
  }, []);

  const handleTimeMode = useCallback((mode: TimeMode) => {
    engineRef.current?.setTimeMode(mode);
  }, []);

  const handleOpenDaily = useCallback(() => {
    if (engineRef.current?.state === 'PLAYING') {
      engineRef.current.togglePause();
      dailyPausedGameRef.current = true;
    } else {
      dailyPausedGameRef.current = false;
    }
    setShowCustomize(false);
    setShowGuide(false);
    setJustClaimedReward(null);
    setShowDailyModal(true);
  }, []);

  const handleCloseDaily = useCallback(() => {
    setShowDailyModal(false);
    setJustClaimedReward(null);
    if (dailyPausedGameRef.current && engineRef.current?.state === 'PAUSED') {
      engineRef.current.togglePause();
    }
    dailyPausedGameRef.current = false;
  }, []);

  const handleClaimDaily = useCallback(() => {
    const reward = engineRef.current?.claimDailyReward();
    if (reward) {
      setJustClaimedReward(reward);
    }
  }, []);

  const handleOpenAchievements = useCallback(() => {
    if (engineRef.current?.state === 'PLAYING') {
      engineRef.current.togglePause();
      achievementsPausedGameRef.current = true;
    } else {
      achievementsPausedGameRef.current = false;
    }
    setShowCustomize(false);
    setShowGuide(false);
    setShowDailyModal(false);
    setShowAchievements(true);
  }, []);

  const handleCloseAchievements = useCallback(() => {
    setShowAchievements(false);
    if (achievementsPausedGameRef.current && engineRef.current?.state === 'PAUSED') {
      engineRef.current.togglePause();
    }
    achievementsPausedGameRef.current = false;
  }, []);

  const handleClaimAchievement = useCallback((id: string) => {
    engineRef.current?.claimAchievement(id);
  }, []);

  const handleClaimAllAchievements = useCallback(() => {
    engineRef.current?.claimAllAchievements();
  }, []);

  const handleClaimMission = useCallback((id: string) => {
    engineRef.current?.claimMission(id);
  }, []);

  const handleOutfit = useCallback((id: OutfitId) => {
    if (!hud.streak.unlockedOutfits.includes(id)) return;
    engineRef.current?.setOutfit(id);
  }, [hud.streak.unlockedOutfits]);

  const handleAccessory = useCallback((id: AccessoryId) => {
    if (!hud.streak.unlockedAccessories.includes(id)) return;
    engineRef.current?.setAccessory(id);
  }, [hud.streak.unlockedAccessories]);

  const handleBuyOutfit = useCallback((id: OutfitId) => {
    return engineRef.current?.buyOutfit(id) ?? false;
  }, []);

  const handleBuyAccessory = useCallback((id: AccessoryId) => {
    return engineRef.current?.buyAccessory(id) ?? false;
  }, []);

  const handleOpenGuide = useCallback(() => {
    if (engineRef.current?.state === 'PLAYING') {
      engineRef.current.togglePause();
      guidePausedGameRef.current = true;
    } else {
      guidePausedGameRef.current = false;
    }
    setShowGuide(true);
  }, []);

  const handleCloseGuide = useCallback(() => {
    setShowGuide(false);
    if (guidePausedGameRef.current && engineRef.current?.state === 'PAUSED') {
      engineRef.current.togglePause();
    }
    guidePausedGameRef.current = false;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let autoOpenTimer: number | null = null;
    const engine = new GameEngine((snapshot) => {
      setHud(snapshot);
      if (
        !hasAutoPromptedRef.current &&
        snapshot.state === 'TITLE_MENU' &&
        snapshot.streak.canClaimToday
      ) {
        hasAutoPromptedRef.current = true;
        autoOpenTimer = window.setTimeout(() => {
          setShowDailyModal(true);
        }, 200);
      }
    });
    const renderer = new GameRenderer();
    engineRef.current = engine;
    rendererRef.current = renderer;

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderer.resize(w, h);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(0.1, rawDt)) : 0;
      lastTime = now;
      engine.update(dt);
      renderer.render(ctx, engine);
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      sound.stopMusic();
      sound.stopAmbience();
      memes.cancel();
      if (autoOpenTimer !== null) {
        window.clearTimeout(autoOpenTimer);
      }
      if (keyFlashTimerRef.current) {
        window.clearTimeout(keyFlashTimerRef.current);
      }
    };
  }, []);

  // Warn before accidentally closing/refreshing the browser tab during an active or paused run
  useEffect(() => {
    if (hasExited) return;
    const isRunActive = hud.state === 'PLAYING' || hud.state === 'PAUSED';
    if (!isRunActive) return;

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isExitingRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasExited, hud.state]);

  // Intercept browser/device Back button so it opens the confirmation popup instead of exiting directly
  const exitGuardStateRef = useRef({
    hasExited,
    exitConfirmMode,
    showDailyModal,
    showCustomize,
    showAchievements,
    showGuide,
    showSettings,
    handleCancelExit,
    handleCloseDaily,
    handleCloseCustomize,
    handleCloseAchievements,
    handleCloseGuide,
    handleCloseSettings,
    handleRequestExitGame,
    handleRequestQuitRun,
  });

  exitGuardStateRef.current = {
    hasExited,
    exitConfirmMode,
    showDailyModal,
    showCustomize,
    showAchievements,
    showGuide,
    showSettings,
    handleCancelExit,
    handleCloseDaily,
    handleCloseCustomize,
    handleCloseAchievements,
    handleCloseGuide,
    handleCloseSettings,
    handleRequestExitGame,
    handleRequestQuitRun,
  };

  useEffect(() => {
    try {
      if (!window.history.state?.gullyDashGuard) {
        window.history.pushState({ gullyDashGuard: true }, '');
      }
    } catch {
      // Ignore if History API is unavailable
    }

    const onPopState = () => {
      const ctx = exitGuardStateRef.current;
      if (ctx.hasExited || isExitingRef.current) return;

      try {
        window.history.pushState({ gullyDashGuard: true }, '');
      } catch {
        // Ignore
      }

      if (ctx.exitConfirmMode) {
        ctx.handleCancelExit();
        return;
      }
      if (ctx.showSettings) {
        ctx.handleCloseSettings();
        return;
      }
      if (ctx.showDailyModal) {
        ctx.handleCloseDaily();
        return;
      }
      if (ctx.showCustomize) {
        ctx.handleCloseCustomize();
        return;
      }
      if (ctx.showAchievements) {
        ctx.handleCloseAchievements();
        return;
      }
      if (ctx.showGuide) {
        ctx.handleCloseGuide();
        return;
      }

      const gameState = engineRef.current?.state;
      if (gameState === 'PLAYING' || gameState === 'PAUSED') {
        ctx.handleRequestQuitRun();
      } else {
        ctx.handleRequestExitGame();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      const eng = engineRef.current;
      if (!eng) return;

      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(key)) {
        e.preventDefault();
      }

      if (e.repeat) return;

      if (hasExited) {
        if (key === 'Enter' || key === ' ') {
          handleRejoinGame();
        }
        return;
      }

      if (exitConfirmMode) {
        if (key === 'Escape') {
          handleCancelExit();
        }
        return;
      }

      if (showDailyModal) {
        if (key === 'Escape') {
          handleCloseDaily();
        } else if (key === 'Enter' || key === ' ') {
          if (hud.streak.canClaimToday) {
            handleClaimDaily();
          } else {
            handleCloseDaily();
          }
        }
        return;
      }

      if (showCustomize) {
        if (key === 'Escape' || key === 'Enter') {
          handleCloseCustomize();
        }
        return;
      }

      if (showAchievements) {
        if (key === 'Escape') {
          handleCloseAchievements();
        }
        return;
      }

      if (showSettings) {
        if (key === 'Escape') {
          handleCloseSettings();
        }
        return;
      }

      if (showGuide) {
        if (key === 'Escape' || key === 'Enter' || key === ' ') {
          handleCloseGuide();
        }
        return;
      }

      if (key === 'm' || key === 'M') {
        handleToggleMute();
        return;
      }

      if (key === 'Escape' && (eng.state === 'TITLE_MENU' || eng.state === 'GAME_OVER')) {
        handleRequestExitGame();
        return;
      }

      if (key === 'p' || key === 'P' || key === 'Escape') {
        if (eng.state === 'PLAYING' || eng.state === 'PAUSED') {
          eng.togglePause();
        }
        return;
      }

      if (eng.state === 'TITLE_MENU' || eng.state === 'GAME_OVER') {
        if (key === 'Enter' || key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
          eng.startGame();
        }
        return;
      }

      if (eng.state === 'PAUSED') {
        if (key === 'Enter' || key === ' ') {
          eng.togglePause();
        }
        return;
      }

      if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        triggerLeft();
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        triggerRight();
      } else if (key === 'ArrowUp' || key === 'w' || key === 'W' || key === ' ') {
        triggerJump();
      } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
        triggerSlide();
      } else if (key === '1' || key === 'e' || key === 'E') {
        handleActivateSkill('dash');
      } else if (key === '2' || key === 'q' || key === 'Q') {
        handleActivateSkill('shockwave');
      } else if (key === '3' || key === 'f' || key === 'F') {
        handleActivateSkill('slowmo');
      } else if (key === 'Shift') {
        handleActivateSkill();
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exitConfirmMode, handleActivateSkill, handleCancelExit, handleClaimDaily, handleCloseAchievements, handleCloseCustomize, handleCloseDaily, handleCloseGuide, handleCloseSettings, handleRejoinGame, handleRequestExitGame, handleToggleMute, hasExited, hud.streak.canClaimToday, showAchievements, showCustomize, showDailyModal, showGuide, showSettings, triggerJump, triggerLeft, triggerRight, triggerSlide]);

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (engineRef.current?.state !== 'PLAYING') return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, fired: false };
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = swipeStartRef.current;
    if (!start || start.fired) return;
    if (engineRef.current?.state !== 'PLAYING') return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const threshold = 22;

    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      start.fired = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) triggerLeft();
        else triggerRight();
      } else if (dy < 0) {
        triggerJump();
      } else {
        triggerSlide();
      }
    }
  };

  const onCanvasPointerUp = () => {
    swipeStartRef.current = null;
  };

  const obstacleLabel = (() => {
    if (hud.crashVariant && ONCOMING_META[hud.crashVariant]) {
      return ONCOMING_META[hud.crashVariant].label;
    }
    const r = hud.crashReason;
    const s = hud.scenarioId;
    if (s === 'village') {
      if (r === 'barrier_low') return 'Wood fence hit';
      if (r === 'drum_low') return 'Clay pots hit';
      if (r === 'crate_tall') return 'Hay stack hit';
      if (r === 'cart_tall' || r === 'chai_stall' || r === 'auto_rickshaw') return 'Bullock cart hit';
      if (r === 'van_moving') return 'Tractor trolley hit';
      if (r === 'auto_moving') return 'Farm jeep hit';
      if (r === 'sign_high' || r === 'awning_high') return 'Bamboo gate hit';
    } else if (s === 'jungle') {
      if (r === 'barrier_low') return 'Fallen log hit';
      if (r === 'drum_low') return 'Jungle rocks hit';
      if (r === 'crate_tall' || r === 'auto_rickshaw') return 'Stone monolith hit';
      if (r === 'cart_tall' || r === 'chai_stall') return 'Tree stump hit';
      if (r === 'van_moving' || r === 'auto_moving') return 'Safari jeep hit';
      if (r === 'sign_high' || r === 'awning_high') return 'Low vine branch hit';
    } else if (s === 'lakeside') {
      if (r === 'barrier_low') return 'Rowboat hull hit';
      if (r === 'drum_low') return 'Mooring buoys hit';
      if (r === 'crate_tall') return 'Fishing crates hit';
      if (r === 'cart_tall' || r === 'chai_stall' || r === 'auto_rickshaw') return 'Jetty kiosk hit';
      if (r === 'van_moving' || r === 'auto_moving') return 'Coastal van hit';
      if (r === 'sign_high' || r === 'awning_high') return 'Fishing net hit';
    } else if (s === 'bridge') {
      if (r === 'barrier_low') return 'Concrete divider hit';
      if (r === 'drum_low') return 'Bridge cones hit';
      if (r === 'crate_tall' || r === 'cart_tall' || r === 'chai_stall' || r === 'auto_rickshaw') return 'Toll kiosk hit';
      if (r === 'van_moving' || r === 'auto_moving') return 'Bridge traffic hit';
      if (r === 'sign_high' || r === 'awning_high') return 'Steel gantry hit';
    } else if (s === 'hillside') {
      if (r === 'barrier_low') return 'Stone wall hit';
      if (r === 'drum_low') return 'Slate rocks hit';
      if (r === 'crate_tall' || r === 'auto_rickshaw') return 'Mountain boulder hit';
      if (r === 'cart_tall' || r === 'chai_stall') return 'Tea kiosk hit';
      if (r === 'van_moving' || r === 'auto_moving') return 'Mountain jeep hit';
      if (r === 'sign_high' || r === 'awning_high') return 'Prayer-flag arch hit';
    }
    if (r === 'barrier_low') return 'Road barrier hit';
    if (r === 'drum_low') return 'Hazard drums hit';
    if (r === 'crate_tall') return 'Cargo crate hit';
    if (r === 'cart_tall') return 'Street stall hit';
    if (r === 'auto_rickshaw') return 'Auto-rickshaw hit';
    if (r === 'auto_moving') return 'Moving auto hit';
    if (r === 'chai_stall') return 'Chai stall hit';
    if (r === 'van_moving') return 'Moving van hit';
    if (r === 'sign_high') return 'Overhead sign hit';
    if (r === 'awning_high') return 'Overhead arch hit';
    return 'Obstacle hit';
  })();

  const totalUnclaimed = hud.achievements.unclaimedCount + hud.missions.unclaimedCount;
  const activeScenario = SCENARIOS.find((s) => s.id === hud.scenarioId) ?? SCENARIOS[0];

  const hasActivePowerUp =
    hud.powerUps.hasShield || hud.powerUps.magnetTime > 0 || hud.powerUps.doubleTime > 0;

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-slate-900 text-white">
      <canvas
        ref={canvasRef}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
        onPointerCancel={onCanvasPointerUp}
        className="block w-full h-full cursor-pointer touch-none select-none"
        aria-label="Gully Dash game canvas"
      />

      {/* Minimal top HUD bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between px-4 pt-3 sm:px-6 sm:pt-4">
        <div className="flex flex-col gap-1 drop-shadow-[0_2px_6px_rgba(15,23,42,0.65)]">
          {hud.state !== 'TITLE_MENU' ? (
            <>
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums leading-none text-white">
                  {hud.score.toLocaleString()}
                </span>
                <span className="text-xs sm:text-sm font-medium text-white/90 tabular-nums">
                  {hud.distance} m
                </span>
                {hud.combo > 1 && hud.state === 'PLAYING' && (
                  <span className="font-display text-sm font-extrabold text-amber-300 tabular-nums">
                    {hud.combo}× combo
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs sm:text-sm font-medium text-amber-200 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  {hud.coins}
                </span>
                {hud.bestScore > 0 && (
                  <span className="text-white/80">
                    Best {hud.bestScore.toLocaleString()}
                  </span>
                )}
                {hud.state === 'PLAYING' && (
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: activeScenario.accent }}
                  >
                    {activeScenario.name}
                  </span>
                )}
              </div>

              {hud.combo > 1 && hud.state === 'PLAYING' && (
                <div className="h-1 w-28 overflow-hidden rounded-full bg-slate-950/50">
                  <div
                    className="h-full bg-amber-300 transition-[width] duration-75"
                    style={{ width: `${Math.max(0, Math.min(100, hud.comboProgress * 100))}%` }}
                  />
                </div>
              )}

              {hasActivePowerUp && hud.state === 'PLAYING' && (
                <div className="mt-1 flex flex-col gap-1.5">
                  {hud.powerUps.hasShield && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-200">
                      <Shield className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                      <span>Shield ready</span>
                    </div>
                  )}
                  {hud.powerUps.magnetTime > 0 && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-rose-200">
                      <Magnet className="h-3.5 w-3.5 text-rose-300 shrink-0" aria-hidden="true" />
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-950/55">
                        <div
                          className="h-full bg-rose-400 transition-[width] duration-75"
                          style={{
                            width: `${(hud.powerUps.magnetTime / hud.powerUps.magnetMax) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="tabular-nums">{hud.powerUps.magnetTime.toFixed(1)}s</span>
                    </div>
                  )}
                  {hud.powerUps.doubleTime > 0 && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
                      <Zap className="h-3.5 w-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-950/55">
                        <div
                          className="h-full bg-emerald-400 transition-[width] duration-75"
                          style={{
                            width: `${(hud.powerUps.doubleTime / hud.powerUps.doubleMax) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="tabular-nums">2× {hud.powerUps.doubleTime.toFixed(1)}s</span>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <span className="hidden sm:inline font-display text-lg sm:text-xl font-bold tracking-tight text-white/95 drop-shadow-[0_2px_6px_rgba(15,23,42,0.5)]">
              Gully Dash
            </span>
          )}
        </div>

        {/* Right: Front-page controls (hidden during active gameplay); Pause button while running */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {hud.state === 'TITLE_MENU' && (
            <>
              <button
                type="button"
                onClick={handleOpenAchievements}
                aria-label={
                  totalUnclaimed > 0
                    ? `${totalUnclaimed} rewards ready to claim`
                    : 'Daily missions and badges'
                }
                title="Missions & Badges"
                className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-slate-900/45 text-amber-300 backdrop-blur-sm border border-white/20 transition-transform active:scale-95 hover:bg-slate-900/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Trophy className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                {totalUnclaimed > 0 && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-400 px-1 text-[9px] font-extrabold text-slate-950 ring-2 ring-slate-900 tabular-nums"
                  >
                    {totalUnclaimed}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenDaily}
                aria-label={hud.streak.canClaimToday ? 'Daily reward ready to claim' : 'Daily check-in streak'}
                title="Daily check-in rewards"
                className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-slate-900/45 text-amber-200 backdrop-blur-sm border border-white/20 transition-transform active:scale-95 hover:bg-slate-900/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Gift className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                {hud.streak.canClaimToday && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-orange-400 ring-2 ring-slate-900 animate-pulse"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenGuide}
                aria-label="How to play"
                title="How to play"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-slate-900/45 text-white backdrop-blur-sm border border-white/20 transition-transform active:scale-95 hover:bg-slate-900/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              >
                <HelpCircle className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
              </button>

              <button
                type="button"
                onClick={handleToggleMemes}
                aria-label={hud.memesEnabled ? 'Mute Hindi meme reactions' : 'Unmute Hindi meme reactions'}
                title={hud.memesEnabled ? 'Meme reactions on' : 'Meme reactions off'}
                className={`relative hidden sm:flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl backdrop-blur-sm border transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                  hud.memesEnabled
                    ? 'bg-slate-900/45 text-orange-200 border-white/20 hover:bg-slate-900/65'
                    : 'bg-slate-900/45 text-white/45 border-white/15 hover:bg-slate-900/65'
                }`}
              >
                <MessageSquareQuote className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                {!hud.memesEnabled && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute h-0.5 w-6 -rotate-45 rounded-full bg-rose-400"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleMusic}
                aria-label={musicMuted ? 'Unmute background music' : 'Mute background music'}
                title={musicMuted ? 'Music off' : 'Music on'}
                className={`relative hidden sm:flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl backdrop-blur-sm border transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                  musicMuted
                    ? 'bg-slate-900/45 text-white/45 border-white/15 hover:bg-slate-900/65'
                    : 'bg-slate-900/45 text-amber-200 border-white/20 hover:bg-slate-900/65'
                }`}
              >
                <Music className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                {musicMuted && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute h-0.5 w-6 -rotate-45 rounded-full bg-rose-400"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute all audio' : 'Mute all audio'}
                title={muted ? 'Audio muted' : 'Audio on'}
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-slate-900/45 text-white backdrop-blur-sm border border-white/20 transition-transform active:scale-95 hover:bg-slate-900/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              >
                {muted ? <VolumeX className="h-[18px] w-[18px] sm:h-5 sm:w-5" /> : <Volume2 className="h-[18px] w-[18px] sm:h-5 sm:w-5" />}
              </button>

              <button
                type="button"
                onClick={handleOpenSettings}
                aria-label="Settings"
                title="Settings & Volume"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-slate-900/45 text-white backdrop-blur-sm border border-white/20 transition-transform active:scale-95 hover:bg-slate-900/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Settings className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
              </button>

              <button
                type="button"
                onClick={handleRequestExitGame}
                aria-label="Exit game"
                title="Exit game"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-slate-900/45 text-rose-200 backdrop-blur-sm border border-white/20 transition-all active:scale-95 hover:bg-rose-500/35 hover:border-rose-300/45 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              >
                <LogOut className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
              </button>
            </>
          )}

          {(hud.state === 'PLAYING' || hud.state === 'PAUSED') && (
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={hud.state === 'PAUSED' ? 'Resume game' : 'Pause game'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/45 text-white backdrop-blur-sm border border-white/20 transition-transform active:scale-95 hover:bg-slate-900/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              {hud.state === 'PAUSED' ? <Play className="h-5 w-5 fill-current" /> : <Pause className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Live start-of-run contextual How-to-Play hint (positioned cleanly in sky area) */}
      {hud.state === 'PLAYING' && hud.startHint && !hud.milestoneBanner && (
        <div className="pointer-events-none fixed inset-x-0 top-16 sm:top-20 z-20 flex justify-center px-4">
          <div
            className={`flex items-center gap-3 rounded-2xl border px-4 py-2 backdrop-blur-sm shadow-lg ${
              hud.startHint.kind === 'jump'
                ? 'bg-slate-950/72 border-amber-400/70 text-amber-100'
                : hud.startHint.kind === 'slide'
                  ? 'bg-slate-950/72 border-sky-400/70 text-sky-100'
                  : hud.startHint.kind === 'dodge'
                    ? 'bg-slate-950/72 border-rose-400/70 text-rose-100'
                    : 'bg-slate-950/68 border-white/25 text-white'
            }`}
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold ${
                hud.startHint.kind === 'jump'
                  ? 'bg-amber-400 text-slate-950'
                  : hud.startHint.kind === 'slide'
                    ? 'bg-sky-400 text-slate-950'
                    : hud.startHint.kind === 'dodge'
                      ? 'bg-rose-400 text-slate-950'
                      : 'bg-orange-500 text-white'
              }`}
            >
              {hud.startHint.kind === 'jump' ? (
                <ArrowUp className="h-5 w-5 stroke-[3]" />
              ) : hud.startHint.kind === 'slide' ? (
                <ArrowDown className="h-5 w-5 stroke-[3]" />
              ) : (
                <span className="flex items-center">
                  <ArrowLeft className="h-4 w-4 stroke-[2.75]" />
                  <ArrowRight className="h-4 w-4 stroke-[2.75]" />
                </span>
              )}
            </span>
            <div className="flex flex-col leading-tight">
              <span className="font-display text-sm sm:text-base font-extrabold tracking-tight">
                {hud.startHint.kind === 'jump' ? (
                  <>
                    <span className="md:hidden">Swipe Up — </span>
                    <span className="hidden md:inline">Press ↑ — </span>
                    {hud.startHint.title}
                  </>
                ) : hud.startHint.kind === 'slide' ? (
                  <>
                    <span className="md:hidden">Swipe Down — </span>
                    <span className="hidden md:inline">Press ↓ — </span>
                    {hud.startHint.title}
                  </>
                ) : hud.startHint.kind === 'dodge' ? (
                  <>
                    <span className="md:hidden">Swipe Left/Right — </span>
                    <span className="hidden md:inline">Press ← / → — </span>
                    {hud.startHint.title}
                  </>
                ) : (
                  hud.startHint.title
                )}
              </span>
              <span className="text-xs font-medium text-white/80">
                {hud.startHint.action}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Milestone celebration banner */}
      {hud.state === 'PLAYING' && hud.milestoneBanner && (
        <div className="pointer-events-none fixed inset-x-0 top-16 sm:top-20 z-20 flex justify-center">
          <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-200 drop-shadow-[0_4px_14px_rgba(15,23,42,0.75)] animate-bounce">
            {hud.milestoneBanner}
          </div>
        </div>
      )}

      {/* Live comic meme caption pop-up during active gameplay */}
      {hud.state === 'PLAYING' && hud.memeCaption && !hud.achievementToast && (
        <div
          key={hud.memeCaption.nonce}
          className={`pointer-events-none fixed inset-x-0 z-20 flex justify-center px-4 ${
            hud.milestoneBanner ? 'top-36 sm:top-40' : 'top-24 sm:top-28'
          }`}
        >
          <div
            className={`rounded-xl border px-3.5 py-1.5 font-display text-xs sm:text-sm font-extrabold tracking-wide uppercase shadow-xl backdrop-blur-sm ${
              hud.memeCaption.mood === 'save'
                ? 'border-sky-300/70 bg-slate-950/84 text-sky-200'
                : hud.memeCaption.mood === 'biome'
                  ? 'border-fuchsia-300/70 bg-slate-950/84 text-fuchsia-200'
                  : 'border-amber-300/70 bg-slate-950/84 text-amber-200'
            }`}
          >
            “{hud.memeCaption.text}”
          </div>
        </div>
      )}

      {/* Achievement & mission unlock toast */}
      {hud.achievementToast && (
        <div
          key={hud.achievementToast.nonce}
          className="pointer-events-none fixed inset-x-0 top-24 sm:top-28 z-30 flex justify-center px-4"
        >
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300/75 bg-slate-950/88 px-4 py-2.5 shadow-xl backdrop-blur-md">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950">
              <Trophy className="h-4 w-4 stroke-[2.5]" />
            </span>
            <div className="flex flex-col leading-tight">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {hud.achievementToast.title.startsWith('Mission:')
                  ? 'Mission Complete!'
                  : 'Badge Unlocked!'}
              </span>
              <span className="font-display text-sm font-extrabold text-white">
                {hud.achievementToast.title.replace(/^Mission:\s*/, '')}{' '}
                <span className="text-emerald-300 tabular-nums">
                  +{hud.achievementToast.rewardCoins}
                </span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Bottom tactile controls during active gameplay */}
      {hud.state === 'PLAYING' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 hidden md:flex items-end justify-between px-4 pb-5 sm:px-8 sm:pb-6">
          <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerLeft();
              }}
              aria-label="Move Left"
              className={`flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border transition-all duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                activeControl === 'left'
                  ? 'scale-95 bg-orange-500 border-orange-200 text-white shadow-lg shadow-orange-950/40'
                  : 'bg-slate-900/48 border-white/25 text-white backdrop-blur-sm hover:bg-slate-900/65'
              }`}
            >
              <ArrowLeft className="h-7 w-7 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerRight();
              }}
              aria-label="Move Right"
              className={`flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border transition-all duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                activeControl === 'right'
                  ? 'scale-95 bg-orange-500 border-orange-200 text-white shadow-lg shadow-orange-950/40'
                  : 'bg-slate-900/48 border-white/25 text-white backdrop-blur-sm hover:bg-slate-900/65'
              }`}
            >
              <ArrowRight className="h-7 w-7 stroke-[2.5]" />
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerSlide();
              }}
              aria-label="Slide"
              className={`flex h-14 w-16 sm:h-16 sm:w-20 flex-col items-center justify-center gap-0.5 rounded-2xl border font-display font-bold text-xs tracking-wide transition-all duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                activeControl === 'slide'
                  ? 'scale-95 bg-sky-400 border-white text-slate-950 shadow-lg shadow-sky-950/45'
                  : 'bg-slate-900/56 border-white/25 text-white backdrop-blur-sm hover:bg-slate-900/72'
              }`}
            >
              <ArrowDown className="h-6 w-6 stroke-[2.75]" />
              <span>Slide</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerJump();
              }}
              aria-label="Jump"
              className={`flex h-14 w-16 sm:h-16 sm:w-20 flex-col items-center justify-center gap-0.5 rounded-2xl border font-display font-bold text-xs tracking-wide transition-all duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 ${
                activeControl === 'jump'
                  ? 'scale-95 bg-orange-400 border-white text-slate-950 shadow-lg shadow-orange-950/45'
                  : 'bg-orange-500/92 border-orange-200/70 text-white shadow-lg shadow-slate-950/35 hover:bg-orange-500'
              }`}
            >
              <ArrowUp className="h-6 w-6 stroke-[2.75]" />
              <span>Jump</span>
            </button>
          </div>
        </div>
      )}

      {/* SPECIAL SKILLS DOCK (compact charge ring while charging; expands into 3 choices when 100% READY; max 2 uses per run) */}
      {hud.state === 'PLAYING' && (() => {
        const { charge, ready, activeSkill, activeTime, activeMax, usesLeft, maxUses } = hud.skills;
        const depleted = usesLeft <= 0 && !activeSkill;
        const radius = 23;
        const circumference = 2 * Math.PI * radius;
        const progress = activeSkill
          ? Math.max(0, Math.min(1, activeMax > 0 ? activeTime / activeMax : 0))
          : depleted
            ? 0
            : Math.max(0, Math.min(1, charge / 100));
        const dashOffset = circumference * (1 - progress);
        const activeCfg = activeSkill ? SKILLS.find((s) => s.id === activeSkill) : null;
        const ringColor = activeCfg
          ? activeCfg.accent
          : depleted
            ? 'rgba(148,163,184,0.3)'
            : ready
              ? '#FDE047'
              : '#FB923C';

        const renderSkillIcon = (id: SkillId, className: string) => {
          if (id === 'dash') return <Flame className={className} />;
          if (id === 'shockwave') return <Waves className={className} />;
          return <Clock className={className} />;
        };

        return (
          <div className="pointer-events-none fixed bottom-5 right-4 md:bottom-24 md:right-8 z-20 flex flex-col items-end gap-2">
            {ready ? (
              <div className="pointer-events-auto flex flex-col items-end gap-1.5">
                <span className="rounded-md bg-slate-950/80 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300 border border-amber-300/45 animate-pulse tabular-nums">
                  Skill Ready · {usesLeft} left
                </span>
                <div className="flex items-center gap-2">
                  {SKILLS.map((sk) => {
                    const colorClass =
                      sk.id === 'dash'
                        ? 'from-orange-400 to-amber-500 border-amber-200/80 shadow-orange-500/45'
                        : sk.id === 'shockwave'
                          ? 'from-cyan-400 to-sky-500 border-cyan-100/80 shadow-cyan-500/45'
                          : 'from-violet-400 to-indigo-500 border-violet-200/80 shadow-violet-500/45';
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleActivateSkill(sk.id);
                        }}
                        aria-label={`Activate ${sk.name} (${usesLeft} left)`}
                        title={`${sk.name} (${sk.hotkey})`}
                        className={`relative flex h-14 w-14 flex-col items-center justify-center rounded-2xl border bg-gradient-to-b text-slate-950 shadow-lg transition-transform active:scale-90 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${colorClass}`}
                      >
                        <span className="hidden md:flex absolute -top-1.5 -right-1.5 h-4 min-w-4 items-center justify-center rounded bg-slate-950 px-1 text-[9px] font-extrabold text-white border border-white/25">
                          {sk.hotkey}
                        </span>
                        {renderSkillIcon(sk.id, 'h-5 w-5 stroke-[2.5]')}
                        <span className="mt-0.5 font-display text-[10px] font-extrabold leading-none tracking-tight">
                          {sk.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1">
                <div
                  aria-label={
                    activeSkill
                      ? `${activeCfg?.name} active`
                      : depleted
                        ? 'No skill uses left this run'
                        : `Skill charging ${charge}%, ${usesLeft} of ${maxUses} uses left`
                  }
                  className={`relative flex h-14 w-14 items-center justify-center rounded-full backdrop-blur-sm border shadow-lg ${
                    depleted
                      ? 'bg-slate-950/42 border-white/10 opacity-60'
                      : 'bg-slate-950/62 border-white/15'
                  }`}
                >
                  <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                    <circle
                      cx="28"
                      cy="28"
                      r={radius}
                      fill="none"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="4"
                    />
                    <circle
                      cx="28"
                      cy="28"
                      r={radius}
                      fill="none"
                      stroke={ringColor}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      className="transition-[stroke-dashoffset] duration-75"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                    {activeSkill ? (
                      <>
                        {renderSkillIcon(activeSkill, 'h-4 w-4 text-white')}
                        <span className="mt-0.5 text-[9px] font-extrabold text-white tabular-nums">
                          {activeTime.toFixed(1)}s
                        </span>
                      </>
                    ) : depleted ? (
                      <>
                        <Zap className="h-3.5 w-3.5 text-slate-400" />
                        <span className="mt-0.5 text-[10px] font-extrabold text-slate-300 tabular-nums">
                          0/{maxUses}
                        </span>
                      </>
                    ) : (
                      <>
                        <Zap className="h-3.5 w-3.5 text-amber-300" />
                        <span className="mt-0.5 text-[10px] font-extrabold text-white/90 tabular-nums">
                          {charge}%
                        </span>
                      </>
                    )}
                  </div>
                </div>
                {!depleted && (
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {Array.from({ length: maxUses }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-1.5 w-1.5 rounded-full ${
                          idx < usesLeft
                            ? 'bg-amber-300 shadow-[0_0_5px_rgba(253,224,71,0.75)]'
                            : 'bg-white/20'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* TITLE OVERLAY — clean & uncluttered hero framing */}
      {hud.state === 'TITLE_MENU' && !showCustomize && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-between px-6 pt-[9vh] pb-[6vh]">
          <div className="flex flex-col items-center text-center">
            <h1
              className="font-display text-5xl sm:text-7xl font-extrabold tracking-tight text-white drop-shadow-[0_6px_18px_rgba(15,23,42,0.5)]"
              style={{ textWrap: 'balance' }}
            >
              Gully Dash
            </h1>
            <p className="mt-2 text-sm sm:text-base font-medium text-white/95 drop-shadow-[0_2px_8px_rgba(15,23,42,0.6)]">
              Smooth start, faster at 100m, 200m, 500m, 1km+.
            </p>
          </div>

          <div className="pointer-events-auto flex flex-col items-center gap-3.5">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handleStart}
                className="group flex items-center gap-2.5 rounded-2xl bg-orange-500 px-8 sm:px-10 py-4 font-display text-lg sm:text-xl font-extrabold text-white shadow-[0_10px_28px_rgba(15,23,42,0.42)] ring-1 ring-orange-200/60 transition-all duration-150 hover:bg-orange-400 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-300 whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Start Game</span>
              </button>

              <button
                type="button"
                onClick={handleOpenCustomize}
                className="flex items-center gap-2 rounded-2xl bg-slate-950/62 px-5 py-4 font-display text-base sm:text-lg font-bold text-white backdrop-blur-sm border border-white/25 shadow-[0_8px_22px_rgba(15,23,42,0.35)] transition-all duration-150 hover:bg-slate-900/78 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 whitespace-nowrap"
              >
                <Shirt className="h-5 w-5 text-amber-300" />
                <span>Customize</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm font-medium text-white/90 drop-shadow-[0_2px_6px_rgba(15,23,42,0.75)] tabular-nums">
              <span className="md:hidden">Swipe ← → Lane · ↑ Jump · ↓ Slide</span>
              <span className="hidden md:inline">← / → Lane</span>
              <span className="hidden md:inline" aria-hidden="true">·</span>
              <span className="hidden md:inline">↑ Jump</span>
              <span className="hidden md:inline" aria-hidden="true">·</span>
              <span className="hidden md:inline">↓ Slide</span>
              {hud.bestScore > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-200">Best {hud.bestScore.toLocaleString()}</span>
                </>
              )}
              {hud.totalCoins > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-200">{hud.totalCoins.toLocaleString()} coins</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAUSED OVERLAY */}
      {hud.state === 'PAUSED' && !showGuide && !showDailyModal && !showCustomize && !showAchievements && !showSettings && !exitConfirmMode && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-2xl bg-slate-900/92 p-6 sm:p-7 text-center shadow-2xl border border-white/15">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
              Paused
            </h2>

            <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/55 p-3">
              <AudioSliders
                compact
                musicVolume={musicVolume}
                sfxVolume={sfxVolume}
                musicMuted={muted || musicMuted}
                onMusicVolumeChange={handleMusicVolumeChange}
                onSfxVolumeChange={handleSfxVolumeChange}
                onSfxPreview={handleSfxPreview}
              />
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 font-display text-base font-bold text-white transition-colors hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-100 border border-white/10 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restart</span>
              </button>
              <button
                type="button"
                onClick={handleRequestQuitRun}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800/70 px-5 py-2.5 text-sm font-semibold text-slate-200 border border-white/10 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap"
              >
                <Home className="h-4 w-4" />
                <span>Main Menu</span>
              </button>
              <button
                type="button"
                onClick={handleRequestExitGame}
                className="mt-0.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-rose-300/90 transition-colors hover:bg-rose-500/12 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Exit Game</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER OVERLAY */}
      {hud.state === 'GAME_OVER' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900/94 p-7 text-center shadow-2xl border border-white/15">
            <p className="text-xs font-semibold text-orange-300 tracking-wide">
              {obstacleLabel} · Rukawat lagi
            </p>
            <h2 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-white">
              Game Over
            </h2>
            <div className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/14 px-3.5 py-1.5">
              <span className="font-display text-sm font-bold text-amber-200">
                {hud.gameOverMeme || 'Fir se khel bhai!'}
              </span>
              <button
                type="button"
                onClick={() => memes.replayGameOver(hud.isNewBest)}
                aria-label="Replay meme sound"
                title="Replay meme sound"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-400/25 text-amber-200 transition-colors hover:bg-amber-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3 border-y border-white/10 py-4">
              <div className="flex flex-col items-center">
                <span className="text-xs text-slate-400">Score</span>
                <span className="mt-0.5 font-display text-2xl font-extrabold text-white tabular-nums">
                  {hud.score.toLocaleString()}
                </span>
              </div>
              <div className="flex flex-col items-center border-x border-white/10 px-2">
                <span className="text-xs text-slate-400">Distance</span>
                <span className="mt-0.5 font-display text-2xl font-extrabold text-white tabular-nums">
                  {hud.distance}m
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-xs text-slate-400">Coins</span>
                <span className="mt-0.5 font-display text-2xl font-extrabold text-amber-300 tabular-nums">
                  {hud.coins}
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-slate-300 tabular-nums">
              <span>Best {hud.bestScore.toLocaleString()}</span>
              {hud.isNewBest && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-300">New Best!</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{hud.nearMissCount} close calls</span>
              <span aria-hidden="true">·</span>
              <span>{hud.totalCoins} banked</span>
            </div>

            {(hud.runBadgesUnlocked > 0 || hud.runMissionsCompleted > 0) && (
              <button
                type="button"
                onClick={handleOpenAchievements}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Trophy className="h-4 w-4 text-amber-300" />
                <span>
                  {hud.runMissionsCompleted > 0 && `${hud.runMissionsCompleted} mission${hud.runMissionsCompleted > 1 ? 's' : ''}`}
                  {hud.runMissionsCompleted > 0 && hud.runBadgesUnlocked > 0 ? ' & ' : ''}
                  {hud.runBadgesUnlocked > 0 && `${hud.runBadgesUnlocked} badge${hud.runBadgesUnlocked > 1 ? 's' : ''}`}
                  {' '}ready — Claim coins
                </span>
              </button>
            )}

            {!hud.revivedThisRun && (
              <button
                type="button"
                onClick={handleRevive}
                disabled={!hud.canRevive}
                className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 font-display text-base font-extrabold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 ${
                  hud.canRevive
                    ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-950/40 hover:bg-emerald-400 active:scale-[0.98]'
                    : 'cursor-not-allowed border border-white/10 bg-slate-800/80 text-slate-400'
                }`}
              >
                <Heart className={`h-4 w-4 ${hud.canRevive ? 'fill-white text-white' : 'text-slate-500'}`} />
                <span>
                  {hud.canRevive
                    ? `Revive · ${hud.reviveCost} coins`
                    : `Revive (${Math.max(0, hud.reviveCost - hud.totalCoins)} more coins)`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleStart}
              className={`${!hud.revivedThisRun ? 'mt-2.5' : 'mt-6'} flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3.5 font-display text-lg font-extrabold text-white shadow-lg shadow-orange-950/40 transition-all hover:bg-orange-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-300 whitespace-nowrap`}
            >
              <RotateCcw className="h-5 w-5" />
              <span>Play Again</span>
            </button>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleGoToTitle}
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 border border-white/10 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 whitespace-nowrap"
              >
                <Home className="h-4 w-4" />
                <span>Menu</span>
              </button>
              <button
                type="button"
                onClick={handleOpenCustomize}
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-amber-200 border border-white/10 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 whitespace-nowrap"
              >
                <Shirt className="h-4 w-4" />
                <span>Customize</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleRequestExitGame}
              className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-400 transition-colors hover:bg-rose-500/12 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Exit Game</span>
            </button>
          </div>
        </div>
      )}
      {/* HOW TO PLAY MODAL */}
      {showGuide && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 px-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="How to play"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900/96 p-6 text-left shadow-2xl border border-white/15">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
                How to Play
              </h2>
              <button
                type="button"
                onClick={handleCloseGuide}
                aria-label="Close guide"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center gap-3 rounded-xl bg-slate-800/75 p-2.5 border border-rose-400/25">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500 text-white">
                  <ArrowLeft className="h-3.5 w-3.5 stroke-[3]" />
                  <ArrowRight className="h-3.5 w-3.5 stroke-[3]" />
                </span>
                <div>
                  <p className="font-bold text-white">Dodge Tall Obstacles & Vans</p>
                  <p className="text-xs text-slate-300">Red ground line · Switch lanes left or right</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-slate-800/75 p-2.5 border border-amber-400/25">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-slate-950">
                  <ArrowUp className="h-5 w-5 stroke-[3]" />
                </span>
                <div>
                  <p className="font-bold text-white">Jump Low Barriers & Drums</p>
                  <p className="text-xs text-slate-300">Amber ground line · Swipe up or press ↑ / Space</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-slate-800/75 p-2.5 border border-sky-400/25">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-400 text-slate-950">
                  <ArrowDown className="h-5 w-5 stroke-[3]" />
                </span>
                <div>
                  <p className="font-bold text-white">Slide Under Overhead Signs</p>
                  <p className="text-xs text-slate-300">Blue floor zone · Swipe down or press ↓ (even mid-air)</p>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center text-xs text-slate-300">
              <div className="flex flex-col items-center gap-1">
                <Shield className="h-4 w-4 text-sky-400" />
                <span>Shield saves 1 hit</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Magnet className="h-4 w-4 text-rose-400" />
                <span>Magnet pulls coins</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Zap className="h-4 w-4 text-emerald-400" />
                <span>2× doubles score</span>
              </div>
            </div>

            <div className="mt-3 rounded-xl bg-slate-800/65 p-2.5 border border-white/10">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 mb-1.5">
                Special Skills · Max {WORLD.SKILL_MAX_USES_PER_RUN} uses per run
              </p>
              <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-slate-200">
                <div className="flex flex-col items-center gap-0.5">
                  <Flame className="h-4 w-4 text-orange-400" />
                  <span className="font-bold">Dash [1]</span>
                  <span className="text-[10px] text-slate-400">Smash obstacles</span>
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  <Waves className="h-4 w-4 text-cyan-400" />
                  <span className="font-bold">Blast [2]</span>
                  <span className="text-[10px] text-slate-400">Clear 3 lanes</span>
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  <Clock className="h-4 w-4 text-violet-400" />
                  <span className="font-bold">Slow [3]</span>
                  <span className="text-[10px] text-slate-400">Slow traffic 2×</span>
                </div>
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-slate-400">
              Speed increases at 100m, 200m, 500m, 1km, 2km, 5km &amp; 10km.
              One unshielded hit ends the run.
            </p>

            <button
              type="button"
              onClick={handleCloseGuide}
              className="mt-5 w-full rounded-xl bg-orange-500 py-3 font-display text-base font-extrabold text-white transition-colors hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
            >
              Got It
            </button>
          </div>
        </div>
      )}
      {/* DAILY CHECK-IN STREAK MODAL */}
      {showDailyModal && (
        <DailyCheckInModal
          streak={hud.streak}
          justClaimed={justClaimedReward}
          onClaim={handleClaimDaily}
          onClose={handleCloseDaily}
        />
      )}
      {/* DAILY MISSIONS & ACHIEVEMENTS MODAL */}
      {showAchievements && (
        <AchievementsModal
          achievements={hud.achievements}
          missions={hud.missions}
          initialTab={hud.missions.unclaimedCount > 0 || hud.achievements.unclaimedCount === 0 ? 'missions' : 'badges'}
          onClaim={handleClaimAchievement}
          onClaimAll={handleClaimAllAchievements}
          onClaimMission={handleClaimMission}
          onClose={handleCloseAchievements}
        />
      )}
      {/* SETTINGS MODAL */}
      {showSettings && (
        <SettingsModal
          musicVolume={musicVolume}
          sfxVolume={sfxVolume}
          musicMuted={muted || musicMuted}
          memesEnabled={hud.memesEnabled}
          timeMode={hud.timeMode}
          onMusicVolumeChange={handleMusicVolumeChange}
          onSfxVolumeChange={handleSfxVolumeChange}
          onSfxPreview={handleSfxPreview}
          onToggleMemes={handleToggleMemes}
          onSelectTimeMode={handleTimeMode}
          onClose={handleCloseSettings}
        />
      )}
      {/* CUSTOMIZE WARDROBE & THEME SHEET */}
      {showCustomize && (
        <CustomizeModal
          outfitId={hud.outfitId}
          accessoryId={hud.accessoryId}
          timeMode={hud.timeMode}
          totalCoins={hud.totalCoins}
          unlockedOutfits={hud.streak.unlockedOutfits}
          unlockedAccessories={hud.streak.unlockedAccessories}
          onSelectOutfit={handleOutfit}
          onSelectAccessory={handleAccessory}
          onBuyOutfit={handleBuyOutfit}
          onBuyAccessory={handleBuyAccessory}
          onSelectTimeMode={handleTimeMode}
          onOpenDaily={handleOpenDaily}
          onClose={handleCloseCustomize}
        />
      )}
      {/* EXIT CONFIRMATION MODAL */}
      {exitConfirmMode && (
        <ExitConfirmModal
          mode={exitConfirmMode}
          score={hud.score}
          distance={hud.distance}
          coins={hud.coins}
          bestScore={hud.bestScore}
          totalCoins={hud.totalCoins}
          unlockedBadges={hud.achievements.unlockedCount}
          totalBadges={hud.achievements.totalCount}
          onConfirm={handleConfirmExit}
          onCancel={handleCancelExit}
        />
      )}

      {/* EXITED / SEE YOU SOON FALLBACK SCREEN */}
      {hasExited && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 px-5"
          role="dialog"
          aria-modal="true"
          aria-label="Game exited"
        >
          <div className="animate-modal-pop relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/12 bg-slate-900/95 p-7 text-center shadow-[0_30px_80px_rgba(2,6,23,0.9)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 left-1/2 h-36 w-56 -translate-x-1/2 rounded-full bg-orange-500/20 blur-3xl"
            />
            <span className="relative inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              Progress Saved
            </span>
            <h2 className="relative mt-4 font-display text-3xl font-extrabold tracking-tight text-white">
              See You Soon!
            </h2>
            <p className="relative mt-1.5 text-sm text-slate-300/90">
              Thanks for running the streets in <span className="font-semibold text-white">Gully Dash</span>.
            </p>

            <div className="relative mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-slate-950/60 px-3 py-3.5">
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best</span>
                <span className="mt-0.5 font-display text-lg font-extrabold text-white tabular-nums">
                  {hud.bestScore.toLocaleString()}
                </span>
              </div>
              <div className="flex flex-col items-center border-x border-white/10 px-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Coins</span>
                <span className="mt-0.5 inline-flex items-center gap-1 font-display text-lg font-extrabold text-amber-300 tabular-nums">
                  <Coins className="h-3.5 w-3.5 shrink-0" />
                  {hud.totalCoins.toLocaleString()}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Badges</span>
                <span className="mt-0.5 inline-flex items-center gap-1 font-display text-lg font-extrabold text-emerald-300 tabular-nums">
                  <Trophy className="h-3.5 w-3.5 shrink-0" />
                  {hud.achievements.unlockedCount}/{hud.achievements.totalCount}
                </span>
              </div>
            </div>

            <button
              type="button"
              autoFocus
              onClick={handleRejoinGame}
              className="relative mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-orange-400 to-orange-500 px-6 py-3.5 font-display text-base font-extrabold text-white shadow-[0_8px_24px_rgba(249,115,22,0.35)] ring-1 ring-orange-200/40 transition-all hover:from-orange-300 hover:to-orange-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-300/70"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Play Gully Dash</span>
            </button>

            <p className="relative mt-3.5 text-[11px] font-medium text-slate-500">
              No previous page found — tap above to jump back in.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
