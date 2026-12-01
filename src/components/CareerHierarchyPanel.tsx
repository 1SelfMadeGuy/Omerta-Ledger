import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coins,
  Crown,
  FileSignature,
  Gavel,
  HandCoins,
  KeyRound,
  Lock,
  ShieldCheck,
  Swords,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  getArchetypeHierarchy,
  getCareerRankLabel,
  getGroupingNames,
} from '../data/historicalHierarchies';
import {
  getEffectiveArchetype,
  getNextRankRequirements,
  getPlayerCareer,
  getProtagonistCharacter,
  getSponsorCharacter,
} from '../engine/progression';
import {getPlayerFaction} from '../engine/simulation';
import type {CampaignState} from '../types/game';
import {playCoinChime, playPromotionCue, playStampSound} from '../utils/audio';

interface CareerHierarchyPanelProps {
  state: CampaignState;
  onPaySponsorTribute: () => void;
  onRequestRankAdvance: () => void;
  onConveneCouncil: (kind: 'made_induction' | 'crew_charter' | 'family_command') => void;
  onLobbyVoter: (characterId: string, method: 'bribe' | 'hook' | 'yubitsume') => void;
  onFinalizeCouncilVote: () => void;
  onDismissCouncilVote: () => void;
  onResolveSanction?: (sanctionId: string, method: 'pay_fine' | 'penance' | 'defy') => void;
}

