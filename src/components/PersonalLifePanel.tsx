import React from 'react';
import {
  Activity,
  AlertTriangle,
  Banknote,
  Heart,
  HeartPulse,
  ShieldAlert,
  Stethoscope,
  UserMinus,
  Users,
} from 'lucide-react';
import {getProtagonistCharacter} from '../engine/simulation';
import type {CampaignState, PersonalActionType} from '../types/game';
import {playCoinChime, playTypewriterTick} from '../utils/audio';

interface PersonalLifePanelProps {
  state: CampaignState;
  onPersonalAction: (contactId: string, action: PersonalActionType) => void;
}

export const PersonalLifePanel: React.FC<PersonalLifePanelProps> = ({
  state,
  onPersonalAction,
}) => {
  const protagonist = getProtagonistCharacter(state);
  const contacts = state.personalContacts ?? [];
  const history = state.personalHistory ?? [];
  const faction =
    state.factions.find((f) => f.id === state.playerFactionId) ?? state.factions[0];

  const handleAction = (contactId: string, action: PersonalActionType) => {
    if (action === 'send_allowance' || action === 'private_medical') {
      playCoinChime();
    } else {
      playTypewriterTick();
    }
    onPersonalAction(contactId, action);
  };

  return (
    <div className="space-y-4">
      {/* Protagonist Rated-M Personal Condition Ledger */}
      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#1C1917]/12 pb-3">
          <div>
            <div className="font-ledger text-[10px] font-semibold uppercase tracking-wide text-[#8B1E1E]">
              Non-Syndicate Private Ledger
            </div>
            <h3 className="font-display text-lg font-bold text-[#1C1917]">
              Personal Life, Household & Civilian Ties
            </h3>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Relatives, spouses, childhood precinct contacts, private debts, and off-ledger loyalties outside syndicate command.
            </p>
          </div>
          {protagonist && (
            <div className="text-right font-ledger text-xs tabular-nums text-[#1C1917]">
              <div className="font-semibold">
                {protagonist.name} · {protagonist.woundSeverity ?? 'Healthy'}
              </div>
              <div className="text-[11px] text-[#57534E]">
                Composure {protagonist.composure ?? 78}% · Fatigue {protagonist.fatigue ?? 10}% · Stress{' '}
                {protagonist.viceStress ?? 14}%
              </div>
            </div>
          )}
        </div>

        {protagonist && (protagonist.activeTraumas?.length ?? 0) > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#8B1E1E]/30 bg-[#F3EAD3] px-3 py-2 text-xs text-[#8B1E1E]">
            <Activity className="h-4 w-4 shrink-0" />
            <span>
              <strong>Active Physical & Psychological Toll:</strong>{' '}
              {protagonist.activeTraumas?.join(' · ')}
            </span>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Non-Syndicate Contacts */}
        <div className="space-y-3 lg:col-span-7">
          {contacts.length === 0 ? (
            <div className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-5 text-sm text-[#57534E]">
              No tracked civilian ties in this ledger.
            </div>
          ) : (
            contacts.map((c) => {
              const isDeceased = c.health === 'Deceased';
              const needsDoctor = c.health === 'Ailing' || c.health === 'Hospitalized';
              const medCost = c.health === 'Hospitalized' ? 1200 : 700;
              const allowanceCost = Math.max(
                300,
                Math.min(800, c.financialNeedClean || 350),
              );

              return (
                <article
                  key={c.id}
                  className={`rounded-xl border p-4 ${
                    isDeceased
                      ? 'border-[#1C1917]/15 bg-[#EFE6CF]/40 opacity-75'
                      : 'border-[#1C1917]/20 bg-[#FAF5E8]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#1C1917]/10 pb-2.5">
                    <div>
                      <div className="font-ledger text-[10px] font-semibold uppercase tracking-wide text-[#9A6E27]">
                        {c.relation} · {c.profession} · Age {c.age}
                      </div>
                      <h4 className="font-display text-base font-bold text-[#1C1917]">
                        {c.name}
                      </h4>
                    </div>

                    <div className="text-right font-ledger text-xs tabular-nums">
                      <div
                        className={`font-bold ${
                          isDeceased
                            ? 'text-[#57534E]'
                            : c.opinion >= 35
                              ? 'text-[#2D5A27]'
                              : c.opinion < 0
                                ? 'text-[#8B1E1E]'
                                : 'text-[#1C1917]'
                        }`}
                      >
                        Trust {c.opinion >= 0 ? `+${c.opinion}` : c.opinion} · Bond{' '}
                        {c.closeness}%
                      </div>
                      <div
                        className={`text-[11px] ${
                          needsDoctor
                            ? 'font-semibold text-[#8B1E1E]'
                            : 'text-[#57534E]'
                        }`}
                      >
                        Health: {c.health}
                        {c.financialNeedClean > 0
                          ? ` · Debt $${c.financialNeedClean.toLocaleString()}`
                          : ''}
                      </div>
                    </div>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[#292524]">
                    {c.statusNote}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-ledger text-[11px] text-[#57534E]">
                    <span>
                      {c.knowsCriminalLife
                        ? 'Knows your underworld life'
                        : 'Believes your civilian cover'}
                    </span>
                    {c.canGrantAlibi && <span>· Can grant alibi</span>}
                    {c.canLeakToLaw && c.opinion < 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#8B1E1E]">
                        <AlertTriangle className="h-3 w-3" />
                        Precinct leak risk if estranged
                      </span>
                    )}
                    {c.compromisedBySyndicate && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#8B1E1E]">
                        <ShieldAlert className="h-3 w-3" />
                        Watched by street lookouts
                      </span>
                    )}
                  </div>

                  {!isDeceased && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={faction.treasuryClean < allowanceCost}
                        onClick={() => handleAction(c.id, 'send_allowance')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1C1917]/20 bg-[#F3EAD3] px-2.5 py-1.5 font-ledger text-[11px] font-semibold text-[#1C1917] transition hover:border-[#1C1917] disabled:opacity-45"
                      >
                        <Banknote className="h-3.5 w-3.5 text-[#9A6E27]" />
                        Support (${allowanceCost})
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAction(c.id, 'visit_confide')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1C1917]/20 bg-[#F3EAD3] px-2.5 py-1.5 font-ledger text-[11px] font-semibold text-[#1C1917] transition hover:border-[#1C1917]"
                      >
                        <Heart className="h-3.5 w-3.5 text-[#8B1E1E]" />
                        Visit & Unwind
                      </button>

                      {needsDoctor && (
                        <button
                          type="button"
                          disabled={faction.treasuryClean < medCost}
                          onClick={() => handleAction(c.id, 'private_medical')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#8B1E1E]/40 bg-[#8B1E1E] px-2.5 py-1.5 font-ledger text-[11px] font-semibold text-[#FAF5E8] transition hover:bg-[#731616] disabled:opacity-45"
                        >
                          <Stethoscope className="h-3.5 w-3.5" />
                          Private Surgeon (${medCost})
                        </button>
                      )}

                      {(c.canGrantAlibi || c.canLeakToLaw) && (
                        <button
                          type="button"
                          disabled={c.opinion < 20}
                          onClick={() => handleAction(c.id, 'ask_alibi')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#1C1917]/20 bg-[#EFE6CF] px-2.5 py-1.5 font-ledger text-[11px] font-semibold text-[#1C1917] transition hover:border-[#1C1917] disabled:opacity-45"
                        >
                          <HeartPulse className="h-3.5 w-3.5 text-[#2D5A27]" />
                          Ask Alibi (-Heat)
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleAction(c.id, 'distance_protect')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1C1917]/15 bg-[#FAF5E8] px-2.5 py-1.5 font-ledger text-[11px] text-[#57534E] transition hover:border-[#1C1917] hover:text-[#1C1917]"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Keep Distance
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAction(c.id, 'cut_off')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#8B1E1E]/25 bg-[#FAF5E8] px-2.5 py-1.5 font-ledger text-[11px] text-[#8B1E1E] transition hover:bg-[#8B1E1E]/10"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        Sever
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Right: Personal Life Chronicle */}
        <aside className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 lg:col-span-5">
          <div className="border-b border-[#1C1917]/12 pb-2">
            <div className="font-ledger text-[10px] font-semibold uppercase tracking-wide text-[#57534E]">
              Private Chronology
            </div>
            <h4 className="font-display text-base font-bold text-[#1C1917]">
              Household Events, Losses & Favors
            </h4>
          </div>

          <div className="mt-3 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
            {history.length === 0 ? (
              <p className="text-xs text-[#57534E]">No private milestones recorded yet.</p>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  className="border-b border-[#1C1917]/10 pb-2.5 text-xs last:border-b-0"
                >
                  <div className="flex items-center justify-between gap-2 font-ledger text-[10px] uppercase text-[#9A6E27]">
                    <span>
                      {item.kind} {item.contactName ? `· ${item.contactName}` : ''}
                    </span>
                    <span className="text-[#57534E]">{item.dateLabel}</span>
                  </div>
                  <div className="mt-0.5 font-semibold text-[#1C1917]">
                    {item.title}
                  </div>
                  <p className="mt-0.5 leading-snug text-[#57534E]">{item.detail}</p>
                  <div className="mt-1 font-ledger text-[10px] font-semibold text-[#8B1E1E]">
                    {item.impactSummary}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
