import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Banknote,
  Compass,
  Crosshair,
  EyeOff,
  FileSignature,
  Flame,
  HandFist,
  Lock,
  Shield,
  Skull,
  Swords,
} from 'lucide-react';
import {
  evaluateCapabilityAccess,
  evaluateHierarchyAuthorization,
} from '../engine/progression';
import {
  BOSS_OPERATION_DEFS,
  getCharacterLoadoutSummary,
  getEffectiveCharacterStats,
  getPlayerBoss,
  getPlayerFaction,
  previewBossOperationOdds,
} from '../engine/simulation';
import type {
  BossOperationResult,
  BossOperationType,
  CampaignState,
  CapabilityId,
} from '../types/game';
import {playBossOpSound, playCoinChime, playTypewriterTick} from '../utils/audio';

interface BossOperationsPanelProps {
  state: CampaignState;
  onExecuteOperation: (payload: {
    type: BossOperationType;
    targetCharacterId?: string;
    targetTerritoryId?: string;
    allowOffBook?: boolean;
  }) => BossOperationResult | null;
  onRequestPatronWrit?: (capabilityId: CapabilityId, actionLabel: string) => void;
  onTriggerStreetPatrol?: (territoryId?: string) => void;
  onTriggerSyndicateDispatch?: () => void;
  initialTerritoryId?: string;
  initialCharacterId?: string;
}

const OP_ICONS: Record<BossOperationType, React.ComponentType<{className?: string}>> = {
  hit: Skull,
  kidnapping: Lock,
  bribe: Banknote,
  bombing: Flame,
  shootout: Swords,
  fight: HandFist,
  shakedown: Crosshair,
};

