import React from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Lock,
  MessageCircle,
  Shield,
  UserPlus,
} from 'lucide-react';
import {DYNASTY_PERKS, EMPIRE_TIERS} from '../data/dynastyCatalog';
import {getCareerRankLabel, getHistoricalRoleLabel} from '../data/historicalHierarchies';
import {
  evaluateCapabilityAccess,
  evaluateDynastyPerkAccess,
  getEffectiveArchetype,
  getPlayerCareer,
} from '../engine/progression';
import {
  getEmpireProgress,
  getPlayerBoss,
  getPlayerFaction,
  hasDynastyPerk,
} from '../engine/simulation';
import type {CampaignState, DynastyPerkId} from '../types/game';
import {playCoinChime, playPromotionCue, playStampSound} from '../utils/audio';

interface DynastyEmpirePanelProps {
  state: CampaignState;
  mode: 'dynasty' | 'social';
  onBecomeMadeBoss: () => void;
  onAdvanceEmpireTier: () => void;
  onUnlockPerk: (perkId: DynastyPerkId) => void;
  onRecruitCandidate: (candidateId: string) => void;
  onOpenDynastyHistory?: () => void;
}

export const DynastyEmpirePanel: React.FC<DynastyEmpirePanelProps> = ({
  state,
  mode,
  onBecomeMadeBoss,
  onAdvanceEmpireTier,
  onUnlockPerk,
  onRecruitCandidate,
  onOpenDynastyHistory,
}) => {
  const faction = getPlayerFaction(state);
  const boss = getPlayerBoss(state);
  const empire = getEmpireProgress(state);
  const career = getPlayerCareer(state);
  const archetype = getEffectiveArchetype(state);
  const recruitGate = evaluateCapabilityAccess(state, 'recruit_crew');
  const rosterCount = state.characters.filter(
    (c) => c.factionId === state.playerFactionId && c.alive,
  ).length;

  if (mode === 'dynasty') {
    const branches = [
      'Omertà & Bloodline',
      'Shadow Finance',
      'Iron Fist & Rule',
    ] as const;

    return (
      <div className="space-y-5">
        {/* Empire Progression & Boss Making Standing */}
        <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
          <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-ledger text-xs text-[#9A6E27]">
                {state.dynasty.name.toUpperCase()} · GENERATION {state.dynasty.generation} ·{' '}
                {state.dynasty.renown} RENOWN
              </div>
              <h3 className="mt-0.5 font-display text-xl font-bold text-[#1C1917]">
                Tier {empire.current.tier}: {empire.current.title}
              </h3>
              <p className="text-xs text-[#57534E]">{empire.current.subtitle}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {boss && boss.madeStatus === 'Unmade' && state.originMode !== 'solo_outsider' && (
                <button
                  type="button"
                  disabled={
                    faction.treasuryClean < 1800 || state.dynasty.renown < 30
                  }
                  onClick={() => {
                    playPromotionCue();
                    onBecomeMadeBoss();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#9A6E27] px-3.5 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#7f591d] disabled:opacity-45"
                >
                  <Award className="h-4 w-4" />
                  <span>Become Made Boss ($1.8k · 30 Renown)</span>
                </button>
              )}

              {boss && boss.madeStatus === 'Unmade' && state.originMode === 'solo_outsider' && (
                <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#9A6E27]/40 bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#8B1E1E]">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>Made Standing via Factional Council (Crew &amp; Dossiers tab)</span>
                </span>
              )}

              {empire.next && (
                <button
                  type="button"
                  disabled={!empire.canAdvanceTier}
                  onClick={() => {
                    playPromotionCue();
                    onAdvanceEmpireTier();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#8B1E1E] px-3.5 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45"
                >
                  {empire.canAdvanceTier ? (
                    <Crown className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  <span>
                    {career.rankTier < empire.next.minRankTier
                      ? `${empire.next.title} (Need ${getCareerRankLabel(archetype, empire.next.minRankTier)})`
                      : `Ascend to ${empire.next.title}`}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-4 font-ledger text-xs">
            <div>
              <div className="text-[#57534E]">Crew Roster</div>
              <div className="font-bold text-[#1C1917]">
                {rosterCount}/{empire.current.maxRoster} Members
              </div>
            </div>
            <div>
              <div className="text-[#57534E]">Made Members</div>
              <div className="font-bold text-[#1C1917]">
                {empire.madeCount}
                {empire.next ? ` / ${empire.next.minMadeMembers} req` : ''}
              </div>
            </div>
            <div>
              <div className="text-[#57534E]">Districts Held</div>
              <div className="font-bold text-[#1C1917]">
                {empire.ownedCount}
                {empire.next ? ` / ${empire.next.minTurf} req` : ''}
              </div>
            </div>
            <div>
              <div className="text-[#57534E]">Empire Bonuses</div>
              <div className="font-bold text-[#235E4A]">
                +{empire.current.incomeBonusPct}% Turf · +{empire.current.demesneBonus} Demesne
              </div>
            </div>
          </div>

          {/* 5-Tier Roadmap */}
          <div className="mt-4 grid gap-2 sm:grid-cols-5">
            {EMPIRE_TIERS.map((tier) => {
              const reached = state.dynasty.empireTier >= tier.tier;
              const isCurrent = state.dynasty.empireTier === tier.tier;
              return (
                <div
                  key={tier.tier}
                  className={`rounded-lg border p-2.5 text-xs ${
                    isCurrent
                      ? 'border-[#8B1E1E] bg-[#F2EAD7]'
                      : reached
                        ? 'border-[#235E4A]/35 bg-[#F2EAD7]/60'
                        : 'border-[#1C1917]/12 bg-[#FAF5E8] opacity-70'
                  }`}
                >
                  <div className="font-ledger text-[10px] font-semibold text-[#9A6E27]">
                    TIER {tier.tier} {reached ? '· ACTIVE' : ''}
                  </div>
                  <div className="mt-0.5 font-display font-bold text-[#1C1917]">
                    {tier.title}
                  </div>
                  <div className="mt-1 font-ledger text-[10px] text-[#57534E]">
                    {tier.minTurf} Turf · {tier.minMadeMembers} Made · {tier.minRenown} Ren
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Dynasty Perks Tree */}
        <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1C1917]/12 pb-3">
            <div>
              <div className="font-ledger text-xs text-[#8B1E1E]">
                BLOODLINE LEGACY · {state.dynasty.renown} RENOWN AVAILABLE
              </div>
              <h3 className="font-display text-lg font-bold text-[#1C1917]">
                Dynasty Perks &amp; Family Doctrine
              </h3>
            </div>
            <span className="font-ledger text-xs text-[#57534E]">
              {state.dynasty.unlockedPerks.length}/{DYNASTY_PERKS.length} Unlocked
            </span>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {branches.map((branch) => {
              const branchPerks = DYNASTY_PERKS.filter((p) => p.branch === branch);
              return (
                <div
                  key={branch}
                  className="space-y-2.5 rounded-xl border border-[#1C1917]/12 bg-[#F2EAD7]/55 p-3.5"
                >
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#1C1917]">
                    <Shield className="h-3.5 w-3.5 text-[#9A6E27]" />
                    <span>{branch}</span>
                  </div>
                  {branchPerks.map((perk) => {
                    const unlocked = hasDynastyPerk(state, perk.id);
                    const access = evaluateDynastyPerkAccess(state, perk);
                    const canBuy = !unlocked && access.allowed;
                    return (
                      <div
                        key={perk.id}
                        className={`rounded-lg border p-3 text-xs ${
                          unlocked
                            ? 'border-[#235E4A]/40 bg-[#FAF5E8]'
                            : 'border-[#1C1917]/12 bg-[#FAF5E8]/80'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-[#1C1917]">
                            {perk.name}
                          </span>
                          <span className="font-ledger text-[11px] font-semibold text-[#9A6E27]">
                            {unlocked ? 'Active' : `${perk.costRenown} Ren`}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#57534E]">
                          {perk.effectSummary}
                        </p>
                        {!unlocked && (
                          <div className="mt-1 font-ledger text-[10px] text-[#9A6E27]">
                            Gate: {perk.requirementLabel}
                          </div>
                        )}
                        {unlocked ? (
                          <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#235E4A]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Doctrine Enacted</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => {
                              playStampSound();
                              onUnlockPerk(perk.id);
                            }}
                            className="mt-2 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-md bg-[#1C1917] px-3 py-1.5 text-[11px] font-semibold text-[#FAF5E8] hover:bg-[#332E2B] disabled:opacity-40"
                          >
                            {!canBuy && <Lock className="h-3 w-3 shrink-0" />}
                            <span>
                              {canBuy ? `Enact (${perk.costRenown} Renown)` : access.reason}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </section>

        {/* Ancestral Lineage Hall */}
        <section className="rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[#1C1917]">
              Dynastic Lineage Chronicle
            </h3>
            {onOpenDynastyHistory && (
              <button
                type="button"
                onClick={onOpenDynastyHistory}
                className="min-h-[38px] rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] whitespace-nowrap"
              >
                Open Full Dynasty History
              </button>
            )}
          </div>
          {state.dynasty.ancestors.length === 0 ? (
            <p className="mt-2 text-xs text-[#57534E]">
              {boss?.name ?? 'Your founder'} currently leads Generation{' '}
              {state.dynasty.generation}. Past Bosses, their reigns, and their end will be
              inscribed here across generations.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#1C1917]/10">
              {state.dynasty.ancestors.map((anc) => (
                <li key={anc.id} className="py-2.5 text-xs">
                  <div className="font-ledger text-[11px] text-[#9A6E27]">
                    Gen {anc.generation} · {anc.yearsLabel} · Peak {anc.peakTurf} Turf ·{' '}
                    {anc.kills} Hits
                  </div>
                  <div className="font-display text-sm font-bold text-[#1C1917]">
                    {anc.name} (“{anc.alias}”)
                  </div>
                  <div className="text-[#57534E]">{anc.causeOfEnd}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  // mode === 'social': Recruitment Desk + Live Character Social Wire
  const rosterFull = rosterCount >= empire.current.maxRoster;

  return (
    <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
      <section className="space-y-3 rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-6">
        <div className="flex items-baseline justify-between gap-2 border-b border-[#1C1917]/12 pb-3">
          <div>
            <div className="font-ledger text-xs text-[#9A6E27]">
              ROSTER {rosterCount}/{empire.current.maxRoster} · EMPIRE TIER{' '}
              {empire.current.tier}
            </div>
            <h3 className="font-display text-lg font-bold text-[#1C1917]">
              Street Talent &amp; Recruitment Desk
            </h3>
          </div>
          <UserPlus className="h-4 w-4 text-[#8B1E1E]" />
        </div>

        {!recruitGate.allowed ? (
          <div className="flex items-start gap-2 rounded-lg border border-[#8B1E1E]/35 bg-[#8B1E1E]/8 p-3 text-xs text-[#8B1E1E]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {recruitGate.reason} — Earn Crew Boss command before hiring crew retainers onto your
              payroll.
            </span>
          </div>
        ) : (
          rosterFull && (
            <p className="text-xs font-medium text-[#8B1E1E]">
              Crew roster is at capacity for {empire.current.title}. Ascend Empire Tier to
              expand your payroll.
            </p>
          )
        )}

        <div className="space-y-3">
          {(state.recruitPool ?? []).map((cand) => {
            const canHire =
              recruitGate.allowed &&
              !rosterFull &&
              faction.treasuryClean >= cand.hireCostClean;
            return (
              <div
                key={cand.id}
                className="rounded-xl border border-[#1C1917]/15 bg-[#F2EAD7]/70 p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-ledger text-[11px] font-semibold text-[#9A6E27]">
                      {getHistoricalRoleLabel(archetype, cand.role)} · Age {cand.age} · Ambition:{' '}
                      {cand.ambition}
                    </div>
                    <h4 className="font-display text-base font-bold text-[#1C1917]">
                      {cand.name} (“{cand.alias}”)
                    </h4>
                  </div>
                  <button
                    type="button"
                    disabled={!canHire}
                    onClick={() => {
                      playCoinChime();
                      onRecruitCandidate(cand.id);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-[#235E4A] px-3 py-1.5 text-xs font-semibold text-[#FAF5E8] hover:bg-[#1a4838] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    {!recruitGate.allowed && <Lock className="h-3 w-3 shrink-0" />}
                    <span>Recruit ${(cand.hireCostClean / 1000).toFixed(1)}k</span>
                  </button>
                </div>
                <p className="mt-1.5 text-[#57534E]">{cand.bio}</p>
                <div className="mt-2 font-ledger text-[11px] text-[#1C1917]">
                  {cand.traits.join(' · ')} — Cun {cand.stats.cunning} · Ruth{' '}
                  {cand.stats.ruthlessness} · Dip {cand.stats.diplomacy} · Log{' '}
                  {cand.stats.logistics}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5 lg:col-span-6">
        <div className="flex items-center justify-between gap-2 border-b border-[#1C1917]/12 pb-3">
          <div>
            <div className="font-ledger text-xs text-[#8B1E1E]">
              BACK-ROOM CHATTER, SCHEMES &amp; BETRAYALS
            </div>
            <h3 className="font-display text-lg font-bold text-[#1C1917]">
              Underworld Social Wire
            </h3>
          </div>
          <MessageCircle className="h-4 w-4 text-[#9A6E27]" />
        </div>

        <div className="mt-3 max-h-[520px] divide-y divide-[#1C1917]/10 overflow-y-auto pr-1">
          {(state.socialFeed ?? []).length === 0 ? (
            <p className="py-4 text-xs text-[#57534E]">
              Advance days or parley with characters to surface street rumors and family
              drama.
            </p>
          ) : (
            (state.socialFeed ?? []).map((item) => (
              <article key={item.id} className="py-3 first:pt-0 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`font-ledger text-[11px] font-semibold ${
                      item.kind === 'betrayal' || item.kind === 'scheme'
                        ? 'text-[#8B1E1E]'
                        : item.kind === 'promotion'
                          ? 'text-[#235E4A]'
                          : 'text-[#9A6E27]'
                    }`}
                  >
                    {item.dateLabel} · {item.kind.toUpperCase()}
                  </span>
                </div>
                <div className="mt-0.5 font-display text-sm font-bold text-[#1C1917]">
                  {item.speakerName}
                  {item.targetName ? ` -> ${item.targetName}` : ''}
                </div>
                <p className="mt-1 italic text-[#1C1917]">{item.quote}</p>
                <p className="mt-0.5 text-[#57534E]">{item.summary}</p>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
