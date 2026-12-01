import React, {useState} from 'react';
import {
  Crosshair,
  Gavel,
  Key,
  Landmark,
  Lock,
  Shield,
} from 'lucide-react';
import {evaluateCapabilityAccess} from '../engine/progression';
import {
  getCharacterLoadoutSummary,
  getEffectiveCharacterStats,
  getPlayerFaction,
  type CourtActionType,
  type PrisonActionType,
} from '../engine/simulation';
import type {
  BossOperationResult,
  BossOperationType,
  BreakoutMethod,
  CampaignState,
  CapabilityId,
  HeistContract,
  PlotType,
} from '../types/game';
import {playStampSound, playTypewriterTick} from '../utils/audio';
import {BossOperationsPanel} from './BossOperationsPanel';
import {CourtPrisonPanel} from './CourtPrisonPanel';

interface IntriguePlotsViewProps {
  state: CampaignState;
  onStartHeist: (contract: HeistContract, operativeId: string) => void;
  onLaunchPlot: (type: PlotType, targetId: string, targetLabel: string) => void;
  onSocietyMission: (societyId: string) => void;
  onVoteMotion: (motionId: string, vote: 'For' | 'Against') => void;
  onExecuteBossOperation: (payload: {
    type: BossOperationType;
    targetCharacterId?: string;
    targetTerritoryId?: string;
    allowOffBook?: boolean;
  }) => BossOperationResult | null;
  onRequestPatronWrit?: (capabilityId: CapabilityId, actionLabel: string) => void;
  onTriggerStreetPatrol?: (territoryId?: string) => void;
  onTriggerSyndicateDispatch?: () => void;
  onCourtAction: (caseId: string, action: CourtActionType) => void;
  onPrisonAction: (
    prisonerId: string,
    action: PrisonActionType,
    breakoutMethod?: BreakoutMethod,
  ) => void;
}

