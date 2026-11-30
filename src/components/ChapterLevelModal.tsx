import React, { useState } from 'react';
import { Check, HeartPulse, Lock, Play, Unlock, X } from 'lucide-react';
import { CHAPTERS, LEVELS, NURSE_OFFICE_LEVELS } from '../data/storyData';

interface ChapterLevelModalProps {
  currentLevel: number;
  highestUnlockedLevel: number;
  completedLevels: number[];
  unlockAllLevels: boolean;
  onToggleUnlockAll: () => void;
  onSelectLevel: (levelId: number) => void;
  onClose: () => void;
}

export const ChapterLevelModal: React.FC<ChapterLevelModalProps> = ({
  currentLevel,
  highestUnlockedLevel,
  completedLevels,
  unlockAllLevels,
  onToggleUnlockAll,
  onSelectLevel,
  onClose,
}) => {
  const initialStoryLevel =
    currentLevel >= 101 && currentLevel <= 110 ? (currentLevel - 100) * 10 : currentLevel;
  const [selectedChapter, setSelectedChapter] = useState(
    Math.min(10, Math.max(1, Math.ceil(initialStoryLevel / 10)))
  );
  const chapter = CHAPTERS[selectedChapter - 1];
  const chapterLevels = LEVELS.filter((l) => l.chapter === selectedChapter);
  const nurseLevel = NURSE_OFFICE_LEVELS[selectedChapter - 1];
  const gateLevelId = selectedChapter * 10;
  const isNurseUnlocked =
    unlockAllLevels ||
    completedLevels.includes(gateLevelId) ||
    highestUnlockedLevel > gateLevelId ||
    (selectedChapter === 10 && highestUnlockedLevel >= 100);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-white/15 bg-[#0a0c10] p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#e7e2d8]">
              Chapters & Levels (100 Levels · 300 Missions)
            </h3>
            <p className="text-xs text-slate-400">
              Completed {completedLevels.length} of 100 levels · Hidden Nurse&apos;s Office unlocks every 10 levels
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onToggleUnlockAll}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                unlockAllLevels
                  ? 'border-amber-500/60 bg-amber-950/60 text-amber-200'
                  : 'border-white/15 bg-[#12161d] text-slate-300 hover:text-white'
              }`}
            >
              {unlockAllLevels ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {unlockAllLevels ? 'All 100 Unlocked' : 'Unlock All 100 Levels'}
            </button>
            <button
              onClick={onClose}
              className="rounded-lg border border-white/10 p-2 text-slate-400 hover:bg-white/5 hover:text-white"
              aria-label="Close Level Select"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 10 Chapter Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              onClick={() => setSelectedChapter(ch.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                selectedChapter === ch.id
                  ? 'bg-red-800 text-white'
                  : 'bg-[#12161d] text-slate-400 hover:bg-[#191f28] hover:text-white'
              }`}
            >
              Ch. {ch.id} ({ch.levelRange[0]}–{ch.levelRange[1]})
            </button>
          ))}
        </div>

        {/* Active Chapter Header */}
        <div className="mt-4 border-b border-white/10 pb-3">
          <div className="font-display text-xl font-semibold text-[#e7e2d8]">{chapter.title}</div>
          <p className="text-xs text-slate-400">
            {chapter.subtitle} · {chapter.atmosphereNote}
          </p>
        </div>

        {/* 10 Levels & Hidden Nurse's Office Sanctuary inside selected Chapter */}
        <div className="mt-4 grid grid-cols-1 gap-3 overflow-y-auto touch-pan-y pr-1 md:grid-cols-2">
          {chapterLevels.map((lvl) => {
            const isUnlocked = unlockAllLevels || lvl.id <= highestUnlockedLevel;
            const isCompleted = completedLevels.includes(lvl.id);
            const isCurrent = lvl.id === currentLevel;

            return (
              <div
                key={lvl.id}
                className={`flex flex-col justify-between rounded-lg border p-4 ${
                  isCurrent
                    ? 'border-amber-500/60 bg-[#131720]'
                    : 'border-white/10 bg-[#07090d]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-amber-400">
                      Level {String(lvl.id).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      {lvl.hasMonster && <span>Shadow Active</span>}
                      {isCompleted && (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <Check className="h-3.5 w-3.5" /> Cleared
                        </span>
                      )}
                    </div>
                  </div>
                  <h4 className="mt-1 font-display text-lg font-semibold text-[#e7e2d8]">{lvl.title}</h4>
                  <ol className="mt-2 space-y-1 text-xs text-slate-400">
                    {lvl.missions.map((m) => (
                      <li key={m.index}>
                        {m.index}. {m.text}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="mt-4 flex justify-end">
                  <button
                    disabled={!isUnlocked}
                    onClick={() => onSelectLevel(lvl.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                      isUnlocked
                        ? 'bg-red-800 text-white hover:bg-red-700'
                        : 'cursor-not-allowed bg-white/5 text-slate-500'
                    }`}
                  >
                    {isUnlocked ? (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Play Level {lvl.id}
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        Locked
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}

          {nurseLevel && (
            <div
              className={`flex flex-col justify-between rounded-lg border p-4 md:col-span-2 ${
                currentLevel === nurseLevel.id
                  ? 'border-emerald-400/75 bg-[#081b15]'
                  : 'border-emerald-500/35 bg-[#06120e]'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-emerald-400">
                    <HeartPulse className="h-4 w-4" />
                    HIDDEN BONUS · AFTER LEVEL {gateLevelId}
                  </span>
                  <span className="text-xs font-medium text-emerald-300/90">
                    Safe Zone · Restores Full 5/5 Hearts
                  </span>
                </div>
                <h4 className="mt-1 font-display text-lg font-semibold text-[#e7e2d8]">{nurseLevel.title}</h4>
                <ol className="mt-2 space-y-1 text-xs text-slate-300">
                  {nurseLevel.missions.map((m) => (
                    <li key={m.index}>
                      {m.index}. {m.text}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  disabled={!isNurseUnlocked}
                  onClick={() => onSelectLevel(nurseLevel.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                    isNurseUnlocked
                      ? 'bg-emerald-700 text-white hover:bg-emerald-600'
                      : 'cursor-not-allowed bg-white/5 text-slate-500'
                  }`}
                >
                  {isNurseUnlocked ? (
                    <>
                      <HeartPulse className="h-3.5 w-3.5" />
                      Enter Nurse&apos;s Office (Wing {selectedChapter})
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Clear Level {gateLevelId} to Unlock
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