export const CareerHierarchyPanel: React.FC<CareerHierarchyPanelProps> = ({
  state,
  onPaySponsorTribute,
  onRequestRankAdvance,
  onConveneCouncil,
  onLobbyVoter,
  onFinalizeCouncilVote,
  onDismissCouncilVote,
  onResolveSanction,
}) => {
  const career = getPlayerCareer(state);
  const archetype = getEffectiveArchetype(state);
  const hierarchy = getArchetypeHierarchy(archetype);
  const grouping = getGroupingNames(archetype);
  const protagonist = getProtagonistCharacter(state);
  const sponsor = getSponsorCharacter(state);
  const faction = getPlayerFaction(state);
  const affiliatedFaction = career.affiliatedFactionId
    ? state.factions.find((f) => f.id === career.affiliatedFactionId)
    : null;
  const nextStep = getNextRankRequirements(state);
  const activeVote = career.activeInductionVote;
  const currentRankTitle = getCareerRankLabel(archetype, career.rankTier);

  const totalBallotWeight = activeVote
    ? Math.max(1, activeVote.yesVotes + activeVote.noVotes)
    : 1;
  const yesPct = activeVote
    ? Math.round((activeVote.yesVotes / totalBallotWeight) * 100)
    : 0;

  return (
    <section className="space-y-4 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
      {/* Header: Current Rank, Historical Tradition & Patron Standing */}
      <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="font-ledger text-xs font-semibold text-[#8B1E1E]">
            {career.affiliatedFactionId || career.rankTier >= 6
              ? `${grouping.traditionName.toUpperCase()} · ${grouping.familyTerm.toUpperCase()}`
              : 'UNAFFILIATED STREET OUTSIDER · NO SYNDICATE TIES'}
          </div>
          <h3 className="mt-0.5 font-display text-lg font-bold text-[#1C1917]">
            {protagonist?.name ?? faction.shortName} — Tier {career.rankTier}: {currentRankTitle}
          </h3>
          <p className="mt-0.5 text-xs text-[#57534E]">
            {career.crewName
              ? `Attached to ${career.crewName} (${affiliatedFaction?.shortName ?? faction.shortName})`
              : career.rankTier === 0
                ? 'Operating alone at the bottom rung with zero crew or territory protection.'
                : `${grouping.familyTerm}: ${faction.name}`}
            {protagonist?.madeStatus === 'Unmade' ? ' · Unmade' : ' · Made Standing'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 font-ledger text-xs shrink-0">
          <div>
            <div className="text-[10px] text-[#57534E]">Jobs / Wins</div>
            <div className="font-bold text-[#1C1917]">
              {career.achievements.jobsCompleted + career.achievements.streetWins}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#57534E]">Heists / Favors</div>
            <div className="font-bold text-[#1C1917]">
              {career.achievements.heistsCleared} / {career.achievements.favorsBrokered}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[#57534E]">Tribute Paid</div>
            <div className="font-bold text-[#235E4A]">
              ${(career.achievements.tributePaidClean / 1000).toFixed(1)}k
            </div>
          </div>
        </div>
      </div>

      {/* Tradition Signature Note */}
      {(career.affiliatedFactionId || career.rankTier >= 6) && (
        <div className="rounded-lg border border-[#1C1917]/12 bg-[#F2EAD7]/60 px-3 py-2 text-xs text-[#57534E]">
          <span className="font-semibold text-[#1C1917]">{grouping.signatureRuleTitle}:</span>{' '}
          {grouping.signatureRuleSummary}
        </div>
      )}

      {/* Sponsor / Rank 0 Entry Guidance */}
      {career.rankTier === 0 ? (
        <div className="rounded-xl border border-[#9A6E27]/40 bg-[#F2EAD7]/80 p-3.5 text-xs space-y-2">
          <div className="flex items-center gap-1.5 font-semibold text-[#1C1917]">
            <Users className="h-4 w-4 text-[#9A6E27] shrink-0" />
            <span>Path from the Bottom: Earn an Associate Offer</span>
          </div>
          <p className="text-[#57534E] leading-relaxed">
            You have no crew and no syndicate protection. Build opinion (+28) with a{' '}
            <span className="font-semibold text-[#1C1917]">Made Capo or Boss</span> via{' '}
            <span className="font-semibold text-[#1C1917]">World → Parley</span> (run errands or
            pass clean envelopes), win a{' '}
            <span className="font-semibold text-[#1C1917]">Local NPC broker</span> vouch, or earn{' '}
            <span className="font-semibold text-[#1C1917]">+18 Syndicate Relations</span> alongside a
            street job/fight to receive an Associate offer.
          </p>
        </div>
      ) : (
        sponsor &&
        career.rankTier < 6 && (
          <div className="flex flex-col gap-3 rounded-xl border border-[#1C1917]/15 bg-[#F2EAD7]/75 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs">
              <div className="flex items-center gap-1.5 font-ledger text-[11px] font-semibold text-[#9A6E27]">
                <UserCheck className="h-3.5 w-3.5 shrink-0" />
                <span>PATRON SPONSOR · {affiliatedFaction?.shortName ?? faction.shortName}</span>
              </div>
              <div className="mt-0.5 font-display text-sm font-bold text-[#1C1917]">
                {sponsor.name} (Opinion{' '}
                {sponsor.opinionOfPlayer >= 0
                  ? `+${sponsor.opinionOfPlayer}`
                  : sponsor.opinionOfPlayer}
                )
              </div>
              <p className="text-[11px] text-[#57534E]">
                Keep your sponsor satisfied to secure Made sponsorship and crew charter votes.
              </p>
            </div>
            <button
              type="button"
              disabled={faction.treasuryClean < 600}
              onClick={() => {
                playCoinChime();
                onPaySponsorTribute();
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#235E4A] px-3.5 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#1a4838] disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <HandCoins className="h-3.5 w-3.5 shrink-0" />
              <span>Pass Sponsor Envelope ($600)</span>
            </button>
          </div>
        )
      )}

      {/* Active Hierarchy Writs & Unresolved Sitdown Sanctions */}
      {((state.activeWrits ?? []).length > 0 ||
        (state.hierarchySanctions ?? []).some((s) => !s.resolved)) && (
        <div className="space-y-3">
          {(state.activeWrits ?? []).length > 0 && (
            <div className="rounded-xl border border-[#235E4A]/35 bg-[#F2EAD7]/70 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 font-ledger text-xs font-semibold text-[#235E4A]">
                <FileSignature className="h-4 w-4 shrink-0" />
                <span>ACTIVE PATRON WRITS ({(state.activeWrits ?? []).length})</span>
              </div>
              <div className="divide-y divide-[#1C1917]/10">
                {(state.activeWrits ?? []).map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#1C1917]">{w.actionLabel}</span>
                      <span className="text-[#57534E]">
                        {' '}
                        · Signed by {w.issuerRoleLabel} {w.issuerName} ({w.cutPct}% tribute cut)
                      </span>
                    </div>
                    <span className="font-ledger text-[11px] font-semibold text-[#235E4A] tabular-nums">
                      {w.expiresInDays}d remaining
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(state.hierarchySanctions ?? [])
            .filter((s) => !s.resolved)
            .map((sanction) => (
              <div
                key={sanction.id}
                className="rounded-xl border border-[#8B1E1E]/45 bg-[#F2EAD7] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 font-ledger text-xs font-bold text-[#8B1E1E]">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        {sanction.severity.toUpperCase()} · ISSUED BY {sanction.issuerName.toUpperCase()}
                      </span>
                    </div>
                    <h4 className="mt-0.5 font-display text-sm font-bold text-[#1C1917]">
                      {sanction.title}
                    </h4>
                  </div>
                  <span className="font-ledger text-xs font-bold text-[#8B1E1E] tabular-nums">
                    Fine: ${sanction.fineClean.toLocaleString()}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#57534E]">{sanction.detail}</p>
                {onResolveSanction && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={faction.treasuryClean < sanction.fineClean}
                      onClick={() => {
                        playCoinChime();
                        onResolveSanction(sanction.id, 'pay_fine');
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#235E4A] px-3 py-1.5 text-xs font-semibold text-[#FAF5E8] hover:bg-[#1a4838] disabled:opacity-45 whitespace-nowrap"
                    >
                      <Coins className="h-3.5 w-3.5 shrink-0" />
                      <span>Pay Sitdown Fine (${sanction.fineClean.toLocaleString()})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playStampSound();
                        onResolveSanction(sanction.id, 'penance');
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#1C1917]/25 bg-[#FAF5E8] px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] whitespace-nowrap"
                    >
                      <span>Endure Public Penance</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playStampSound();
                        onResolveSanction(sanction.id, 'defy');
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#8B1E1E] px-3 py-1.5 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] whitespace-nowrap"
                    >
                      <Swords className="h-3.5 w-3.5 shrink-0" />
                      <span>Defy &amp; Fight Sitdown</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
        </div>
      )}

      {/* Live Factional Council Vote Desk */}
      {activeVote && (
        <div className="space-y-3 rounded-xl border border-[#8B1E1E]/40 bg-[#F2EAD7] p-4">
          <div className="flex flex-col gap-2 border-b border-[#1C1917]/12 pb-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-1.5 font-ledger text-xs font-bold text-[#8B1E1E]">
                <Gavel className="h-4 w-4 shrink-0" />
                <span>
                  {activeVote.councilName.toUpperCase()} IN SESSION · QUORUM{' '}
                  {activeVote.requiredMajorityPct}%
                </span>
              </div>
              <h4 className="mt-0.5 font-display text-base font-bold text-[#1C1917]">
                {activeVote.ritualTitle}
              </h4>
              <p className="text-xs text-[#57534E]">{activeVote.summary}</p>
            </div>
            <div className="font-ledger text-right shrink-0">
              <div
                className={`text-sm font-bold ${
                  yesPct >= activeVote.requiredMajorityPct
                    ? 'text-[#235E4A]'
                    : 'text-[#8B1E1E]'
                }`}
              >
                {yesPct}% For ({activeVote.yesVotes}–{activeVote.noVotes})
              </div>
              <div className="text-[11px] text-[#57534E]">
                Needed: {activeVote.requiredMajorityPct}%
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#1C1917]/10 rounded-lg border border-[#1C1917]/12 bg-[#FAF5E8]">
            {activeVote.voters.map((voter) => {
              const voterChar = state.characters.find((c) => c.id === voter.characterId);
              const canBribe =
                activeVote.passed === null &&
                voter.vote === 'Against' &&
                faction.treasuryClean >= 900;
              const canHook =
                activeVote.passed === null &&
                voter.vote === 'Against' &&
                !!voterChar?.playerHasHook;
              const canYubitsume =
                activeVote.passed === null &&
                voter.vote === 'Against' &&
                archetype === 'yakuza';

              return (
                <div
                  key={voter.characterId}
                  className="flex flex-col gap-2 px-3 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-[#1C1917]">
                        {voter.name}
                      </span>
                      <span className="font-ledger text-[11px] text-[#9A6E27]">
                        {voter.roleLabel} (Wt {voter.weight})
                      </span>
                      <span
                        className={`font-ledger text-[11px] font-bold ${
                          voter.vote === 'For' ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
                        }`}
                      >
                        [{voter.vote.toUpperCase()}]
                      </span>
                    </div>
                    <div className="text-[11px] text-[#57534E]">{voter.reason}</div>
                  </div>

                  {voter.vote === 'Against' && activeVote.passed === null && (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!canBribe}
                        onClick={() => {
                          playCoinChime();
                          onLobbyVoter(voter.characterId, 'bribe');
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#9A6E27] bg-[#F2EAD7] px-2.5 text-[11px] font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                      >
                        <Coins className="h-3 w-3 text-[#9A6E27]" />
                        <span>Gift ($900)</span>
                      </button>
                      {voterChar?.playerHasHook && (
                        <button
                          type="button"
                          disabled={!canHook}
                          onClick={() => {
                            playStampSound();
                            onLobbyVoter(voter.characterId, 'hook');
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#8B1E1E] bg-[#F2EAD7] px-2.5 text-[11px] font-semibold text-[#8B1E1E] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                        >
                          <KeyRound className="h-3 w-3" />
                          <span>Call Hook</span>
                        </button>
                      )}
                      {archetype === 'yakuza' && (
                        <button
                          type="button"
                          disabled={!canYubitsume}
                          onClick={() => {
                            playStampSound();
                            onLobbyVoter(voter.characterId, 'yubitsume');
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[#8B1E1E] px-2.5 text-[11px] font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45 whitespace-nowrap"
                        >
                          <span>Yubitsume</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {activeVote.passed === null ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    playStampSound();
                    onDismissCouncilVote();
                  }}
                  className="min-h-[44px] rounded-lg border border-[#1C1917]/25 bg-[#FAF5E8] px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] whitespace-nowrap"
                >
                  Adjourn Without Vote
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPromotionCue();
                    onFinalizeCouncilVote();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#8B1E1E] px-4 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] whitespace-nowrap"
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Seal {activeVote.councilName} Ballot ({yesPct}%)</span>
                </button>
              </>
            ) : (
              <div className="flex w-full items-center justify-between gap-3">
                <span
                  className={`font-ledger text-xs font-bold ${
                    activeVote.passed ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
                  }`}
                >
                  {activeVote.passed
                    ? 'BALLOT RATIFIED — RANK BESTOWED'
                    : 'PETITION REJECTED — STRENGTHEN SUPPORT & RETRY'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playStampSound();
                    onDismissCouncilVote();
                  }}
                  className="min-h-[40px] rounded-lg bg-[#1C1917] px-3.5 py-1.5 text-xs font-semibold text-[#FAF5E8] whitespace-nowrap"
                >
                  Close Docket
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Next Rank Checklist & Action */}
      {nextStep && !activeVote && (
        <div className="rounded-xl border border-[#1C1917]/15 bg-[#F2EAD7]/65 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#1C1917]">
              Next Step · Tier {nextStep.targetRankTier}: {nextStep.targetRankTitle}
            </div>
            {nextStep.councilKind && (
              <span className="font-ledger text-[11px] font-semibold text-[#8B1E1E]">
                Requires {hierarchy.councilName} Vote ({hierarchy.councilQuorumPct}%)
              </span>
            )}
          </div>

          <ul className="space-y-1 text-xs">
            {nextStep.requirements.map((req, idx) => (
              <li key={idx} className="flex items-center gap-2">
                {req.met ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#235E4A]" />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#8B1E1E]" />
                )}
                <span className={req.met ? 'text-[#235E4A] font-medium' : 'text-[#57534E]'}>
                  {req.label}
                </span>
              </li>
            ))}
          </ul>

          {nextStep.canAdvanceDirect && (
            <button
              type="button"
              onClick={() => {
                playPromotionCue();
                onRequestRankAdvance();
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#235E4A] px-4 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#1a4838] whitespace-nowrap"
            >
              <Award className="h-4 w-4 shrink-0" />
              <span>{nextStep.actionLabel}</span>
            </button>
          )}

          {nextStep.councilKind && (
            <button
              type="button"
              disabled={!nextStep.canConveneCouncil}
              onClick={() => {
                if (!nextStep.councilKind) return;
                playStampSound();
                onConveneCouncil(nextStep.councilKind);
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-4 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45 whitespace-nowrap"
            >
              {nextStep.canConveneCouncil ? (
                <Gavel className="h-4 w-4 shrink-0" />
              ) : (
                <Lock className="h-4 w-4 shrink-0" />
              )}
              <span>{nextStep.actionLabel}</span>
            </button>
          )}
        </div>
      )}

      {/* Historical 0-6 Rank Ladder */}
      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-[#1C1917]">
            {hierarchy.traditionName} Rank Hierarchy
          </span>
          <span className="font-ledger text-[11px] text-[#57534E]">
            {hierarchy.crewTerm} → {hierarchy.familyTerm}
          </span>
        </div>
        <div className="grid gap-1.5 sm:grid-cols-7">
          {hierarchy.ranks.map((step) => {
            const current = career.rankTier === step.tier;
            const reached = career.rankTier > step.tier;
            return (
              <div
                key={step.tier}
                title={step.summary}
                className={`rounded-lg border p-2 text-[11px] ${
                  current
                    ? 'border-[#8B1E1E] bg-[#F2EAD7] text-[#1C1917]'
                    : reached
                      ? 'border-[#235E4A]/35 bg-[#FAF5E8] text-[#235E4A]'
                      : 'border-[#1C1917]/12 bg-[#FAF5E8]/60 text-[#57534E] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between font-ledger text-[10px] font-semibold">
                  <span>T{step.tier}</span>
                  {step.tier === 6 ? (
                    <Crown className="h-3 w-3 text-[#9A6E27]" />
                  ) : step.requiresMade ? (
                    <ShieldCheck className="h-3 w-3 text-[#8B1E1E]" />
                  ) : null}
                </div>
                <div className="mt-0.5 font-display font-bold leading-tight text-[#1C1917]">
                  {step.shortLabel}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
