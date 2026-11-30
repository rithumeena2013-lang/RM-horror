import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Backpack,
  BookOpen,
  Camera,
  Crosshair,
  Download,
  Flashlight,
  Gamepad2,
  Heart,
  Layers,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Skull,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import escapeSceneImg from './assets/images/school_dawn_escape_1795106718246.jpg';
import { ChapterLevelModal } from './components/ChapterLevelModal';
import { DialogueModal } from './components/DialogueModal';
import { EndingModal } from './components/EndingModal';
import { InventoryModal } from './components/InventoryModal';
import { MobileControls } from './components/MobileControls';
import { PuzzleModal } from './components/PuzzleModal';
import { CHAPTERS, getLevelById } from './data/storyData';
import { HauntedSchoolEngine } from './game/GameEngine';
import { soundEngine } from './game/soundEngine';
import { usePWAInstall } from './hooks/usePWAInstall';
import { DialogueChoice, EndingType, HudSnapshot, SaveState } from './types/game';

const SAVE_KEY = 'rm_horror_save_v1';

const DEFAULT_SAVE: SaveState = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  completedLevels: [],
  checkpointLevel: null,
  checkpointMissionIndex: 0,
  livesRemaining: 5,
  relationships: { maya: 20, rahul: 25, priya: 20, truth: 0 },
  inventory: [],
  unlockedEndings: [],
  endingPreference: null,
  unlockAllLevels: false,
  soundMuted: false,
  showMobileControls: typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900 : false,
  stalkerSkin: 'karthi_annan',
  customSkinDataUrl: null,
};