export const BossOperationsPanel: React.FC<BossOperationsPanelProps> = ({
  state,
  onExecuteOperation,
  onRequestPatronWrit,
  onTriggerStreetPatrol,
  onTriggerSyndicateDispatch,
  initialTerritoryId,
  initialCharacterId,
}) => {
  const faction = getPlayerFaction(state);
  const boss = getPlayerBoss(state);

  const [selectedType, setSelectedType] = useState<BossOperationType>(
    evaluateCapabilityAccess(state, 'op_shootout').allowed ? 'shootout' : 'fight',
  );
  const [bribeMode, setBribeMode] = useState<'territory' | 'character'>('territory');
  const [lastResult, setLastResult] = useState<BossOperationResult | null>(null);

  const rivalChars = useMemo(
    () =>
      state.characters.filter(
        (c) => c.alive && c.id !== boss?.id && c.factionId !== state.playerFactionId,
      ),
    [state.characters, state.playerFactionId, boss?.id],
  );
  const familyChars = useMemo(
    () =>
      state.characters.filter(
        (c) => c.alive && c.id !== boss?.id && c.factionId === state.playerFactionId,
      ),
    [state.characters, state.playerFactionId, boss?.id],
  );
  const allTargetChars = useMemo(
    () => state.characters.filter((c) => c.alive && c.id !== boss?.id),
    [state.characters, boss?.id],
  );

  const rivalTerritories = useMemo(
    () => state.territories.filter((t) => t.controllerFactionId !== state.playerFactionId),
    [state.territories, state.playerFactionId],
  );
  const ownedTerritories = useMemo(
    () => state.territories.filter((t) => t.controllerFactionId === state.playerFactionId),
    [state.territories, state.playerFactionId],
  );

  const [targetCharId, setTargetCharId] = useState<string>(
    initialCharacterId || rivalChars[0]?.id || allTargetChars[0]?.id || '',
  );
  const [targetNodeId, setTargetNodeId] = useState<string>(
    initialTerritoryId || rivalTerritories[0]?.id || state.territories[0]?.id || '',
  );

  if (!boss) return null;

  const activeDef = BOSS_OPERATION_DEFS.find((d) => d.type === selectedType)!;
  const effStats = getEffectiveCharacterStats(boss);
  const loadout = getCharacterLoadoutSummary(boss);

  const charOptions =
    selectedType === 'bribe'
      ? familyChars
      : selectedType === 'hit'
        ? allTargetChars
        : rivalChars.length > 0
          ? rivalChars
          : allTargetChars;

  const nodeOptions =
    selectedType === 'bombing' || selectedType === 'shootout'
      ? rivalTerritories.length > 0
        ? rivalTerritories
        : state.territories
      : selectedType === 'bribe'
        ? ownedTerritories.length > 0
          ? ownedTerritories
          : state.territories
        : state.territories;

  const resolvedCharId = charOptions.some((c) => c.id === targetCharId)
    ? targetCharId
    : charOptions[0]?.id ?? '';
  const resolvedNodeId = nodeOptions.some((t) => t.id === targetNodeId)
    ? targetNodeId
    : nodeOptions[0]?.id ?? '';

  const usesCharacter =
    activeDef.targetKind === 'character' ||
    (activeDef.targetKind === 'either' && bribeMode === 'character');
  const usesTerritory =
    activeDef.targetKind === 'territory' ||
    (activeDef.targetKind === 'either' && bribeMode === 'territory');

  const odds = previewBossOperationOdds(
    state,
    selectedType,
    usesCharacter ? resolvedCharId : undefined,
    usesTerritory ? resolvedNodeId : undefined,
  );

  const activeCapId = `op_${selectedType}` as CapabilityId;
  const activeGate = evaluateCapabilityAccess(state, activeCapId);
  const activeAuth = evaluateHierarchyAuthorization(state, activeCapId);
  const opsRemaining = state.bossActionsRemaining ?? 0;
  const canAfford = faction.treasuryClean >= activeDef.costClean;
  const isSanctionedOrWrit =
    activeAuth.status === 'sanctioned' || activeAuth.status === 'writ_held';
  const canRunOffBook =
    activeAuth.status === 'bypass_available' && activeAuth.canOffBookBypass;
  const canExecute =
    (isSanctionedOrWrit || canRunOffBook) &&
    opsRemaining > 0 &&
    canAfford &&
    !state.activeEvent &&
    !state.activeEncounter;

  const handleRun = (useOffBook = false) => {
    if (!canExecute) return;
    const result = onExecuteOperation({
      type: selectedType,
      targetCharacterId: usesCharacter ? resolvedCharId : undefined,
      targetTerritoryId: usesTerritory ? resolvedNodeId : undefined,
      allowOffBook: useOffBook,
    });
    if (result) {
      setLastResult(result);
      playBossOpSound(selectedType, result.success);
    }
  };

  return (
    <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
      <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="font-ledger text-xs text-[#8B1E1E]">
            DAILY BOSS STREET OPERATIONS · {opsRemaining}/{state.maxBossActionsPerDay ?? 2} OPS LEFT TODAY
          </div>
          <h3 className="font-display text-lg font-bold text-[#1C1917]">
            Direct Action Desk ({boss.name})
          </h3>
        </div>
        <div className="font-ledger text-xs text-[#57534E]">
          Combat +{loadout.combatPower} · Armor +{loadout.protection} · Conceal{' '}
          {loadout.concealment >= 0 ? `+${loadout.concealment}` : loadout.concealment}
          {(boss.injuredDays ?? 0) > 0 && (
            <span className="ml-2 font-semibold text-[#8B1E1E]">
              · Wounded ({boss.injuredDays}d)
            </span>
          )}
        </div>
      </div>

      {/* Operation Type Selector */}
      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
        {BOSS_OPERATION_DEFS.map((def) => {
          const Icon = OP_ICONS[def.type];
          const active = selectedType === def.type;
          const gate = evaluateHierarchyAuthorization(state, `op_${def.type}` as CapabilityId);
          const unlocked = gate.status === 'sanctioned' || gate.status === 'writ_held';
          const canBypass = gate.status === 'bypass_available';
          return (
            <button
              key={def.type}
              type="button"
              onClick={() => {
                playTypewriterTick();
                setSelectedType(def.type);
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#8B1E1E] bg-[#8B1E1E] text-[#FAF5E8]'
                  : unlocked
                    ? 'border-[#1C1917]/18 bg-[#F2EAD7] text-[#1C1917] hover:bg-[#E6DAC0]'
                    : canBypass
                      ? 'border-[#9A6E27]/45 bg-[#F2EAD7]/70 text-[#9A6E27] hover:bg-[#E6DAC0]'
                      : 'border-[#1C1917]/15 bg-[#F2EAD7]/50 text-[#57534E] opacity-75'
              }`}
            >
              {unlocked ? (
                <Icon className="h-3.5 w-3.5 shrink-0" />
              ) : canBypass ? (
                <EyeOff className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Lock className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">{def.label.split(' ')[0] === 'Ordered' ? 'Hit' : def.label.split(' ')[0] === 'Kidnapping' ? 'Kidnap' : def.label.split(' ')[0] === 'Direct' ? 'Bribe' : def.label.split(' ')[0] === 'Racket' ? 'Bombing' : def.label.split(' ')[0] === 'Street' ? 'Shootout' : def.label.split(' ')[0] === 'Back-Alley' ? 'Fight' : 'Shakedown'}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Operation Brief + Target Selector */}
      <div className="mt-4 grid gap-4 lg:grid-cols-12 lg:items-end">
        <div className="space-y-3 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-display text-base font-bold text-[#1C1917]">
                {activeDef.label}
              </h4>
              <span className="font-ledger text-xs text-[#9A6E27]">
                Cost: {activeDef.costClean > 0 ? `$${activeDef.costClean.toLocaleString()} Clean` : 'No Upfront Fee'} · Odds {odds}%
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
              {activeDef.summary}
            </p>
            {activeAuth.status === 'writ_held' && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#235E4A]">
                <FileSignature className="h-3.5 w-3.5 shrink-0" />
                <span>{activeAuth.reason}</span>
              </p>
            )}
            {!activeGate.allowed && activeAuth.status !== 'writ_held' && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#8B1E1E]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {activeGate.reason}
                  {activeAuth.status === 'bypass_available'
                    ? ` · Request a Patron Writ or risk moving off-book (~${activeAuth.stealthExposurePct}% exposure risk).`
                    : ''}
                </span>
              </p>
            )}
          </div>

          {activeDef.targetKind === 'either' && (
            <div className="flex gap-1 rounded-lg border border-[#1C1917]/15 bg-[#E6DAC0]/75 p-1">
              <button
                type="button"
                onClick={() => setBribeMode('territory')}
                className={`min-h-[38px] flex-1 rounded-md px-3 text-xs font-semibold transition-colors ${
                  bribeMode === 'territory'
                    ? 'bg-[#1C1917] text-[#FAF5E8]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Target District
              </button>
              <button
                type="button"
                onClick={() => setBribeMode('character')}
                className={`min-h-[38px] flex-1 rounded-md px-3 text-xs font-semibold transition-colors ${
                  bribeMode === 'character'
                    ? 'bg-[#1C1917] text-[#FAF5E8]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Target Character
              </button>
            </div>
          )}

          {usesCharacter && (
            <div>
              <label className="block text-xs font-semibold text-[#1C1917]">
                Target Individual
              </label>
              <select
                value={resolvedCharId}
                onChange={(e) => setTargetCharId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-medium text-[#1C1917]"
              >
                {charOptions.map((c) => {
                  const fac = state.factions.find((f) => f.id === c.factionId);
                  return (
                    <option key={c.id} value={c.id}>
                      {c.name} ({fac?.shortName} · {c.role})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {usesTerritory && (
            <div>
              <label className="block text-xs font-semibold text-[#1C1917]">
                Target District &amp; Rackets
              </label>
              <select
                value={resolvedNodeId}
                onChange={(e) => setTargetNodeId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-medium text-[#1C1917]"
              >
                {nodeOptions.map((t) => {
                  const fac = state.factions.find((f) => f.id === t.controllerFactionId);
                  return (
                    <option key={t.id} value={t.id}>
                      {t.name} ({fac?.shortName} · Def {t.defense}% · Heat {t.localHeat}%)
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-[#1C1917]/12 bg-[#F2EAD7]/70 p-3.5 lg:col-span-5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
            <Shield className="h-3.5 w-3.5 text-[#9A6E27]" />
            <span>Equipped Boss Loadout</span>
          </div>
          <div className="font-ledger text-[11px] text-[#57534E]">
            {loadout.equippedItems.length > 0
              ? loadout.equippedItems.map((i) => i.name).join(' · ')
              : 'Unarmed (Equip gear in Family Ledger)'}
          </div>
          <div className="font-ledger text-[11px] text-[#1C1917]">
            Ruthless {effStats.ruthlessness} · Cunning {effStats.cunning} · Diplomacy{' '}
            {effStats.diplomacy}
          </div>
          {isSanctionedOrWrit ? (
            <button
              type="button"
              disabled={!canExecute}
              onClick={() => handleRun(false)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-4 py-2 text-xs font-semibold text-[#FAF5E8] transition-colors hover:bg-[#701616] disabled:opacity-45 whitespace-nowrap"
            >
              <span>
                {opsRemaining <= 0
                  ? 'No Ops Left Today (Advance Day)'
                  : !canAfford
                    ? `Requires $${activeDef.costClean.toLocaleString()} Clean`
                    : `Execute ${activeDef.label} (1 Op)`}
              </span>
            </button>
          ) : activeAuth.status === 'bypass_available' ? (
            <div className="space-y-2">
              {onRequestPatronWrit && activeAuth.canRequestWrit && activeAuth.issuerName && (
                <button
                  type="button"
                  disabled={faction.treasuryClean < activeAuth.writFeeClean || !!state.activeEncounter}
                  onClick={() => {
                    playCoinChime();
                    onRequestPatronWrit(activeCapId, activeDef.label);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#235E4A] px-3.5 py-2 text-xs font-semibold text-[#FAF5E8] transition-colors hover:bg-[#1a4838] disabled:opacity-45 whitespace-nowrap"
                >
                  <FileSignature className="h-4 w-4 shrink-0" />
                  <span>
                    Petition {activeAuth.issuerRoleLabel} {activeAuth.issuerName} for Writ ($
                    {activeAuth.writFeeClean.toLocaleString()})
                  </span>
                </button>
              )}
              {activeAuth.canOffBookBypass && (
                <button
                  type="button"
                  disabled={!canExecute}
                  onClick={() => handleRun(true)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-[#8B1E1E] bg-[#8B1E1E]/10 px-3.5 py-2 text-xs font-semibold text-[#8B1E1E] transition-colors hover:bg-[#8B1E1E] hover:text-[#FAF5E8] disabled:opacity-45 whitespace-nowrap"
                >
                  <EyeOff className="h-4 w-4 shrink-0" />
                  <span>
                    {opsRemaining <= 0
                      ? 'No Ops Left Today'
                      : !canAfford
                        ? `Requires $${activeDef.costClean.toLocaleString()} Clean`
                        : `Execute Off-Book (~${activeAuth.stealthExposurePct}% Leak Risk)`}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-4 py-2 text-xs font-semibold text-[#FAF5E8] opacity-45"
            >
              <Lock className="h-4 w-4 shrink-0" />
              <span>{activeAuth.reason}</span>
            </button>
          )}

          {onTriggerStreetPatrol && (
            <button
              type="button"
              disabled={
                opsRemaining <= 0 ||
                !!state.activeEvent ||
                !!state.activeEncounter ||
                !!state.pendingSuccession
              }
              onClick={() => {
                playTypewriterTick();
                onTriggerStreetPatrol(resolvedNodeId || undefined);
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#9A6E27] bg-[#FAF5E8] px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0] disabled:opacity-45"
            >
              <Compass className="h-4 w-4 text-[#9A6E27]" />
              <span>Scout &amp; Work the Streets (Encounter · 1 Op)</span>
            </button>
          )}

          {onTriggerSyndicateDispatch && (
            <button
              type="button"
              disabled={
                opsRemaining <= 0 ||
                !!state.activeEvent ||
                !!state.activeEncounter ||
                !!state.pendingSuccession
              }
              onClick={() => {
                playTypewriterTick();
                onTriggerSyndicateDispatch();
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#8B1E1E]/40 bg-[#FAF5E8] px-4 py-2 text-xs font-semibold text-[#8B1E1E] transition-colors hover:bg-[#E6DAC0] disabled:opacity-45"
            >
              <AlertTriangle className="h-4 w-4 text-[#8B1E1E]" />
              <span>Convene Syndicate Dispatch (Sub-Event · 1 Op)</span>
            </button>
          )}
        </div>
      </div>

      {/* Immediate Street Operation Outcome Dispatch */}
      {lastResult && (
        <div className="mt-4 rounded-xl border border-[#1C1917]/15 bg-[#F2EAD7] px-4 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span
              className={`font-ledger text-xs font-semibold ${
                lastResult.success ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
              }`}
            >
              {lastResult.success ? 'OPERATION EXECUTED' : 'OPERATION REPULSED'}
            </span>
            <span className="font-ledger text-[11px] text-[#57534E]">
              {lastResult.cashDeltaDirty > 0
                ? `+$${lastResult.cashDeltaDirty.toLocaleString()} Dirty · `
                : ''}
              {lastResult.notorietyDelta >= 0
                ? `+${lastResult.notorietyDelta}%`
                : `${lastResult.notorietyDelta}%`}{' '}
              Notoriety ·{' '}
              {lastResult.heatDelta >= 0
                ? `+${lastResult.heatDelta}%`
                : `${lastResult.heatDelta}%`}{' '}
              Heat
            </span>
          </div>
          <h4 className="mt-1 font-display text-sm font-bold text-[#1C1917]">
            {lastResult.headline}
          </h4>
          <p className="mt-0.5 text-xs text-[#57534E]">{lastResult.detail}</p>
        </div>
      )}
    </section>
  );
};
