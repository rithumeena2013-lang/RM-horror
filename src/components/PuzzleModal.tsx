import React, { useState } from 'react';
import { Lock, Music, Power, Sparkles, X } from 'lucide-react';
import { MissionDef } from '../types/game';
import { soundEngine } from '../game/soundEngine';

interface PuzzleModalProps {
  mission: MissionDef;
  levelId: number;
  onSolved: () => void;
  onCancel: () => void;
}

export const PuzzleModal: React.FC<PuzzleModalProps> = ({ mission, levelId, onSolved, onCancel }) => {
  const puzzleType = mission.puzzleType ?? 'keypad';
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [switches, setSwitches] = useState([true, false, true, false]);
  const [melodyStep, setMelodyStep] = useState(0);
  const [symbols, setSymbols] = useState<string[]>([]);

  const targetCode = levelId >= 30 ? '1998' : '0416';
  const targetMelody = ['C', 'E', 'B', 'A'];
  const targetSymbols = ['Moon', 'Bell', 'Key'];

  const handleDigit = (d: string) => {
    if (code.length >= 4) return;
    const next = code + d;
    setCode(next);
    setError(null);
    soundEngine.playFlashlightClick();
    if (next.length === 4) {
      if (next === targetCode) {
        onSolved();
      } else {
        setError('Incorrect code. Check the etched clue.');
        setTimeout(() => setCode(''), 500);
      }
    }
  };

  const handleBreaker = (idx: number) => {
    const next = [...switches];
    next[idx] = !next[idx];
    // Coupled school breaker logic: toggling 0 flips 1, toggling 2 flips 3
    if (idx === 0) next[1] = !next[1];
    if (idx === 2) next[3] = !next[3];
    setSwitches(next);
    soundEngine.playFlashlightClick();
    if (next.every(Boolean)) {
      onSolved();
    }
  };

  const handleNote = (note: string) => {
    soundEngine.playPickup();
    if (note === targetMelody[melodyStep]) {
      const nextStep = melodyStep + 1;
      setMelodyStep(nextStep);
      setError(null);
      if (nextStep === targetMelody.length) {
        onSolved();
      }
    } else {
      setMelodyStep(0);
      setError('Discordant note — sequence reset.');
    }
  };

  const handleSymbol = (sym: string) => {
    if (symbols.includes(sym)) return;
    const next = [...symbols, sym];
    setSymbols(next);
    soundEngine.playFlashlightClick();
    if (next.length === 3) {
      if (next.every((v, i) => v === targetSymbols[i])) {
        onSolved();
      } else {
        setError('Wrong emblem order. Resetting seal.');
        setTimeout(() => setSymbols([]), 550);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#0a0c10] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#e7e2d8]">{mission.text}</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Level {levelId} · Interactive Objective
            </p>
          </div>
          <button
            onClick={onCancel}
            className="rounded-lg border border-white/10 p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Close Puzzle"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {puzzleType === 'keypad' || puzzleType === 'mirror' ? (
          <div className="mt-5">
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#060709] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Lock className="h-4 w-4 text-amber-500" />
                <span>Scratched on wall: {targetCode}</span>
              </div>
              <span className="font-mono-tabular text-xl tracking-[0.3em] text-amber-400">
                {code.padEnd(4, '•')}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '✓'].map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    if (k === 'C') setCode('');
                    else if (k === '✓') code === targetCode && onSolved();
                    else handleDigit(k);
                  }}
                  className="h-12 rounded-lg border border-white/15 bg-[#12161d] font-mono-tabular text-base font-semibold text-[#e7e2d8] hover:border-amber-500/60 hover:bg-[#181e27]"
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        ) : puzzleType === 'breaker' ? (
          <div className="mt-5">
            <p className="text-xs text-slate-300">
              Engage all 4 emergency breakers simultaneously to restore wing lighting.
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2.5">
              {switches.map((on, idx) => (
                <button
                  key={idx}
                  onClick={() => handleBreaker(idx)}
                  className={`flex h-20 flex-col items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold ${
                    on
                      ? 'border-amber-500 bg-amber-950/70 text-amber-200'
                      : 'border-white/15 bg-[#12161d] text-slate-400'
                  }`}
                >
                  <Power className="h-5 w-5" />
                  <span>{on ? 'ON' : 'OFF'}</span>
                </button>
              ))}
            </div>
          </div>
        ) : puzzleType === 'melody' ? (
          <div className="mt-5">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Music className="h-4 w-4 text-amber-400" />
              <span>Play the music sheet sequence: C · E · B · A</span>
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {['C', 'D', 'E', 'A', 'B', 'F', 'G', 'C#'].map((note) => (
                <button
                  key={note}
                  onClick={() => handleNote(note)}
                  className="h-14 rounded-lg border border-white/15 bg-[#12161d] font-mono-tabular text-sm font-semibold text-[#e7e2d8] hover:border-amber-500/60"
                >
                  {note}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-amber-400">Progress: {melodyStep} / 4 notes</p>
          </div>
        ) : (
          <div className="mt-5">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span>Activate emblems in order: Moon → Bell → Key</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {['Bell', 'Key', 'Moon'].map((sym) => (
                <button
                  key={sym}
                  onClick={() => handleSymbol(sym)}
                  className={`h-14 rounded-lg border text-sm font-semibold ${
                    symbols.includes(sym)
                      ? 'border-amber-500 bg-amber-950/70 text-amber-200'
                      : 'border-white/15 bg-[#12161d] text-[#e7e2d8]'
                  }`}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && <p className="mt-3 text-xs font-medium text-red-400">{error}</p>}
      </div>
    </div>
  );
};
