import React, {useMemo, useState} from 'react';
import {
  Award,
  Crown,
  HeartHandshake,
  History,
  Skull,
} from 'lucide-react';
import {
  buildDynastyTimelineEntries,
  getPlayerBoss,
  getPlayerFaction,
} from '../engine/simulation';
import type {
  CampaignState,
  DynastyHistoryCategory,
} from '../types/game';
import {playDiplomacyCue, playTypewriterTick} from '../utils/audio';

interface DynastyHistoryProps {
  state: CampaignState;
  onArrangeMarriage?: (targetFactionId: string) => void;
}

type TimelineFilter = 'all' | DynastyHistoryCategory;

export const DynastyHistory: React.FC<DynastyHistoryProps> = ({
  state,
  onArrangeMarriage,
}) => {
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [order, setOrder] = useState<'newest' | 'chronological'>('newest');

  const faction = getPlayerFaction(state);
  const currentBoss = getPlayerBoss(state);
  const ancestors = state.dynasty?.ancestors ?? [];
  const marriages = state.dynasty?.marriageAlliances ?? [];

  const allEntries = useMemo(() => {
    const raw = buildDynastyTimelineEntries(state);
    const filtered =
      filter === 'all' ? raw : raw.filter((entry) => entry.category === filter);
    return order === 'newest' ? filtered : [...filtered].reverse();
  }, [state, filter, order]);

  const milestoneCount = useMemo(
    () =>
      buildDynastyTimelineEntries(state).filter((e) => e.category === 'milestone')
        .length,
    [state],
  );

  // Eligible neighboring houses for brokering a marriage alliance
  const eligibleHouses = useMemo(() => {
    const wedIds = new Set(marriages.map((m) => m.factionId));
    return state.factions.filter(
      (f) =>
        f.id !== state.playerFactionId &&
        !f.annexed &&
        !wedIds.has(f.id) &&
        f.treatyStatus !== 'Vendetta' &&
        f.relationToPlayer >= 5,
    );
  }, [state.factions, state.playerFactionId, marriages]);

  const [selectedHouseId, setSelectedHouseId] = useState<string>(
    eligibleHouses[0]?.id ?? '',
  );
  const resolvedHouse =
    eligibleHouses.find((f) => f.id === selectedHouseId) ?? eligibleHouses[0];

  return (
    <div className="space-y-5">
      {/* Dynasty Ledger Header & Summary Figures */}
      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="font-ledger text-xs text-[#9A6E27]">
              {state.dynasty.name.toUpperCase()} ARCHIVE · {state.eraTitle.toUpperCase()}
            </div>
            <h3 className="mt-0.5 font-display text-xl font-bold text-[#1C1917]">
              Dynasty History &amp; Bloodline Chronicle
            </h3>
            <p className="text-xs text-[#57534E]">
              Generational ledger of fallen Bosses, dynastic marriage pacts, and house
              milestones from {state.year} onward.
            </p>
          </div>

          <div className="font-ledger text-xs text-[#57534E]">
            Reigning Chair:{' '}
            <span className="font-semibold text-[#1C1917]">
              {currentBoss?.name ?? 'Interregnum'}
            </span>{' '}
            · Gen {state.dynasty.generation}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 font-ledger">
          <div>
            <dt className="text-xs text-[#57534E]">Generations</dt>
            <dd className="mt-0.5 text-xl font-bold text-[#1C1917]">
              {state.dynasty.generation}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#57534E]">Fallen Bosses</dt>
            <dd className="mt-0.5 text-xl font-bold text-[#8B1E1E]">
              {ancestors.length}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#57534E]">Marriage Alliances</dt>
            <dd className="mt-0.5 text-xl font-bold text-[#235E4A]">
              {marriages.length}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#57534E]">Milestones Logged</dt>
            <dd className="mt-0.5 text-xl font-bold text-[#9A6E27]">
              {milestoneCount}
            </dd>
          </div>
        </dl>
      </section>

      {/* Fallen Bosses & Marriage Alliances Ledger Split */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Deceased Family Bosses */}
        <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#1C1917]/12 pb-3">
            <div className="flex items-center gap-2">
              <Skull className="h-4 w-4 text-[#8B1E1E]" />
              <h4 className="font-display text-lg font-bold text-[#1C1917]">
                Deceased Family Bosses
              </h4>
            </div>
            <span className="font-ledger text-xs text-[#57534E]">
              {ancestors.length} Recorded
            </span>
          </div>

          {ancestors.length === 0 ? (
            <div className="mt-3 space-y-2 text-xs text-[#57534E]">
              <p>
                No Boss of {state.dynasty.name} has fallen yet.{' '}
                <span className="font-semibold text-[#1C1917]">
                  {currentBoss?.name ?? faction.shortName}
                </span>{' '}
                leads Generation {state.dynasty.generation} in {state.year}.
              </p>
              <p>
                Whenever a family head falls to street ambushes, hits, or prison violence,
                their reign span, turf peak, and cause of death are permanently inscribed here.
              </p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-[#1C1917]/12">
              {ancestors.map((anc) => (
                <li key={anc.id} className="py-3 first:pt-0 last:pb-0 text-xs">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 font-ledger text-[11px]">
                    <span className="font-semibold text-[#8B1E1E]">
                      Generation {anc.generation} · {anc.yearsLabel}
                    </span>
                    <span className="text-[#57534E]">
                      Peak {anc.peakTurf} Turf · {anc.kills} Hits
                    </span>
                  </div>
                  <div className="mt-0.5 font-display text-base font-bold text-[#1C1917]">
                    {anc.name} (“{anc.alias}”)
                  </div>
                  <p className="mt-0.5 text-[#57534E]">{anc.causeOfEnd}</p>
                  {anc.spouseName && (
                    <div className="mt-1 font-ledger text-[11px] text-[#9A6E27]">
                      Consort / Union: {anc.spouseName}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Significant Marriage Alliances */}
        <section className="space-y-3 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#1C1917]/12 pb-3">
            <div className="flex items-center gap-2">
              <HeartHandshake className="h-4 w-4 text-[#235E4A]" />
              <h4 className="font-display text-lg font-bold text-[#1C1917]">
                Marriage Alliances &amp; Bloodline Unions
              </h4>
            </div>
            <span className="font-ledger text-xs text-[#57534E]">
              {marriages.length} Sealed
            </span>
          </div>

          {marriages.length === 0 ? (
            <p className="text-xs text-[#57534E]">
              No dynastic marriages or sworn unions sealed yet. Warm relations (+5 or higher)
              with a neighboring syndicate to arrange a wedding pact, or swear a Street Union
              in Crew &amp; Dossiers.
            </p>
          ) : (
            <ul className="divide-y divide-[#1C1917]/12">
              {marriages.map((m) => (
                <li key={m.id} className="py-2.5 first:pt-0 text-xs">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 font-ledger text-[11px]">
                    <span className="font-semibold text-[#235E4A]">
                      {m.kind} · Gen {m.generation}
                    </span>
                    <span className="text-[#57534E]">{m.dateLabel}</span>
                  </div>
                  <div className="mt-0.5 font-display text-sm font-bold text-[#1C1917]">
                    {m.familyMemberName} &amp; {m.spouseName}
                  </div>
                  <div className="mt-0.5 text-[#57534E]">
                    Allied House: <span className="font-medium text-[#1C1917]">{m.houseName}</span>
                    {m.dowryClean > 0
                      ? ` · $${m.dowryClean.toLocaleString()} Clean Dowry`
                      : ' · Inner-Circle Continuity'}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {onArrangeMarriage && (
            <div className="border-t border-[#1C1917]/12 pt-3">
              <div className="text-xs font-semibold text-[#1C1917]">
                Arrange Dynastic Marriage Alliance ($3,200 Clean)
              </div>
              {eligibleHouses.length === 0 ? (
                <p className="mt-1 text-[11px] text-[#57534E]">
                  No unwed neighboring houses currently hold +5 relations without Vendetta.
                </p>
              ) : (
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <select
                    value={resolvedHouse?.id ?? ''}
                    onChange={(e) => setSelectedHouseId(e.target.value)}
                    className="min-h-[42px] flex-1 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs text-[#1C1917]"
                  >
                    {eligibleHouses.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.shortName} (Rel {f.relationToPlayer > 0 ? `+${f.relationToPlayer}` : f.relationToPlayer} · {f.treatyStatus})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!resolvedHouse || faction.treasuryClean < 3200}
                    onClick={() => {
                      if (!resolvedHouse) return;
                      playDiplomacyCue('alliance');
                      onArrangeMarriage(resolvedHouse.id);
                    }}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#235E4A] px-4 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#1a4838] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    <HeartHandshake className="h-3.5 w-3.5" />
                    <span>Seal Marriage ($3.2k)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Interactive Chronological Campaign Timeline */}
      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#9A6E27]" />
            <div>
              <h4 className="font-display text-lg font-bold text-[#1C1917]">
                Campaign Dynasty Timeline
              </h4>
              <p className="text-xs text-[#57534E]">
                Every succession, bloodline union, annexation, doctrine, and empire milestone.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#1C1917]/15 bg-[#F2EAD7] p-1">
              {(
                [
                  ['all', 'All Entries'],
                  ['deceased_boss', 'Fallen Bosses'],
                  ['marriage_alliance', 'Marriages'],
                  ['milestone', 'Milestones'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    playTypewriterTick();
                    setFilter(key);
                  }}
                  className={`min-h-[36px] rounded px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    filter === key
                      ? 'bg-[#1C1917] text-[#FAF5E8]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                playTypewriterTick();
                setOrder((prev) => (prev === 'newest' ? 'chronological' : 'newest'));
              }}
              className="min-h-[38px] rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] whitespace-nowrap"
            >
              Order: {order === 'newest' ? 'Newest First' : 'Chronological'}
            </button>
          </div>
        </div>

        {allEntries.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#57534E]">
            No entries recorded for this filter yet. Advance turns, arrange marriage alliances,
            or enact family doctrines to populate the timeline.
          </p>
        ) : (
          <ol className="mt-4 space-y-0">
            {allEntries.map((entry, idx) => {
              const isLast = idx === allEntries.length - 1;
              const categoryLabel =
                entry.category === 'deceased_boss'
                  ? 'Fallen Boss'
                  : entry.category === 'marriage_alliance'
                    ? 'Marriage Alliance'
                    : 'Family Milestone';
              const categoryColor =
                entry.category === 'deceased_boss'
                  ? 'text-[#8B1E1E]'
                  : entry.category === 'marriage_alliance'
                    ? 'text-[#235E4A]'
                    : 'text-[#9A6E27]';
              const markerColor =
                entry.category === 'deceased_boss'
                  ? 'border-[#8B1E1E] bg-[#8B1E1E]'
                  : entry.category === 'marriage_alliance'
                    ? 'border-[#235E4A] bg-[#235E4A]'
                    : 'border-[#9A6E27] bg-[#FAF5E8]';

              return (
                <li
                  key={entry.id}
                  className="grid grid-cols-[92px_20px_1fr] gap-2 sm:grid-cols-[120px_24px_1fr]"
                >
                  <div className="pt-0.5 text-right font-ledger text-[11px] text-[#57534E]">
                    <div className="font-semibold text-[#1C1917]">{entry.dateLabel}</div>
                    <div>Gen {entry.generation}</div>
                  </div>

                  <div className="relative flex flex-col items-center">
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2.5 w-2.5 rotate-45 border ${markerColor} shrink-0`}
                    />
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="mt-1 w-px flex-1 bg-[#1C1917]/15"
                      />
                    )}
                  </div>

                  <div className={`${isLast ? 'pb-1' : 'pb-5'} min-w-0`}>
                    <div className="flex flex-wrap items-baseline gap-2 text-[11px]">
                      <span className={`font-ledger font-semibold ${categoryColor}`}>
                        {categoryLabel}
                      </span>
                      {entry.subtitle && (
                        <>
                          <span aria-hidden="true" className="text-[#57534E]">
                            ·
                          </span>
                          <span className="font-ledger text-[#57534E]">{entry.subtitle}</span>
                        </>
                      )}
                      {entry.statsNote && (
                        <>
                          <span aria-hidden="true" className="text-[#57534E]">
                            ·
                          </span>
                          <span className="font-ledger font-medium text-[#1C1917]">
                            {entry.statsNote}
                          </span>
                        </>
                      )}
                    </div>
                    <h5 className="mt-0.5 font-display text-base font-bold text-[#1C1917]">
                      {entry.title}
                    </h5>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#57534E]">
                      {entry.detail}
                    </p>
                    {entry.renownDelta && entry.renownDelta > 0 && (
                      <div className="mt-1 inline-flex items-center gap-1 font-ledger text-[11px] font-semibold text-[#235E4A]">
                        {entry.category === 'milestone' ? (
                          <Crown className="h-3 w-3" />
                        ) : (
                          <Award className="h-3 w-3" />
                        )}
                        <span>+{entry.renownDelta} Dynasty Renown</span>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
};
