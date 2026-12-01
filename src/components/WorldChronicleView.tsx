import React, {useMemo, useState} from 'react';
import {
  Banknote,
  Building2,
  Coins,
  Compass,
  Crosshair,
  Handshake,
  HeartHandshake,
  Lock,
  MessageSquare,
  Newspaper,
  Route,
  Scale,
  Shield,
  Swords,
  TrendingUp,
  Users,
} from 'lucide-react';
import {ERA_BOOKMARKS} from '../data/historicalEras';
import {getGroupingNames, getHistoricalRoleLabel} from '../data/historicalHierarchies';
import {evaluateCapabilityAccess, getPlayerCareer} from '../engine/progression';
import {
  ensureLocalGroups,
  getFactionEconomicStanding,
  getLawEnforcementImpact,
  getSyndicateIntelProfiles,
} from '../engine/simulation';
import type {
  CampaignState,
  CrimeGazetteIssue,
  DiplomacyAction,
  RouteMeetingAgenda,
} from '../types/game';
import {playDiplomacyCue, playStampSound, playTypewriterTick} from '../utils/audio';
import {CharacterMugshot} from './CharacterMugshot';
import {CrimeGazette} from './CrimeGazette';
import {CrestArtwork} from './CrestArtwork';

interface WorldChronicleViewProps {
  state: CampaignState;
  onFactionDiplomacy: (targetFactionId: string, action: DiplomacyAction) => void;
  onBribeTaskForce: () => void;
  onOpenDialogue: (characterId: string) => void;
  onRoutePlanningMeeting: (payload: {
    targetFactionId: string;
    routeId: string;
    agenda: RouteMeetingAgenda;
  }) => void;
  onInteractLocalGroup: (
    groupId: string,
    action: 'hire_muscle' | 'consult_opportunity' | 'align_group' | 'assimilate_group',
  ) => void;
  onSaveGazetteIssue: (issue: CrimeGazetteIssue) => void;
}

type IntelSortKey = 'overall' | 'economy' | 'military' | 'relations';
type IntelFilterKey = 'all' | 'hostile' | 'aligned';
type LocalGroupFilter = 'all' | 'gangs' | 'npcs';

