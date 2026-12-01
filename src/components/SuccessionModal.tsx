import React from 'react';
import {Crown, Skull} from 'lucide-react';
import {getEffectiveCharacterStats} from '../engine/simulation';
import type {CampaignState} from '../types/game';
import {playStampSound} from '../utils/audio';
import {CharacterMugshot} from './CharacterMugshot';

interface SuccessionModalProps {
  state: CampaignState;
  onSelectSuccessor: (successorId: string) => void;
}

export const SuccessionModal: React.FC<SuccessionModalProps> = ({
  state,
  onSelectSuccessor,
}) => {
  const pending = state.pendingSuccession;
  if (!pending) return null;

  const candidates = pending.candidateIds
    .map((id) => state.characters.find((c) => c.id === id && c.alive))
    .filter((c): c is NonNullable<typeof c> => !!c);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="succession-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-xs sm:items-center"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#8B1E1E]/45 bg-[#FAF5E8] p-5 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center gap-2 font-ledger text-xs font-semibold text-[#8B1E1E]">
          <Skull className="h-4 w-4 shrink-0" />
          <span>
            DYNASTIC SUCCESSION · GENERATION {pending.generation} ENDED
          </span>
        </div>

        <h2
          id="succession-modal-title"
          className="mt-1.5 font-display text-2xl font-bold text-[#1C1917]"
        >
          {pending.fallenBossName} (“{pending.fallenBossAlias}”) Has Fallen
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
          {pending.causeOfDeath}. Because {state.dynasty.name} has surviving allies,
          partners, and lieutenants, the ledger passes onward. Choose who takes the chair
          and inherits the Boss’s personal armory and demesne:
        </p>

        <div className="mt-4 space-y-2.5">
          {candidates.map((cand) => {
            const eff = getEffectiveCharacterStats(cand);
            const claimLabel = cand.isHeir
              ? 'Designated Heir'
              : cand.madeStatus === 'Sworn Partner'
                ? 'Sworn Partner'
                : `${cand.role} · ${cand.madeStatus}`;
            return (
              <button
                key={cand.id}
                type="button"
                onClick={() => {
                  playStampSound();
                  onSelectSuccessor(cand.id);
                }}
                className="flex min-h-[72px] w-full items-center justify-between gap-3 rounded-xl border border-[#1C1917]/20 bg-[#F2EAD7] px-3.5 py-3 text-left transition-colors hover:border-[#8B1E1E] hover:bg-[#E6DAC0]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <CharacterMugshot character={cand} size="sm" showPlacard />
                  <div className="min-w-0">
                    <div className="font-ledger text-[11px] font-semibold text-[#9A6E27]">
                      {claimLabel} · Age {cand.age}
                    </div>
                    <div className="font-display text-base font-bold text-[#1C1917] truncate">
                      {cand.name} (“{cand.alias}”)
                    </div>
                    <div className="mt-0.5 font-ledger text-[11px] text-[#57534E]">
                      Cun {eff.cunning} · Ruth {eff.ruthlessness} · Dip {eff.diplomacy} · Log{' '}
                      {eff.logistics} · Opinion {cand.opinionOfPlayer >= 0 ? `+${cand.opinionOfPlayer}` : cand.opinionOfPlayer}
                    </div>
                  </div>
                </div>
                <span className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-[#8B1E1E] px-3 py-1.5 text-xs font-semibold text-[#FAF5E8] shrink-0">
                  <Crown className="h-3.5 w-3.5" />
                  <span>Anoint</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
