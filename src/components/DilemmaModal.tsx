import React from 'react';
import {AlertTriangle, ArrowRight, CheckCircle2, GitBranch} from 'lucide-react';
import {
  getEffectiveCharacterStats,
  getPlayerBoss,
  getPlayerFaction,
} from '../engine/simulation';
import type {CampaignState, DilemmaChoice, EventSceneKey} from '../types/game';
import {playStampSound, playTypewriterTick} from '../utils/audio';
import {EventArtwork} from './EventArtwork';

interface DilemmaModalProps {
  state: CampaignState;
  onSelectChoice: (choice: DilemmaChoice) => void;
  onDismiss: () => void;
}

function defaultSceneForCategory(
  cat: NonNullable<CampaignState['activeEvent']>['category'],
): EventSceneKey {
  if (cat === 'Law Enforcement' || cat === 'Smuggling') return 'raid';
  if (cat === 'Syndicate') return 'ambush';
  return 'parley';
}

export const DilemmaModal: React.FC<DilemmaModalProps> = ({
  state,
  onSelectChoice,
  onDismiss,
}) => {
  const event = state.activeEvent;
  if (!event) return null;

  const boss = getPlayerBoss(state);
  const bossEff = boss ? getEffectiveCharacterStats(boss) : null;
  const faction = getPlayerFaction(state);
  const featuredChar = event.featuredCharacterId
    ? state.characters.find((c) => c.id === event.featuredCharacterId)
    : boss;
  const sceneKey: EventSceneKey =
    event.sceneKey ?? defaultSceneForCategory(event.category);
  const stageNum = event.stage ?? 1;
  const outcome = event.resolvedOutcome;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dilemma-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1C1917]/65 p-3 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#1C1917]/30 bg-[#FAF5E8] p-4 shadow-2xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-ledger text-xs font-semibold text-[#8B1E1E]">
            {stageNum === 2 ? (
              <GitBranch className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>
              {stageNum === 2
                ? `INTERACTIVE SUB-EVENT · ${event.category.toUpperCase()}`
                : `DRAMATIC DISPATCH · ${event.category.toUpperCase()}`}
            </span>
          </div>
          <span className="font-ledger text-[11px] font-semibold text-[#9A6E27]">
            {outcome ? 'LEDGER RESOLVED' : `STAGE ${stageNum}/2`}
          </span>
        </div>

        <h3
          id="dilemma-title"
          className="mt-1.5 font-display text-xl font-bold leading-snug text-[#1C1917] sm:text-2xl"
        >
          {event.title}
        </h3>

        {event.triggerContext && (
          <div className="mt-1 font-ledger text-[11px] text-[#57534E]">
            {event.triggerContext}
          </div>
        )}

        {event.parentChoiceLabel && !outcome && (
          <div className="mt-2 rounded-lg border border-[#9A6E27]/35 bg-[#F2EAD7] px-3 py-1.5 text-[11px] font-medium text-[#1C1917]">
            <span className="font-ledger text-[#9A6E27]">YOUR MOVE: </span>
            {event.parentChoiceLabel}
          </div>
        )}

        <EventArtwork
          sceneKey={sceneKey}
          title={event.title}
          visualDirective={event.visualDirective}
          featuredCharacter={featuredChar}
          className="mt-3"
        />

        <p className="mt-3 rounded-xl border border-[#1C1917]/12 bg-[#F2EAD7]/70 p-3.5 text-sm leading-relaxed text-[#1C1917]">
          {event.description}
        </p>

        {!outcome ? (
          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between font-ledger text-[11px] text-[#57534E]">
              <span>CHOOSE YOUR DECISION</span>
              <span>Clean Treasury: ${faction.treasuryClean.toLocaleString()}</span>
            </div>
            {event.choices.map((choice) => {
              const statReq = choice.minStat;
              const bossVal = statReq && bossEff ? bossEff[statReq.stat] : 99;
              const statLocked = statReq ? bossVal < statReq.value : false;
              const cashLocked =
                typeof choice.minCleanCash === 'number' &&
                faction.treasuryClean < choice.minCleanCash;
              const locked = statLocked || cashLocked;

              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    if (choice.subEvent) {
                      playTypewriterTick();
                    } else {
                      playStampSound();
                    }
                    onSelectChoice(choice);
                  }}
                  className="w-full rounded-xl border border-[#1C1917]/20 bg-[#F2EAD7] p-3.5 text-left transition-colors hover:border-[#8B1E1E] hover:bg-[#E6DAC0] disabled:opacity-45"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1C1917]">
                      {choice.label}
                    </span>
                    {choice.requirementText && (
                      <span
                        className={`font-ledger text-[11px] shrink-0 ${
                          locked ? 'text-[#8B1E1E]' : 'text-[#235E4A]'
                        }`}
                      >
                        {choice.requirementText}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#57534E]">{choice.outcomeSummary}</p>
                  {choice.futureImpactLabel && (
                    <div className="mt-1.5 flex items-center gap-1 font-ledger text-[10px] font-semibold text-[#9A6E27]">
                      <ArrowRight className="h-3 w-3 shrink-0" />
                      <span>{choice.futureImpactLabel}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            <div className="rounded-xl border border-[#235E4A]/35 bg-[#F2EAD7] p-4">
              <div className="flex items-center gap-2 font-ledger text-xs font-bold text-[#235E4A]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>CONSEQUENCE SEALED INTO CAMPAIGN HISTORY</span>
              </div>
              <h4 className="mt-1 font-display text-base font-bold text-[#1C1917]">
                {outcome.headline}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                {outcome.summary}
              </p>
              {outcome.impacts.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#1C1917]/10 pt-2.5 font-ledger text-[11px] font-semibold text-[#1C1917]">
                  {outcome.impacts.map((imp, idx) => (
                    <span key={`${imp}_${idx}`}>{imp}</span>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                playStampSound();
                onDismiss();
              }}
              className="min-h-[48px] w-full rounded-lg bg-[#1C1917] px-4 py-2.5 text-sm font-semibold text-[#FAF5E8] hover:bg-[#332E2B]"
            >
              Seal Dispatch &amp; Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