export const WorldChronicleView: React.FC<WorldChronicleViewProps> = ({
  state,
  onFactionDiplomacy,
  onBribeTaskForce,
  onOpenDialogue,
  onRoutePlanningMeeting,
  onInteractLocalGroup,
  onSaveGazetteIssue,
}) => {
  const [intelSort, setIntelSort] = useState<IntelSortKey>('overall');
  const [intelFilter, setIntelFilter] = useState<IntelFilterKey>('all');
  const [localFilter, setLocalFilter] = useState<LocalGroupFilter>('all');

  const playerFaction = state.factions.find((f) => f.id === state.playerFactionId)!;
  const career = getPlayerCareer(state);
  const tradePactGate = evaluateCapabilityAccess(state, 'diplomacy_trade_pact');
  const peaceGate = evaluateCapabilityAccess(state, 'diplomacy_peace');
  const allianceGate = evaluateCapabilityAccess(state, 'diplomacy_alliance');
  const marriageGate = evaluateCapabilityAccess(state, 'diplomacy_marriage');
  const annexGate = evaluateCapabilityAccess(state, 'diplomacy_annex');
  const takeoverGate = evaluateCapabilityAccess(state, 'diplomacy_takeover');
  const extortGate = evaluateCapabilityAccess(state, 'diplomacy_extort');
  const vendettaGate = evaluateCapabilityAccess(state, 'diplomacy_vendetta');
  const activeRivals = state.factions.filter(
    (f) => f.id !== state.playerFactionId && !f.annexed,
  );
  const annexedRivals = state.factions.filter(
    (f) => f.id !== state.playerFactionId && f.annexed,
  );
  const eraMeta = ERA_BOOKMARKS.find((b) => b.id === state.eraId);

  const [meetingFactionId, setMeetingFactionId] = useState<string>(
    activeRivals[0]?.id ?? '',
  );
  const [meetingRouteId, setMeetingRouteId] = useState<string>(
    state.routes[0]?.id ?? '',
  );
  const [meetingAgenda, setMeetingAgenda] = useState<RouteMeetingAgenda>('cut_tolls');

  React.useEffect(() => {
    if (activeRivals.length > 0 && !activeRivals.some((f) => f.id === meetingFactionId)) {
      setMeetingFactionId(activeRivals[0].id);
    }
  }, [activeRivals, meetingFactionId]);

  React.useEffect(() => {
    if (state.routes.length > 0 && !state.routes.some((r) => r.id === meetingRouteId)) {
      setMeetingRouteId(state.routes[0].id);
    }
  }, [state.routes, meetingRouteId]);

  const localGroups = useMemo(() => ensureLocalGroups(state), [state]);
  const filteredLocalGroups = useMemo(() => {
    if (localFilter === 'gangs') {
      return localGroups.filter((g) => g.kind !== 'Local NPC');
    }
    if (localFilter === 'npcs') {
      return localGroups.filter((g) => g.kind === 'Local NPC');
    }
    return localGroups;
  }, [localGroups, localFilter]);

  const allProfiles = useMemo(() => getSyndicateIntelProfiles(state), [state]);
  const playerProfile = allProfiles.find((p) => p.isPlayer)!;
  const neighborProfiles = useMemo(() => {
    const filtered = allProfiles.filter((p) => {
      if (p.isPlayer) return false;
      if (intelFilter === 'hostile') {
        return p.treatyStatus === 'Vendetta' || p.relationToPlayer < 0;
      }
      if (intelFilter === 'aligned') {
        return (
          p.treatyStatus === 'Truce' ||
          p.treatyStatus === 'Blood Pact' ||
          p.tradePact ||
          p.relationToPlayer >= 15
        );
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (intelSort === 'economy') return b.economicPowerScore - a.economicPowerScore;
      if (intelSort === 'military') return b.militaryPowerScore - a.militaryPowerScore;
      if (intelSort === 'relations') return b.relationToPlayer - a.relationToPlayer;
      return b.overallPowerIndex - a.overallPowerIndex;
    });
  }, [allProfiles, intelFilter, intelSort]);

  const topRival = useMemo(() => {
    const neighbors = allProfiles.filter((p) => !p.isPlayer);
    return [...neighbors].sort((a, b) => b.overallPowerIndex - a.overallPowerIndex)[0] ?? null;
  }, [allProfiles]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#1C1917]">
          Diplomacy, Underworld &amp; Historical Wire
        </h2>
        <p className="text-xs text-[#57534E]">
          Negotiate with rival Mafia families, Camorra clans, Cartels, Yakuza houses, and
          street gangs—or parley face-to-face with opposing leaders.
        </p>
      </div>

      {/* Systemic World Indices */}
      {(() => {
        const notoriety = state.notoriety ?? 20;
        const leImpact = getLawEnforcementImpact(notoriety);
        return (
          <section className="space-y-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <div className="text-xs text-[#57534E]">Underworld Influence</div>
                <div className="mt-1 font-ledger text-2xl font-bold text-[#9A6E27]">
                  {state.underworldInfluence}%
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E6DAC0]">
                  <div
                    className="h-full rounded-full bg-[#9A6E27]"
                    style={{width: `${state.underworldInfluence}%`}}
                  />
                </div>
              </div>

              <div>
                <div className="text-xs text-[#57534E]">Market &amp; Civic Stability</div>
                <div className="mt-1 font-ledger text-2xl font-bold text-[#235E4A]">
                  {state.economicStability}%
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E6DAC0]">
                  <div
                    className="h-full rounded-full bg-[#235E4A]"
                    style={{width: `${state.economicStability}%`}}
                  />
                </div>
              </div>

              <div>
                <div className="text-xs text-[#57534E]">Global Task-Force Heat</div>
                <div className="mt-1 font-ledger text-2xl font-bold text-[#8B1E1E]">
                  {state.globalHeat}%
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E6DAC0]">
                  <div
                    className="h-full rounded-full bg-[#8B1E1E]"
                    style={{width: `${state.globalHeat}%`}}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-[#57534E]">Syndicate Notoriety</span>
                  <span className="font-ledger text-[11px] font-semibold text-[#8B1E1E]">
                    {leImpact.tier}
                  </span>
                </div>
                <div className="mt-1 font-ledger text-2xl font-bold text-[#8B1E1E]">
                  {notoriety}%
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E6DAC0]">
                  <div
                    className="h-full rounded-full bg-[#8B1E1E]"
                    style={{width: `${notoriety}%`}}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-[#1C1917]/12 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 text-xs text-[#57534E]">
                <div>
                  <span className="font-semibold text-[#1C1917]">
                    Territorial Law Enforcement Impact:
                  </span>{' '}
                  {leImpact.summary}
                </div>
                {(state.worldFlags ?? []).length > 0 && (
                  <div className="font-ledger text-[11px] text-[#235E4A]">
                    Active Directives: {(state.worldFlags ?? []).join(' · ')}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={playerFaction.treasuryClean < 3500 || notoriety === 0}
                onClick={() => {
                  playStampSound();
                  onBribeTaskForce();
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Banknote className="h-4 w-4 text-[#9A6E27]" />
                <span>Bribe Task-Force ($3.5k · -14 Notor.)</span>
              </button>
            </div>
          </section>
        );
      })()}

      {/* AI Crime Gazette Broadsheet */}
      <CrimeGazette state={state} onSaveIssue={onSaveGazetteIssue} />

      {/* Syndicate Intel Dossier */}
      <section className="space-y-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#8B1E1E]" />
              <span className="font-ledger text-[11px] font-semibold uppercase tracking-wider text-[#9A6E27]">
                {eraMeta?.yearLabel ?? state.year} Era Intelligence ·{' '}
                {eraMeta?.featuredCommodities.join(' · ') ?? 'Regional Rackets'}
              </span>
            </div>
            <h3 className="font-display text-xl font-bold text-[#1C1917]">
              Syndicate Intel
            </h3>
            <p className="max-w-3xl text-xs leading-relaxed text-[#57534E]">
              {eraMeta?.historicalContext ??
                `Live economic, paramilitary, and diplomatic dossier across ${state.eraTitle}.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 border border-[#1C1917]/15 bg-[#F2EAD7] p-1 rounded-lg">
              {(
                [
                  ['all', 'All Neighbors'],
                  ['hostile', 'Hostile'],
                  ['aligned', 'Truce / Pact'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    playTypewriterTick();
                    setIntelFilter(key);
                  }}
                  className={`min-h-[34px] rounded px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    intelFilter === key
                      ? 'bg-[#1C1917] text-[#FAF5E8]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1 border border-[#1C1917]/15 bg-[#F2EAD7] p-1 rounded-lg">
              {(
                [
                  ['overall', 'Power Index'],
                  ['economy', 'Economy'],
                  ['military', 'Military'],
                  ['relations', 'Relations'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    playTypewriterTick();
                    setIntelSort(key);
                  }}
                  className={`min-h-[34px] rounded px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    intelSort === key
                      ? 'bg-[#8B1E1E] text-[#FAF5E8]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Baseline Era Balance Comparison: Player vs Strongest Neighbor */}
        {topRival && (
          <div className="grid gap-3 border-b border-[#1C1917]/12 pb-3 sm:grid-cols-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                Your Syndicate Baseline
              </div>
              <div className="mt-0.5 font-display text-sm font-bold text-[#1C1917]">
                {playerProfile.faction.shortName}
              </div>
              <div className="mt-0.5 font-ledger text-xs text-[#57534E]">
                Econ {playerProfile.economicPowerScore}/100 · Mil{' '}
                {playerProfile.militaryPowerScore}/100 · {playerProfile.turfCount} Turf
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                Dominant Neighbor ({topRival.eraYearLabel})
              </div>
              <div className="mt-0.5 font-display text-sm font-bold text-[#8B1E1E]">
                {topRival.faction.shortName}
              </div>
              <div className="mt-0.5 font-ledger text-xs text-[#57534E]">
                Econ {topRival.economicPowerScore}/100 · Mil {topRival.militaryPowerScore}
                /100 · {topRival.turfCount} Turf
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                Regional Balance Differential
              </div>
              <div
                className={`mt-0.5 font-ledger text-sm font-bold ${
                  playerProfile.overallPowerIndex >= topRival.overallPowerIndex
                    ? 'text-[#235E4A]'
                    : 'text-[#8B1E1E]'
                }`}
              >
                {playerProfile.overallPowerIndex >= topRival.overallPowerIndex ? '+' : ''}
                {playerProfile.overallPowerIndex - topRival.overallPowerIndex} Power Index
                vs. {topRival.faction.shortName}
              </div>
              <div className="mt-0.5 font-ledger text-xs text-[#57534E]">
                Reserves ${(playerProfile.totalReserves / 1000).toFixed(1)}k vs. $
                {(topRival.totalReserves / 1000).toFixed(1)}k
              </div>
            </div>
          </div>
        )}

        {neighborProfiles.length === 0 ? (
          <div className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <p className="text-xs text-[#57534E]">
              No neighboring syndicates match the selected diplomatic posture filter.
            </p>
            <button
              type="button"
              onClick={() => {
                playTypewriterTick();
                setIntelFilter('all');
              }}
              className="min-h-[36px] rounded border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] whitespace-nowrap shrink-0"
            >
              Show All Neighbors
            </button>
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {neighborProfiles.map((intel) => {
              const econColor =
                intel.economicTier === 'Cash-Rich'
                  ? 'text-[#235E4A]'
                  : intel.economicTier === 'Cash-Starved'
                    ? 'text-[#8B1E1E]'
                    : 'text-[#9A6E27]';
              const econBarColor =
                intel.economicTier === 'Cash-Rich'
                  ? 'bg-[#235E4A]'
                  : intel.economicTier === 'Cash-Starved'
                    ? 'bg-[#8B1E1E]'
                    : 'bg-[#9A6E27]';
              const milColor =
                intel.militaryTier === 'Fortress' || intel.militaryTier === 'Formidable'
                  ? 'text-[#8B1E1E]'
                  : intel.militaryTier === 'Exposed'
                    ? 'text-[#235E4A]'
                    : 'text-[#9A6E27]';
              const relColor =
                intel.treatyStatus === 'Vendetta' || intel.relationToPlayer < 0
                  ? 'text-[#8B1E1E]'
                  : intel.treatyStatus === 'Blood Pact' || intel.relationToPlayer >= 15
                    ? 'text-[#235E4A]'
                    : 'text-[#57534E]';

              return (
                <article
                  key={intel.faction.id}
                  className="flex flex-col justify-between rounded-lg border border-[#1C1917]/15 bg-[#F2EAD7]/45 p-4"
                >
                  {/* Dossier Header */}
                  <div className="flex items-start gap-3 border-b border-[#1C1917]/12 pb-3">
                    <CrestArtwork
                      src={intel.faction.crestImage}
                      alt={intel.faction.name}
                      archetype={intel.faction.archetype}
                      className="h-12 w-12 shrink-0"
                    />
                    {intel.boss && <CharacterMugshot character={intel.boss} size="sm" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-ledger text-[11px] font-semibold text-[#9A6E27]">
                          {intel.eraYearLabel} · {intel.faction.groupType} ·{' '}
                          {intel.faction.difficulty}
                        </span>
                        <span className="font-ledger text-xs font-bold text-[#1C1917]">
                          Power {intel.overallPowerIndex}/100
                        </span>
                      </div>
                      <h4 className="mt-0.5 font-display text-base font-bold text-[#1C1917]">
                        {intel.faction.name}
                      </h4>
                      <p className="mt-0.5 text-[11px] italic text-[#57534E]">
                        &ldquo;{intel.faction.motto}&rdquo; — {intel.faction.historicalNote}
                      </p>
                    </div>
                  </div>

                  {/* Three-Pillar Metrics: Economy, Military, Diplomacy */}
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {/* Economic Power */}
                    <div className="space-y-1.5 border-b border-[#1C1917]/10 pb-2.5 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-3">
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                          <Coins className="h-3.5 w-3.5 text-[#9A6E27]" />
                          Economy
                        </span>
                        <span className={`font-ledger text-xs font-bold ${econColor}`}>
                          {intel.economicPowerScore}/100
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#E6DAC0]">
                        <div
                          className={`h-full ${econBarColor}`}
                          style={{width: `${intel.economicPowerScore}%`}}
                        />
                      </div>
                      <div className="space-y-0.5 font-ledger text-[11px] text-[#1C1917]">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Standing</span>
                          <span className={`font-semibold ${econColor}`}>
                            {intel.economicTier}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Warchest</span>
                          <span>${(intel.totalReserves / 1000).toFixed(1)}k</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Clean / Dirty</span>
                          <span>
                            ${(intel.treasuryClean / 1000).toFixed(0)}k / $
                            {(intel.treasuryDirty / 1000).toFixed(0)}k
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Turf Intake</span>
                          <span>+${intel.monthlyProjectedNet.toLocaleString()}/mo</span>
                        </div>
                      </div>
                    </div>

                    {/* Military Strength */}
                    <div className="space-y-1.5 border-b border-[#1C1917]/10 pb-2.5 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-3">
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                          <Crosshair className="h-3.5 w-3.5 text-[#8B1E1E]" />
                          Military
                        </span>
                        <span className={`font-ledger text-xs font-bold ${milColor}`}>
                          {intel.militaryPowerScore}/100
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#E6DAC0]">
                        <div
                          className="h-full bg-[#8B1E1E]"
                          style={{width: `${intel.militaryPowerScore}%`}}
                        />
                      </div>
                      <div className="space-y-0.5 font-ledger text-[11px] text-[#1C1917]">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Posture</span>
                          <span className={`font-semibold ${milColor}`}>
                            {intel.militaryTier}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Operatives</span>
                          <span>
                            {intel.operativeCount} armed (Pwr {intel.armedCombatPower})
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Turf / Defense</span>
                          <span>
                            {intel.turfCount} ({intel.avgTurfDefense}%)
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Dread / Heat</span>
                          <span>
                            {intel.dread} / {intel.heat}%
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Diplomatic Relations */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#57534E]">
                          <Handshake className="h-3.5 w-3.5 text-[#235E4A]" />
                          Diplomacy
                        </span>
                        <span className={`font-ledger text-xs font-bold ${relColor}`}>
                          Rel{' '}
                          {intel.relationToPlayer > 0
                            ? `+${intel.relationToPlayer}`
                            : intel.relationToPlayer}
                        </span>
                      </div>
                      <div className="space-y-0.5 font-ledger text-[11px] text-[#1C1917]">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Treaty</span>
                          <span className={`font-semibold ${relColor}`}>
                            {intel.treatyStatus}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Leader</span>
                          <span className="truncate text-right">
                            {intel.bossStatusLabel}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Trade / Hook</span>
                          <span>
                            {intel.tradePact ? 'Pact Active' : 'No Pact'}
                            {intel.playerHasHookOnBoss ? ' · Hook Held' : ''}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#57534E]">Regions</span>
                          <span className="truncate text-right">
                            {intel.controlledRegions.join(', ') || 'Clandestine'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Intelligence Summary & Quick Parley */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#1C1917]/12 pt-2.5 text-[11px]">
                    <div className="min-w-0 flex-1 text-[#57534E]">
                      <span className="font-semibold text-[#1C1917]">Assessment:</span>{' '}
                      {intel.diplomaticPosture}
                      {intel.controlledRackets.length > 0 && (
                        <span className="font-ledger text-[#9A6E27]">
                          {' '}
                          · Key Rackets: {intel.controlledRackets.slice(0, 2).join(', ')}
                        </span>
                      )}
                      {intel.tollIncomeFromPlayer > 0 && (
                        <span className="font-ledger text-[#235E4A]">
                          {' '}
                          · +${intel.tollIncomeFromPlayer.toLocaleString()}/mo your tolls
                        </span>
                      )}
                    </div>
                    {intel.boss && (
                      <button
                        type="button"
                        onClick={() => {
                          playTypewriterTick();
                          onOpenDialogue(intel.boss!.id);
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1 font-semibold text-[#8B1E1E] underline hover:text-[#701616] whitespace-nowrap shrink-0"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Parley</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Inter-Faction Route Planning Meetings */}
      {activeRivals.length > 0 && state.routes.length > 0 && (
        <section className="space-y-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
          <div className="flex flex-col gap-1 border-b border-[#1C1917]/12 pb-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Route className="h-4 w-4 text-[#8B1E1E]" />
                <span className="font-ledger text-[11px] font-semibold uppercase tracking-wider text-[#9A6E27]">
                  INTER-SYNDICATE CORRIDOR SUMMITS
                </span>
              </div>
              <h3 className="font-display text-lg font-bold text-[#1C1917]">
                Route Planning Meetings
              </h3>
              <p className="text-xs text-[#57534E]">
                Convene shipping delegates to cut border tolls, run joint highway patrols, settle
                corridor vendettas, or lock wholesale commodity price floors.
              </p>
            </div>
            <span className="font-ledger text-xs font-semibold text-[#1C1917] shrink-0">
              Summit Cost: $1,800 Clean
            </span>
          </div>

          {(() => {
            const selectedFaction =
              activeRivals.find((f) => f.id === meetingFactionId) ?? activeRivals[0];
            const selectedRoute =
              state.routes.find((r) => r.id === meetingRouteId) ?? state.routes[0];
            const vendettaMismatch =
              selectedFaction?.treatyStatus === 'Vendetta' && meetingAgenda !== 'border_peace';
            const canConvene =
              !!selectedFaction &&
              !!selectedRoute &&
              playerFaction.treasuryClean >= 1800 &&
              !vendettaMismatch;

            return (
              <div className="grid gap-3 md:grid-cols-12 md:items-end">
                <div className="md:col-span-3">
                  <label
                    htmlFor="route-meeting-faction"
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    Counterpart Syndicate
                  </label>
                  <select
                    id="route-meeting-faction"
                    value={selectedFaction?.id ?? ''}
                    onChange={(e) => {
                      playTypewriterTick();
                      setMeetingFactionId(e.target.value);
                    }}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-medium text-[#1C1917]"
                  >
                    {activeRivals.map((rf) => (
                      <option key={rf.id} value={rf.id}>
                        {rf.shortName} · {rf.treatyStatus} (Rel{' '}
                        {rf.relationToPlayer > 0
                          ? `+${rf.relationToPlayer}`
                          : rf.relationToPlayer}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="route-meeting-route"
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    Smuggling Corridor
                  </label>
                  <select
                    id="route-meeting-route"
                    value={selectedRoute?.id ?? ''}
                    onChange={(e) => {
                      playTypewriterTick();
                      setMeetingRouteId(e.target.value);
                    }}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-medium text-[#1C1917]"
                  >
                    {state.routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} · {r.commodity} (Risk {r.interceptionRisk}%)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label
                    htmlFor="route-meeting-agenda"
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    Meeting Issue &amp; Resolution
                  </label>
                  <select
                    id="route-meeting-agenda"
                    value={meetingAgenda}
                    onChange={(e) => {
                      playTypewriterTick();
                      setMeetingAgenda(e.target.value as RouteMeetingAgenda);
                    }}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-medium text-[#1C1917]"
                  >
                    <option value="cut_tolls">Cut Border Tolls (-4% Risk, +$1.4k)</option>
                    <option value="joint_patrols">Joint Route Patrols (-6% Risk, +Shield)</option>
                    <option value="border_peace">Resolve Border Vendetta (Truce)</option>
                    <option value="price_pact">Commodity Price Pact (+10% Price)</option>
                  </select>
                </div>

                <div className="md:col-span-3">
                  <button
                    type="button"
                    disabled={!canConvene}
                    onClick={() => {
                      if (!selectedFaction || !selectedRoute) return;
                      playDiplomacyCue('peace_summit');
                      onRoutePlanningMeeting({
                        targetFactionId: selectedFaction.id,
                        routeId: selectedRoute.id,
                        agenda: meetingAgenda,
                      });
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1C1917] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#332E2A] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    <Handshake className="h-4 w-4 text-[#C5A059]" />
                    <span>Hold Route Meeting</span>
                  </button>
                </div>

                {vendettaMismatch && (
                  <p className="md:col-span-12 text-xs text-[#8B1E1E]">
                    {selectedFaction.shortName} is in open Vendetta—select &ldquo;Resolve Border
                    Vendetta&rdquo; first before negotiating tolls or patrols.
                  </p>
                )}
              </div>
            );
          })()}
        </section>
      )}

      {/* Neighborhood Gangs, Crews & Influential NPCs */}
      <section className="space-y-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#8B1E1E]" />
              <span className="font-ledger text-[11px] font-semibold uppercase tracking-wider text-[#9A6E27]">
                LOCAL CREWS, STREET GANGS &amp; DISTRICT CONTACTS
              </span>
            </div>
            <h3 className="font-display text-lg font-bold text-[#1C1917]">
              Neighborhood Gangs, Crews &amp; Influential NPCs
            </h3>
            <p className="text-xs text-[#57534E]">
              Cultivate independent street crews and civic contacts for street opportunities,
              smuggling cover, district defense, or permanent assimilation into your Family.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#1C1917]/15 bg-[#F2EAD7] p-1">
            {(
              [
                ['all', 'All Contacts'],
                ['gangs', 'Gangs & Crews'],
                ['npcs', 'Local NPCs'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  playTypewriterTick();
                  setLocalFilter(key);
                }}
                className={`min-h-[34px] rounded px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  localFilter === key
                    ? 'bg-[#1C1917] text-[#FAF5E8]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {filteredLocalGroups.map((lg) => {
            const node = state.territories.find((t) => t.id === lg.territoryId);
            const alignCost = Math.round(lg.hireCostClean * 1.4);
            const assimilateCost = Math.round(lg.hireCostClean * 1.8);
            const canConsult =
              lg.cooldownDays === 0 &&
              !state.activeEncounter &&
              !state.activeEvent &&
              !state.pendingSuccession;
            const canHire =
              lg.cooldownDays === 0 && playerFaction.treasuryClean >= lg.hireCostClean;
            const canAlign =
              lg.standing === 'Independent' && playerFaction.treasuryClean >= alignCost;
            const canAssimilate =
              lg.standing === 'Aligned' &&
              lg.relation >= 35 &&
              playerFaction.treasuryClean >= assimilateCost;

            return (
              <article
                key={lg.id}
                className="flex flex-col justify-between rounded-lg border border-[#1C1917]/15 bg-[#F2EAD7]/45 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-ledger text-[11px] font-semibold text-[#9A6E27]">
                      {lg.kind.toUpperCase()} · {node?.name ?? 'District'} · {lg.specialty}
                    </span>
                    <span
                      className={`font-ledger text-xs font-bold ${
                        lg.standing === 'Assimilated'
                          ? 'text-[#235E4A]'
                          : lg.standing === 'Aligned'
                            ? 'text-[#9A6E27]'
                            : 'text-[#57534E]'
                      }`}
                    >
                      {lg.standing} · Rel {lg.relation > 0 ? `+${lg.relation}` : lg.relation}
                    </span>
                  </div>
                  <h4 className="mt-0.5 font-display text-base font-bold text-[#1C1917]">
                    {lg.name}
                  </h4>
                  <div className="font-ledger text-[11px] text-[#57534E]">
                    {lg.roleLabel} · Inf {lg.influence} · Str {lg.strength}
                    {lg.cooldownDays > 0 ? ` · Ready in ${lg.cooldownDays}d` : ''}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                    {lg.description}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-[#1C1917]/10 pt-3">
                  <button
                    type="button"
                    disabled={!canConsult}
                    onClick={() => {
                      playTypewriterTick();
                      onInteractLocalGroup(lg.id, 'consult_opportunity');
                    }}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#1C1917]/20 bg-[#FAF5E8] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    {lg.cooldownDays > 0
                      ? `Busy (${lg.cooldownDays}d)`
                      : 'Consult Contact'}
                  </button>

                  <button
                    type="button"
                    disabled={!canHire}
                    onClick={() => {
                      playStampSound();
                      onInteractLocalGroup(lg.id, 'hire_muscle');
                    }}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#9A6E27]/50 bg-[#FAF5E8] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    Retain (${(lg.hireCostClean / 1000).toFixed(1)}k)
                  </button>

                  {lg.standing === 'Independent' && (
                    <button
                      type="button"
                      disabled={!canAlign}
                      onClick={() => {
                        playDiplomacyCue('trade_pact');
                        onInteractLocalGroup(lg.id, 'align_group');
                      }}
                      className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#235E4A] px-3 text-xs font-semibold text-[#FAF5E8] hover:bg-[#1a4838] disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      Align (${(alignCost / 1000).toFixed(1)}k)
                    </button>
                  )}

                  {lg.standing === 'Aligned' && (
                    <button
                      type="button"
                      disabled={!canAssimilate}
                      onClick={() => {
                        playDiplomacyCue('alliance');
                        onInteractLocalGroup(lg.id, 'assimilate_group');
                      }}
                      className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#8B1E1E] px-3 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      {lg.relation < 35
                        ? 'Assimilate (Need Rel +35)'
                        : `Assimilate ($${(assimilateCost / 1000).toFixed(1)}k)`}
                    </button>
                  )}

                  {lg.standing === 'Assimilated' && (
                    <span className="inline-flex min-h-[38px] items-center font-ledger text-xs font-semibold text-[#235E4A]">
                      Assimilated into {playerFaction.shortName}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Rival Syndicates Diplomatic Desk */}
        <section className="space-y-3 lg:col-span-6">
          <h3 className="font-display text-lg font-semibold text-[#1C1917]">
            Families, Cartels, Clans &amp; Street Gangs
          </h3>
          {activeRivals.map((rf) => {
            const boss = state.characters.find(
              (c) => c.factionId === rf.id && c.role === 'Boss' && c.alive,
            );
            const madeOfficers = state.characters.filter(
              (c) =>
                c.factionId === rf.id &&
                c.alive &&
                c.madeStatus !== 'Unmade' &&
                c.id !== boss?.id,
            );
            const rfGrouping = getGroupingNames(rf.archetype);
            const turfCount = state.territories.filter(
              (t) => t.controllerFactionId === rf.id,
            ).length;
            const econStand = getFactionEconomicStanding(rf, state);
            const hasBossHook = !!boss?.playerHasHook;
            const canPeaceAgreement =
              peaceGate.allowed &&
              playerFaction.treasuryClean >= 2400 &&
              (rf.treatyStatus === 'Vendetta' || rf.relationToPlayer < 10);
            const canAlliance =
              allianceGate.allowed &&
              rf.relationToPlayer >= 15 &&
              playerFaction.treasuryClean >= 4000 &&
              rf.treatyStatus !== 'Blood Pact';
            const canPeacefulAnnex =
              annexGate.allowed &&
              turfCount >= 1 &&
              rf.treatyStatus === 'Blood Pact' &&
              rf.relationToPlayer >= 55 &&
              playerFaction.treasuryClean >= 6000;
            const canCoerciveAnnex =
              annexGate.allowed &&
              turfCount >= 1 &&
              playerFaction.treasuryClean >= 5000 &&
              (econStand.totalReserves < 28000 || hasBossHook || playerFaction.dread >= 65);
            const canAnnexTurf = canPeacefulAnnex || canCoerciveAnnex;
            const canTakeOver =
              takeoverGate.allowed &&
              turfCount <= 2 &&
              playerFaction.treasuryClean >= 7500 &&
              (hasBossHook || econStand.totalReserves < 25000 || playerFaction.dread >= 70);
            const alreadyMarried = (state.dynasty?.marriageAlliances ?? []).some(
              (m) => m.factionId === rf.id,
            );
            const canMarriage =
              marriageGate.allowed &&
              !alreadyMarried &&
              rf.treatyStatus !== 'Vendetta' &&
              rf.relationToPlayer >= 5 &&
              playerFaction.treasuryClean >= 3200;

            return (
              <div
                key={rf.id}
                className="rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4"
              >
                <div className="flex items-start gap-3">
                  <CrestArtwork
                    src={rf.crestImage}
                    alt={rf.name}
                    archetype={rf.archetype}
                    className="h-14 w-14 shrink-0"
                  />
                  {boss && <CharacterMugshot character={boss} size="sm" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-ledger text-xs text-[#9A6E27]">
                        {rfGrouping.traditionName} ({rfGrouping.crewPlural}) · {rf.treatyStatus}
                        {rf.tradePact ? ' · Trade Pact' : ''} · {turfCount} Turf
                      </span>
                      <span
                        className={`font-ledger text-xs font-bold ${
                          rf.relationToPlayer >= 15
                            ? 'text-[#235E4A]'
                            : rf.relationToPlayer < 0
                              ? 'text-[#8B1E1E]'
                              : 'text-[#57534E]'
                        }`}
                      >
                        Rel {rf.relationToPlayer > 0 ? `+${rf.relationToPlayer}` : rf.relationToPlayer}
                      </span>
                    </div>
                    <h4 className="font-display text-base font-bold text-[#1C1917]">
                      {rf.name}
                    </h4>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#57534E]">
                        Led by {boss?.name ?? 'Interregnum'} ({boss ? getHistoricalRoleLabel(rf.archetype, boss.role) : 'Council'}) · Heat {rf.heat}%
                      </p>
                      <span
                        className={`font-ledger text-[11px] font-semibold ${
                          econStand.tier === 'Cash-Rich'
                            ? 'text-[#235E4A]'
                            : econStand.tier === 'Cash-Starved'
                              ? 'text-[#8B1E1E]'
                              : 'text-[#9A6E27]'
                        }`}
                      >
                        {econStand.tier} (${(econStand.totalReserves / 1000).toFixed(1)}k)
                        {econStand.tollIncomeFromPlayer > 0
                          ? ` · +$${econStand.tollIncomeFromPlayer.toLocaleString()} your tolls`
                          : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#57534E]">
                      {econStand.leverageNote}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-ledger text-[11px] text-[#57534E]">
                        Projected Turf Intake: +${econStand.monthlyProjectedNet.toLocaleString()}/mo
                      </span>
                      {boss && (
                        <button
                          type="button"
                          onClick={() => {
                            playTypewriterTick();
                            onOpenDialogue(boss.id);
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-[#8B1E1E] underline hover:text-[#701616]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>
                            Parley {boss.name} (Op{' '}
                            {boss.opinionOfPlayer >= 0
                              ? `+${boss.opinionOfPlayer}`
                              : boss.opinionOfPlayer}
                            )
                          </span>
                        </button>
                      )}
                    </div>
                    {madeOfficers.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-2 text-[11px]">
                        {madeOfficers.slice(0, 3).map((off) => (
                          <button
                            key={off.id}
                            type="button"
                            onClick={() => {
                              playTypewriterTick();
                              onOpenDialogue(off.id);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#1C1917]/15 bg-[#F2EAD7] px-2 py-1 font-medium text-[#1C1917] hover:bg-[#E6DAC0]"
                          >
                            <MessageSquare className="h-3 w-3 text-[#9A6E27]" />
                            <span>
                              {off.name} ({getHistoricalRoleLabel(rf.archetype, off.role)} ·{' '}
                              {off.opinionOfPlayer >= 0
                                ? `+${off.opinionOfPlayer}`
                                : off.opinionOfPlayer}
                              )
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {career.rankTier < 6 && (
                  <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-[#8B1E1E]">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {career.rankTier < 4
                        ? 'Tribute & Parley open now; Trade Pacts & Peace require Crew Boss (Tier 4+); Alliances & Marriages require Family Boss (Tier 6).'
                        : 'Alliances, Marriages, Annexations & Vendettas unlock upon becoming Family Boss (Tier 6).'}
                    </span>
                  </p>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    disabled={playerFaction.treasuryClean < 3000}
                    onClick={() => {
                      playDiplomacyCue('tribute');
                      onFactionDiplomacy(rf.id, 'tribute');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-2 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                  >
                    <span>Tribute ($3k)</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      !tradePactGate.allowed ||
                      rf.tradePact ||
                      rf.relationToPlayer < 0 ||
                      playerFaction.treasuryClean < 2500
                    }
                    onClick={() => {
                      playDiplomacyCue('trade_pact');
                      onFactionDiplomacy(rf.id, 'trade_pact');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg border border-[#235E4A]/35 bg-[#F2EAD7] px-2 py-1.5 text-xs font-semibold text-[#235E4A] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                  >
                    {tradePactGate.allowed ? (
                      <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#8B1E1E]" />
                    )}
                    <span>{rf.tradePact ? 'Trade Active' : 'Trade Pact ($2.5k)'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canPeaceAgreement}
                    onClick={() => {
                      playDiplomacyCue('peace_agreement');
                      onFactionDiplomacy(rf.id, 'peace_agreement');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-2 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                  >
                    {peaceGate.allowed ? (
                      <Scale className="h-3.5 w-3.5 shrink-0 text-[#9A6E27]" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#8B1E1E]" />
                    )}
                    <span>Peace Deal ($2.4k)</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canAlliance}
                    onClick={() => {
                      playDiplomacyCue('alliance');
                      onFactionDiplomacy(rf.id, 'alliance');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg bg-[#235E4A] px-2 py-1.5 text-xs font-semibold text-[#FAF5E8] hover:bg-[#1a4838] disabled:opacity-45 whitespace-nowrap"
                  >
                    {allianceGate.allowed ? (
                      <Handshake className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{rf.treatyStatus === 'Blood Pact' ? 'Allied Pact' : 'Alliance ($4k)'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canMarriage}
                    onClick={() => {
                      playDiplomacyCue('marriage_alliance');
                      onFactionDiplomacy(rf.id, 'marriage_alliance');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-2 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                  >
                    {marriageGate.allowed ? (
                      <HeartHandshake className="h-3.5 w-3.5 shrink-0 text-[#8B1E1E]" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#8B1E1E]" />
                    )}
                    <span>{alreadyMarried ? 'Kinship Sealed' : 'Marriage ($3.2k)'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canAnnexTurf}
                    onClick={() => {
                      playDiplomacyCue('annex_turf');
                      onFactionDiplomacy(rf.id, 'annex_turf');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg border border-[#1C1917]/25 bg-[#F2EAD7] px-2 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                  >
                    {annexGate.allowed ? (
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-[#8B1E1E]" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#8B1E1E]" />
                    )}
                    <span>Annex District</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canTakeOver}
                    onClick={() => {
                      playDiplomacyCue('hostile_takeover');
                      onFactionDiplomacy(rf.id, 'hostile_takeover');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg border border-[#8B1E1E]/45 bg-[#F2EAD7] px-2 py-1.5 text-xs font-semibold text-[#8B1E1E] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                  >
                    {takeoverGate.allowed ? (
                      <Shield className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>Take Over ($7.5k)</span>
                  </button>
                  <button
                    type="button"
                    disabled={!extortGate.allowed || playerFaction.dread < 35}
                    onClick={() => {
                      playDiplomacyCue('extort');
                      onFactionDiplomacy(rf.id, 'extort');
                    }}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg border border-[#8B1E1E]/40 bg-[#F2EAD7] px-2 py-1.5 text-xs font-semibold text-[#8B1E1E] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                  >
                    {!extortGate.allowed && <Lock className="h-3.5 w-3.5 shrink-0" />}
                    <span>Extort Cash</span>
                  </button>
                  <button
                    type="button"
                    disabled={!vendettaGate.allowed || rf.treatyStatus === 'Vendetta'}
                    onClick={() => {
                      playDiplomacyCue('vendetta');
                      onFactionDiplomacy(rf.id, 'vendetta');
                    }}
                    className="col-span-2 flex min-h-[42px] items-center justify-center gap-1 rounded-lg bg-[#8B1E1E] px-2 py-1.5 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45 whitespace-nowrap sm:col-span-1"
                  >
                    {vendettaGate.allowed ? (
                      <Swords className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{rf.treatyStatus === 'Vendetta' ? 'Vendetta Active' : 'Declare Vendetta'}</span>
                  </button>
                </div>

                {(!canAnnexTurf || !canTakeOver) && (
                  <p className="mt-2 text-[11px] text-[#57534E]">
                    Annex requires Tier 6 + $5k–$6k clean + (Blood Pact Rel +55, Boss Hook, Dread ≥ 65, or
                    Rival Warchest &lt;$28k). Take Over requires Tier 6, ≤ 2 Turf, $7.5k clean, and Boss
                    Hook / Dread ≥ 70 / &lt;$25k Warchest.
                  </p>
                )}
              </div>
            );
          })}

          {annexedRivals.length > 0 && (
            <div className="rounded-xl border border-[#1C1917]/15 bg-[#F2EAD7]/55 p-3 text-xs text-[#57534E]">
              <span className="font-semibold text-[#1C1917]">Absorbed Syndicates:</span>{' '}
              {annexedRivals.map((f) => f.name).join(' · ')}
            </div>
          )}
        </section>

        {/* Historical Wire Chronicle */}
        <section className="rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-[#1C1917]/12 pb-3">
            <Newspaper className="h-4 w-4 text-[#8B1E1E]" />
            <h3 className="font-display text-lg font-semibold text-[#1C1917]">
              Syndicate Chronicle &amp; Dispatch Wire
            </h3>
          </div>
          <div className="mt-3 max-h-[560px] divide-y divide-[#1C1917]/10 overflow-y-auto pr-1">
            {state.chronicle.map((item) => (
              <article key={item.id} className="py-3 first:pt-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`font-ledger text-[11px] font-semibold ${
                      item.tone === 'crisis' || item.tone === 'warning'
                        ? 'text-[#8B1E1E]'
                        : item.tone === 'gain'
                          ? 'text-[#235E4A]'
                          : 'text-[#9A6E27]'
                    }`}
                  >
                    {item.dateLabel} · {item.tone.toUpperCase()}
                  </span>
                </div>
                <h4 className="mt-0.5 font-display text-sm font-bold text-[#1C1917]">
                  {item.headline}
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-[#57534E]">
                  {item.detail}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
