import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Coins,
  Package,
  Scale,
  TrendingUp,
} from 'lucide-react';
import {
  BLACK_MARKET_CATALOG,
  getSyndicateBlackMarketQuotes,
} from '../data/blackMarketCatalog';
import {getPlayerFaction} from '../engine/simulation';
import type {CampaignState} from '../types/game';
import {playCoinChime, playDiplomacyCue, playTypewriterTick} from '../utils/audio';

interface BlackMarketPanelProps {
  state: CampaignState;
  onExecuteBarter: (payload: {
    targetFactionId: string;
    requestedLotId: string;
    recipientCharacterId?: string;
    offeredGoodCounts: Record<string, number>;
    offeredGearIds: {characterId: string; itemId: string}[];
    offeredDirtyCash: number;
    offeredCleanCash: number;
  }) => void;
  onLiquidateLot: (payload: {targetFactionId: string; lotId: string}) => void;
}

export const BlackMarketPanel: React.FC<BlackMarketPanelProps> = ({
  state,
  onExecuteBarter,
  onLiquidateLot,
}) => {
  const player = getPlayerFaction(state);
  const partners = useMemo(
    () =>
      state.factions.filter(
        (f) => f.id !== state.playerFactionId && !f.annexed,
      ),
    [state.factions, state.playerFactionId],
  );
  const [targetFactionId, setTargetFactionId] = useState<string>(
    partners.find((f) => f.treatyStatus !== 'Vendetta')?.id ??
      partners[0]?.id ??
      '',
  );

  const selectedFaction =
    partners.find((f) => f.id === targetFactionId) ?? partners[0];

  const quotes = useMemo(
    () =>
      selectedFaction
        ? getSyndicateBlackMarketQuotes(state, selectedFaction)
        : [],
    [state, selectedFaction],
  );

  const [requestedLotId, setRequestedLotId] = useState<string>(
    quotes[0]?.lot.id ?? '',
  );
  const activeQuote =
    quotes.find((q) => q.lot.id === requestedLotId) ?? quotes[0];

  const crewMembers = useMemo(
    () =>
      state.characters.filter(
        (c) =>
          c.factionId === state.playerFactionId &&
          c.alive &&
          (c.imprisonedDays ?? 0) === 0,
      ),
    [state.characters, state.playerFactionId],
  );
  const [recipientId, setRecipientId] = useState<string>(
    crewMembers[0]?.id ?? '',
  );

  const [offeredGoodCounts, setOfferedGoodCounts] = useState<
    Record<string, number>
  >({});
  const [offeredGearKeys, setOfferedGearKeys] = useState<string[]>([]);
  const [offeredDirtyCash, setOfferedDirtyCash] = useState<number>(0);
  const [offeredCleanCash, setOfferedCleanCash] = useState<number>(0);

  const vault = state.blackMarketVault ?? {};
  const heldGoods = useMemo(
    () =>
      Object.entries(vault)
        .filter(([, qty]) => qty > 0)
        .map(([lotId, qty]) => ({
          lot: BLACK_MARKET_CATALOG.find((l) => l.id === lotId),
          qty,
        }))
        .filter((e): e is {lot: NonNullable<typeof e.lot>; qty: number} =>
          Boolean(e.lot),
        ),
    [vault],
  );

  const tradableGear = useMemo(() => {
    const rows: {
      key: string;
      characterId: string;
      characterName: string;
      itemId: string;
      itemName: string;
      barterCredit: number;
    }[] = [];
    for (const c of crewMembers) {
      for (const it of c.inventory) {
        rows.push({
          key: `${c.id}::${it.id}`,
          characterId: c.id,
          characterName: c.name,
          itemId: it.id,
          itemName: it.name,
          barterCredit: Math.round(it.costClean * 0.8),
        });
      }
    }
    return rows;
  }, [crewMembers]);

  const offeredGearIds = useMemo(
    () =>
      offeredGearKeys
        .map((k) => tradableGear.find((g) => g.key === k))
        .filter((g): g is NonNullable<typeof g> => Boolean(g))
        .map((g) => ({characterId: g.characterId, itemId: g.itemId})),
    [offeredGearKeys, tradableGear],
  );

  const offerSummary = useMemo(() => {
    let total =
      Math.max(0, offeredCleanCash) + Math.round(Math.max(0, offeredDirtyCash) * 0.72);
    for (const [lotId, qty] of Object.entries(offeredGoodCounts)) {
      if (qty <= 0 || lotId === activeQuote?.lot.id) continue;
      const q = quotes.find((entry) => entry.lot.id === lotId);
      const lotDef = BLACK_MARKET_CATALOG.find((l) => l.id === lotId);
      const unitWorth = q ? q.sellValue : Math.round((lotDef?.baseValue ?? 1200) * 0.85);
      total += unitWorth * qty;
    }
    for (const k of offeredGearKeys) {
      const g = tradableGear.find((entry) => entry.key === k);
      if (g) total += g.barterCredit;
    }
    const targetVal = activeQuote?.effectiveUnitCost ?? 1;
    const parityPct = Math.round((total / Math.max(1, targetVal)) * 100);
    return {total, parityPct};
  }, [
    offeredCleanCash,
    offeredDirtyCash,
    offeredGoodCounts,
    offeredGearKeys,
    activeQuote,
    quotes,
    tradableGear,
  ]);

  const canExecute =
    !!selectedFaction &&
    !!activeQuote &&
    !activeQuote.embargoed &&
    offeredCleanCash <= player.treasuryClean &&
    offeredDirtyCash <= player.treasuryDirty &&
    offerSummary.total >= activeQuote.effectiveUnitCost;

  const handleAutoBalanceClean = () => {
    if (!activeQuote) return;
    playTypewriterTick();
    const assetValueOnly = offerSummary.total - offeredCleanCash;
    const shortfall = Math.max(0, activeQuote.effectiveUnitCost - assetValueOnly);
    setOfferedCleanCash(Math.min(player.treasuryClean, shortfall));
  };

  const handleSubmitBarter = () => {
    if (!canExecute || !selectedFaction || !activeQuote) return;
    playDiplomacyCue('trade_pact');
    onExecuteBarter({
      targetFactionId: selectedFaction.id,
      requestedLotId: activeQuote.lot.id,
      recipientCharacterId: recipientId,
      offeredGoodCounts,
      offeredGearIds,
      offeredDirtyCash,
      offeredCleanCash,
    });
    setOfferedGoodCounts({});
    setOfferedGearKeys([]);
    setOfferedDirtyCash(0);
    setOfferedCleanCash(0);
  };

  if (!selectedFaction) {
    return (
      <div className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-6 text-center text-xs text-[#57534E]">
        No independent rival syndicates remain active for black-market bartering.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Counterpart & Diplomatic Exchange Rate Bar */}
      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="font-ledger text-xs text-[#9A6E27]">
              INTER-SYNDICATE EXCHANGE · {state.eraId.toUpperCase()} MARKET VOLATILITY
            </div>
            <h3 className="font-display text-xl font-bold text-[#1C1917]">
              Underworld Black Market &amp; Barter Desk
            </h3>
            <p className="text-xs text-[#57534E]">
              Swap scarce contraband parcels, stolen specialty hardware, and cash with rival
              houses. Diplomatic pacts slash exchange surcharges; Vendettas impose embargoes.
            </p>
          </div>

          <div className="sm:w-80">
            <label
              htmlFor="bm-faction-select"
              className="block text-[11px] font-semibold text-[#1C1917]"
            >
              Counterpart Syndicate Vault
            </label>
            <select
              id="bm-faction-select"
              value={selectedFaction.id}
              onChange={(e) => {
                playTypewriterTick();
                setTargetFactionId(e.target.value);
                setOfferedGoodCounts({});
              }}
              className="mt-1 min-h-[42px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-semibold text-[#1C1917]"
            >
              {partners.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.shortName} · Rel {f.relationToPlayer > 0 ? `+${f.relationToPlayer}` : f.relationToPlayer} · {f.treatyStatus}
                  {f.tradePact ? ' + Trade Pact' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 grid gap-3 font-ledger text-xs sm:grid-cols-4">
          <div>
            <div className="text-[#57534E]">Treaty &amp; Relations</div>
            <div className="font-bold text-[#1C1917]">
              {selectedFaction.treatyStatus} (
              {selectedFaction.relationToPlayer > 0
                ? `+${selectedFaction.relationToPlayer}`
                : selectedFaction.relationToPlayer}
              )
            </div>
          </div>
          <div>
            <div className="text-[#57534E]">Diplomatic Barter Modifier</div>
            <div
              className={`font-bold ${
                (activeQuote?.diplomaticAdjPct ?? 0) <= 0
                  ? 'text-[#235E4A]'
                  : 'text-[#8B1E1E]'
              }`}
            >
              {(activeQuote?.diplomaticAdjPct ?? 0) > 0
                ? `+${activeQuote?.diplomaticAdjPct}% Markup`
                : `${activeQuote?.diplomaticAdjPct ?? 0}% Discount`}
            </div>
          </div>
          <div>
            <div className="text-[#57534E]">Civic Stability / Global Heat</div>
            <div className="font-bold text-[#9A6E27]">
              {state.economicStability}% Stability · {state.globalHeat}% Heat
            </div>
          </div>
          <div>
            <div className="text-[#57534E]">Your Rare Goods Held</div>
            <div className="font-bold text-[#1C1917]">
              {heldGoods.reduce((s, g) => s + g.qty, 0)} Lot(s) in Vault
            </div>
          </div>
        </div>

        {activeQuote?.embargoed && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#8B1E1E]/35 bg-[#8B1E1E]/8 px-3 py-2 text-xs font-medium text-[#8B1E1E]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Embargoed during Vendetta: {selectedFaction.shortName} refuses black-market
              bartering until a Truce or Peace Agreement is signed in the World tab.
            </span>
          </div>
        )}
      </section>

      {/* Main 2-Column Barter Workbench */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left: Syndicate Black Market Offerings */}
        <section className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-lg font-bold text-[#1C1917]">
              {selectedFaction.shortName} Rare Goods &amp; Specialty Lots
            </h4>
            <span className="font-ledger text-[11px] text-[#57534E]">
              Tap lot to target barter
            </span>
          </div>

          <div className="space-y-2.5">
            {quotes.map((q) => {
              const selected = q.lot.id === activeQuote?.lot.id;
              return (
                <button
                  key={q.lot.id}
                  type="button"
                  onClick={() => {
                    playTypewriterTick();
                    setRequestedLotId(q.lot.id);
                  }}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-[#8B1E1E] bg-[#F2EAD7]'
                      : 'border-[#1C1917]/15 bg-[#FAF5E8] hover:bg-[#F2EAD7]/60'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="font-ledger text-[11px] font-semibold text-[#9A6E27]">
                      {q.lot.kind === 'specialty_gear' ? 'Specialty Gear' : 'Rare Contraband'} ·{' '}
                      {q.lot.rarityLabel} · {q.lot.linkedCommodity}
                    </div>
                    <div className="font-ledger text-xs font-bold text-[#1C1917]">
                      Barter Ask: ${q.effectiveUnitCost.toLocaleString()}
                    </div>
                  </div>
                  <div className="mt-0.5 font-display text-base font-bold text-[#1C1917]">
                    {q.lot.name}
                  </div>
                  <p className="mt-1 text-xs text-[#57534E]">{q.lot.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 font-ledger text-[11px]">
                    <span
                      className={
                        q.volatilityPct >= 10
                          ? 'font-semibold text-[#8B1E1E]'
                          : q.volatilityPct <= -8
                            ? 'font-semibold text-[#235E4A]'
                            : 'text-[#57534E]'
                      }
                    >
                      <TrendingUp className="mr-1 inline h-3 w-3" />
                      {q.volatilityLabel} ({q.volatilityPct >= 0 ? `+${q.volatilityPct}` : q.volatilityPct}%)
                    </span>
                    <span className="text-[#57534E]">
                      Heat +{q.lot.heatImpact}% · Notor +{q.lot.notorietyImpact}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Barter Offer Composer + Vault Liquidation */}
        <section className="space-y-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-5 lg:sticky lg:top-[68px]">
          <div className="border-b border-[#1C1917]/12 pb-3">
            <div className="flex items-center gap-1.5 font-ledger text-xs font-semibold text-[#8B1E1E]">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>BARTER LEDGER PROPOSAL</span>
            </div>
            <h4 className="mt-0.5 font-display text-lg font-bold text-[#1C1917]">
              Acquire: {activeQuote?.lot.name ?? 'Select a Lot'}
            </h4>
            {activeQuote && (
              <div className="mt-1 font-ledger text-xs text-[#57534E]">
                Target Barter Value:{' '}
                <span className="font-bold text-[#1C1917]">
                  ${activeQuote.effectiveUnitCost.toLocaleString()}
                </span>
              </div>
            )}
          </div>

          {activeQuote?.lot.kind === 'specialty_gear' && (
            <div>
              <label
                htmlFor="bm-recipient"
                className="block text-xs font-semibold text-[#1C1917]"
              >
                Deliver Specialty Gear To Operative
              </label>
              <select
                id="bm-recipient"
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-2.5 text-xs text-[#1C1917]"
              >
                {crewMembers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Offer Rare Contraband from Your Vault */}
          {heldGoods.filter((g) => g.lot.id !== activeQuote?.lot.id).length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#1C1917]">
                Include Held Rare Contraband Lots
              </div>
              {heldGoods
                .filter((g) => g.lot.id !== activeQuote?.lot.id)
                .map((g) => {
                  const offered = offeredGoodCounts[g.lot.id] ?? 0;
                  const unitWorth =
                    quotes.find((q) => q.lot.id === g.lot.id)?.sellValue ??
                    Math.round(g.lot.baseValue * 0.85);
                  return (
                    <div
                      key={g.lot.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#1C1917]/12 bg-[#F2EAD7]/70 px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#1C1917] truncate">
                          {g.lot.name} ({g.qty} held)
                        </div>
                        <div className="font-ledger text-[10px] text-[#235E4A]">
                          +${unitWorth.toLocaleString()} barter credit each
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setOfferedGoodCounts((p) => ({
                              ...p,
                              [g.lot.id]: Math.max(0, offered - 1),
                            }))
                          }
                          className="min-h-[32px] min-w-[32px] rounded border border-[#1C1917]/20 bg-[#FAF5E8] font-ledger text-xs font-bold"
                        >
                          -
                        </button>
                        <span className="w-5 text-center font-ledger font-bold">
                          {offered}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setOfferedGoodCounts((p) => ({
                              ...p,
                              [g.lot.id]: Math.min(g.qty, offered + 1),
                            }))
                          }
                          className="min-h-[32px] min-w-[32px] rounded border border-[#1C1917]/20 bg-[#FAF5E8] font-ledger text-xs font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {/* Offer Crew Inventory Gear */}
          {tradableGear.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#1C1917]">
                Trade Crew Gear (80% Appraisal)
              </div>
              <div className="mt-1.5 max-h-36 space-y-1 overflow-y-auto pr-1">
                {tradableGear.map((g) => {
                  const checked = offeredGearKeys.includes(g.key);
                  return (
                    <label
                      key={g.key}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                        checked
                          ? 'border-[#8B1E1E] bg-[#F2EAD7]'
                          : 'border-[#1C1917]/12 bg-[#FAF5E8]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            playTypewriterTick();
                            setOfferedGearKeys((prev) =>
                              checked
                                ? prev.filter((k) => k !== g.key)
                                : [...prev, g.key],
                            );
                          }}
                          className="accent-[#8B1E1E]"
                        />
                        <span className="truncate text-[#1C1917]">
                          {g.itemName} ({g.characterName})
                        </span>
                      </span>
                      <span className="font-ledger text-[11px] font-semibold text-[#235E4A] shrink-0">
                        +${g.barterCredit.toLocaleString()}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Dirty & Clean Cash Balance Sliders */}
          <div className="space-y-2.5 border-t border-[#1C1917]/12 pt-3">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1C1917]">
                  Dirty Street Cash (72% Value)
                </span>
                <span className="font-ledger font-bold text-[#9A6E27]">
                  ${offeredDirtyCash.toLocaleString()} (Worth $
                  {Math.round(offeredDirtyCash * 0.72).toLocaleString()})
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.min(10000, player.treasuryDirty)}
                step={250}
                value={offeredDirtyCash}
                onChange={(e) => setOfferedDirtyCash(Number(e.target.value))}
                className="mt-1 w-full accent-[#9A6E27]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1C1917]">
                  Clean Settlement Cash (100%)
                </span>
                <span className="font-ledger font-bold text-[#235E4A]">
                  ${offeredCleanCash.toLocaleString()}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.min(10000, player.treasuryClean)}
                step={100}
                value={offeredCleanCash}
                onChange={(e) => setOfferedCleanCash(Number(e.target.value))}
                className="mt-1 w-full accent-[#235E4A]"
              />
            </div>
          </div>

          {/* Parity Gauge & Execute Buttons */}
          <div className="space-y-2.5 border-t border-[#1C1917]/12 pt-3">
            <div className="flex items-baseline justify-between font-ledger text-xs">
              <span className="text-[#57534E]">
                Offer Total: ${offerSummary.total.toLocaleString()}
              </span>
              <span
                className={`font-bold ${
                  offerSummary.parityPct >= 100
                    ? 'text-[#235E4A]'
                    : 'text-[#8B1E1E]'
                }`}
              >
                <Scale className="mr-1 inline h-3.5 w-3.5" />
                {offerSummary.parityPct}% Parity
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={!activeQuote || activeQuote.embargoed}
                onClick={handleAutoBalanceClean}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
              >
                <Coins className="h-3.5 w-3.5 text-[#9A6E27]" />
                <span>Match Parity</span>
              </button>
              <button
                type="button"
                disabled={!canExecute}
                onClick={handleSubmitBarter}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#8B1E1E] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45 whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Confirm Barter</span>
              </button>
            </div>
          </div>

          {/* Held Rare Contraband Liquidation */}
          {heldGoods.length > 0 && (
            <div className="space-y-2 border-t border-[#1C1917]/12 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
                <Package className="h-3.5 w-3.5 text-[#9A6E27]" />
                <span>Sell Vault Contraband to {selectedFaction.shortName}</span>
              </div>
              <div className="space-y-1.5">
                {heldGoods.map((g) => {
                  const quote = quotes.find((q) => q.lot.id === g.lot.id);
                  const payout = quote?.sellValue ?? Math.round(g.lot.baseValue * 0.85);
                  return (
                    <div
                      key={g.lot.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#1C1917]/12 bg-[#F2EAD7]/60 px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#1C1917] truncate">
                          {g.lot.name} (×{g.qty})
                        </div>
                        <div className="font-ledger text-[10px] text-[#57534E]">
                          Bid: +${payout.toLocaleString()} Clean Cash
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={selectedFaction.treatyStatus === 'Vendetta'}
                        onClick={() => {
                          playCoinChime();
                          onLiquidateLot({
                            targetFactionId: selectedFaction.id,
                            lotId: g.lot.id,
                          });
                        }}
                        className="min-h-[36px] rounded-lg bg-[#235E4A] px-2.5 py-1 text-[11px] font-semibold text-[#FAF5E8] hover:bg-[#1a4838] disabled:opacity-45 whitespace-nowrap shrink-0"
                      >
                        Sell +${(payout / 1000).toFixed(1)}k
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
