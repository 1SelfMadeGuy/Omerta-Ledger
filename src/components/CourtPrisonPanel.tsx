import React, {useState} from 'react';
import {
  AlertTriangle,
  Briefcase,
  Gavel,
  KeyRound,
  Lock,
  Scale,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  BREAKOUT_PLANS,
  buildDefaultVisualDirective,
  evaluateBreakoutOdds,
  evaluateCourtAcquittalOdds,
} from '../data/justiceCatalog';
import {
  getPlayerFaction,
  hasDynastyPerk,
  type CourtActionType,
  type PrisonActionType,
} from '../engine/simulation';
import type {BreakoutMethod, CampaignState} from '../types/game';
import {
  playGavelSound,
  playPrisonGateSound,
  playStampSound,
  playTypewriterTick,
} from '../utils/audio';
import {CharacterMugshot} from './CharacterMugshot';
import {EventArtwork} from './EventArtwork';

interface CourtPrisonPanelProps {
  state: CampaignState;
  onCourtAction: (caseId: string, action: CourtActionType) => void;
  onPrisonAction: (
    prisonerId: string,
    action: PrisonActionType,
    breakoutMethod?: BreakoutMethod,
  ) => void;
}

export const CourtPrisonPanel: React.FC<CourtPrisonPanelProps> = ({
  state,
  onCourtAction,
  onPrisonAction,
}) => {
  const faction = getPlayerFaction(state);
  const openCases = state.courtCases ?? [];
  const prisoners = state.characters.filter(
    (c) => c.alive && (c.imprisonedDays ?? 0) > 0,
  );
  const [selectedBreakoutByPrisoner, setSelectedBreakoutByPrisoner] = useState<
    Record<string, BreakoutMethod>
  >({});

  const judgeBribeCost = hasDynastyPerk(state, 'bribed_precincts') ? 3600 : 4800;
  const paroleBribeCost = hasDynastyPerk(state, 'bribed_precincts') ? 4200 : 5500;
  const hasFallGuyPool = state.characters.some(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      c.role !== 'Boss' &&
      c.role !== 'Corrupt Official' &&
      (c.imprisonedDays ?? 0) === 0,
  );

  const featuredCase = openCases[0];
  const featuredDefendant = featuredCase
    ? state.characters.find((c) => c.id === featuredCase.defendantId)
    : prisoners[0];

  const heroSceneKey =
    openCases.length > 0 ? 'courtroom' : prisoners.length > 0 ? 'prison' : 'courtroom';
  const heroDirective =
    featuredCase?.visualDirective ??
    buildDefaultVisualDirective(
      heroSceneKey,
      state.turnCount + state.day,
      openCases.length > 0
        ? `FEDERAL DOCKET · ${openCases.length} OPEN`
        : prisoners.length > 0
          ? `CELLBLOCK ROSTER · ${prisoners.length} HELD`
          : 'CLEAR DOCKET',
      openCases.length > 0
        ? `${featuredCase.courthouse.toUpperCase()} · ${featuredCase.stage.toUpperCase()}`
        : prisoners.length > 0
          ? `${(prisoners[0].prisonFacility ?? 'FEDERAL PENITENTIARY').toUpperCase()}`
          : 'NO ACTIVE INDICTMENTS OR CONVICTIONS',
    );

  return (
    <div className="space-y-5">
      {/* Banner & Live Scene Plate */}
      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <div className="font-ledger text-xs font-semibold text-[#8B1E1E]">
              FEDERAL DOCKET, PROSECUTION &amp; PENITENTIARY OPS
            </div>
            <h3 className="mt-0.5 font-display text-xl font-bold text-[#1C1917]">
              Courthouse Defense, Sentencing &amp; Breakouts
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
              High Notoriety, botched raids, and loud hits trigger Grand Jury indictments. Retain
              trial counsel, bribe magistrates, pressure witnesses, or break convicted crew out of
              concrete walls.
            </p>
            <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-[#1C1917]/12 pt-3 font-ledger">
              <div>
                <dt className="text-[10px] text-[#57534E]">Open Indictments</dt>
                <dd className="text-base font-bold text-[#8B1E1E]">{openCases.length}/3</dd>
              </div>
              <div>
                <dt className="text-[10px] text-[#57534E]">Imprisoned Crew</dt>
                <dd className="text-base font-bold text-[#1C1917]">{prisoners.length}</dd>
              </div>
              <div>
                <dt className="text-[10px] text-[#57534E]">Clean Defense Fund</dt>
                <dd className="text-base font-bold text-[#235E4A]">
                  ${faction.treasuryClean.toLocaleString()}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-6">
            <EventArtwork
              sceneKey={heroSceneKey}
              title="Federal Courtroom and Penitentiary Desk"
              visualDirective={heroDirective}
              featuredCharacter={featuredDefendant}
            />
          </div>
        </div>
      </section>

      {/* Section 1: Active Court Indictments & Trial Docket */}
      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#1C1917]/12 pb-2.5">
          <div className="flex items-center gap-2">
            <Gavel className="h-4 w-4 text-[#8B1E1E]" />
            <h4 className="font-display text-base font-bold text-[#1C1917]">
              Active Criminal Indictments ({openCases.length})
            </h4>
          </div>
          <span className="font-ledger text-[11px] text-[#57534E]">
            Notoriety {state.notoriety}% · Heat {state.globalHeat}%
          </span>
        </div>

        {openCases.length === 0 ? (
          <p className="mt-3 text-xs text-[#57534E]">
            No family members are currently under federal or municipal indictment. Keeping Notoriety
            under 42% and bribing precincts keeps Grand Juries off your books.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {openCases.map((c) => {
              const defendant = state.characters.find((ch) => ch.id === c.defendantId);
              const {odds, factors} = evaluateCourtAcquittalOdds(state, c);
              return (
                <article
                  key={c.id}
                  className="rounded-xl border border-[#1C1917]/18 bg-[#F2EAD7]/70 p-4 space-y-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3 min-w-0">
                      {defendant && <CharacterMugshot character={defendant} size="sm" showPlacard />}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-ledger text-[11px] font-semibold text-[#8B1E1E]">
                          <span>{c.stage.toUpperCase()}</span>
                          <span>·</span>
                          <span>{c.statuteCode}</span>
                          <span>·</span>
                          <span className="text-[#9A6E27]">
                            {c.daysUntilHearing}d to Next Hearing
                          </span>
                        </div>
                        <h5 className="mt-0.5 font-display text-base font-bold text-[#1C1917]">
                          U.S. v. {c.defendantName} — {c.chargeTitle}
                        </h5>
                        <div className="mt-0.5 text-[11px] text-[#57534E]">
                          {c.courthouse} · Judge: {c.judgeName} · Prosecutor: {c.prosecutorName}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-left sm:text-right font-ledger">
                      <div
                        className={`text-lg font-bold ${
                          odds >= 60
                            ? 'text-[#235E4A]'
                            : odds >= 38
                              ? 'text-[#9A6E27]'
                              : 'text-[#8B1E1E]'
                        }`}
                      >
                        {odds}% Acquittal
                      </div>
                      <div className="text-[11px] text-[#57534E]">
                        Risk: {c.potentialSentenceDays}d Sentence
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#1C1917]/12 bg-[#FAF5E8] p-3 text-xs leading-relaxed text-[#1C1917]">
                    <p>{c.prosecutionBrief}</p>
                    <p className="mt-1.5 font-ledger text-[11px] text-[#8B1E1E]">
                      Witness Intel: {c.witnessNote}
                    </p>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3 font-ledger text-xs">
                    <div className="rounded-md border border-[#1C1917]/12 bg-[#FAF5E8] px-3 py-2">
                      <div className="text-[10px] text-[#57534E]">Evidence Strength</div>
                      <div className="font-bold text-[#8B1E1E]">{c.evidenceStrength}/100</div>
                    </div>
                    <div className="rounded-md border border-[#1C1917]/12 bg-[#FAF5E8] px-3 py-2">
                      <div className="text-[10px] text-[#57534E]">Witness Credibility</div>
                      <div className="font-bold text-[#9A6E27]">{c.witnessStrength}/100</div>
                    </div>
                    <div className="rounded-md border border-[#1C1917]/12 bg-[#FAF5E8] px-3 py-2">
                      <div className="text-[10px] text-[#57534E]">Bail Status</div>
                      <div className="font-bold text-[#1C1917]">
                        {c.bailPosted ? 'Posted (Out on Bond)' : `$${c.bailAmount.toLocaleString()} Due`}
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-1 border-t border-[#1C1917]/10 pt-2 text-[11px]">
                    {factors.map((f, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-2">
                        <span className="text-[#57534E]">{f.label}</span>
                        <span
                          className={`font-ledger font-semibold ${
                            f.positive ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
                          }`}
                        >
                          {f.impact}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="grid gap-2 pt-1 sm:grid-cols-2 lg:grid-cols-3">
                    <button
                      type="button"
                      disabled={c.bailPosted || faction.treasuryClean < c.bailAmount}
                      onClick={() => {
                        playGavelSound();
                        onCourtAction(c.id, 'post_bail');
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#FAF5E8] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                    >
                      <Scale className="h-3.5 w-3.5 text-[#235E4A]" />
                      <span>
                        {c.bailPosted
                          ? 'Bail Posted'
                          : `Post Bail ($${(c.bailAmount / 1000).toFixed(1)}k)`}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={c.defenseCounselHired || faction.treasuryClean < 1800}
                      onClick={() => {
                        playStampSound();
                        onCourtAction(c.id, 'hire_defense');
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#FAF5E8] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                    >
                      <Briefcase className="h-3.5 w-3.5 text-[#9A6E27]" />
                      <span>
                        {c.defenseCounselHired ? 'Counsel Retained' : 'Retain Counsel ($2.4k)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={c.judgeBribed || faction.treasuryClean < judgeBribeCost}
                      onClick={() => {
                        playStampSound();
                        onCourtAction(c.id, 'bribe_judge');
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#9A6E27] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#7d581d] disabled:opacity-45 whitespace-nowrap"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>
                        {c.judgeBribed
                          ? 'Judge Compromised'
                          : `Bribe Judge ($${(judgeBribeCost / 1000).toFixed(1)}k)`}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={c.witnessesSilenced || faction.treasuryClean < 1200}
                      onClick={() => {
                        playStampSound();
                        onCourtAction(c.id, 'intimidate_witnesses');
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#8B1E1E] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45 whitespace-nowrap"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>
                        {c.witnessesSilenced ? 'Witnesses Silenced' : 'Silence Witnesses ($1.2k)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!hasFallGuyPool || c.defendantRole === 'Associate'}
                      onClick={() => {
                        playGavelSound();
                        onCourtAction(c.id, 'pin_fall_guy');
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#8B1E1E]/40 bg-[#FAF5E8] px-3 py-2 text-xs font-semibold text-[#8B1E1E] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Pin on Fall Guy</span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        !c.judgeBribed && !c.witnessesSilenced && !c.defenseCounselHired
                      }
                      onClick={() => {
                        playGavelSound();
                        onCourtAction(c.id, 'push_mistrial');
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#1C1917] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#332E2B] disabled:opacity-45 whitespace-nowrap"
                    >
                      <Gavel className="h-3.5 w-3.5" />
                      <span>Push Mistrial Motion</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Penitentiary Block, Appeals & Prison Breakouts */}
      <section className="rounded-xl border border-[#8B1E1E]/30 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#1C1917]/12 pb-2.5">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#8B1E1E]" />
            <h4 className="font-display text-base font-bold text-[#1C1917]">
              Penitentiary Sentences &amp; Prison Breakouts ({prisoners.length})
            </h4>
          </div>
          <span className="font-ledger text-[11px] text-[#57534E]">
            Incarcerated members risk flipping if Loyalty &lt; 0
          </span>
        </div>

        {prisoners.length === 0 ? (
          <p className="mt-3 text-xs text-[#57534E]">
            All syndicate members are currently free on the street. Convicted operatives or Bosses
            appear here with sentence countdowns, appeal retainers, parole bribes, and 4 breakout
            extraction plans.
          </p>
        ) : (
          <div className="mt-4 space-y-5">
            {prisoners.map((p) => {
              const selectedMethod: BreakoutMethod =
                selectedBreakoutByPrisoner[p.id] ?? 'guard_bribe';
              const activePlan =
                BREAKOUT_PLANS.find((pl) => pl.method === selectedMethod) ?? BREAKOUT_PLANS[0];
              const {odds: breakoutOdds, factors: breakoutFactors} = evaluateBreakoutOdds(
                state,
                p,
                selectedMethod,
              );
              const snitchingRisk =
                p.factionId === state.playerFactionId &&
                p.role !== 'Boss' &&
                p.opinionOfPlayer < -5 &&
                p.madeStatus !== 'Sworn Partner' &&
                !hasDynastyPerk(state, 'iron_omerta');

              return (
                <article
                  key={p.id}
                  className="rounded-xl border border-[#1C1917]/20 bg-[#F2EAD7]/75 p-4 space-y-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                      <CharacterMugshot character={p} size="md" showPlacard />
                      <div>
                        <div className="font-ledger text-[11px] font-semibold text-[#8B1E1E]">
                          {(p.prisonFacility ?? 'FEDERAL PENITENTIARY').toUpperCase()} ·{' '}
                          {p.role.toUpperCase()}
                        </div>
                        <h5 className="mt-0.5 font-display text-lg font-bold text-[#1C1917]">
                          {p.name} (“{p.alias}”)
                        </h5>
                        <p className="text-xs text-[#57534E]">
                          Sentence Charge: {p.convictionCharge ?? 'Racketeering Conspiracy'}
                        </p>
                      </div>
                    </div>

                    <div className="text-left sm:text-right font-ledger shrink-0">
                      <div className="text-lg font-bold text-[#1C1917]">
                        {p.imprisonedDays} Days Left
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          snitchingRisk ? 'text-[#8B1E1E]' : 'text-[#235E4A]'
                        }`}
                      >
                        {snitchingRisk
                          ? `Alert: Snitching Risk (Opinion ${p.opinionOfPlayer})`
                          : `Cellblock Morale Stable (${p.opinionOfPlayer >= 0 ? `+${p.opinionOfPlayer}` : p.opinionOfPlayer})`}
                      </div>
                    </div>
                  </div>

                  {snitchingRisk && (
                    <div className="flex items-center gap-2 rounded-lg border border-[#8B1E1E]/35 bg-[#FAF5E8] px-3 py-2 text-xs text-[#8B1E1E]">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        Disgruntled inmate may cooperate with federal investigators. Smuggle comforts
                        immediately or break him out.
                      </span>
                    </div>
                  )}

                  {/* Legal & Commissary Actions */}
                  <div className="grid gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={faction.treasuryClean < 950}
                      onClick={() => {
                        playStampSound();
                        onPrisonAction(p.id, 'smuggle_comforts');
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#235E4A]/40 bg-[#FAF5E8] px-3 py-2 text-xs font-semibold text-[#235E4A] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Smuggle Comforts ($950)</span>
                    </button>

                    <button
                      type="button"
                      disabled={faction.treasuryClean < 2200}
                      onClick={() => {
                        playGavelSound();
                        onPrisonAction(p.id, 'file_appeal');
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#FAF5E8] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                    >
                      <Scale className="h-3.5 w-3.5 text-[#9A6E27]" />
                      <span>File Sentence Appeal ($2.2k)</span>
                    </button>

                    <button
                      type="button"
                      disabled={faction.treasuryClean < paroleBribeCost}
                      onClick={() => {
                        playPrisonGateSound();
                        onPrisonAction(p.id, 'bribe_parole');
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#9A6E27] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#7d581d] disabled:opacity-45 whitespace-nowrap"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>Bribe Parole (${(paroleBribeCost / 1000).toFixed(1)}k)</span>
                    </button>
                  </div>

                  {/* 4-Method Prison Breakout Planner */}
                  <div className="rounded-xl border border-[#8B1E1E]/25 bg-[#FAF5E8] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C1917]/10 pb-2">
                      <div className="font-display text-sm font-bold text-[#1C1917]">
                        Stage Prison Breakout Operation
                      </div>
                      <span className="font-ledger text-xs font-bold text-[#8B1E1E]">
                        {breakoutOdds}% Extraction Odds
                      </span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {BREAKOUT_PLANS.map((plan) => {
                        const active = plan.method === selectedMethod;
                        return (
                          <button
                            key={plan.method}
                            type="button"
                            onClick={() => {
                              playTypewriterTick();
                              setSelectedBreakoutByPrisoner((prev) => ({
                                ...prev,
                                [p.id]: plan.method,
                              }));
                            }}
                            className={`rounded-lg border p-2.5 text-left transition-colors ${
                              active
                                ? 'border-[#8B1E1E] bg-[#E6DAC0]/80'
                                : 'border-[#1C1917]/15 bg-[#F2EAD7]/60 hover:bg-[#E6DAC0]/45'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-2 font-ledger text-[10px] font-bold text-[#9A6E27]">
                              <span>+{plan.notorietyGain} NOTORIETY</span>
                              <span className="text-[#1C1917]">
                                ${plan.costClean.toLocaleString()}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs font-semibold text-[#1C1917]">
                              {plan.label}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#57534E] leading-snug">
                              {plan.summary}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <ul className="space-y-1 border-t border-[#1C1917]/10 pt-2 text-[11px]">
                      {breakoutFactors.map((bf, idx) => (
                        <li key={idx} className="flex items-center justify-between gap-2">
                          <span className="text-[#57534E]">{bf.label}</span>
                          <span
                            className={`font-ledger font-semibold ${
                              bf.positive ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
                            }`}
                          >
                            {bf.impact}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      disabled={faction.treasuryClean < activePlan.costClean}
                      onClick={() => {
                        playPrisonGateSound();
                        onPrisonAction(p.id, 'plan_breakout', selectedMethod);
                      }}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-4 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45"
                    >
                      <Lock className="h-4 w-4" />
                      <span>
                        Execute Breakout: {activePlan.label} ($
                        {activePlan.costClean.toLocaleString()})
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
