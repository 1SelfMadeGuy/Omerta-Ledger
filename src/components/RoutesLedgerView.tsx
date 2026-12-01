import React, {useState} from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Route,
  Shield,
  TrendingUp,
} from 'lucide-react';
import {evaluateCapabilityAccess, getEffectiveArchetype} from '../engine/progression';
import {
  computeLaunderingCapacity,
  computeRouteEconomicsDetailed,
  computeSyndicateLedgerSummary,
  getEraCommodityProfile,
  getPlayerFaction,
} from '../engine/simulation';
import type {CampaignState, CommodityType} from '../types/game';
import {playButtonSound, playCoinChime, playStampSound, playTypewriterTick} from '../utils/audio';
import {BlackMarketPanel} from './BlackMarketPanel';

interface RoutesLedgerViewProps {
  state: CampaignState;
  onCreateRoute: (payload: {
    name: string;
    commodity: CommodityType;
    originNodeId: string;
    transitNodeId: string;
    marketNodeId: string;
    bribeShieldLevel: number;
  }) => void;
  onToggleRoute: (routeId: string) => void;
  onUpgradeRouteBribe: (routeId: string) => void;
  onUpgradeRouteVolume: (routeId: string) => void;
  onEmergencySpotWash: () => void;
  onExecuteBlackMarketBarter: (payload: {
    targetFactionId: string;
    requestedLotId: string;
    recipientCharacterId?: string;
    offeredGoodCounts: Record<string, number>;
    offeredGearIds: {characterId: string; itemId: string}[];
    offeredDirtyCash: number;
    offeredCleanCash: number;
  }) => void;
  onLiquidateBlackMarketLot: (payload: {
    targetFactionId: string;
    lotId: string;
  }) => void;
}

const COMMODITIES: CommodityType[] = [
  'Bootleg Spirits',
  'Heroin & Opium',
  'Cocaine',
  'Illicit Firearms',
  'Offshore Assets',
];

