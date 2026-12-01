import React, {useMemo, useState} from 'react';
import {
  Building2,
  Compass,
  Flame,
  Lock,
  MapPin,
  ShieldAlert,
  Swords,
  UserCheck,
  X,
} from 'lucide-react';
import {getHistoricalRoleLabel} from '../data/historicalHierarchies';
import {WORLD_MAP_IMAGE} from '../data/historicalEras';
import {evaluateCapabilityAccess, getEffectiveArchetype} from '../engine/progression';
import {
  computeCharacterDemesne,
  computeTerritoryEconomics,
  evaluateTerritoryHeatOverlay,
  getLawEnforcementImpact,
  getPlayerBoss,
  getPlayerFaction,
} from '../engine/simulation';
import type {CampaignState, TerritoryNode} from '../types/game';
import {playCoinChime, playStampSound, playTypewriterTick} from '../utils/audio';

interface MapTurfViewProps {
  state: CampaignState;
  onTerritoryAction: (
    nodeId: string,
    action: 'upgrade_front' | 'fortify' | 'cool_heat' | 'claim_turf' | 'assign_capo',
    capoId?: string,
  ) => void;
  onSubvertTurfPlot: (nodeId: string, nodeName: string) => void;
  onAssignToTerritory: (territoryId: string) => void;
}

const REGIONS: ('All' | TerritoryNode['region'])[] = [
  'All',
  'Americas',
  'Mediterranean',
  'Europe',
  'Asia',
];

