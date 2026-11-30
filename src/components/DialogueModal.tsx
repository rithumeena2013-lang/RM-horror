import React, { useState } from 'react';
import { DialogueChoice, DialogueNode } from '../types/game';

interface DialogueModalProps {
  node: DialogueNode;
  onSelectChoice: (choice?: DialogueChoice) => void;
}

export const DialogueModal: React.FC<DialogueModalProps> = ({ node, onSelectChoice }) => {
  const [reply, setReply] = useState<string | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<DialogueChoice | undefined>(undefined);

  const handlePick = (c: DialogueChoice) => {
    setSelectedChoice(c);
    setReply(c.response);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 p-4 sm:items-center">
      <div className="w-full max-w-xl rounded-xl border border-white/15 bg-[#0a0c10] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#e7e2d8]">{node.speakerName}</h3>
            <p className="text-xs text-slate-400">{node.role}</p>
          </div>
          <span className="text-xs font-medium text-amber-400/90">Story Event</span>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#e7e2d8]/90 sm:text-base">{reply ?? node.line}</p>

        {!reply && node.choices && node.choices.length > 0 ? (
          <div className="mt-5 flex flex-col gap-2.5">
            {node.choices.map((c, idx) => (
              <button
                key={idx}
                onClick={() => handlePick(c)}
                className="w-full rounded-lg border border-white/15 bg-[#12161d] px-4 py-3 text-left text-sm font-medium text-[#e7e2d8] transition-colors hover:border-amber-500/60 hover:bg-[#191f28]"
              >
                {c.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-6 flex justify-end">
            <button
              onClick={() => onSelectChoice(selectedChoice)}
              className="rounded-lg bg-red-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700"
            >
              Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
