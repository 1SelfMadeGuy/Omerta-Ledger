import React, {useState} from 'react';
import {
  Activity,
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  HeartPulse,
  Loader2,
  Shield,
  Skull,
  Sparkles,
  Swords,
  UserCheck,
} from 'lucide-react';
import {getPlayerFaction} from '../engine/simulation';
import type {
  CampaignState,
  EncounterOutcomeTier,
  MicroEncounterOption,
} from '../types/game';
import {
  playCoinChime,
  playStampSound,
  playStealthAlarm,
  playTypewriterTick,
} from '../utils/audio';
import {EventArtwork} from './EventArtwork';

interface StreetEncounterModalProps {
  state: CampaignState;
  isResolvingStep?: boolean;
  onSelectStepOption: (optionId: string, customNote?: string) => void;
  onDismiss: () => void;
}

const TACTIC_LABEL: Record<MicroEncounterOption['tacticType'], string> = {
  combat: 'FORCE',
  stealth: 'STEALTH',
  bluff: 'BLUFF',
  bribe: 'PAYOFF',
  escape: 'ESCAPE',
  trait: 'TRAIT EDGE',
  inventory: 'GEAR EDGE',
  intimidate: 'PRESSURE',
  aid: 'RECOVER',
};

const TIER_TONE: Record<EncounterOutcomeTier, string> = {
  'Critical Success': 'text-[#2D5A27]',
  Success: 'text-[#2D5A27]',
  'Partial Success': 'text-[#9A6E27]',
  Complication: 'text-[#8B1E1E]',
  Failure: 'text-[#8B1E1E]',
  Interruption: 'text-[#8B1E1E]',
};