export const IntriguePlotsView: React.FC<IntriguePlotsViewProps> = ({
  state,
  onStartHeist,
  onLaunchPlot,
  onSocietyMission,
  onVoteMotion,
  onExecuteBossOperation,
  onRequestPatronWrit,
  onTriggerStreetPatrol,
  onTriggerSyndicateDispatch,
  onCourtAction,
  onPrisonAction,
}) => {
  const faction = getPlayerFaction(state);
  const openCourtCount = (state.courtCases ?? []).length;
  const prisonerCount = state.characters.filter(
    (c) => c.alive && (c.imprisonedDays ?? 0) > 0,
  ).length;
  const [intrigueSubTab, setIntrigueSubTab] = useState<'ops' | 'justice'>('ops');

  const availableOperatives = state.characters.filter(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      (c.imprisonedDays ?? 0) === 0 &&
      (c.injuredDays ?? 0) === 0 &&
      c.injuredMonths === 0 &&
      !(state.assignments ?? []).some((a) => a.characterId === c.id),
  );
  const [selectedOperativeId, setSelectedOperativeId] = useState<string>(
    availableOperatives[0]?.id ?? '',
  );
  const rivalCharacters = state.characters.filter(
    (c) => c.factionId !== state.playerFactionId && c.alive,
  );
  const [hookTargetId, setHookTargetId] = useState<string>(
    rivalCharacters[0]?.id ?? '',
  );

  const activeOperative =
    availableOperatives.find((c) => c.id === selectedOperativeId) ?? availableOperatives[0];

  const judgeGate = evaluateCapabilityAccess(state, 'plot_bribe_judge');
  const launderGate = evaluateCapabilityAccess(state, 'plot_launder_surge');
  const hookGate = evaluateCapabilityAccess(state, 'plot_fabricate_hook');
  const societyGate = evaluateCapabilityAccess(state, 'society_mission');
  const councilGate = evaluateCapabilityAccess(state, 'council_vote');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1C1917]">
            Boss Street Ops, Intrigue &amp; Criminal Justice
          </h2>
          <p className="text-xs text-[#57534E]">
            Direct daily street operations and stealth infiltrations—or manage active court trials,
            prison sentences, and breakout extractions.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#1C1917]/15 bg-[#E6DAC0]/75 p-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              setIntrigueSubTab('ops');
            }}
            className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              intrigueSubTab === 'ops'
                ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Ops &amp; Covert Plots
          </button>
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              setIntrigueSubTab('justice');
            }}
            className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              intrigueSubTab === 'justice'
                ? 'bg-[#8B1E1E] text-[#FAF5E8] shadow-sm'
                : openCourtCount + prisonerCount > 0
                  ? 'text-[#8B1E1E] hover:bg-[#FAF5E8]/60'
                  : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Court &amp; Prison ({openCourtCount + prisonerCount})
          </button>
        </div>
      </div>

      {intrigueSubTab === 'justice' ? (
        <CourtPrisonPanel
          state={state}
          onCourtAction={onCourtAction}
          onPrisonAction={onPrisonAction}
        />
      ) : (
        <>
          {/* Section 0: Daily Boss Direct Operations */}
          <BossOperationsPanel
            state={state}
            onExecuteOperation={onExecuteBossOperation}
            onRequestPatronWrit={onRequestPatronWrit}
            onTriggerStreetPatrol={onTriggerStreetPatrol}
            onTriggerSyndicateDispatch={onTriggerSyndicateDispatch}
          />

      {/* Section 1: Real-Time Stealth Heist & Infiltration Contracts */}
      <section className="rounded-xl border border-[#8B1E1E]/30 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-ledger text-xs text-[#8B1E1E]">
              REAL-TIME TACTICAL INFILTRATION
            </div>
            <h3 className="font-display text-lg font-bold text-[#1C1917]">
              Active Heist &amp; Wiretap Contracts
            </h3>
          </div>

          <div className="sm:w-72">
            <label
              htmlFor="operative-picker"
              className="block text-[11px] font-semibold text-[#57534E]"
            >
              Assigned Operative (with Equipped Gear)
            </label>
            <select
              id="operative-picker"
              value={activeOperative?.id ?? ''}
              onChange={(e) => {
                playTypewriterTick();
                setSelectedOperativeId(e.target.value);
              }}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-medium text-[#1C1917]"
            >
              {availableOperatives.length === 0 ? (
                <option value="">All operatives recovering</option>
              ) : (
                availableOperatives.map((op) => {
                  const eff = getEffectiveCharacterStats(op);
                  const ld = getCharacterLoadoutSummary(op);
                  return (
                    <option key={op.id} value={op.id}>
                      {op.name} (Cun {eff.cunning} · Combat +{ld.combatPower})
                    </option>
                  );
                })
              )}
            </select>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {state.heistContracts.map((contract) => {
            const targetNode = state.territories.find(
              (t) => t.id === contract.targetNodeId,
            );
            return (
              <div
                key={contract.id}
                className="flex flex-col justify-between rounded-xl border border-[#1C1917]/15 bg-[#F2EAD7]/65 p-4"
              >
                <div>
                  <div className="font-ledger text-xs text-[#9A6E27]">
                    {contract.missionType} · Tier {contract.difficulty}
                  </div>
                  <h4 className="mt-0.5 font-display text-base font-bold text-[#1C1917]">
                    {contract.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                    {contract.briefing}
                  </p>
                </div>

                <div className="mt-4 border-t border-[#1C1917]/10 pt-3">
                  <div className="font-ledger text-xs text-[#1C1917]">
                    +${contract.rewardCleanCash.toLocaleString()} Clean · +$
                    {contract.rewardDirtyCash.toLocaleString()} Dirty
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#57534E]">
                    Target: {targetNode?.name} (-{contract.weakensDefense}% Defense
                    {contract.grantsHook ? ' · Blackmail Hook' : ''})
                  </div>
                  <button
                    type="button"
                    disabled={!activeOperative}
                    onClick={() => {
                      if (!activeOperative) return;
                      playStampSound();
                      onStartHeist(contract, activeOperative.id);
                    }}
                    className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45"
                  >
                    <Crosshair className="h-4 w-4" />
                    <span>Deploy Operative</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Section 2: Covert Plots & Schemes */}
        <section className="space-y-4 rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-6">
          <div className="flex items-center gap-2">
            <Key className="h-4 w-4 text-[#9A6E27]" />
            <h3 className="font-display text-lg font-semibold text-[#1C1917]">
              Covert Plots &amp; Bribery Schemes
            </h3>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={!judgeGate.allowed || faction.treasuryClean < 2800}
              onClick={() => {
                playStampSound();
                onLaunchPlot('Bribe Judge', 'judiciary', 'Federal & Municipal Bench');
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45"
            >
              {judgeGate.allowed ? (
                <Gavel className="h-3.5 w-3.5 text-[#9A6E27]" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-[#8B1E1E]" />
              )}
              <span>Bribe Appellate Judge ($2.8k)</span>
            </button>
            <button
              type="button"
              disabled={
                !launderGate.allowed ||
                faction.treasuryClean < 2800 ||
                faction.treasuryDirty < 5000
              }
              onClick={() => {
                playStampSound();
                onLaunchPlot('Launder Surge', 'offshore', 'Cayman & Zurich Clearing');
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45"
            >
              {launderGate.allowed ? (
                <Landmark className="h-3.5 w-3.5 text-[#235E4A]" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-[#8B1E1E]" />
              )}
              <span>Offshore Launder Surge ($2.8k)</span>
            </button>
          </div>

          {(!judgeGate.allowed || !launderGate.allowed || !hookGate.allowed) && (
            <div className="space-y-1 text-[11px] text-[#8B1E1E]">
              {!launderGate.allowed && (
                <p className="flex items-center gap-1.5">
                  <Lock className="h-3 w-3 shrink-0" />
                  <span>Launder &amp; Dirt Plots: {launderGate.reason}</span>
                </p>
              )}
              {!judgeGate.allowed && (
                <p className="flex items-center gap-1.5">
                  <Lock className="h-3 w-3 shrink-0" />
                  <span>Bribe Judge: {judgeGate.reason}</span>
                </p>
              )}
            </div>
          )}

          {rivalCharacters.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-[#1C1917]/10 pt-3 sm:flex-row">
              <select
                value={hookTargetId}
                disabled={!hookGate.allowed}
                onChange={(e) => setHookTargetId(e.target.value)}
                className="min-h-[44px] flex-1 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs text-[#1C1917] disabled:opacity-50"
              >
                {rivalCharacters.map((rc) => (
                  <option key={rc.id} value={rc.id}>
                    {rc.name} ({rc.role})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!hookGate.allowed || faction.treasuryClean < 2800}
                onClick={() => {
                  const target = rivalCharacters.find((c) => c.id === hookTargetId);
                  if (!target) return;
                  playStampSound();
                  onLaunchPlot('Fabricate Hook', target.id, target.name);
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#1C1917] px-4 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#332E2B] disabled:opacity-45 whitespace-nowrap"
              >
                {!hookGate.allowed && <Lock className="h-3.5 w-3.5 shrink-0" />}
                <span>Fabricate Dirt ($2.8k)</span>
              </button>
            </div>
          )}

          <div className="border-t border-[#1C1917]/12 pt-3">
            <h4 className="text-xs font-semibold text-[#57534E]">
              In-Progress Schemes ({state.plots.length})
            </h4>
            {state.plots.length === 0 ? (
              <p className="mt-2 text-xs text-[#57534E]">
                No covert plots running this month.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {state.plots.map((plot) => (
                  <li
                    key={plot.id}
                    className="flex items-center justify-between rounded-lg border border-[#1C1917]/12 bg-[#F2EAD7]/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#1C1917]">
                        {plot.type}: {plot.targetLabel}
                      </div>
                      <div className="font-ledger text-[11px] text-[#57534E]">
                        Resolves in {plot.daysRemaining ?? plot.monthsRemaining * 30}d ·{' '}
                        {plot.successChance}% odds
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {(state.scheduledConfrontations ?? []).length > 0 && (
              <div className="mt-3 border-t border-[#1C1917]/10 pt-2.5">
                <div className="font-ledger text-[11px] font-semibold uppercase text-[#8B1E1E]">
                  Pending Timed Confrontations ({state.scheduledConfrontations.length})
                </div>
                <ul className="mt-1.5 space-y-1">
                  {state.scheduledConfrontations.map((sc) => (
                    <li
                      key={sc.id}
                      className="flex items-center justify-between gap-2 text-xs text-[#57534E]"
                    >
                      <span className="truncate text-[#1C1917]">{sc.sourceLabel}</span>
                      <span className="shrink-0 font-ledger text-[11px] font-semibold text-[#9A6E27]">
                        {sc.daysRemaining <= 0 ? 'Due Today' : `${sc.daysRemaining}d`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Section 3: Secret Societies & Commission Votes */}
        <section className="space-y-5 lg:col-span-6">
          <div className="rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#9A6E27]" />
              <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                Secret Criminal Societies
              </h3>
            </div>
            {!societyGate.allowed && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#8B1E1E]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>{societyGate.reason}</span>
              </p>
            )}
            <div className="mt-3 space-y-3">
              {state.societies.map((soc) => (
                <div
                  key={soc.id}
                  className="border-t border-[#1C1917]/12 pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-ledger text-xs text-[#9A6E27]">
                        Rank {soc.rank}/4 · Exposure {soc.exposureRisk}%
                      </div>
                      <h4 className="font-display text-sm font-bold text-[#1C1917]">
                        {soc.name}
                      </h4>
                      <p className="mt-0.5 text-xs text-[#57534E]">{soc.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={
                        !societyGate.allowed ||
                        soc.missionCooldown > 0 ||
                        (soc.rank === 0 && faction.treasuryClean < 2500)
                      }
                      onClick={() => {
                        playStampSound();
                        onSocietyMission(soc.id);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      {!societyGate.allowed && <Lock className="h-3.5 w-3.5 text-[#8B1E1E]" />}
                      <span>
                        {soc.missionCooldown > 0
                          ? `Wait ${soc.missionCooldown}m`
                          : soc.rank === 0
                            ? 'Induct ($2.5k)'
                            : 'Lodge Task'}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#8B1E1E]" />
              <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                Syndicate Commission Floor
              </h3>
            </div>
            {!councilGate.allowed && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#8B1E1E]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>{councilGate.reason}</span>
              </p>
            )}
            <div className="mt-3 space-y-3">
              {state.councilMotions.map((motion) => (
                <div
                  key={motion.id}
                  className="border-t border-[#1C1917]/12 pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="font-ledger text-xs text-[#9A6E27]">
                    Status: {motion.status} · Tally {motion.supportCount}–{motion.opposeCount}
                  </div>
                  <h4 className="font-display text-sm font-bold text-[#1C1917]">
                    {motion.title}
                  </h4>
                  <p className="mt-1 text-xs text-[#57534E]">{motion.summary}</p>
                  <p className="mt-1 font-ledger text-[11px] text-[#235E4A]">
                    {motion.effectLabel}
                  </p>
                  {motion.status === 'Open' && (
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!councilGate.allowed}
                        onClick={() => {
                          playStampSound();
                          onVoteMotion(motion.id, 'For');
                        }}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg bg-[#235E4A] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#1a4838] disabled:opacity-45"
                      >
                        {!councilGate.allowed && <Lock className="h-3.5 w-3.5 shrink-0" />}
                        <span>Vote For</span>
                      </button>
                      <button
                        type="button"
                        disabled={!councilGate.allowed}
                        onClick={() => {
                          playStampSound();
                          onVoteMotion(motion.id, 'Against');
                        }}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-[#8B1E1E] bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#8B1E1E] hover:bg-[#E6DAC0] disabled:opacity-45"
                      >
                        {!councilGate.allowed && <Lock className="h-3.5 w-3.5 shrink-0" />}
                        <span>Vote Against</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
        </>
      )}
    </div>
  );
};
