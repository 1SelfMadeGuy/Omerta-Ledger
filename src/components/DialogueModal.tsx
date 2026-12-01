import React from 'react';
import {MessageSquare, X} from 'lucide-react';
import {getEffectiveCharacterStats, getPlayerBoss, getPlayerFaction} from '../engine/simulation';
import type {CampaignState} from '../types/game';
import {playCoinChime, playStampSound, playTypewriterTick} from '../utils/audio';
import {CharacterMugshot} from './CharacterMugshot';

interface DialogueModalProps {
  state: CampaignState;
  onSelectChoice: (choiceId: string) => void;
}

export const DialogueModal: React.FC<DialogueModalProps> = ({
  state,
  onSelectChoice,
}) => {
  const dlg = state.activeDialogue;
  if (!dlg) return null;

  const boss = getPlayerBoss(state);
  const bossEff = boss ? getEffectiveCharacterStats(boss) : null;
  const faction = getPlayerFaction(state);
  const target = state.characters.find((c) => c.id === dlg.characterId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialogue-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:items-center"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#1C1917]/25 bg-[#FAF5E8] p-5 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-[#1C1917]/15 pb-3">
          <div className="flex items-start gap-3">
            {target && (
              <CharacterMugshot character={target} size="md" showPlacard />
            )}
            <div>
              <div className="font-ledger text-xs font-semibold text-[#9A6E27]">
                {dlg.factionName} · {dlg.speakerRole} · {dlg.moodLabel}
              </div>
              <h2
                id="dialogue-modal-title"
                className="mt-0.5 flex items-center gap-2 font-display text-xl font-bold text-[#1C1917]"
              >
                <MessageSquare className="h-4 w-4 text-[#8B1E1E] shrink-0" />
                <span>{dlg.speakerName}</span>
              </h2>
              <p className="text-xs italic text-[#57534E]">“{dlg.speakerAlias}”</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close conversation"
            onClick={() => {
              playTypewriterTick();
              onSelectChoice('dismiss');
            }}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#57534E] hover:bg-[#E6DAC0]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <blockquote className="mt-3 rounded-xl border border-[#1C1917]/12 bg-[#F2EAD7] px-4 py-3 text-sm italic leading-relaxed text-[#1C1917]">
          {dlg.greetingLine}
        </blockquote>

        {dlg.lastOutcomeText && (
          <div className="mt-3 rounded-xl border border-[#235E4A]/30 bg-[#235E4A]/8 px-3.5 py-2.5 text-xs font-medium text-[#1C1917]">
            {dlg.lastOutcomeText}
          </div>
        )}

        <div className="mt-4 space-y-2">
          {dlg.choices.map((choice) => {
            const lacksStat =
              choice.minStat &&
              (!bossEff || bossEff[choice.minStat.stat] < choice.minStat.value);
            const lacksCash =
              typeof choice.costClean === 'number' &&
              choice.costClean > 0 &&
              faction.treasuryClean < choice.costClean;
            const lacksHook =
              choice.requiresHook && (!target || !target.playerHasHook);
            const disabled = !!(lacksStat || lacksCash || lacksHook);

            return (
              <button
                key={choice.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (choice.costClean) {
                    playCoinChime();
                  } else {
                    playStampSound();
                  }
                  onSelectChoice(choice.id);
                }}
                className={`flex min-h-[48px] w-full flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  choice.actionType === 'purge_traitor'
                    ? 'border-[#8B1E1E]/40 bg-[#8B1E1E]/8 hover:bg-[#8B1E1E]/15'
                    : choice.actionType === 'dismiss'
                      ? 'border-[#1C1917]/15 bg-[#FAF5E8] hover:bg-[#E6DAC0]/60'
                      : 'border-[#1C1917]/18 bg-[#F2EAD7]/80 hover:bg-[#E6DAC0]'
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                <span className="text-xs font-semibold text-[#1C1917]">
                  {choice.label}
                </span>
                <span className="mt-0.5 text-[11px] text-[#57534E]">
                  {choice.hint}
                  {lacksStat
                    ? ` (Needs ${choice.minStat!.stat} ${choice.minStat!.value})`
                    : lacksCash
                      ? ' (Insufficient Clean Cash)'
                      : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