export const MapTurfView: React.FC<MapTurfViewProps> = ({
  state,
  onTerritoryAction,
  onSubvertTurfPlot,
  onAssignToTerritory,
}) => {
  const [regionFilter, setRegionFilter] = useState<'All' | TerritoryNode['region']>('All');
  const [overlayMode, setOverlayMode] = useState<'control' | 'heat'>('control');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    state.territories.find((t) => t.controllerFactionId === state.playerFactionId)?.id ??
      state.territories[0]?.id ??
      null,
  );
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const playerFaction = getPlayerFaction(state);
  const archetype = getEffectiveArchetype(state);
  const capoTitle = getHistoricalRoleLabel(archetype, 'Capo');
  const turfClaimGate = evaluateCapabilityAccess(state, 'turf_claim');
  const turfSubvertGate = evaluateCapabilityAccess(state, 'plot_subvert_turf');
  const turfFortifyGate = evaluateCapabilityAccess(state, 'turf_fortify');
  const turfFrontGate = evaluateCapabilityAccess(state, 'turf_upgrade_front');
  const capoAssignGate = evaluateCapabilityAccess(state, 'turf_assign_capo');
  const availableCapos = useMemo(
    () =>
      state.characters.filter(
        (c) =>
          c.factionId === state.playerFactionId &&
          c.alive &&
          (c.role === 'Capo' || c.role === 'Underboss' || c.role === 'Enforcer'),
      ),
    [state.characters, state.playerFactionId],
  );

  const filteredNodes = useMemo(
    () =>
      regionFilter === 'All'
        ? state.territories
        : state.territories.filter((t) => t.region === regionFilter),
    [state.territories, regionFilter],
  );

  const selectedNode =
    state.territories.find((t) => t.id === selectedNodeId) ?? state.territories[0];
  const selectedOwner = state.factions.find(
    (f) => f.id === selectedNode?.controllerFactionId,
  );
  const isPlayerOwned = selectedNode?.controllerFactionId === state.playerFactionId;
  const frontUpgradeCost = selectedNode
    ? 3500 + selectedNode.frontBusinessLevel * 1500
    : 3500;

  const handleSelectNode = (nodeId: string) => {
    playTypewriterTick();
    setSelectedNodeId(nodeId);
    setMobileSheetOpen(true);
  };

  const renderInspectorContent = () => {
    if (!selectedNode) return null;
    const assignedCapo = state.characters.find(
      (c) => c.id === selectedNode.assignedCapoId && c.alive,
    );
    const boss = getPlayerBoss(state);
    const bossDemesne = boss ? computeCharacterDemesne(boss, state) : null;
    const leImpact = getLawEnforcementImpact(state.notoriety ?? 20);
    const terrEcon = computeTerritoryEconomics(selectedNode, state);
    const heatInfo = evaluateTerritoryHeatOverlay(selectedNode, state);
    const nodeDeployments = (state.assignments ?? []).filter(
      (a) => a.territoryId === selectedNode.id,
    );
    return (
      <div>
        <div className="flex items-start justify-between gap-3 border-b border-[#1C1917]/12 pb-3">
          <div>
            <div className="font-ledger text-xs text-[#9A6E27]">
              {selectedNode.region} · {selectedOwner?.shortName ?? 'Unclaimed'}
            </div>
            <h3 className="mt-0.5 font-display text-xl font-bold text-[#1C1917]">
              {selectedNode.name}
            </h3>
            <p className="mt-1 text-xs text-[#57534E]">{selectedNode.racketType}</p>
          </div>
          <button
            type="button"
            onClick={() => setMobileSheetOpen(false)}
            aria-label="Close district sheet"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#57534E] hover:bg-[#E6DAC0] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#57534E]">
          {selectedNode.historicalFlavor}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-[#1C1917]/12 py-3 sm:grid-cols-4">
          <div>
            <dt className="text-[11px] text-[#57534E]">Base Intake</dt>
            <dd className="font-ledger text-sm font-semibold text-[#1C1917]">
              ${selectedNode.baseYield.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#57534E]">Defense</dt>
            <dd className="font-ledger text-sm font-semibold text-[#1C1917]">
              {selectedNode.defense}%
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#57534E]">Local Heat</dt>
            <dd
              className={`font-ledger text-sm font-semibold ${
                selectedNode.localHeat >= 60 ? 'text-[#8B1E1E]' : 'text-[#1C1917]'
              }`}
            >
              {selectedNode.localHeat}%
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[#57534E]">Front Tier</dt>
            <dd className="font-ledger text-sm font-semibold text-[#235E4A]">
              Lv.{selectedNode.frontBusinessLevel}
            </dd>
          </div>
        </dl>

        {/* Law Enforcement & Heat Exposure Advisory */}
        <div
          className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
            heatInfo.tier === 'Raid Danger'
              ? 'border-[#8B1E1E]/40 bg-[#8B1E1E]/8'
              : heatInfo.tier === 'High Heat'
                ? 'border-[#B45309]/35 bg-[#B45309]/8'
                : 'border-[#1C1917]/12 bg-[#F2EAD7]/65'
          }`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 font-ledger text-[11px]">
            <span
              className={`font-bold ${
                heatInfo.tier === 'Raid Danger'
                  ? 'text-[#8B1E1E]'
                  : heatInfo.tier === 'High Heat'
                    ? 'text-[#B45309]'
                    : heatInfo.tier === 'Active Patrols'
                      ? 'text-[#9A6E27]'
                      : 'text-[#235E4A]'
              }`}
            >
              Law Presence: {heatInfo.tier} ({heatInfo.score}/100)
            </span>
            <span className="text-[#57534E]">
              Max Safe Convoy Vol {heatInfo.recommendedMaxVol}/5 · Seizure +{heatInfo.interceptionPenaltyPct}%
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#57534E]">{heatInfo.advisory}</p>
        </div>

        {isPlayerOwned ? (
          <div className="mt-3 space-y-1.5 rounded-lg border border-[#1C1917]/12 bg-[#F2EAD7]/70 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2 font-ledger text-[11px]">
              <span className="font-semibold text-[#235E4A]">
                Net Racket: +${terrEcon.netMonthlyDirty.toLocaleString()}/mo Dirty
              </span>
              <span className="text-[#57534E]">
                Front + Garrison: {terrEcon.netCleanContribution >= 0 ? '+' : '-'}$
                {Math.abs(terrEcon.netCleanContribution).toLocaleString()}/mo Clean
              </span>
            </div>
            {terrEcon.skimMonthlyDirty > 0 && (
              <div className="font-ledger text-[11px] font-semibold text-[#8B1E1E]">
                Capo Skimming: -${terrEcon.skimMonthlyDirty.toLocaleString()}/mo ({terrEcon.skimRatePct}% siphoned by disloyal {terrEcon.capoName})
              </div>
            )}
            <div>
              <span className="font-semibold text-[#1C1917]">Demesne Holder:</span>{' '}
              <span className="text-[#57534E]">
                {assignedCapo
                  ? `${assignedCapo.name} (${assignedCapo.role})`
                  : `${boss?.name ?? 'Boss'} Direct Demesne`}
                {bossDemesne &&
                  ` · Boss Direct ${bossDemesne.directHoldings.length}/${bossDemesne.demesneLimit}`}
              </span>
            </div>
            <div>
              <span className="font-semibold text-[#1C1917]">
                Law Enforcement ({leImpact.tier}):
              </span>{' '}
              <span
                className={
                  (state.notoriety ?? 20) >= 50 ? 'text-[#8B1E1E] font-medium' : 'text-[#57534E]'
                }
              >
                {leImpact.summary}
              </span>
            </div>
          </div>
        ) : (
          terrEcon.isChokepointRouteHub && (
            <div className="mt-3 rounded-lg border border-[#9A6E27]/35 bg-[#F2EAD7]/70 px-3 py-2 text-xs text-[#57534E]">
              <span className="font-semibold text-[#8B1E1E]">Smuggling Chokepoint:</span>{' '}
              Active corridors cross {selectedNode.name}, paying transit/market tolls to{' '}
              {selectedOwner?.shortName}. Seize or pact with them to retain margin.
            </div>
          )
        )}

        {isPlayerOwned ? (
          <div className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="capo-assign-select"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#9A6E27]" />
                <span>Assigned District {capoTitle} (Demesne)</span>
              </label>
              <select
                id="capo-assign-select"
                disabled={!capoAssignGate.allowed}
                value={selectedNode.assignedCapoId ?? ''}
                onChange={(e) => {
                  playTypewriterTick();
                  onTerritoryAction(selectedNode.id, 'assign_capo', e.target.value);
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-sm text-[#1C1917] disabled:opacity-50"
              >
                <option value="">Boss Direct Demesne (90% Admin)</option>
                {availableCapos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({getHistoricalRoleLabel(archetype, c.role)} · Logistics {c.stats.logistics})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={!turfFrontGate.allowed || playerFaction.treasuryClean < frontUpgradeCost}
                onClick={() => {
                  playCoinChime();
                  onTerritoryAction(selectedNode.id, 'upgrade_front');
                }}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#235E4A] px-3 py-2 text-xs font-semibold text-[#FAF5E8] transition-colors hover:bg-[#1a4838] disabled:opacity-45"
              >
                {turfFrontGate.allowed ? (
                  <Building2 className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                <span>Front (${(frontUpgradeCost / 1000).toFixed(1)}k)</span>
              </button>
              <button
                type="button"
                disabled={!turfFortifyGate.allowed || playerFaction.treasuryClean < 2500}
                onClick={() => {
                  playStampSound();
                  onTerritoryAction(selectedNode.id, 'fortify');
                }}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0] disabled:opacity-45"
              >
                {turfFortifyGate.allowed ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-[#9A6E27]" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-[#8B1E1E]" />
                )}
                <span>Fortify ($2.5k)</span>
              </button>
              <button
                type="button"
                disabled={playerFaction.treasuryClean < 2000}
                onClick={() => {
                  playStampSound();
                  onTerritoryAction(selectedNode.id, 'cool_heat');
                }}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0] disabled:opacity-45"
              >
                <Flame className="h-3.5 w-3.5 text-[#8B1E1E]" />
                <span>Bribe Cops ($2k · -8 Notor.)</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={!turfClaimGate.allowed || playerFaction.treasuryClean < 7500}
                onClick={() => {
                  playStampSound();
                  onTerritoryAction(selectedNode.id, 'claim_turf');
                }}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-4 py-2 text-xs font-semibold text-[#FAF5E8] transition-colors hover:bg-[#701616] disabled:opacity-45"
              >
                {turfClaimGate.allowed ? (
                  <Swords className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                <span>Turf War Assault ($7.5k)</span>
              </button>
              <button
                type="button"
                disabled={!turfSubvertGate.allowed || playerFaction.treasuryClean < 5000}
                onClick={() => {
                  playStampSound();
                  onSubvertTurfPlot(selectedNode.id, selectedNode.name);
                }}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0] disabled:opacity-45"
              >
                {turfSubvertGate.allowed ? (
                  <MapPin className="h-4 w-4 text-[#9A6E27]" />
                ) : (
                  <Lock className="h-4 w-4 text-[#8B1E1E]" />
                )}
                <span>Plot Defection ($5k)</span>
              </button>
            </div>
            {(!turfClaimGate.allowed || !turfSubvertGate.allowed) && (
              <p className="flex items-center gap-1.5 text-[11px] text-[#8B1E1E]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>{turfClaimGate.reason}</span>
              </p>
            )}
          </div>
        )}

        {/* Active Venue Deployments + Quick Dispatch */}
        <div className="mt-3 border-t border-[#1C1917]/12 pt-3 space-y-2">
          {nodeDeployments.length > 0 && (
            <ul className="space-y-1 text-[11px] text-[#57534E]">
              {nodeDeployments.map((dep) => {
                const op = state.characters.find((c) => c.id === dep.characterId);
                return (
                  <li key={dep.id}>
                    <span className="font-semibold text-[#8B1E1E]">
                      Active ({dep.category}):
                    </span>{' '}
                    {op?.name} @ {dep.venueName} · {dep.daysRemaining}d left
                  </li>
                );
              })}
            </ul>
          )}
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              setMobileSheetOpen(false);
              onAssignToTerritory(selectedNode.id);
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0]"
          >
            <Compass className="h-4 w-4 text-[#9A6E27]" />
            <span>
              Assign Operative to {selectedNode.name} Venues
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header + Region Segmented Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1C1917]">
            Territory &amp; Smuggling Atlas
          </h2>
          <p className="text-xs text-[#57534E]">
            Tap any brass hub pin to inspect rackets, assign Capos, or contest rival turf.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-[#1C1917]/15 bg-[#E6DAC0]/80 p-1">
            <button
              type="button"
              onClick={() => {
                playTypewriterTick();
                setOverlayMode('control');
              }}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                overlayMode === 'control'
                  ? 'bg-[#1C1917] text-[#FAF5E8]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Control &amp; Rackets
            </button>
            <button
              type="button"
              onClick={() => {
                playTypewriterTick();
                setOverlayMode('heat');
              }}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                overlayMode === 'heat'
                  ? 'bg-[#8B1E1E] text-[#FAF5E8]'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Heat &amp; Law Presence
            </button>
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl border border-[#1C1917]/15 bg-[#E6DAC0]/80 p-1">
            {REGIONS.map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => {
                  playTypewriterTick();
                  setRegionFilter(region);
                }}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  regionFilter === region
                    ? 'bg-[#1C1917] text-[#FAF5E8]'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {region}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop 2-column split: Map + District List on left, Persistent Inspector on right */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-7">
          {/* Vintage Cartographic Map Canvas */}
          <div className="relative overflow-hidden rounded-xl border border-[#1C1917]/20 bg-[#E6DAC0] shadow-sm aspect-[16/9]">
            <img
              src={WORLD_MAP_IMAGE}
              alt="Vintage archival underworld world map"
              referrerPolicy="no-referrer"
              className={`h-full w-full object-cover transition-all ${
                overlayMode === 'heat' ? 'saturate-50 contrast-110' : ''
              }`}
            />
            <div
              className={`pointer-events-none absolute inset-0 ${
                overlayMode === 'heat' ? 'bg-[#1C1917]/28' : 'bg-[#1C1917]/5'
              }`}
            />

            {/* Active Trade Route Arcs + Optional Heat Pressure Zones */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {overlayMode === 'heat' &&
                filteredNodes.map((node) => {
                  const heatInfo = evaluateTerritoryHeatOverlay(node, state);
                  const fill =
                    heatInfo.tier === 'Raid Danger'
                      ? '#8B1E1E'
                      : heatInfo.tier === 'High Heat'
                        ? '#B45309'
                        : heatInfo.tier === 'Active Patrols'
                          ? '#9A6E27'
                          : '#235E4A';
                  const radius = 4.5 + (heatInfo.score / 100) * 6.5;
                  return (
                    <g key={`heat_zone_${node.id}`}>
                      <circle
                        cx={node.xPercent}
                        cy={node.yPercent}
                        r={radius}
                        fill={fill}
                        fillOpacity={heatInfo.tooHotForHighVolume ? 0.34 : 0.22}
                        stroke={fill}
                        strokeOpacity={0.65}
                        strokeWidth="0.4"
                      />
                    </g>
                  );
                })}

              {state.routes
                .filter((r) => r.active)
                .map((route) => {
                  const o = state.territories.find((t) => t.id === route.originNodeId);
                  const t = state.territories.find((n) => n.id === route.transitNodeId);
                  const m = state.territories.find((n) => n.id === route.marketNodeId);
                  if (!o || !t || !m) return null;
                  return (
                    <g key={route.id}>
                      <line
                        x1={o.xPercent}
                        y1={o.yPercent}
                        x2={t.xPercent}
                        y2={t.yPercent}
                        stroke="#8B1E1E"
                        strokeWidth="0.65"
                        strokeDasharray="1.8 1.2"
                      />
                      <line
                        x1={t.xPercent}
                        y1={t.yPercent}
                        x2={m.xPercent}
                        y2={m.yPercent}
                        stroke="#9A6E27"
                        strokeWidth="0.65"
                        strokeDasharray="1.8 1.2"
                      />
                    </g>
                  );
                })}
            </svg>

            {/* Territory Pins (44x44px invisible hitbox centered on coordinates) */}
            {filteredNodes.map((node) => {
              const owned = node.controllerFactionId === state.playerFactionId;
              const selected = node.id === selectedNode?.id;
              const heatInfo = evaluateTerritoryHeatOverlay(node, state);
              const heatPinClass =
                heatInfo.tier === 'Raid Danger'
                  ? 'border-[#FAF5E8] bg-[#8B1E1E] text-[#FAF5E8]'
                  : heatInfo.tier === 'High Heat'
                    ? 'border-[#FAF5E8] bg-[#B45309] text-[#FAF5E8]'
                    : heatInfo.tier === 'Active Patrols'
                      ? 'border-[#1C1917] bg-[#D9A74A] text-[#1C1917]'
                      : 'border-[#FAF5E8] bg-[#235E4A] text-[#FAF5E8]';

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => handleSelectNode(node.id)}
                  aria-label={`${node.name} territory (${heatInfo.tier} ${heatInfo.score}%)`}
                  title={`${node.name} · ${heatInfo.tier} (${heatInfo.score}%)`}
                  style={{left: `${node.xPercent}%`, top: `${node.yPercent}%`}}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 flex h-[44px] w-[44px] items-center justify-center focus-visible:outline-none"
                >
                  <span
                    className={`flex items-center justify-center rounded-full border-2 font-ledger font-bold shadow-md transition-transform group-hover:scale-110 ${
                      overlayMode === 'heat'
                        ? `h-6 w-6 text-[9px] ${heatPinClass}`
                        : `h-5 w-5 text-[9px] ${
                            owned
                              ? 'border-[#FAF5E8] bg-[#8B1E1E] text-[#FAF5E8]'
                              : 'border-[#1C1917] bg-[#FAF5E8] text-[#1C1917]'
                          }`
                    } ${selected ? 'ring-3 ring-[#9A6E27]' : ''}`}
                  >
                    {overlayMode === 'heat'
                      ? heatInfo.score
                      : owned
                        ? '★'
                        : node.name.slice(0, 1)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Map Legend (Unboxed clean inline text) */}
          {overlayMode === 'heat' ? (
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
              <span className="font-semibold text-[#235E4A]">Green (&lt;32): Low Heat</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#9A6E27]">Brass (32–54): Active Patrols</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#B45309]">Amber (55–75): High Heat</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#8B1E1E]">
                Crimson (76+): Raid Danger — Too Hot for High-Volume Ops
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#57534E]">
              <span>★ Your Syndicate Turf</span>
              <span aria-hidden="true">·</span>
              <span>Letter Pins = Rival Hubs</span>
              <span aria-hidden="true">·</span>
              <span>Dashed Lines = Active Smuggling Corridors</span>
            </div>
          )}

          {/* Quick Tap List for Mobile Ergonomics */}
          <div className="divide-y divide-[#1C1917]/12 rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8]">
            {filteredNodes.map((node) => {
              const owner = state.factions.find((f) => f.id === node.controllerFactionId);
              const owned = node.controllerFactionId === state.playerFactionId;
              const active = node.id === selectedNode?.id;
              const heatInfo = evaluateTerritoryHeatOverlay(node, state);
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => handleSelectNode(node.id)}
                  className={`flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                    active ? 'bg-[#E6DAC0]/75' : 'hover:bg-[#E6DAC0]/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold text-[#1C1917] truncate">
                        {node.name}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          owned ? 'text-[#8B1E1E]' : 'text-[#57534E]'
                        }`}
                      >
                        {owned ? 'Controlled' : owner?.shortName}
                      </span>
                      {overlayMode === 'heat' && (
                        <span
                          className={`font-ledger text-[11px] font-bold ${
                            heatInfo.tier === 'Raid Danger'
                              ? 'text-[#8B1E1E]'
                              : heatInfo.tier === 'High Heat'
                                ? 'text-[#B45309]'
                                : heatInfo.tier === 'Active Patrols'
                                  ? 'text-[#9A6E27]'
                                  : 'text-[#235E4A]'
                          }`}
                        >
                          · {heatInfo.tier} ({heatInfo.score}%)
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#57534E] truncate">
                      {overlayMode === 'heat'
                        ? heatInfo.tooHotForHighVolume
                          ? `Too hot for high-volume ops · Recommended max Vol ${heatInfo.recommendedMaxVol}/5`
                          : `Safe corridor · Max Vol ${heatInfo.recommendedMaxVol}/5`
                        : node.racketType}
                    </div>
                  </div>
                  <div className="text-right font-ledger text-xs shrink-0">
                    <div className="font-semibold text-[#1C1917]">
                      {overlayMode === 'heat'
                        ? `Heat ${heatInfo.score}%`
                        : `$${node.baseYield.toLocaleString()}`}
                    </div>
                    <div className="text-[#57534E]">
                      {overlayMode === 'heat'
                        ? `Seize +${heatInfo.interceptionPenaltyPct}%`
                        : `Def ${node.defense}%`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Persistent Inspector */}
        <aside className="hidden rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-5 lg:block lg:col-span-5 lg:sticky lg:top-[68px]">
          {renderInspectorContent()}
        </aside>
      </div>

      {/* Mobile Bottom Sheet Inspector */}
      {mobileSheetOpen && selectedNode && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="w-full max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-[#1C1917]/20 bg-[#FAF5E8] p-5 pb-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#1C1917]/20" />
            {renderInspectorContent()}
          </div>
        </div>
      )}
    </div>
  );
};
