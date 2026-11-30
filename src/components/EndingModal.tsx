import React from 'react';
import { RotateCcw } from 'lucide-react';
import escapeSceneImg from '../assets/images/school_dawn_escape_1795106718246.jpg';
import { getEndingNarrative } from '../data/storyData';
import { EndingType, RelationshipStats } from '../types/game';

interface EndingModalProps {
  ending: EndingType;
  relationships: RelationshipStats;
  onReplayEndingChoice: (ending: EndingType) => void;
  onReturnTitle: () => void;
}

export const EndingModal: React.FC<EndingModalProps> = ({
  ending,
  relationships,
  onReplayEndingChoice,
  onReturnTitle,
}) => {
  const info = getEndingNarrative(ending);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4">
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-amber-500/30 bg-[#0a0c10] shadow-2xl">
        <div className="relative h-44 w-full sm:h-56">
          <img
            src={escapeSceneImg}
            alt="Open high school iron gates at golden dawn mist after escaping St. Jude High"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0c10] via-[#0a0c10]/35 to-transparent" />
          <div className="absolute bottom-3 left-6">
            <div className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
              Escaped Beyond the Iron Gate · {info.subtitle}
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#e7e2d8] sm:text-4xl">{info.title}</h2>
          </div>
        </div>

        <div className="p-6 pt-3 sm:p-8 sm:pt-4">
          <p className="text-sm leading-relaxed text-[#e7e2d8]/90 sm:text-base">{info.body}</p>

        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 sm:grid-cols-4">
          <div className="text-xs">
            <div className="text-slate-400">Maya Bond</div>
            <div className="font-mono-tabular text-base font-semibold text-amber-400">{Math.min(100, relationships.maya)}%</div>
          </div>
          <div className="text-xs">
            <div className="text-slate-400">Rahul Trust</div>
            <div className="font-mono-tabular text-base font-semibold text-[#e7e2d8]">{Math.min(100, relationships.rahul)}%</div>
          </div>
          <div className="text-xs">
            <div className="text-slate-400">Priya Trust</div>
            <div className="font-mono-tabular text-base font-semibold text-[#e7e2d8]">{Math.min(100, relationships.priya)}%</div>
          </div>
          <div className="text-xs">
            <div className="text-slate-400">Truth Found</div>
            <div className="font-mono-tabular text-base font-semibold text-red-400">{Math.min(100, relationships.truth)}%</div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
          <div className="flex flex-wrap gap-2">
            {(['happy', 'mystery', 'secret'] as EndingType[]).map((e) => (
              <button
                key={e}
                onClick={() => onReplayEndingChoice(e)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                  e === ending
                    ? 'border-amber-500 bg-amber-950/60 text-amber-200'
                    : 'border-white/15 bg-[#12161d] text-slate-300 hover:text-white'
                }`}
              >
                {e} Ending
              </button>
            ))}
          </div>
          <button
            onClick={onReturnTitle}
            className="flex items-center gap-2 rounded-lg bg-red-800 px-5 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Return to Title
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};