export const StreetEncounterModal: React.FC<StreetEncounterModalProps> = ({
  state,
  isResolvingStep = false,
  onSelectStepOption,
  onDismiss,
}) => {
  const [customNote, setCustomNote] = useState('');
  const enc = state.activeEncounter;
  if (!enc) return null;

  const faction = getPlayerFaction(state);
  const operative = state.characters.find((c) => c.id === enc.characterId);
  const counterpartFaction = enc.counterpartFactionId
    ? state.factions.find((f) => f.id === enc.counterpartFactionId)
    : undefined;
  const territory = state.territories.find((t) => t.id === enc.territoryId);
  const sim = enc.simState;
  const outcome = enc.resolvedOutcome;

  if (!sim) {
    return null;
  }

  const concluded = sim.phase === 'concluded';
  const vitals = sim.playerVitals;
  const env = sim.environment;

  const tensionTone =
    sim.tensionLabel === 'Flashpoint' || sim.tensionLabel === 'Desperate'
      ? 'text-[#8B1E1E]'
      : sim.tensionLabel === 'Escalating'
        ? 'text-[#9A6E27]'
        : 'text-[#1C1917]';

  const handleChoose = (opt: MicroEncounterOption) => {
    if (isResolvingStep || concluded) return;
    if ((opt.costClean ?? 0) > faction.treasuryClean) return;
    if (opt.tacticType === 'bribe') playCoinChime();
    else if (opt.tacticType === 'combat' || opt.tacticType === 'intimidate') playStampSound();
    else playTypewriterTick();

    const note = customNote.trim();
    setCustomNote('');
    onSelectStepOption(opt.id, note || undefined);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="street-encounter-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1C1917]/70 p-3 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="max-h-[93vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#1C1917]/30 bg-[#FAF5E8] p-5 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#1C1917]/15 pb-3">
          <div>
            <div className="font-ledger text-[11px] font-semibold uppercase tracking-wide text-[#8B1E1E]">
              {sim.offBookContext?.isOffBook ? 'OFF-BOOK OPERATION · ' : ''}
              {sim.encounterMode} · Beat #{sim.stepNumber}
              {concluded ? ' · CONCLUDED' : ''}
            </div>
            <h2
              id="street-encounter-title"
              className="mt-0.5 font-display text-xl font-bold text-[#1C1917]"
            >
              {enc.title}
            </h2>
            <div className="mt-0.5 font-ledger text-[11px] text-[#57534E]">
              {enc.triggerLabel}
              {enc.relativeNpcLabel ? ` · Kin: ${enc.relativeNpcLabel}` : ''}
              {counterpartFaction ? ` · ${counterpartFaction.shortName}` : ''}
              {' · '}
              {operative?.name ?? 'Operative'} @ {enc.venueName}
            </div>
          </div>

          <div className="text-right">
            <div className={`font-ledger text-xs font-bold uppercase ${tensionTone}`}>
              {sim.tensionLabel}
            </div>
            <div className="font-ledger text-[11px] text-[#57534E]">
              {sim.lastAiEngineUsed === 'gemini' ? 'Gemini Sim Engine' : 'Tactical Engine'}
              {territory ? ` · ${territory.name}` : ''}
            </div>
          </div>
        </div>

        {/* Live Vitals & Tactical Telemetry */}
        <div className="mt-3 grid grid-cols-2 gap-2 border-b border-[#1C1917]/12 pb-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#1C1917]/12 bg-[#F3EAD3]/60 px-2.5 py-1.5">
            <div className="flex items-center gap-1 font-ledger text-[10px] uppercase text-[#57534E]">
              <HeartPulse className="h-3 w-3 text-[#8B1E1E]" />
              Condition
            </div>
            <div className="mt-0.5 font-ledger text-xs font-bold tabular-nums text-[#1C1917]">
              HP {vitals.hpPct}% {vitals.bleeding ? '· BLEEDING' : ''}
            </div>
          </div>

          <div className="rounded-lg border border-[#1C1917]/12 bg-[#F3EAD3]/60 px-2.5 py-1.5">
            <div className="flex items-center gap-1 font-ledger text-[10px] uppercase text-[#57534E]">
              <Activity className="h-3 w-3 text-[#9A6E27]" />
              Stamina & Pain
            </div>
            <div className="mt-0.5 font-ledger text-xs font-bold tabular-nums text-[#1C1917]">
              Stam {vitals.staminaPct}% · Pain {vitals.painPct}%
            </div>
          </div>

          <div className="rounded-lg border border-[#1C1917]/12 bg-[#F3EAD3]/60 px-2.5 py-1.5">
            <div className="flex items-center gap-1 font-ledger text-[10px] uppercase text-[#57534E]">
              <Compass className="h-3 w-3 text-[#1C1917]" />
              State & Cover
            </div>
            <div className="mt-0.5 font-ledger text-xs font-bold text-[#1C1917]">
              {vitals.mentalState} · {vitals.coverQuality}
            </div>
          </div>

          <div className="rounded-lg border border-[#1C1917]/12 bg-[#F3EAD3]/60 px-2.5 py-1.5">
            <div className="flex items-center gap-1 font-ledger text-[10px] uppercase text-[#57534E]">
              <Eye className="h-3 w-3 text-[#8B1E1E]" />
              Law & Witnesses
            </div>
            <div className="mt-0.5 font-ledger text-xs font-bold tabular-nums text-[#1C1917]">
              Law {env.lawProximityPct}% · Leak {env.witnessRiskPct}%
            </div>
          </div>
        </div>

        {/* Active Injuries / Position / Bystanders */}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-ledger text-[11px] text-[#57534E]">
          <span>
            <strong className="text-[#1C1917]">Position:</strong> {vitals.position}
          </span>
          <span>·</span>
          <span>
            <strong className="text-[#1C1917]">Street:</strong> {env.bystanders}
          </span>
          {vitals.injuries.length > 0 && (
            <>
              <span>·</span>
              <span className="font-semibold text-[#8B1E1E]">
                Trauma: {vitals.injuries.join(', ')}
              </span>
            </>
          )}
        </div>

        <EventArtwork
          sceneKey={
            enc.category === 'Patrol Stop' || enc.category === 'Task-Force Sting'
              ? 'raid'
              : enc.category === 'Rival Ambush' || enc.category === 'Crew Friction'
                ? 'ambush'
                : 'parley'
          }
          title={enc.title}
          visualDirective={enc.visualDirective}
        />

        {/* Active Participants */}
        {sim.participants.length > 0 && (
          <div className="mt-3 rounded-lg border border-[#1C1917]/15 bg-[#EFE6CF]/70 p-2.5">
            <div className="font-ledger text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
              Involved Actors & Positioning
            </div>
            <div className="mt-1.5 space-y-1.5">
              {sim.participants.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C1917]/8 pb-1 text-xs last:border-b-0 last:pb-0"
                >
                  <div>
                    <span className="font-semibold text-[#1C1917]">{p.name}</span>{' '}
                    <span className="font-ledger text-[11px] text-[#57534E]">
                      ({p.role} · {p.weapon})
                    </span>
                  </div>
                  <div className="font-ledger text-[11px] text-[#1C1917]">
                    <span
                      className={
                        p.status === 'Dead' || p.status === 'Incapacitated'
                          ? 'font-bold text-[#2D5A27]'
                          : p.status === 'Pressing'
                            ? 'font-bold text-[#8B1E1E]'
                            : 'font-semibold text-[#9A6E27]'
                      }
                    >
                      {p.status}
                    </span>
                    {' · '}
                    <span>{p.distance}</span>
                    {' · '}
                    <span className="text-[#57534E]">{p.intent}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Prior Micro-Event Causal Log */}
        {sim.beatLog.length > 0 && (
          <div className="mt-3 max-h-36 overflow-y-auto rounded-lg border border-[#1C1917]/15 bg-[#F3EAD3]/50 p-2.5">
            <div className="flex items-center gap-1.5 font-ledger text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
              <Clock className="h-3 w-3" />
              Causal Encounter Sequence ({sim.beatLog.length} resolved beat
              {sim.beatLog.length === 1 ? '' : 's'})
            </div>
            <div className="mt-1.5 space-y-2">
              {sim.beatLog.map((b) => (
                <div
                  key={b.stepNumber}
                  className="border-b border-[#1C1917]/10 pb-1.5 text-xs last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2 font-ledger text-[11px]">
                    <span className="font-semibold text-[#1C1917]">
                      Beat {b.stepNumber}: {b.actionChosen}
                    </span>
                    <span className={`font-bold ${TIER_TONE[b.outcomeTier]}`}>
                      {b.outcomeTier}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#292524]">
                    {b.resolutionSummary}
                  </p>
                  {b.consequences.length > 0 && (
                    <div className="mt-0.5 font-ledger text-[10px] text-[#57534E]">
                      {b.consequences.join(' · ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Current Micro-Event Narrative */}
        {!concluded && (
          <div className="mt-3 rounded-xl border border-[#1C1917]/20 bg-[#F3EAD3]/75 p-3.5">
            <div className="font-ledger text-[10px] font-semibold uppercase tracking-wide text-[#8B1E1E]">
              Immediate Situation · Beat #{sim.stepNumber}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[#1C1917]">
              {sim.currentSituation}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#1C1917]/10 pt-2 font-ledger text-[11px] text-[#57534E]">
              {sim.activeTraitsUsed.length > 0 && (
                <span>
                  <strong className="text-[#1C1917]">Traits:</strong>{' '}
                  {sim.activeTraitsUsed.join(', ')}
                </span>
              )}
              {sim.activeItemsAvailable.length > 0 && (
                <span>
                  <strong className="text-[#1C1917]">Gear Ready:</strong>{' '}
                  {sim.activeItemsAvailable.slice(0, 4).map((i) => i.name).join(', ')}
                </span>
              )}
              {sim.consumedOrLostItems.length > 0 && (
                <span className="text-[#8B1E1E]">
                  Lost/Spent: {sim.consumedOrLostItems.join(', ')}
                </span>
              )}
            </div>
          </div>
        )}

        {sim.aiErrorNotice && (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#9A6E27]/40 bg-[#F3EAD3] px-3 py-1.5 font-ledger text-[11px] text-[#78350F]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{sim.aiErrorNotice}</span>
          </div>
        )}

        {/* Action Choices or Final Conclusion */}
        {!concluded ? (
          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-ledger text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                Choose Immediate Action (One Micro-Event at a Time)
              </div>
              {isResolvingStep && (
                <span className="inline-flex items-center gap-1.5 font-ledger text-xs font-semibold text-[#8B1E1E]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Simulating resolution & consequences...
                </span>
              )}
            </div>

            <input
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              disabled={isResolvingStep}
              maxLength={140}
              placeholder="Optional tactical nuance (e.g., kick table into lantern, bluff brother's name, shield ribs)..."
              className="w-full rounded-lg border border-[#1C1917]/20 bg-[#FAF5E8] px-3 py-2 text-xs text-[#1C1917] placeholder:text-[#57534E]/70 focus:border-[#1C1917] focus:outline-none"
            />

            <div className="space-y-2">
              {sim.currentOptions.map((opt) => {
                const unaffordable = (opt.costClean ?? 0) > faction.treasuryClean;
                const disabled = isResolvingStep || unaffordable;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleChoose(opt)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      disabled
                        ? 'cursor-not-allowed border-[#1C1917]/15 bg-[#EFE6CF]/40 opacity-55'
                        : opt.tacticType === 'inventory' || opt.tacticType === 'trait'
                          ? 'border-[#9A6E27]/45 bg-[#EFE6CF] hover:border-[#1C1917]'
                          : 'border-[#1C1917]/20 bg-[#F3EAD3]/70 hover:border-[#1C1917] hover:bg-[#EFE6CF]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-ledger text-[10px] font-semibold uppercase tracking-wide text-[#9A6E27]">
                          {TACTIC_LABEL[opt.tacticType]}
                          {opt.linkedTraits.length > 0
                            ? ` · Trait: ${opt.linkedTraits.join(', ')}`
                            : ''}
                          {opt.linkedItems.length > 0
                            ? ` · Item: ${opt.linkedItems.join(', ')}`
                            : ''}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-[#1C1917]">
                          {opt.label}
                        </div>
                        <p className="mt-0.5 text-xs text-[#57534E]">{opt.detail}</p>
                      </div>

                      <div className="shrink-0 text-right font-ledger">
                        <div className="text-[11px] font-bold text-[#1C1917]">
                          {opt.riskHint}
                        </div>
                        {typeof opt.costClean === 'number' && opt.costClean > 0 && (
                          <div className="text-[10px] text-[#8B1E1E]">
                            ${opt.costClean.toLocaleString()} Clean
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-[#1C1917]/20 bg-[#F3EAD3]/80 p-4">
            <div className="flex items-center gap-2">
              {outcome?.success ? (
                <CheckCircle2 className="h-5 w-5 text-[#2D5A27]" />
              ) : (
                <Skull className="h-5 w-5 text-[#8B1E1E]" />
              )}
              <div>
                <div className="font-ledger text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
                  {sim.conclusion?.endingType ?? 'Concluded'}
                  {sim.offBookContext?.isOffBook
                    ? sim.conclusion?.rattedOutRisk
                      ? ' · OFF-BOOK EXPOSED'
                      : ' · STEALTH HELD'
                    : ''}
                </div>
                <h3 className="font-display text-base font-bold text-[#1C1917]">
                  {sim.conclusion?.headline ?? outcome?.headline}
                </h3>
              </div>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[#1C1917]">
              {sim.conclusion?.summary ?? outcome?.detail}
            </p>

            {outcome?.factorSummary && outcome.factorSummary.length > 0 && (
              <div className="mt-3 space-y-1 border-t border-[#1C1917]/12 pt-2.5 text-xs text-[#292524]">
                {outcome.factorSummary.map((line, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A6E27]" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-ledger text-xs text-[#57534E]">
                {sim.offBookContext?.isOffBook && sim.conclusion?.rattedOutRisk ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#8B1E1E]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Witnesses compromised secrecy—expect sitdown scrutiny!
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#1C1917]">
                    <UserCheck className="h-3.5 w-3.5 text-[#2D5A27]" />
                    State & injuries persisted to campaign ledger
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (outcome?.success) playTypewriterTick();
                  else playStealthAlarm();
                  onDismiss();
                }}
                className="rounded-lg bg-[#1C1917] px-5 py-2.5 font-ledger text-xs font-semibold uppercase tracking-wide text-[#FAF5E8] transition hover:bg-[#292524]"
              >
                Close Encounter Ledger
              </button>
            </div>
          </div>
        )}

        {!concluded && (
          <div className="mt-3 flex items-center justify-between border-t border-[#1C1917]/12 pt-2 text-[11px] text-[#57534E]">
            <span className="inline-flex items-center gap-1 font-ledger">
              <Sparkles className="h-3 w-3 text-[#9A6E27]" />
              Injuries, stamina, ammo & witnesses carry across every step
            </span>
            <span className="inline-flex items-center gap-1 font-ledger">
              <Swords className="h-3 w-3" />
              <Briefcase className="h-3 w-3" />
              Gear & traits live
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
