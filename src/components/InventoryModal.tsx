import React from 'react';
import { X } from 'lucide-react';
import { CHARACTERS, getEndingNarrative } from '../data/storyData';
import { EndingType, InventoryItem, RelationshipStats } from '../types/game';

interface InventoryModalProps {
  inventory: InventoryItem[];
  relationships: RelationshipStats;
  unlockedEndings: EndingType[];
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  inventory,
  relationships,
  unlockedEndings,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-white/15 bg-[#0a0c10] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#e7e2d8]">Journal & Relationships</h3>
            <p className="text-xs text-slate-400">Collected evidence, character bonds, and unlocked endings</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 p-2 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Close Journal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-6 overflow-y-auto touch-pan-y pr-1">
          {/* Character Bonds */}
          <section>
            <h4 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Relationships & Mystery</h4>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {[
                { label: 'Maya (Romance)', val: relationships.maya },
                { label: 'Rahul (Friendship)', val: relationships.rahul },
                { label: 'Priya (Trust)', val: relationships.priya },
                { label: '1998 Truth Uncovered', val: relationships.truth },
              ].map((stat) => (
                <div key={stat.label} className="rounded-lg border border-white/10 bg-[#060709] p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#e7e2d8]">{stat.label}</span>
                    <span className="font-mono-tabular text-amber-400">{Math.min(100, stat.val)}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-amber-600 transition-all"
                      style={{ width: `${Math.min(100, stat.val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Cast Dossier */}
          <section>
            <h4 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Main Characters</h4>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CHARACTERS.map((ch) => (
                <div key={ch.id} className="rounded-lg border border-white/10 bg-[#060709] p-3">
                  <div className="text-sm font-semibold text-[#e7e2d8]">{ch.name}</div>
                  <div className="text-xs text-amber-400/80">{ch.role}</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{ch.bio}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Collected Clues & Keys */}
          <section>
            <h4 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Recovered Evidence ({inventory.length})
            </h4>
            {inventory.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No evidence collected yet. Explore the school corridors and rooms to uncover clues.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {inventory
                  .slice()
                  .reverse()
                  .map((item) => (
                    <div key={item.id} className="rounded-lg border border-white/10 bg-[#060709] p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#e7e2d8]">{item.name}</span>
                        <span className="font-mono-tabular text-slate-400">Level {item.levelId}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{item.description}</p>
                    </div>
                  ))}
              </div>
            )}
          </section>

          {/* Unlocked Endings */}
          {unlockedEndings.length > 0 && (
            <section>
              <h4 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Unlocked Endings</h4>
              <div className="mt-2 space-y-2">
                {unlockedEndings.map((e) => {
                  const info = getEndingNarrative(e);
                  return (
                    <div key={e} className="rounded-lg border border-amber-500/30 bg-[#060709] p-3">
                      <div className="text-xs font-semibold text-amber-400">{info.subtitle}</div>
                      <div className="text-sm font-semibold text-[#e7e2d8]">{info.title}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
