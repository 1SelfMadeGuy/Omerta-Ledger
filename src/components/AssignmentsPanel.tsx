import React, {useMemo, useState} from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  Crosshair,
  EyeOff,
  Flame,
  Landmark,
  Lock,
  RotateCcw,
  ShieldAlert,
  Swords,
  Warehouse,
} from 'lucide-react';
import {
  ASSIGNMENT_DEFS,
  evaluateAssignmentPreview,
  getTerritoryVenues,
} from '../data/assignmentCatalog';
import {evaluateCapabilityAccess} from '../engine/progression';
import {
  getCharacterLoadoutSummary,
  getEffectiveCharacterStats,
  getLawEnforcementImpact,
  getPlayerFaction,
} from '../engine/simulation';
import type {
  AssignmentActionId,
  AssignmentCategory,
  CampaignState,
  VenueType,
} from '../types/game';
import {playStampSound, playTypewriterTick} from '../utils/audio';

interface AssignmentsPanelProps {
  state: CampaignState;
  initialCharacterId?: string | null;
  initialTerritoryId?: string | null;
  onDispatchAssignment: (payload: {
    characterId: string;
    territoryId: string;
    venueId: string;
    actionId: AssignmentActionId;
    partnerFactionId?: string;
  }) => void;
  onRecallAssignment: (assignmentId: string) => void;
}

const VENUE_ICONS: Record<VenueType, React.ComponentType<{className?: string}>> = {
  headquarters: Landmark,
  office: Briefcase,
  warehouse: Warehouse,
  hideout: EyeOff,
  racket_venue: Building2,
};