export const RoutesLedgerView: React.FC<RoutesLedgerViewProps> = ({
  state,
  onCreateRoute,
  onToggleRoute,
  onUpgradeRouteBribe,
  onUpgradeRouteVolume,
  onEmergencySpotWash,
  onExecuteBlackMarketBarter,
  onLiquidateBlackMarketLot,
}) => {
  const [subTab, setSubTab] = useState<'routes' | 'black_market'>('routes');
  const faction = getPlayerFaction(state);
  const ownedNodes = state.territories.filter(
    (t) => t.controllerFactionId === state.playerFactionId,
  );
  const allNodes = state.territories;

  const [routeName, setRouteName] = useState('');
  const [commodity, setCommodity] = useState<CommodityType>(
    state.eraId === '1920s'
      ? 'Bootleg Spirits'
      : state.eraId === '1970s'
        ? 'Heroin & Opium'
        : 'Cocaine',
  );
  const [originId, setOriginId] = useState(allNodes[0]?.id ?? '');
  const [transitId, setTransitId] = useState(allNodes[1]?.id ?? allNodes[0]?.id ?? '');
  const [marketId, setMarketId] = useState(ownedNodes[0]?.id ?? allNodes[0]?.id ?? '');
  const [bribeTier, setBribeTier] = useState(1);

  const launderCap = computeLaunderingCapacity(state);
  const ledger = computeSyndicateLedgerSummary(state, launderCap);
  const setupCost = 3000 + bribeTier * 1200;
  const routeCreateGate = evaluateCapabilityAccess(state, 'route_create');
  const routeUpgradeGate = evaluateCapabilityAccess(state, 'route_upgrade');
  const archetype = getEffectiveArchetype(state);
  const vaultQty = Object.values(state.blackMarketVault ?? {}).reduce(
    (sum, qty) => sum + qty,
    0,
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeCreateGate.allowed || faction.treasuryClean < setupCost) return;
    playCoinChime();
    onCreateRoute({
      name: routeName,
      commodity,
      originNodeId: originId,
      transitNodeId: transitId,
      marketNodeId: marketId,
      bribeShieldLevel: bribeTier,
    });
    setRouteName('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1C1917]">
            Illicit Trade Routes, Laundering &amp; Black Market
          </h2>
          <p className="text-xs text-[#57534E]">
            Balance contraband wholesale margins, front laundering capacity, and inter-syndicate
            black market bartering.
          </p>
        </div>

        <div className="inline-flex w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] p-1 sm:w-auto">
          <button
            type="button"
            onClick={() => {
              playButtonSound('tab');
              setSubTab('routes');
            }}
            className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:flex-initial ${
              subTab === 'routes'
                ? 'bg-[#1C1917] text-[#FAF5E8]'
                : 'text-[#1C1917] hover:bg-[#E6DAC0]'
            }`}
          >
            <Route className="h-3.5 w-3.5 shrink-0" />
            <span>Corridors &amp; Ledger</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playButtonSound('tab');
              setSubTab('black_market');
            }}
            className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:flex-initial ${
              subTab === 'black_market'
                ? 'bg-[#8B1E1E] text-[#FAF5E8]'
                : 'text-[#1C1917] hover:bg-[#E6DAC0]'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
            <span>
              Black Market{vaultQty > 0 ? ` (${vaultQty})` : ''}
            </span>
          </button>
        </div>
      </div>

      {subTab === 'black_market' ? (
        <BlackMarketPanel
          state={state}
          onExecuteBarter={onExecuteBlackMarketBarter}
          onLiquidateLot={onLiquidateBlackMarketLot}
        />
      ) : (
        <>
      {/* Top Financial & Laundering Summary */}
      <section className="space-y-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <div className="text-xs text-[#57534E]">Clean Capital</div>
            <div className="mt-1 font-ledger text-xl font-bold text-[#235E4A]">
              ${faction.treasuryClean.toLocaleString()}
            </div>
            <div
              className={`font-ledger text-[11px] font-semibold ${
                ledger.projectedNetCleanMonthly >= 0 ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
              }`}
            >
              {ledger.projectedNetCleanMonthly >= 0 ? '+' : '-'}$
              {Math.abs(ledger.projectedNetCleanMonthly).toLocaleString()}/mo net
            </div>
          </div>
          <div>
            <div className="text-xs text-[#57534E]">Unwashed Street Cash</div>
            <div className="mt-1 font-ledger text-xl font-bold text-[#1C1917]">
              ${faction.treasuryDirty.toLocaleString()}
            </div>
            <div className="font-ledger text-[11px] text-[#57534E]">
              {ledger.projectedNetDirtyMonthly >= 0 ? '+' : '-'}$
              {Math.abs(ledger.projectedNetDirtyMonthly).toLocaleString()}/mo hoard delta
            </div>
          </div>
          <div>
            <div className="text-xs text-[#57534E]">Laundering Cap &amp; Fee</div>
            <div className="mt-1 font-ledger text-xl font-bold text-[#9A6E27]">
              ${launderCap.toLocaleString()}/mo
            </div>
            <div className="font-ledger text-[11px] text-[#57534E]">
              Spread Fee: {ledger.launderFeeRatePct}% ({state.eraId} fronts)
            </div>
          </div>
          <div className="flex flex-col justify-between">
            <div className="text-xs text-[#57534E]">Emergency Liquidity</div>
            <button
              type="button"
              disabled={faction.treasuryDirty < 500}
              onClick={() => {
                playCoinChime();
                onEmergencySpotWash();
              }}
              className="mt-1.5 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#9A6E27]" />
              <span>Spot Wash $6k (-28% Cut)</span>
            </button>
          </div>
        </div>

        {/* Monthly Operating P&L Statement */}
        <div className="grid gap-2 border-t border-[#1C1917]/12 pt-3 font-ledger text-[11px] sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <span className="text-[#57534E]">Racket Net:</span>{' '}
            <span className="font-semibold text-[#1C1917]">
              +${ledger.monthlyRacketNetDirty.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-[#57534E]">Capo Skim Loss:</span>{' '}
            <span
              className={`font-semibold ${
                ledger.monthlySkimLossDirty > 0 ? 'text-[#8B1E1E]' : 'text-[#235E4A]'
              }`}
            >
              -${ledger.monthlySkimLossDirty.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-[#57534E]">Corridors Net:</span>{' '}
            <span className="font-semibold text-[#1C1917]">
              +${ledger.monthlyRouteNetDirty.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-[#57534E]">Rival Tolls Paid:</span>{' '}
            <span className="font-semibold text-[#8B1E1E]">
              -${ledger.monthlyRouteTollsPaid.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-[#57534E]">Crew Payroll:</span>{' '}
            <span className="font-semibold text-[#8B1E1E]">
              -${ledger.monthlyCrewPayroll.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-[#57534E]">Fronts + Bribes:</span>{' '}
            <span className="font-semibold text-[#8B1E1E]">
              $
              {(
                ledger.monthlyFrontRevenueClean -
                ledger.monthlyFrontAndGarrisonUpkeep -
                ledger.monthlyRouteBribeUpkeep
              ).toLocaleString()}
            </span>
          </div>
        </div>

        {(ledger.irsAuditRisk || ledger.arrearsRisk || ledger.monthlySkimLossDirty > 0) && (
          <div className="flex flex-wrap gap-3 border-t border-[#8B1E1E]/20 pt-2.5 text-xs text-[#8B1E1E]">
            {ledger.irsAuditRisk && (
              <div className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Treasury Scrutiny: Unwashed street cash ({ledger.dirtyHoardRatio}x cap) draws
                  weekly Notoriety. Expand Fronts or Spot Wash.
                </span>
              </div>
            )}
            {ledger.arrearsRisk && (
              <div className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Payroll Arrears Risk: Clean cash deficit threatens crew loyalty and official
                  protection.
                </span>
              </div>
            )}
            {ledger.monthlySkimLossDirty > 0 && (
              <div className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Disloyal Capos are skimming ${ledger.monthlySkimLossDirty.toLocaleString()}/mo in
                  the Family Ledger.
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Commodity Price Ticker with Era Demand */}
      <section className="rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#9A6E27]" />
            <h3 className="font-display text-base font-semibold text-[#1C1917]">
              {state.eraId} Black Market Wholesale Index
            </h3>
          </div>
          <span className="font-ledger text-[11px] text-[#57534E]">
            Vendettas surge Firearms · Heat squeezes Contraband
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {COMMODITIES.map((item) => {
            const prof = getEraCommodityProfile(state.eraId, item);
            return (
              <div key={item} className="border-t border-[#1C1917]/10 pt-2">
                <div className="text-xs font-semibold text-[#1C1917] truncate">{item}</div>
                <div className="font-ledger text-sm font-bold text-[#1C1917]">
                  ${state.commodityPrices[item].toLocaleString()}
                </div>
                <div className="font-ledger text-[10px] text-[#9A6E27]">
                  {prof.demandLabel} · COGS {Math.round(prof.wholesaleRatio * 100)}%
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Active Supply Corridors */}
        <section className="space-y-3 lg:col-span-7">
          <h3 className="font-display text-lg font-semibold text-[#1C1917]">
            Active Smuggling Corridors ({state.routes.length})
          </h3>
          {state.routes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#1C1917]/20 bg-[#FAF5E8]/60 p-6 text-center text-sm text-[#57534E]">
              No active smuggling lines. Configure a 3-leg corridor to move illicit cargo.
            </div>
          ) : (
            <div className="space-y-3">
              {state.routes.map((route) => {
                const econ = computeRouteEconomicsDetailed(route, state);
                const o = state.territories.find((t) => t.id === route.originNodeId)?.name;
                const t = state.territories.find((n) => n.id === route.transitNodeId)?.name;
                const m = state.territories.find((n) => n.id === route.marketNodeId)?.name;
                const scaleCost = 2400 + route.volume * 900;

                return (
                  <div
                    key={route.id}
                    className="rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-ledger text-xs text-[#9A6E27]">
                          {route.commodity} ({econ.demandLabel}) · Vol {route.volume}/5 ·{' '}
                          {route.active ? 'Running' : 'Paused'}
                          {econ.monopolyBonusPct > 0
                            ? ` · +${econ.monopolyBonusPct}% Monopoly`
                            : ''}
                        </div>
                        <h4 className="font-display text-base font-bold text-[#1C1917] truncate">
                          {route.name}
                        </h4>
                        <p className="mt-1 text-xs text-[#57534E]">
                          {o} → {t} → {m}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playTypewriterTick();
                          onToggleRoute(route.id);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] shrink-0"
                      >
                        {route.active ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5 text-[#235E4A]" />
                            <span>Resume</span>
                          </>
                        )}
                      </button>
                    </div>

                    <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-[#1C1917]/10 pt-3 font-ledger text-xs sm:grid-cols-5">
                      <div>
                        <dt className="text-[#57534E]">Street Gross</dt>
                        <dd className="font-semibold text-[#1C1917]">
                          ${econ.grossRetail.toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#57534E]">Wholesale COGS</dt>
                        <dd className="font-semibold text-[#57534E]">
                          -${econ.wholesaleCost.toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#57534E]">Net Dirty</dt>
                        <dd className="font-semibold text-[#235E4A]">
                          +${econ.netDirty.toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#57534E]">Bribe Upkeep</dt>
                        <dd className="font-semibold text-[#8B1E1E]">
                          -${econ.bribeCost.toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#57534E]">Seizure Risk</dt>
                        <dd
                          className={`font-semibold ${
                            econ.effectiveRisk >= 30 ? 'text-[#8B1E1E]' : 'text-[#235E4A]'
                          }`}
                        >
                          {econ.effectiveRisk}%
                        </dd>
                      </div>
                    </dl>

                    {econ.tollsByFaction.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#1C1917]/8 pt-2 font-ledger text-[11px]">
                        {econ.tollsByFaction.map((tl, idx) => (
                          <span
                            key={`${tl.factionId}_${tl.leg}_${idx}`}
                            className={
                              tl.status === 'Blockade'
                                ? 'font-bold text-[#8B1E1E]'
                                : tl.status === 'Pact Cut'
                                  ? 'text-[#235E4A]'
                                  : 'text-[#57534E]'
                            }
                          >
                            {tl.status === 'Blockade'
                              ? `BLOCKADE (${tl.leg}): ${tl.factionShortName}`
                              : `${tl.leg} ${tl.status}: ${tl.factionShortName} -$${tl.amount.toLocaleString()}`}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {route.bribeShieldLevel < 3 && (
                        <button
                          type="button"
                          disabled={!routeUpgradeGate.allowed || faction.treasuryClean < 2200}
                          onClick={() => {
                            playStampSound();
                            onUpgradeRouteBribe(route.id);
                          }}
                          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45"
                        >
                          {routeUpgradeGate.allowed ? (
                            <Shield className="h-3.5 w-3.5 text-[#9A6E27]" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-[#8B1E1E]" />
                          )}
                          <span>
                            Bribe Shield T{route.bribeShieldLevel}→{route.bribeShieldLevel + 1} ($2.2k)
                          </span>
                        </button>
                      )}
                      {route.volume < 5 && (
                        <button
                          type="button"
                          disabled={!routeUpgradeGate.allowed || faction.treasuryClean < scaleCost}
                          onClick={() => {
                            playCoinChime();
                            onUpgradeRouteVolume(route.id);
                          }}
                          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#235E4A]/40 bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#235E4A] hover:bg-[#E6DAC0] disabled:opacity-45"
                        >
                          {routeUpgradeGate.allowed ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-[#8B1E1E]" />
                          )}
                          <span>
                            Scale Fleet Vol {route.volume}→{route.volume + 1} ($
                            {(scaleCost / 1000).toFixed(1)}k)
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* New Supply Route Configurator */}
        <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-5">
          <h3 className="font-display text-lg font-semibold text-[#1C1917]">
            Establish New Supply Corridor
          </h3>
          {!routeCreateGate.allowed && (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#8B1E1E]/35 bg-[#8B1E1E]/8 p-3 text-xs text-[#8B1E1E]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {routeCreateGate.reason}
                {archetype === 'cartel'
                  ? ' (Cartel Plazas unlock corridors early at Rank 3).'
                  : ''}
              </span>
            </div>
          )}
          <form onSubmit={handleCreate} className="mt-3 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#1C1917]">
                Corridor Codename
              </label>
              <input
                type="text"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                placeholder="e.g. Biscayne Night Run"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-sm text-[#1C1917]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1917]">Commodity</label>
              <select
                value={commodity}
                onChange={(e) => setCommodity(e.target.value as CommodityType)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-sm text-[#1C1917]"
              >
                {COMMODITIES.map((c) => {
                  const prof = getEraCommodityProfile(state.eraId, c);
                  return (
                    <option key={c} value={c}>
                      {c} (${state.commodityPrices[c].toLocaleString()}/u · {prof.demandLabel})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
              <div>
                <label className="block text-xs font-semibold text-[#1C1917]">1. Origin</label>
                <select
                  value={originId}
                  onChange={(e) => setOriginId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-sm text-[#1C1917]"
                >
                  {allNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                      {n.controllerFactionId === state.playerFactionId ? ' (Owned)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C1917]">
                  2. Transit Hub
                </label>
                <select
                  value={transitId}
                  onChange={(e) => setTransitId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-sm text-[#1C1917]"
                >
                  {allNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                      {n.controllerFactionId === state.playerFactionId ? ' (Owned)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C1917]">
                  3. Distribution Market
                </label>
                <select
                  value={marketId}
                  onChange={(e) => setMarketId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-sm text-[#1C1917]"
                >
                  {allNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                      {n.controllerFactionId === state.playerFactionId ? ' (Owned)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C1917]">
                Customs Bribe Shield: Tier {bribeTier}
              </label>
              <input
                type="range"
                min={0}
                max={3}
                value={bribeTier}
                onChange={(e) => setBribeTier(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#8B1E1E]"
              />
            </div>

            <button
              type="submit"
              disabled={!routeCreateGate.allowed || faction.treasuryClean < setupCost}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-4 py-2 text-sm font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45"
            >
              {routeCreateGate.allowed ? (
                <Plus className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>
                {routeCreateGate.allowed
                  ? `Open Corridor ($${setupCost.toLocaleString()} Clean)`
                  : routeCreateGate.reason}
              </span>
            </button>
          </form>
        </section>
      </div>
        </>
      )}
    </div>
  );
};