function loadSave(): SaveState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_SAVE;
    return { ...DEFAULT_SAVE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SAVE;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HauntedSchoolEngine | null>(null);

  const [save, setSave] = useState<SaveState>(loadSave);
  const [screen, setScreen] = useState<'title' | 'playing'>('title');
  const [paused, setPaused] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Modals
  const [showChapters, setShowChapters] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [activePuzzleMission, setActivePuzzleMission] = useState<number | null>(null);
  const [activeDialogueMission, setActiveDialogueMission] = useState<number | null>(null);
  const [activeEnding, setActiveEnding] = useState<EndingType | null>(null);
  const [levelFailedPrompt, setLevelFailedPrompt] = useState(false);
  const [levelClearToast, setLevelClearToast] = useState<string | null>(null);
  const failedPromptTimerRef = useRef<number | null>(null);
  const fullRestartTimerRef = useRef<number | null>(null);
  const [qualityMode, setQualityMode] = useState<'high' | 'maxfps' | 'balanced'>(() =>
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? 'maxfps' : 'high'
  );
  const [isPortraitMobile, setIsPortraitMobile] = useState(
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth && window.innerWidth < 850 : false
  );
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);

  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [hud, setHud] = useState<HudSnapshot>({
    levelId: save.currentLevel,
    missionIndex: 0,
    lives: 5,
    stamina: 100,
    battery: 100,
    flashlightOn: true,
    isCrouching: false,
    isRunning: false,
    isHiding: false,
    monsterState: 'absent',
    monsterDistance: 99,
    dangerLevel: 0,
    interactPrompt: null,
    canHideNearby: false,
    statusBanner: null,
    pointerLocked: false,
    cameraView: 'fpv',
    itemsFound: 0,
    itemsTotal: 7,
    gunPiecesFound: 0,
    gunPiecesTotal: 0,
    gunAssembled: false,
    ghostRespawnTimer: 0,
  });

  // Persist save state offline to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // ignore storage quota errors
    }
  }, [save]);

  // Track offline/online state
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Sync mute state
  useEffect(() => {
    soundEngine.setMuted(save.soundMuted);
  }, [save.soundMuted]);

  // Track portrait vs landscape orientation for mobile landscape mode prompt
  useEffect(() => {
    const checkOrientation = () => {
      setIsPortraitMobile(window.innerHeight > window.innerWidth && window.innerWidth < 850);
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const tryEnterLandscapeFullscreen = useCallback(() => {
    try {
      const isTouch = window.matchMedia('(pointer: coarse)').matches;
      if (isTouch && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      const orient = (window.screen?.orientation as unknown) as { lock?: (mode: string) => Promise<void> } | undefined;
      orient?.lock?.('landscape').catch(() => {});
    } catch {
      // Orientation lock optional across browsers
    }
  }, []);

  const currentLevelRef = useRef(save.currentLevel);
  currentLevelRef.current = save.currentLevel;

  const saveRef = useRef(save);
  saveRef.current = save;

  const clearRestartTimers = useCallback(() => {
    if (failedPromptTimerRef.current !== null) {
      window.clearTimeout(failedPromptTimerRef.current);
      failedPromptTimerRef.current = null;
    }
    if (fullRestartTimerRef.current !== null) {
      window.clearTimeout(fullRestartTimerRef.current);
      fullRestartTimerRef.current = null;
    }
  }, []);

  const startLevel = useCallback((levelId: number, missionIdx = 0, lives = 5) => {
    clearRestartTimers();
    const lvl = getLevelById(levelId);
    soundEngine.unlockAudio();
    setSave((prev) => ({
      ...prev,
      currentLevel: levelId,
      checkpointLevel: levelId,
      checkpointMissionIndex: missionIdx,
      livesRemaining: lives,
    }));
    setScreen('playing');
    setPaused(false);
    setLevelFailedPrompt(false);
    setActivePuzzleMission(null);
    setActiveDialogueMission(null);
    setActiveEnding(null);
    engineRef.current?.loadLevel(lvl, missionIdx, lives, false);
  }, [clearRestartTimers]);

  const determineEnding = useCallback((s: SaveState): EndingType => {
    if (s.endingPreference) return s.endingPreference;
    if (s.relationships.truth >= 60 && s.inventory.length >= 8) return 'secret';
    if (s.relationships.maya >= 40) return 'happy';
    return 'mystery';
  }, []);

  // Initialize Three.js WebGL Engine once in isolated mountRef
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new HauntedSchoolEngine(mountRef.current, {
      onHudUpdate: (snap) => setHud(snap),
      onWebglError: (msg) => setWebglError(msg || null),
      onTouchDetected: () => {
        setSave((prev) => (prev.showMobileControls ? prev : { ...prev, showMobileControls: true }));
      },
      onGamepadChange: (connected) => {
        setGamepadConnected(connected);
      },
      onPauseToggle: () => {
        setPaused((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      },
      onInventoryToggle: () => {
        setShowInventory((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      },
      onRequestPuzzle: (mIdx) => {
        setActivePuzzleMission(mIdx);
      },
      onRequestDialogue: (mIdx) => {
        setActiveDialogueMission(mIdx);
      },
      onItemFound: (item, truthBoost) => {
        setSave((prev) => {
          const exists = prev.inventory.some((i) => i.id === item.id);
          return {
            ...prev,
            relationships: {
              ...prev.relationships,
              truth: Math.min(100, prev.relationships.truth + truthBoost),
            },
            inventory: exists ? prev.inventory : [...prev.inventory, item],
          };
        });
      },
      onMissionComplete: (mIdx) => {
        const lvl = getLevelById(currentLevelRef.current);
        const mission = lvl.missions[mIdx];
        setSave((prev) => {
          const itemId = `clue-${lvl.id}-${mIdx}`;
          const hasItem = prev.inventory.some((i) => i.id === itemId);
          return {
            ...prev,
            checkpointLevel: lvl.id,
            checkpointMissionIndex: Math.min(2, mIdx + 1),
            inventory: hasItem
              ? prev.inventory
              : [
                  ...prev.inventory,
                  {
                    id: itemId,
                    name: mission.clueTitle || `${lvl.title} Clue`,
                    levelId: lvl.id,
                    description: mission.clueDetail || mission.text,
                    kind: mission.text.toLowerCase().includes('key') ? 'key' : 'clue',
                  },
                ],
          };
        });
      },
      onLifeLost: (remaining) => {
        setSave((prev) => ({ ...prev, livesRemaining: remaining }));
        if (remaining <= 0) {
          clearRestartTimers();
          failedPromptTimerRef.current = window.setTimeout(() => {
            engineRef.current?.setPaused(true);
            setLevelFailedPrompt(true);
            fullRestartTimerRef.current = window.setTimeout(() => {
              startLevel(currentLevelRef.current, 0, 5);
            }, 2400);
          }, 1400);
        }
      },
      onLivesChanged: (lives) => {
        setSave((prev) => ({ ...prev, livesRemaining: lives }));
      },
      onLevelComplete: () => {
        const finishedId = currentLevelRef.current;
        const finishedLvl = getLevelById(finishedId);
        const carriedLives = Math.max(1, saveRef.current.livesRemaining);

        if (finishedLvl.isHiddenBonus) {
          const nextId = finishedLvl.nextStoryLevelId ?? 11;
          setSave((prev) => ({
            ...prev,
            checkpointLevel: nextId,
            checkpointMissionIndex: 0,
            livesRemaining: carriedLives,
          }));
          setLevelClearToast(`Medical Recovery Complete (${carriedLives}/5 Hearts) — Entering Level ${nextId}`);
          setTimeout(() => setLevelClearToast(null), 3200);
          setTimeout(() => {
            startLevel(nextId, 0, carriedLives);
          }, 1350);
          return;
        }

        const isNurseGate = finishedId < 100 && finishedId % 10 === 0;
        const nurseId = 100 + Math.floor(finishedId / 10);
        const nextStoryLevel = Math.min(100, finishedId + 1);
        const nextTargetLevel = isNurseGate ? nurseId : nextStoryLevel;

        setSave((prev) => {
          const completed = prev.completedLevels.includes(finishedId)
            ? prev.completedLevels
            : [...prev.completedLevels, finishedId];
          return {
            ...prev,
            completedLevels: completed,
            highestUnlockedLevel: Math.max(prev.highestUnlockedLevel, nextStoryLevel),
            checkpointLevel: nextTargetLevel,
            checkpointMissionIndex: 0,
            livesRemaining: finishedId >= 100 ? 5 : carriedLives,
          };
        });

        if (finishedId >= 100) {
          engineRef.current?.setPaused(true);
          const chosen = determineEnding(saveRef.current);
          setSave((prev) => ({
            ...prev,
            unlockedEndings: prev.unlockedEndings.includes(chosen)
              ? prev.unlockedEndings
              : [...prev.unlockedEndings, chosen],
          }));
          setActiveEnding(chosen);
        } else if (isNurseGate) {
          setLevelClearToast(`Level ${finishedId} Complete — Hidden Nurse's Office Found!`);
          setTimeout(() => setLevelClearToast(null), 3400);
          setTimeout(() => {
            startLevel(nurseId, 0, carriedLives);
          }, 1350);
        } else {
          setLevelClearToast(`Level ${finishedId} Complete — Entering Level ${nextStoryLevel}`);
          setTimeout(() => setLevelClearToast(null), 3200);
          setTimeout(() => {
            startLevel(nextStoryLevel, 0, carriedLives);
          }, 1350);
        }
      },
    });

    engineRef.current = engine;
    engine.setStalkerSkin(saveRef.current.stalkerSkin, saveRef.current.customSkinDataUrl);
    engine.loadLevel(getLevelById(22), 0, 5, true); // Scary bloody hallway attract scene!

    return () => {
      clearRestartTimers();
      engine.dispose();
      engineRef.current = null;
    };
  }, [clearRestartTimers, determineEnding, startLevel]);

  // Keep engine skin synchronized when user switches Luffy / Ghost or uploads custom photo
  useEffect(() => {
    engineRef.current?.setStalkerSkin(save.stalkerSkin, save.customSkinDataUrl);
  }, [save.stalkerSkin, save.customSkinDataUrl]);

  const handleSkinPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSave((p) => ({
          ...p,
          stalkerSkin: 'karthi_annan',
          customSkinDataUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Global keyboard shortcuts (Escape pause, I inventory)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen !== 'playing') return;
      if (e.code === 'Escape') {
        if (showInventory) {
          setShowInventory(false);
          engineRef.current?.setPaused(false);
        } else if (showChapters) {
          setShowChapters(false);
          engineRef.current?.setPaused(false);
        } else if (activePuzzleMission === null && activeDialogueMission === null) {
          setPaused((prev) => {
            const next = !prev;
            engineRef.current?.setPaused(next);
            return next;
          });
        }
      }
      if (e.code === 'KeyI' && activePuzzleMission === null && activeDialogueMission === null) {
        setShowInventory((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, showInventory, showChapters, activePuzzleMission, activeDialogueMission]);

  const activeLevel = getLevelById(hud.levelId);
  const activeChapter = CHAPTERS[Math.min(9, Math.max(0, activeLevel.chapter - 1))];
  const currentMission = activeLevel.missions[Math.min(2, hud.missionIndex)];

  const handleChoiceSelect = (choice?: DialogueChoice) => {
    if (choice) {
      setSave((prev) => ({
        ...prev,
        relationships: {
          maya: Math.min(100, prev.relationships.maya + (choice.mayaDelta ?? 0)),
          rahul: Math.min(100, prev.relationships.rahul + (choice.rahulDelta ?? 0)),
          priya: Math.min(100, prev.relationships.priya + (choice.priyaDelta ?? 0)),
          truth: Math.min(100, prev.relationships.truth + (choice.truthDelta ?? 0)),
        },
        endingPreference: choice.endingVote ?? prev.endingPreference,
      }));
    }
    const mIdx = activeDialogueMission;
    setActiveDialogueMission(null);
    engineRef.current?.setPaused(false);
    if (mIdx !== null) {
      engineRef.current?.completeMissionFromModal(mIdx);
    }
  };

  const handlePuzzleSolved = () => {
    const mIdx = activePuzzleMission;
    setActivePuzzleMission(null);
    engineRef.current?.setPaused(false);
    if (mIdx !== null) {
      engineRef.current?.completeMissionFromModal(mIdx);
    }
  };

  return (
    <div className="relative h-[100dvh] min-h-screen w-full overflow-hidden bg-[#060709] text-[#e7e2d8]">
      {/* Isolated 3D WebGL Viewport */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full touch-none" />

      {/* Subtle Horror Film Grain Overlay */}
      <div className="horror-grain pointer-events-none absolute inset-0 z-10 opacity-70" />

      {/* Locker Hiding Slats Overlay */}
      {screen === 'playing' && hud.isHiding && (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between bg-black/45 p-8"
          aria-hidden="true"
        >
          <div className="h-14 w-full rounded bg-black/85" />
          <div className="h-14 w-full rounded bg-black/85" />
          <div className="h-14 w-full rounded bg-black/85" />
        </div>
      )}

      {/* Danger / Chase Blood Vignette */}
      {screen === 'playing' && hud.dangerLevel > 0.05 && (
        <div
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-150"
          style={{
            opacity: Math.min(0.95, hud.dangerLevel),
            boxShadow: 'inset 0 0 140px rgba(153, 27, 27, 0.85)',
          }}
        />
      )}

      {/* Offline Mode Indicator */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 rounded-lg border border-amber-500/40 bg-[#0a0c10]/95 px-3 py-1.5 text-xs font-medium text-amber-300">
          Offline Mode — Local Save Active
        </div>
      )}

      {/* WebGL Context Lost Notice */}
      {webglError && (
        <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-red-500/50 bg-[#14090b] px-4 py-2 text-xs text-red-200">
          {webglError}
        </div>
      )}

      {/* Mobile Portrait Rotate-to-Landscape Prompt */}
      {isPortraitMobile && !portraitDismissed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-red-500/40 bg-[#0a0c10] p-6 shadow-2xl">
            <RotateCw className="mx-auto h-10 w-10 text-amber-400" />
            <h2 className="mt-3 font-display text-2xl font-bold text-[#e7e2d8]">Rotate to Landscape</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              RM Horror is built for wide 16:9 landscape horror gameplay with dual-thumb touch controls. Rotate your phone sideways for the best view.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                onClick={tryEnterLandscapeFullscreen}
                className="rounded-lg bg-red-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Switch to Landscape Fullscreen
              </button>
              <button
                onClick={() => setPortraitDismissed(true)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs text-slate-400 hover:text-white"
              >
                Continue Anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TITLE SCREEN OVERLAY (Left-anchored landscape layout so 3D Ghost shines on the right!) */}
      {screen === 'title' && (() => {
        const resumeLevelId = save.checkpointLevel ?? save.currentLevel;
        const resumeLevelDef = getLevelById(resumeLevelId);
        const resumeChapter = CHAPTERS[Math.min(9, Math.max(0, resumeLevelDef.chapter - 1))];
        const hasProgress = save.completedLevels.length > 0 || save.checkpointMissionIndex > 0;
        const lastClue = save.inventory.length > 0 ? save.inventory[save.inventory.length - 1] : null;

        return (
          <div className="absolute inset-0 z-30 flex flex-col justify-between overflow-y-auto touch-pan-y bg-gradient-to-r from-[#05070b]/95 via-[#05070b]/60 to-transparent p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-8">
            {/* Clean Top Header */}
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="font-display text-2xl font-bold tracking-wide text-[#e7e2d8]">RM Horror</div>
                <span className="rounded border border-white/15 bg-[#0a0c10]/85 px-2 py-0.5 text-[10px] font-medium tracking-wider text-slate-300 uppercase">
                  Landscape · Offline Ready
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isInstallable && !isInstalled && (
                  <button
                    onClick={install}
                    className="flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-950/80 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-900/90"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Install Free App
                  </button>
                )}
                <button
                  onClick={() => {
                    soundEngine.unlockAudio();
                    setSave((p) => ({ ...p, soundMuted: !p.soundMuted }));
                  }}
                  className="rounded-lg border border-white/20 bg-[#0a0c10]/90 p-2 text-slate-300 hover:text-white"
                  aria-label="Toggle Sound"
                >
                  {save.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>
            </header>

            {/* Left Editorial Title + Story Recap Column (keeps 3D corridor ghost visible on right) */}
            <main className="my-auto max-w-xl py-3">
              <p className="text-[11px] font-semibold tracking-[0.22em] text-red-400 uppercase">
                The Haunted School · 10 Chapters · 100 Levels · 300 Missions
              </p>
              <h1 className="mt-1.5 flex items-baseline gap-2.5 font-display text-4xl font-bold tracking-tight text-[#e7e2d8] sm:text-6xl">
                <span>RM Horror</span>
                <span className="font-mono-tabular text-xl font-semibold tracking-wider text-red-500 sm:text-2xl">3D</span>
              </h1>

              {/* INTRO STORY RECAP PANEL */}
              <div className="mt-4 rounded-xl border border-white/15 bg-[#080a0f]/88 p-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <span className="text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
                    {hasProgress ? 'Story Recap — So Far' : 'Prologue Recap — 1998 to Tonight'}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    {resumeChapter.title} · {resumeLevelDef.isHiddenBonus ? "Hidden Nurse's Office" : `Lvl ${resumeLevelId}/100`}
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  {hasProgress
                    ? `${resumeChapter.subtitle} ${resumeChapter.atmosphereNote} Current objective (${resumeLevelDef.title}): ${
                        resumeLevelDef.missions[Math.min(2, save.checkpointMissionIndex)].text
                      }`
                    : 'In 1998, a sealed basement wing at St. Jude High School burned under mysterious circumstances. Tonight, new transfer student Arun stays late with Maya, Rahul, and Priya—until the corridor clock freezes at 11:58, steel shutters lock, and a blood-stained ghost in school uniform hunts the dark halls.'}
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                  <div>
                    <div className="text-slate-400">Completed</div>
                    <div className="font-mono-tabular font-semibold text-[#e7e2d8]">
                      {save.completedLevels.length}/100 Levels
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Clues & Keys</div>
                    <div className="font-mono-tabular font-semibold text-amber-300">
                      {save.inventory.length} Collected
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Latest Clue</div>
                    <div className="truncate font-medium text-slate-200">
                      {lastClue ? lastClue.name : 'Flashlight Ready'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => {
                    const resumeLvl = save.checkpointLevel ?? save.currentLevel;
                    const resumeMission = save.checkpointLevel === resumeLvl ? save.checkpointMissionIndex : 0;
                    startLevel(resumeLvl, resumeMission, save.livesRemaining > 0 ? save.livesRemaining : 5);
                  }}
                  className="flex items-center gap-2 rounded-lg bg-red-800 px-6 py-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-red-700"
                >
                  <Play className="h-4 w-4" />
                  {hasProgress
                    ? resumeLevelDef.isHiddenBonus
                      ? `Continue · Nurse's Office (Wing ${resumeLevelDef.chapter})`
                      : `Continue · Level ${resumeLevelId}`
                    : 'Start Story · Level 1'}
                </button>

                <button
                  onClick={() => setShowChapters(true)}
                  className="flex items-center gap-2 rounded-lg border border-white/20 bg-[#0a0c10]/90 px-4 py-3 text-sm font-medium text-[#e7e2d8] hover:border-amber-500/60"
                >
                  <Layers className="h-4 w-4 text-amber-400" />
                  Levels (1–100)
                </button>

                <button
                  onClick={() => setShowInventory(true)}
                  className="flex items-center gap-2 rounded-lg border border-white/20 bg-[#0a0c10]/90 px-4 py-3 text-sm font-medium text-[#e7e2d8] hover:border-amber-500/60"
                >
                  <BookOpen className="h-4 w-4 text-amber-400" />
                  Journal & Cast
                </button>

                <button
                  onClick={() =>
                    setSave((p) => ({
                      ...p,
                      stalkerSkin: p.stalkerSkin === 'karthi_annan' ? 'ghost' : 'karthi_annan',
                    }))
                  }
                  className="flex items-center gap-2 rounded-lg border border-white/20 bg-[#0a0c10]/90 px-3.5 py-3 text-xs font-medium text-[#e7e2d8] hover:border-red-500/60"
                >
                  Skin: {save.stalkerSkin === 'karthi_annan' ? 'Luffy' : 'Haunted Ghost'}
                </button>

                <label className="cursor-pointer rounded-lg border border-white/20 bg-[#0a0c10]/90 px-3.5 py-3 text-xs font-medium text-amber-300 hover:border-amber-500/60">
                  {save.customSkinDataUrl ? 'Change Skin Photo' : 'Upload Skin Photo'}
                  <input type="file" accept="image/*" onChange={handleSkinPhotoUpload} className="hidden" />
                </label>
              </div>
            </main>

            {/* Quiet Footer Controls Summary */}
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-[11px] text-slate-400">
              <div>
                All Devices: Keyboard/Mouse (WASD · Shift · C · F · V · E) · Touch Dual-Thumb · Gamepad (Sticks · A Interact · B Crouch · X Light · Y Camera · Start Pause)
              </div>
              <div>
                {gamepadConnected ? 'Controller Ready · ' : ''}100% Free Offline PWA · 1 GB Storage Budget · 5 Lives per Level
              </div>
            </footer>
          </div>
        );
      })()}

      {/* IN-GAME HUD */}
      {screen === 'playing' && (
        <>
          {/* Top-Left Level & 3 Missions Card */}
          <div className="pointer-events-none fixed top-2.5 left-2.5 z-20 max-w-[48vw] sm:top-5 sm:left-5 sm:max-w-sm">
            <div className="rounded-xl border border-white/15 bg-[#080a0e]/88 p-2.5 sm:p-3.5">
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 sm:gap-4 sm:text-xs">
                <span className="truncate">{activeChapter.title}</span>
                <span className={`font-mono-tabular shrink-0 ${activeLevel.isHiddenBonus ? 'font-semibold text-emerald-400' : 'text-amber-400'}`}>
                  {activeLevel.isHiddenBonus ? 'NURSE WARD' : `Lvl ${activeLevel.id}/100`}
                </span>
              </div>
              <div className="mt-0.5 truncate font-display text-base font-semibold text-[#e7e2d8] sm:text-xl">
                {activeLevel.title}
              </div>
              <div className="mt-1.5 space-y-0.5 text-[11px] sm:mt-2 sm:space-y-1 sm:text-xs">
                {activeLevel.missions.map((m, idx) => {
                  const done = idx < hud.missionIndex;
                  const active = idx === hud.missionIndex;
                  return (
                    <div
                      key={m.index}
                      className={
                        done
                          ? 'text-emerald-400/80 line-through'
                          : active
                          ? 'font-semibold text-amber-300'
                          : 'text-slate-500'
                      }
                    >
                      {m.index}. {m.text}
                    </div>
                  );
                })}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-1 text-[10px] font-medium sm:mt-2 sm:pt-1.5 sm:text-[11px]">
                {hud.itemsTotal > 0 && (
                  <span className="text-amber-300/90">
                    Items: <span className="font-mono-tabular">{hud.itemsFound}/{hud.itemsTotal}</span>
                  </span>
                )}
                {hud.gunPiecesTotal > 0 && (
                  <span className={hud.gunAssembled ? 'font-bold text-sky-300' : 'text-sky-400/90'}>
                    {hud.gunAssembled
                      ? 'Gun: ∞ Bullets'
                      : `Gun Parts: ${hud.gunPiecesFound}/${hud.gunPiecesTotal}`}
                  </span>
                )}
                {hud.monsterState !== 'absent' && (
                  <span
                    className={
                      hud.monsterState === 'dead'
                        ? 'font-bold text-emerald-400'
                        : hud.monsterState === 'chase'
                        ? 'animate-pulse font-bold text-red-400'
                        : hud.monsterState === 'investigate'
                        ? 'text-amber-400'
                        : 'text-slate-400'
                    }
                  >
                    {save.stalkerSkin === 'karthi_annan' ? 'Luffy' : 'Ghost'}:{' '}
                    {hud.monsterState === 'dead' ? (
                      <span className="font-mono-tabular">DEAD · {hud.ghostRespawnTimer}s</span>
                    ) : (
                      <>
                        <span className="font-mono-tabular">{Math.round(hud.monsterDistance)}m</span> ·{' '}
                        {hud.monsterState === 'chase' ? 'CHASING!' : hud.monsterState === 'investigate' ? 'Searching' : 'Patrolling'}
                      </>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Top-Right Lives (5 Rounds), Battery, Stamina & Quick Actions */}
          <div className="fixed top-2.5 right-2.5 z-20 flex flex-col items-end gap-1.5 sm:top-5 sm:right-5 sm:gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#080a0e]/88 px-2.5 py-1.5 sm:gap-2 sm:px-3.5 sm:py-2">
              <span className="hidden font-mono-tabular text-[11px] font-semibold text-red-400 sm:inline">
                {hud.lives}/5
              </span>
              {/* 5 Hearts (1 attack = -1 heart, 0 hearts = full level restart) */}
              <div className="flex items-center gap-0.5 sm:gap-1" title="5 Hearts remaining — 1 attack removes 1 heart">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Heart
                    key={i}
                    className={`h-3.5 w-3.5 transition-all sm:h-4 sm:w-4 ${i < hud.lives ? 'fill-red-600 text-red-500 drop-shadow-[0_0_6px_rgba(220,38,38,0.8)]' : 'text-slate-700'}`}
                  />
                ))}
              </div>
              <span className="text-white/20">|</span>
              {/* Flashlight Battery */}
              <div className="flex items-center gap-1.5 text-xs">
                <Flashlight className={`h-3.5 w-3.5 ${hud.flashlightOn ? 'text-amber-400' : 'text-slate-500'}`} />
                <span className="font-mono-tabular text-xs">{Math.round(hud.battery)}%</span>
              </div>
              <span className="text-white/20">|</span>
              {/* Stamina */}
              <div className="h-1.5 w-14 overflow-hidden rounded-full bg-white/15" title="Stamina">
                <div className="h-full bg-[#e7e2d8]" style={{ width: `${Math.round(hud.stamina)}%` }} />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => engineRef.current?.cycleCameraView()}
                className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#080a0e]/88 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-500/60"
                title="Switch Camera View (V): 1st Person / 3rd Person / Wide"
              >
                <Camera className="h-4 w-4 text-amber-400" />
                <span className="hidden sm:inline">
                  {hud.cameraView === 'fpv' ? '1st' : hud.cameraView === 'tpv' ? '3rd' : 'Wide'}
                </span>
              </button>
              <button
                onClick={() => setSave((p) => ({ ...p, showMobileControls: !p.showMobileControls }))}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  save.showMobileControls
                    ? 'border-amber-500/50 bg-amber-950/80 text-amber-200'
                    : 'border-white/15 bg-[#080a0e]/88 text-slate-300'
                }`}
                title="Toggle Mobile Touch Controls"
              >
                <Gamepad2 className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  setShowInventory(true);
                  engineRef.current?.setPaused(true);
                }}
                className="rounded-lg border border-white/15 bg-[#080a0e]/88 p-1.5 text-slate-300 hover:text-white"
                title="Journal & Inventory (I)"
              >
                <Backpack className="h-4 w-4" />
              </button>
              <button
                onClick={() => setSave((p) => ({ ...p, soundMuted: !p.soundMuted }))}
                className="rounded-lg border border-white/15 bg-[#080a0e]/88 p-1.5 text-slate-300 hover:text-white"
                title="Mute / Unmute"
              >
                {save.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                onClick={() => {
                  setPaused(true);
                  engineRef.current?.setPaused(true);
                }}
                className="rounded-lg border border-white/15 bg-[#080a0e]/88 p-1.5 text-slate-300 hover:text-white"
                title="Pause (Esc)"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Center Crosshair & Contextual Prompt */}
          {!paused && !levelFailedPrompt && activePuzzleMission === null && activeDialogueMission === null && (
            <div className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-center">
              {hud.gunAssembled ? (
                <Crosshair className="h-4 w-4 text-sky-300/85 drop-shadow-[0_0_4px_rgba(56,189,248,0.7)]" />
              ) : (
                <div className="h-1.5 w-1.5 rounded-full bg-white/70" />
              )}
              {hud.interactPrompt && (
                <div className="mt-4 rounded-lg border border-amber-500/50 bg-[#080a0e]/90 px-3.5 py-1.5 text-xs font-semibold text-amber-200">
                  Press E — {hud.interactPrompt}
                </div>
              )}
              {!hud.pointerLocked && !save.showMobileControls && (
                <div className="mt-10 rounded-lg border border-white/10 bg-[#080a0e]/80 px-3 py-1 text-[11px] text-slate-400">
                  {gamepadConnected
                    ? `Gamepad Active (A Interact · RT Shoot · Y Camera · X Light) · Objective: ${currentMission.text}`
                    : `${hud.gunAssembled ? 'Left/Right Click or Space/G to Shoot ∞ · ' : ''}Click viewport to lock mouse · Objective: ${currentMission.text}`}
                </div>
              )}
            </div>
          )}

          {/* Ghost Eliminated — Visible 30-Second Respawn Countdown */}
          {hud.monsterState === 'dead' && hud.ghostRespawnTimer > 0 && !hud.attackRecap && (
            <div className="pointer-events-none fixed top-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-emerald-500/50 bg-[#061410]/92 px-4 py-2 shadow-xl">
              <Timer className="h-4 w-4 text-emerald-400" />
              <div>
                <div className="text-[10px] font-bold tracking-wider text-emerald-400 uppercase">
                  {save.stalkerSkin === 'karthi_annan' ? 'Luffy' : 'Ghost'} Eliminated
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#e7e2d8]">
                  <span>Respawning in</span>
                  <span className="font-mono-tabular text-sm font-bold text-amber-300">
                    {hud.ghostRespawnTimer}s
                  </span>
                </div>
                <div className="mt-1 h-1 w-36 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{ width: `${Math.min(100, (hud.ghostRespawnTimer / 30) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Horror Blood Vignette + Attack Recap when ghost grabs & hits your face */}
          {hud.attackRecap && (
            <>
              <div className="pointer-events-none fixed inset-0 z-20 animate-pulse border-[10px] border-red-800/70 bg-[radial-gradient(circle,transparent_36%,rgba(127,29,29,0.58)_100%)]" />
              <div className="pointer-events-none fixed top-20 left-1/2 z-30 w-[92vw] max-w-md -translate-x-1/2 rounded-xl border border-red-600/80 bg-[#0d0406]/95 p-3.5 shadow-[0_0_40px_rgba(220,38,38,0.55)]">
                <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.22em] text-red-400 uppercase">
                  <Skull className="h-4 w-4 text-red-500" />
                  Horror Attack Recap · {hud.attackRecap.attacker}
                </div>
                <p className="mt-1 text-xs font-semibold text-[#f3e8e2] sm:text-sm">{hud.attackRecap.message}</p>
                <div className="mt-2 flex items-center justify-between border-t border-red-900/60 pt-1.5 text-[11px] font-bold text-red-300">
                  <span>-1 HEART REMOVED</span>
                  <span>
                    {hud.attackRecap.livesRemaining > 0
                      ? `${hud.attackRecap.livesRemaining}/5 HEARTS REMAINING`
                      : '0/5 HEARTS — LEVEL RESTARTING'}
                  </span>
                </div>
              </div>
            </>
          )}

          {/* Status Banner / Natural Level Escape Card */}
          {levelClearToast ? (
            <div className="pointer-events-none fixed top-20 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 overflow-hidden rounded-xl border border-amber-500/45 bg-[#080a0e]/95 pr-4 shadow-2xl">
              <img
                src={escapeSceneImg}
                alt="Dawn escape beyond school gates"
                referrerPolicy="no-referrer"
                className="h-14 w-24 object-cover"
              />
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-amber-400 uppercase">Wing Escaped</div>
                <div className="text-xs font-semibold text-[#e7e2d8]">{levelClearToast}</div>
              </div>
            </div>
          ) : (
            hud.statusBanner && !hud.attackRecap && (
              <div className="pointer-events-none fixed top-24 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-white/15 bg-[#080a0e]/92 px-4 py-2 text-xs font-medium text-[#e7e2d8]">
                {hud.statusBanner}
              </div>
            )
          )}

          {/* Mobile Touch Controls */}
          <MobileControls
            visible={save.showMobileControls && !paused && !levelFailedPrompt}
            flashlightOn={hud.flashlightOn}
            isCrouching={hud.isCrouching}
            isRunning={hud.isRunning}
            isHiding={hud.isHiding}
            gunAssembled={hud.gunAssembled}
            interactPrompt={hud.interactPrompt}
            onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
            onLookDelta={(dx, dy) => engineRef.current?.applyLookDelta(dx, dy)}
            onToggleRun={(r) => engineRef.current?.setTouchRun(r)}
            onToggleCrouch={() => engineRef.current?.toggleCrouch()}
            onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
            onInteract={() => engineRef.current?.interact()}
            onShoot={() => engineRef.current?.shoot()}
            onOpenInventory={() => {
              setShowInventory(true);
              engineRef.current?.setPaused(true);
            }}
          />
        </>
      )}

      {/* PAUSE MENU */}
      {screen === 'playing' && paused && !showInventory && !showChapters && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto touch-pan-y rounded-xl border border-white/15 bg-[#0a0c10] p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-semibold text-[#e7e2d8]">Paused</h2>
            <p className="mt-1 text-xs text-slate-400">
              {activeLevel.isHiddenBonus ? activeLevel.title : `Level ${activeLevel.id}: ${activeLevel.title}`}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => {
                  setPaused(false);
                  engineRef.current?.setPaused(false);
                }}
                className="w-full rounded-lg bg-red-800 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
              >
                Resume Game
              </button>
              <button
                onClick={() => startLevel(activeLevel.id, 0, activeLevel.isHiddenBonus ? Math.max(1, save.livesRemaining) : 5)}
                className="w-full rounded-lg border border-white/15 bg-[#12161d] py-2.5 text-sm font-medium text-[#e7e2d8] hover:bg-[#191f28]"
              >
                Restart Level
              </button>
              <button
                onClick={() => setShowChapters(true)}
                className="w-full rounded-lg border border-white/15 bg-[#12161d] py-2.5 text-sm font-medium text-[#e7e2d8] hover:bg-[#191f28]"
              >
                Switch Level (1–100)
              </button>
              <button
                onClick={() =>
                  setSave((p) => ({
                    ...p,
                    stalkerSkin: p.stalkerSkin === 'karthi_annan' ? 'ghost' : 'karthi_annan',
                  }))
                }
                className="w-full rounded-lg border border-white/15 bg-[#12161d] py-2.5 text-sm font-medium text-[#e7e2d8] hover:bg-[#191f28]"
              >
                Stalker Skin: {save.stalkerSkin === 'karthi_annan' ? 'Luffy' : 'Haunted Ghost'}
              </button>
              <button
                onClick={() => engineRef.current?.cycleCameraView()}
                className="w-full rounded-lg border border-white/15 bg-[#12161d] py-2.5 text-sm font-medium text-[#e7e2d8] hover:bg-[#191f28]"
              >
                Camera View:{' '}
                {hud.cameraView === 'fpv'
                  ? 'First-Person (V)'
                  : hud.cameraView === 'tpv'
                  ? 'Third-Person (V)'
                  : 'Wide Horror (V)'}
              </button>
              <button
                onClick={() => {
                  const next = qualityMode === 'high' ? 'maxfps' : qualityMode === 'maxfps' ? 'balanced' : 'high';
                  setQualityMode(next);
                  engineRef.current?.setQualityMode(next);
                }}
                className="w-full rounded-lg border border-white/15 bg-[#12161d] py-2.5 text-sm font-medium text-[#e7e2d8] hover:bg-[#191f28]"
              >
                FPS & Quality:{' '}
                {qualityMode === 'high'
                  ? 'High (Cinematic)'
                  : qualityMode === 'maxfps'
                  ? 'Max FPS (120Hz+)'
                  : 'Balanced (Low-End)'}
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  setScreen('title');
                  soundEngine.stopAmbience();
                  engineRef.current?.loadLevel(getLevelById(22), 0, 5, true);
                }}
                className="w-full rounded-lg border border-white/10 py-2.5 text-xs font-medium text-slate-400 hover:text-white"
              >
                Return to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FIVE HEARTS EMPTY — FULL LEVEL RESTART */}
      {levelFailedPrompt && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/92 p-4">
          <div className="w-full max-w-md rounded-xl border border-red-700/75 bg-[#0d0507] p-6 text-center shadow-[0_0_50px_rgba(185,28,28,0.45)]">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-red-600/50 bg-red-950/70">
              <Skull className="h-6 w-6 text-red-400" />
            </div>
            <h2 className="font-display text-3xl font-semibold text-red-400">All 5 Hearts Lost</h2>
            <p className="mt-2 text-sm text-slate-300">
              Every heart was shattered on Level {activeLevel.id} ({activeLevel.title}). Performing a full level restart from Mission 1 with 5 fresh hearts...
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                onClick={() => startLevel(activeLevel.id, 0, 5)}
                className="flex items-center gap-2 rounded-lg bg-red-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Level {activeLevel.id} (5 Hearts)
              </button>
              <button
                onClick={() => {
                  clearRestartTimers();
                  setLevelFailedPrompt(false);
                  setPaused(false);
                  setScreen('title');
                  soundEngine.stopAmbience();
                  setSave((p) => ({
                    ...p,
                    checkpointLevel: activeLevel.id,
                    checkpointMissionIndex: 0,
                    livesRemaining: 5,
                  }));
                  engineRef.current?.loadLevel(getLevelById(22), 0, 5, true);
                }}
                className="rounded-lg border border-white/15 bg-[#12161d] px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-white"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {showChapters && (
        <ChapterLevelModal
          currentLevel={save.currentLevel}
          highestUnlockedLevel={save.highestUnlockedLevel}
          completedLevels={save.completedLevels}
          unlockAllLevels={save.unlockAllLevels}
          onToggleUnlockAll={() => setSave((p) => ({ ...p, unlockAllLevels: !p.unlockAllLevels }))}
          onSelectLevel={(lvlId) => {
            setShowChapters(false);
            const selected = getLevelById(lvlId);
            startLevel(lvlId, 0, selected.isHiddenBonus ? Math.max(1, save.livesRemaining) : 5);
          }}
          onClose={() => {
            setShowChapters(false);
            if (screen === 'playing' && !paused) engineRef.current?.setPaused(false);
          }}
        />
      )}

      {showInventory && (
        <InventoryModal
          inventory={save.inventory}
          relationships={save.relationships}
          unlockedEndings={save.unlockedEndings}
          onClose={() => {
            setShowInventory(false);
            if (screen === 'playing' && !paused) engineRef.current?.setPaused(false);
          }}
        />
      )}

      {activePuzzleMission !== null && (
        <PuzzleModal
          mission={activeLevel.missions[activePuzzleMission]}
          levelId={activeLevel.id}
          onSolved={handlePuzzleSolved}
          onCancel={() => {
            setActivePuzzleMission(null);
            engineRef.current?.setPaused(false);
          }}
        />
      )}

      {activeDialogueMission !== null && activeLevel.missions[activeDialogueMission]?.dialogue && (
        <DialogueModal
          node={activeLevel.missions[activeDialogueMission].dialogue!}
          onSelectChoice={handleChoiceSelect}
        />
      )}

      {activeEnding && (
        <EndingModal
          ending={activeEnding}
          relationships={save.relationships}
          onReplayEndingChoice={(e) => setActiveEnding(e)}
          onReturnTitle={() => {
            setActiveEnding(null);
            setScreen('title');
            soundEngine.stopAmbience();
            engineRef.current?.loadLevel(getLevelById(22), 0, 5, true);
          }}
        />
      )}
    </div>
  );
}