export const AssignmentsPanel: React.FC<AssignmentsPanelProps> = ({
  state,
  initialCharacterId,
  initialTerritoryId,
  onDispatchAssignment,
  onRecallAssignment,
}) => {
  const faction = getPlayerFaction(state);
  const leImpact = getLawEnforcementImpact(state.notoriety ?? 20);
  const activeAssignments = state.assignments ?? [];
  const reports = state.assignmentReports ?? [];

  const roster = useMemo(
    () =>
      state.characters.filter(
        (c) => c.factionId === state.playerFactionId && c.alive,
      ),
    [state.characters, state.playerFactionId],
  );

  const availableOperatives = useMemo(
    () =>
      roster.filter(
        (c) =>
          (c.imprisonedDays ?? 0) === 0 &&
          (c.injuredDays ?? 0) === 0 &&
          c.injuredMonths === 0 &&
          !activeAssignments.some((a) => a.characterId === c.id),
      ),
    [roster, activeAssignments],
  );

  const [selectedCharId, setSelectedCharId] = useState<string>(
    initialCharacterId && availableOperatives.some((c) => c.id === initialCharacterId)
      ? initialCharacterId
      : availableOperatives[0]?.id ?? roster[0]?.id ?? '',
  );
  const [selectedTerritoryId, setSelectedTerritoryId] = useState<string>(
    initialTerritoryId && state.territories.some((t) => t.id === initialTerritoryId)
      ? initialTerritoryId
      : state.territories.find((t) => t.controllerFactionId === state.playerFactionId)?.id ??
          state.territories[0]?.id ??
          '',
  );
  const [categoryFilter, setCategoryFilter] = useState<'All' | AssignmentCategory | 'Joint Ops'>('All');
  const [selectedVenueType, setSelectedVenueType] = useState<VenueType>('headquarters');
  const [selectedActionId, setSelectedActionId] = useState<AssignmentActionId>('front_audit');

  const eligiblePartners = useMemo(
    () =>
      state.factions.filter(
        (f) => f.id !== state.playerFactionId && !f.annexed && f.treatyStatus !== 'Vendetta',
      ),
    [state.factions, state.playerFactionId],
  );
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(
    eligiblePartners[0]?.id ?? '',
  );

  React.useEffect(() => {
    if (
      eligiblePartners.length > 0 &&
      !eligiblePartners.some((f) => f.id === selectedPartnerId)
    ) {
      setSelectedPartnerId(eligiblePartners[0].id);
    }
  }, [eligiblePartners, selectedPartnerId]);

  // Sync incoming deep-link props if user clicked from a character dossier or map district
  React.useEffect(() => {
    if (
      initialCharacterId &&
      availableOperatives.some((c) => c.id === initialCharacterId)
    ) {
      setSelectedCharId(initialCharacterId);
    }
  }, [initialCharacterId, availableOperatives]);

  React.useEffect(() => {
    if (
      initialTerritoryId &&
      state.territories.some((t) => t.id === initialTerritoryId)
    ) {
      setSelectedTerritoryId(initialTerritoryId);
    }
  }, [initialTerritoryId, state.territories]);

  const selectedTerritory =
    state.territories.find((t) => t.id === selectedTerritoryId) ?? state.territories[0];
  const isOwnTurf = selectedTerritory?.controllerFactionId === state.playerFactionId;
  const territoryOwner = state.factions.find(
    (f) => f.id === selectedTerritory?.controllerFactionId,
  );

  const venues = useMemo(
    () =>
      selectedTerritory ? getTerritoryVenues(selectedTerritory, state.eraId) : [],
    [selectedTerritory, state.eraId],
  );

  const selectedVenue =
    venues.find((v) => v.type === selectedVenueType) ?? venues[0];

  const validDefinitions = useMemo(
    () =>
      ASSIGNMENT_DEFS.filter((def) => {
        if (def.targetOwnership === 'own' && !isOwnTurf) return false;
        if (def.targetOwnership === 'rival' && isOwnTurf) return false;
        if (categoryFilter === 'Joint Ops') return !!def.multiFactional;
        if (categoryFilter !== 'All' && def.category !== categoryFilter) return false;
        return true;
      }),
    [isOwnTurf, categoryFilter],
  );

  const resolvedDef =
    validDefinitions.find((d) => d.actionId === selectedActionId) ??
    validDefinitions[0] ??
    ASSIGNMENT_DEFS.find((d) =>
      isOwnTurf ? d.targetOwnership !== 'rival' : d.targetOwnership !== 'own',
    ) ??
    ASSIGNMENT_DEFS[0];

  const resolvedPartner = resolvedDef?.multiFactional
    ? eligiblePartners.find((f) => f.id === selectedPartnerId) ?? eligiblePartners[0]
    : undefined;

  const selectedChar =
    roster.find((c) => c.id === selectedCharId) ??
    availableOperatives[0] ??
    roster[0];

  const isCharBusy =
    !selectedChar ||
    (selectedChar.imprisonedDays ?? 0) > 0 ||
    (selectedChar.injuredDays ?? 0) > 0 ||
    selectedChar.injuredMonths > 0 ||
    activeAssignments.some((a) => a.characterId === selectedChar.id);

  const preview =
    selectedChar && selectedTerritory && selectedVenue && resolvedDef
      ? evaluateAssignmentPreview(
          state,
          selectedChar,
          selectedTerritory,
          selectedVenue,
          resolvedDef.actionId,
          resolvedPartner?.id,
        )
      : null;

  const getAssignmentGate = (def: (typeof ASSIGNMENT_DEFS)[number] | undefined) => {
    if (!def) return {allowed: true, reason: '', unmet: []};
    if (
      def.actionId === 'turf_blitz' ||
      def.actionId === 'siege_hq' ||
      def.actionId === 'commission_coalition_warfare'
    ) {
      return evaluateCapabilityAccess(state, 'turf_claim');
    }
    if (def.actionId === 'kidnap_broker') {
      return evaluateCapabilityAccess(state, 'op_kidnapping');
    }
    if (def.multiFactional) {
      return evaluateCapabilityAccess(state, 'forge_partnership');
    }
    return {allowed: true, reason: '', unmet: []};
  };

  const resolvedGate = getAssignmentGate(resolvedDef);
  const needsMissingPartner = !!resolvedDef?.multiFactional && !resolvedPartner;
  const canAfford = preview ? faction.treasuryClean >= preview.costClean : false;
  const canDispatch =
    !!selectedChar &&
    !!selectedTerritory &&
    !!selectedVenue &&
    !!resolvedDef &&
    resolvedGate.allowed &&
    !needsMissingPartner &&
    !isCharBusy &&
    canAfford &&
    !state.pendingSuccession &&
    !state.gameOverReason;

  return (
    <div className="space-y-5">
      {/* Environment Situation Strip */}
      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-ledger text-xs text-[#8B1E1E]">
              FIELD ASSIGNMENTS, VENUE OPS &amp; HEAD WARFARE
            </div>
            <h3 className="font-display text-xl font-bold text-[#1C1917]">
              Dispatch Crew to Territorial Venues
            </h3>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Station operatives in a territory’s Headquarters, Front Office, Warehouse, Hideout,
              or Racket Place. Live Notoriety, Vendettas, District Heat, and Markets drive encounters.
            </p>
          </div>
          <div className="font-ledger text-xs text-[#57534E] shrink-0">
            <div>
              Law Scrutiny:{' '}
              <span className="font-semibold text-[#8B1E1E]">{leImpact.tier}</span> ({state.notoriety}%)
            </div>
            <div>
              Market Stability:{' '}
              <span className="font-semibold text-[#235E4A]">{state.economicStability}%</span> ·
              Active Vendettas:{' '}
              <span className="font-semibold text-[#8B1E1E]">
                {state.factions.filter((f) => !f.annexed && f.treatyStatus === 'Vendetta').length}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Active Deployments */}
      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex items-center justify-between border-b border-[#1C1917]/12 pb-2.5">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#8B1E1E]" />
            <h4 className="font-display text-base font-bold text-[#1C1917]">
              Active Field Deployments ({activeAssignments.length})
            </h4>
          </div>
          <span className="font-ledger text-xs text-[#57534E]">
            {availableOperatives.length}/{roster.length} Crew Ready
          </span>
        </div>

        {activeAssignments.length === 0 ? (
          <p className="mt-3 text-xs text-[#57534E]">
            No characters are currently stationed on field tasks, missions, or head warfare.
            Select an operative, territory, and venue below to deploy.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {activeAssignments.map((asg) => {
              const op = state.characters.find((c) => c.id === asg.characterId);
              const node = state.territories.find((t) => t.id === asg.territoryId);
              const partnerFac = asg.partnerFactionId
                ? state.factions.find((f) => f.id === asg.partnerFactionId)
                : null;
              const VenueIcon = VENUE_ICONS[asg.venueType];
              return (
                <div
                  key={asg.id}
                  className="rounded-xl border border-[#1C1917]/15 bg-[#F2EAD7]/75 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-ledger text-[11px] font-semibold text-[#9A6E27]">
                        <VenueIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {asg.category.toUpperCase()}
                          {partnerFac ? ` · JOINT W/ ${partnerFac.shortName.toUpperCase()}` : ''} ·{' '}
                          {node?.name} · {asg.venueName}
                        </span>
                      </div>
                      <h5 className="mt-0.5 font-display text-sm font-bold text-[#1C1917]">
                        {op?.name ?? 'Operative'} — {asg.title}
                      </h5>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playTypewriterTick();
                        onRecallAssignment(asg.id);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-[#1C1917]/20 bg-[#FAF5E8] px-2.5 text-[11px] font-semibold text-[#1C1917] hover:bg-[#E6DAC0] shrink-0"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Recall</span>
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-3 font-ledger text-xs text-[#57534E]">
                    <span className="font-semibold text-[#1C1917]">
                      {asg.daysRemaining}/{asg.daysTotal}d left
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#235E4A] font-semibold">
                      Odds {asg.successChance}%
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        asg.riskLevel === 'Extreme' || asg.riskLevel === 'High'
                          ? 'font-semibold text-[#8B1E1E]'
                          : 'text-[#57534E]'
                      }
                    >
                      {asg.riskLevel} Risk
                    </span>
                  </div>

                  {asg.encounterLog.length > 0 && (
                    <ul className="mt-2.5 space-y-1 border-t border-[#1C1917]/10 pt-2 text-[11px] text-[#1C1917]">
                      {asg.encounterLog.slice(0, 3).map((line, i) => (
                        <li key={i} className="leading-snug text-[#57534E]">
                          • {line}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {(state.scheduledConfrontations ?? []).length > 0 && (
          <div className="mt-4 border-t border-[#1C1917]/12 pt-3">
            <div className="font-ledger text-[11px] font-semibold uppercase text-[#8B1E1E]">
              Pending Timed Confrontation Windows ({state.scheduledConfrontations.length})
            </div>
            <ul className="mt-1.5 space-y-1">
              {state.scheduledConfrontations.map((sc) => (
                <li
                  key={sc.id}
                  className="flex items-center justify-between gap-2 text-xs text-[#57534E]"
                >
                  <span className="truncate text-[#1C1917]">{sc.sourceLabel}</span>
                  <span className="shrink-0 font-ledger text-[11px] font-semibold text-[#9A6E27]">
                    {sc.daysRemaining <= 0 ? 'Imminent' : `In ${sc.daysRemaining}d`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Dispatch Builder */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left: Operative, Territory & Venue */}
        <section className="space-y-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-6">
          <div>
            <label
              htmlFor="assign-operative-select"
              className="block text-xs font-semibold text-[#1C1917]"
            >
              1. Assign Character
            </label>
            <select
              id="assign-operative-select"
              value={selectedChar?.id ?? ''}
              onChange={(e) => {
                playTypewriterTick();
                setSelectedCharId(e.target.value);
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-medium text-[#1C1917]"
            >
              {roster.map((c) => {
                const eff = getEffectiveCharacterStats(c);
                const ld = getCharacterLoadoutSummary(c);
                const deployed = activeAssignments.some((a) => a.characterId === c.id);
                const imprisoned = (c.imprisonedDays ?? 0) > 0;
                const wounded = (c.injuredDays ?? 0) > 0 || c.injuredMonths > 0;
                const statusTag = imprisoned
                  ? `[IN PRISON ${c.imprisonedDays}d]`
                  : deployed
                    ? '[DEPLOYED]'
                    : wounded
                      ? `[WOUNDED ${c.injuredDays}d]`
                      : `[READY]`;
                return (
                  <option key={c.id} value={c.id}>
                    {statusTag} {c.name} ({c.role} · Cun {eff.cunning}/Ruth {eff.ruthlessness}/Log{' '}
                    {eff.logistics}/Dip {eff.diplomacy} · Cbt +{ld.combatPower})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label
              htmlFor="assign-territory-select"
              className="block text-xs font-semibold text-[#1C1917]"
            >
              2. Target Territory &amp; Environment
            </label>
            <select
              id="assign-territory-select"
              value={selectedTerritory?.id ?? ''}
              onChange={(e) => {
                playTypewriterTick();
                setSelectedTerritoryId(e.target.value);
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-medium text-[#1C1917]"
            >
              {state.territories.map((t) => {
                const fac = state.factions.find((f) => f.id === t.controllerFactionId);
                const own = t.controllerFactionId === state.playerFactionId;
                return (
                  <option key={t.id} value={t.id}>
                    {own ? '[OWN TURF]' : `[${fac?.shortName?.toUpperCase() ?? 'RIVAL'}]`} {t.name} · Def{' '}
                    {t.defense}% · Heat {t.localHeat}%
                    {!own && fac ? ` · ${fac.treatyStatus}` : ''}
                  </option>
                );
              })}
            </select>
            {selectedTerritory && (
              <div className="mt-1.5 font-ledger text-[11px] text-[#57534E]">
                Controller:{' '}
                <span className="font-semibold text-[#1C1917]">
                  {isOwnTurf ? faction.name : territoryOwner?.name}
                </span>
                {!isOwnTurf && territoryOwner ? ` (${territoryOwner.treatyStatus})` : ''} · Base
                Intake ${selectedTerritory.baseYield.toLocaleString()}/mo
              </div>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold text-[#1C1917]">
              3. Territory Venue / Place of Operation
            </div>
            <div className="mt-2 space-y-2">
              {venues.map((v) => {
                const VIcon = VENUE_ICONS[v.type];
                const active = selectedVenue?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      playTypewriterTick();
                      setSelectedVenueType(v.type);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#8B1E1E] bg-[#E6DAC0]/85'
                        : 'border-[#1C1917]/15 bg-[#F2EAD7]/60 hover:bg-[#E6DAC0]/45'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <VIcon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-[#8B1E1E]' : 'text-[#9A6E27]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="font-ledger text-[10px] font-semibold text-[#9A6E27]">
                            {v.label.toUpperCase()}
                          </div>
                          <div className="font-display text-sm font-bold text-[#1C1917] truncate">
                            {v.name}
                          </div>
                        </div>
                      </div>
                      <span className="font-ledger text-[10px] text-[#57534E] shrink-0 text-right">
                        {v.warfareBonus > 0 ? `War +${v.warfareBonus}% ` : ''}
                        {v.stealthBonus > 0 ? `Stealth +${v.stealthBonus}% ` : ''}
                        {v.heatShield > 0 ? `Shield +${v.heatShield}` : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#57534E]">
                      {v.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Task / Mission / Warfare Selector & Live Environment Briefing */}
        <section className="space-y-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#1C1917]">
              4. Choose Task, Mission, or Head Warfare
            </div>
            <div className="flex flex-wrap gap-1 rounded-lg border border-[#1C1917]/15 bg-[#E6DAC0]/75 p-0.5">
              {(['All', 'Task', 'Mission', 'Warfare', 'Joint Ops'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playTypewriterTick();
                    setCategoryFilter(cat);
                  }}
                  className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-[#1C1917] text-[#FAF5E8]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {validDefinitions.length === 0 ? (
            <p className="rounded-lg border border-[#1C1917]/12 bg-[#F2EAD7]/60 p-3 text-xs text-[#57534E]">
              {isOwnTurf
                ? 'Offensive Missions and Rival Turf Warfare require selecting a Rival-controlled territory above.'
                : 'Domestic Tasks and Garrison Defense require selecting one of your Syndicate’s own territories above.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {validDefinitions.map((def) => {
                const active = resolvedDef?.actionId === def.actionId;
                const defGate = getAssignmentGate(def);
                const venueMatch =
                  selectedVenue && def.preferredVenues.includes(selectedVenue.type);
                return (
                  <button
                    key={def.actionId}
                    type="button"
                    onClick={() => {
                      playTypewriterTick();
                      setSelectedActionId(def.actionId);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#8B1E1E] bg-[#E6DAC0]/85'
                        : 'border-[#1C1917]/15 bg-[#F2EAD7]/60 hover:bg-[#E6DAC0]/45'
                    } ${!defGate.allowed ? 'opacity-75' : ''}`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`font-ledger text-[10px] font-semibold ${
                          def.category === 'Warfare'
                            ? 'text-[#8B1E1E]'
                            : def.category === 'Mission'
                              ? 'text-[#9A6E27]'
                              : 'text-[#235E4A]'
                        }`}
                      >
                        {def.category.toUpperCase()}
                        {def.multiFactional ? ' · MULTI-FACTION' : ''} · {def.primaryStat.toUpperCase()}{' '}
                        / {def.secondaryStat.toUpperCase()}
                        {venueMatch ? ' · VENUE MATCH' : ''}
                      </span>
                      <span className="font-ledger text-[11px] text-[#1C1917] shrink-0">
                        {def.costClean > 0 ? `$${def.costClean.toLocaleString()}` : 'Free'} ·{' '}
                        {def.baseDays}d
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 font-display text-sm font-bold text-[#1C1917]">
                      {!defGate.allowed && <Lock className="h-3.5 w-3.5 text-[#8B1E1E] shrink-0" />}
                      <span>{def.title}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#57534E]">
                      {!defGate.allowed ? defGate.reason : def.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {resolvedDef?.multiFactional && (
            <div className="rounded-lg border border-[#1C1917]/15 bg-[#F2EAD7]/70 p-3">
              <label
                htmlFor="assign-partner-faction"
                className="block text-xs font-semibold text-[#1C1917]"
              >
                Partner Syndicate for Joint Operation
              </label>
              {eligiblePartners.length === 0 ? (
                <p className="mt-1 text-xs text-[#8B1E1E]">
                  No non-vendetta neighboring syndicates remain to join this operation. Sign a
                  Peace Agreement or Truce in the World tab first.
                </p>
              ) : (
                <select
                  id="assign-partner-faction"
                  value={resolvedPartner?.id ?? ''}
                  onChange={(e) => {
                    playTypewriterTick();
                    setSelectedPartnerId(e.target.value);
                  }}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#1C1917]/20 bg-[#FAF5E8] px-3 text-xs font-medium text-[#1C1917]"
                >
                  {eligiblePartners.map((pf) => (
                    <option key={pf.id} value={pf.id}>
                      {pf.name} · {pf.treatyStatus}
                      {pf.tradePact ? ' · Trade Pact' : ''} · Rel{' '}
                      {pf.relationToPlayer > 0 ? `+${pf.relationToPlayer}` : pf.relationToPlayer}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Real-Time Environmental Briefing */}
          {preview && resolvedDef && selectedChar && selectedTerritory && selectedVenue && (
            <div className="rounded-xl border border-[#1C1917]/18 bg-[#F2EAD7]/85 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#1C1917]/12 pb-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
                  {resolvedDef.category === 'Warfare' ? (
                    <Swords className="h-4 w-4 text-[#8B1E1E]" />
                  ) : resolvedDef.category === 'Mission' ? (
                    <Crosshair className="h-4 w-4 text-[#9A6E27]" />
                  ) : (
                    <Flame className="h-4 w-4 text-[#235E4A]" />
                  )}
                  <span>Environmental &amp; Tactical Briefing</span>
                </div>
                <span className="font-ledger text-xs font-bold text-[#235E4A]">
                  {preview.successChance}% Odds
                </span>
              </div>

              <dl className="grid grid-cols-3 gap-2 text-center font-ledger">
                <div>
                  <dt className="text-[10px] text-[#57534E]">Duration</dt>
                  <dd className="text-sm font-bold text-[#1C1917]">{preview.daysTotal} Days</dd>
                </div>
                <div>
                  <dt className="text-[10px] text-[#57534E]">Encounter Risk</dt>
                  <dd
                    className={`text-sm font-bold ${
                      preview.riskLevel === 'Extreme' || preview.riskLevel === 'High'
                        ? 'text-[#8B1E1E]'
                        : 'text-[#9A6E27]'
                    }`}
                  >
                    {preview.riskLevel} ({preview.injuryRiskPct}%)
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] text-[#57534E]">Upfront Cost</dt>
                  <dd className="text-sm font-bold text-[#1C1917]">
                    {preview.costClean > 0 ? `$${preview.costClean.toLocaleString()}` : '$0'}
                  </dd>
                </div>
              </dl>

              <ul className="space-y-1 border-t border-[#1C1917]/10 pt-2 text-[11px]">
                {preview.factors.map((f, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-2">
                    <span className="text-[#57534E] truncate">{f.label}</span>
                    <span
                      className={`font-ledger font-semibold shrink-0 ${
                        f.positive ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
                      }`}
                    >
                      {f.impact}
                    </span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={!canDispatch}
                onClick={() => {
                  playStampSound();
                  onDispatchAssignment({
                    characterId: selectedChar.id,
                    territoryId: selectedTerritory.id,
                    venueId: selectedVenue.id,
                    actionId: resolvedDef.actionId,
                    partnerFactionId: resolvedDef.multiFactional ? resolvedPartner?.id : undefined,
                  });
                }}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-4 py-2.5 text-xs font-semibold text-[#FAF5E8] transition-colors hover:bg-[#701616] disabled:opacity-45"
              >
                {!resolvedGate.allowed ? (
                  <>
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>{resolvedGate.reason}</span>
                  </>
                ) : isCharBusy ? (
                  <>
                    <ShieldAlert className="h-4 w-4" />
                    <span>
                      {(selectedChar.imprisonedDays ?? 0) > 0
                        ? `${selectedChar.name} In Prison (${selectedChar.imprisonedDays}d)`
                        : (selectedChar.injuredDays ?? 0) > 0
                          ? `${selectedChar.name} Wounded (${selectedChar.injuredDays}d)`
                          : `${selectedChar.name} Already Deployed`}
                    </span>
                  </>
                ) : needsMissingPartner ? (
                  <span>No Eligible Partner Syndicate Available</span>
                ) : !canAfford ? (
                  <span>Requires ${preview.costClean.toLocaleString()} Clean Cash</span>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      Dispatch {selectedChar.name} to {selectedVenue.name}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Recent Field Assignment Reports */}
      {reports.length > 0 && (
        <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
          <h4 className="font-display text-base font-bold text-[#1C1917]">
            Recent Assignment &amp; Warfare Reports
          </h4>
          <div className="mt-3 divide-y divide-[#1C1917]/10">
            {reports.slice(0, 8).map((rep) => (
              <div key={rep.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span
                    className={`font-ledger text-[11px] font-semibold ${
                      rep.success ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
                    }`}
                  >
                    {rep.dateLabel} · {rep.category.toUpperCase()}
                    {rep.partnerFactionName ? ` · JOINT W/ ${rep.partnerFactionName.toUpperCase()}` : ''} ·{' '}
                    {rep.success ? 'SUCCESS' : 'COMPROMISED'}
                  </span>
                  <span className="font-ledger text-[11px] text-[#57534E]">
                    {rep.territoryName} ({rep.venueName})
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#1C1917]">
                  {rep.characterName} — {rep.title}
                </div>
                <p className="mt-0.5 text-xs text-[#57534E]">{rep.summary}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
