import React, {useState} from 'react';
import {
  ArrowRightLeft,
  Award,
  Briefcase,
  Building2,
  Compass,
  Crown,
  HandCoins,
  Handshake,
  KeyRound,
  Lock,
  MessageSquare,
  PackagePlus,
  ShieldCheck,
  Skull,
  Swords,
  X,
} from 'lucide-react';
import {ARMORY_CATALOG} from '../data/inventoryCatalog';
import {
  getCareerRankLabel,
  getGroupingNames,
  getHistoricalRoleLabel,
} from '../data/historicalHierarchies';
import {getCharacterTraitEffects} from '../data/traitCatalog';
import {
  evaluateCapabilityAccess,
  getEffectiveArchetype,
  getPlayerCareer,
} from '../engine/progression';
import {
  computeCapoSkimRate,
  computeCharacterDemesne,
  computeCharacterOpinionBreakdown,
  getCharacterLoadoutSummary,
  getEffectiveCharacterStats,
  getEmpireProgress,
  getPlayerBoss,
  getPlayerFaction,
  hasDynastyPerk,
  ROLE_MONTHLY_SALARY,
} from '../engine/simulation';
import type {
  AssignmentActionId,
  CampaignState,
  CharacterEntity,
  CharacterRole,
  DynastyPerkId,
  PersonalActionType,
} from '../types/game';
import {
  playCoinChime,
  playGearEquipSound,
  playPromotionCue,
  playStampSound,
  playTypewriterTick,
} from '../utils/audio';
import {AssignmentsPanel} from './AssignmentsPanel';
import {CareerHierarchyPanel} from './CareerHierarchyPanel';
import {CharacterMugshot} from './CharacterMugshot';
import {CrestArtwork} from './CrestArtwork';
import {DynastyEmpirePanel} from './DynastyEmpirePanel';
import {DynastyHistory} from './DynastyHistory';
import {PersonalLifePanel} from './PersonalLifePanel';

interface FamilyLoyaltyViewProps {
  state: CampaignState;
  assignmentIntent?: {
    seed: number;
    territoryId?: string | null;
    characterId?: string | null;
  } | null;
  onCharacterAction: (
    characterId: string,
    action: 'gift' | 'blood_oath' | 'use_hook' | 'promote_council' | 'set_heir' | 'plot_hit',
  ) => void;
  onBuyItem: (characterId: string, catalogId: string) => void;
  onToggleEquipItem: (characterId: string, itemId: string) => void;
  onTransferItem: (fromCharId: string, toCharId: string, itemId: string) => void;
  onAssignTerritoryCapo: (nodeId: string, capoId: string) => void;
  onOpenDialogue: (characterId: string) => void;
  onMakeMember: (characterId: string) => void;
  onPromoteRole: (characterId: string, role: CharacterRole) => void;
  onForgePartnership: (characterId: string) => void;
  onBecomeMadeBoss: () => void;
  onAdvanceEmpireTier: () => void;
  onUnlockPerk: (perkId: DynastyPerkId) => void;
  onRecruitCandidate: (candidateId: string) => void;
  onDispatchAssignment: (payload: {
    characterId: string;
    territoryId: string;
    venueId: string;
    actionId: AssignmentActionId;
    partnerFactionId?: string;
  }) => void;
  onRecallAssignment: (assignmentId: string) => void;
  onArrangeMarriage?: (targetFactionId: string) => void;
  onPaySponsorTribute: () => void;
  onRequestRankAdvance: () => void;
  onConveneCouncil: (kind: 'made_induction' | 'crew_charter' | 'family_command') => void;
  onLobbyVoter: (characterId: string, method: 'bribe' | 'hook' | 'yubitsume') => void;
  onFinalizeCouncilVote: () => void;
  onDismissCouncilVote: () => void;
  onResolveSanction?: (sanctionId: string, method: 'pay_fine' | 'penance' | 'defy') => void;
  onPersonalAction?: (contactId: string, action: PersonalActionType) => void;
}

const PROMOTE_TARGETS: CharacterRole[] = [
  'Soldier',
  'Enforcer',
  'Capo',
  'Consigliere',
  'Underboss',
];

export const FamilyLoyaltyView: React.FC<FamilyLoyaltyViewProps> = ({
  state,
  assignmentIntent,
  onCharacterAction,
  onBuyItem,
  onToggleEquipItem,
  onTransferItem,
  onAssignTerritoryCapo,
  onOpenDialogue,
  onMakeMember,
  onPromoteRole,
  onForgePartnership,
  onBecomeMadeBoss,
  onAdvanceEmpireTier,
  onUnlockPerk,
  onRecruitCandidate,
  onDispatchAssignment,
  onRecallAssignment,
  onArrangeMarriage,
  onPaySponsorTribute,
  onRequestRankAdvance,
  onConveneCouncil,
  onLobbyVoter,
  onFinalizeCouncilVote,
  onDismissCouncilVote,
  onResolveSanction,
  onPersonalAction,
}) => {
  const faction = getPlayerFaction(state);
  const boss = getPlayerBoss(state);
  const empire = getEmpireProgress(state);
  const career = getPlayerCareer(state);
  const archetype = getEffectiveArchetype(state);
  const grouping = getGroupingNames(archetype);
  const activeAssignments = state.assignments ?? [];
  const personalCrisisCount = (state.personalContacts ?? []).filter(
    (pc) => pc.health === 'Ailing' || pc.health === 'Hospitalized' || pc.opinion <= -20,
  ).length;
  const retainers = state.characters.filter(
    (c) => c.factionId === state.playerFactionId && c.alive && c.id !== boss?.id && c.role !== 'Boss',
  );
  const playerCharacters = state.characters.filter(
    (c) => c.factionId === state.playerFactionId && c.alive,
  );
  const rivalTargets = state.characters.filter(
    (c) =>
      c.factionId !== state.playerFactionId &&
      c.alive &&
      (career.rankTier < 2 ? c.role === 'Boss' || c.role === 'Capo' : c.role === 'Boss'),
  );
  const heir = retainers.find((c) => c.isHeir);

  const promoteGate = evaluateCapabilityAccess(state, 'promote_members');
  const partnerGate = evaluateCapabilityAccess(state, 'forge_partnership');
  const capoGate = evaluateCapabilityAccess(state, 'turf_assign_capo');
  const hitGate = evaluateCapabilityAccess(state, 'op_hit');

  const [subTab, setSubTab] = useState<
    'crew' | 'personal' | 'assignments' | 'dynasty' | 'history' | 'social'
  >(assignmentIntent ? 'assignments' : 'crew');
  const [assignCharPreset, setAssignCharPreset] = useState<string | null>(
    assignmentIntent?.characterId ?? null,
  );
  const [assignTerrPreset, setAssignTerrPreset] = useState<string | null>(
    assignmentIntent?.territoryId ?? null,
  );
  const [selectedCharId, setSelectedCharId] = useState<string | null>(
    boss?.id ?? retainers[0]?.id ?? null,
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [transferTargetByItem, setTransferTargetByItem] = useState<Record<string, string>>({});
  const [assignNodeId, setAssignNodeId] = useState<string>('');
  const [promoteRoleChoice, setPromoteRoleChoice] = useState<CharacterRole>('Capo');

  React.useEffect(() => {
    if (assignmentIntent) {
      setSubTab('assignments');
      setAssignCharPreset(assignmentIntent.characterId ?? null);
      setAssignTerrPreset(assignmentIntent.territoryId ?? null);
    }
  }, [assignmentIntent]);

  const selectedChar: CharacterEntity | undefined =
    state.characters.find((c) => c.id === selectedCharId) ?? boss ?? retainers[0];

  const bossDemesne = boss ? computeCharacterDemesne(boss, state) : null;

  const handleSelectChar = (charId: string) => {
    playTypewriterTick();
    setSelectedCharId(charId);
    setArmoryOpen(false);
    setSheetOpen(true);
  };

  const renderStatCell = (
    label: string,
    baseVal: number,
    effVal: number,
  ) => {
    const bonus = effVal - baseVal;
    return (
      <div>
        <dt className="text-[10px] text-[#57534E]">{label}</dt>
        <dd className="font-ledger text-sm font-semibold text-[#1C1917]">
          {effVal}
          {bonus > 0 && (
            <span className="ml-0.5 text-[10px] text-[#235E4A]">+{bonus}</span>
          )}
        </dd>
      </div>
    );
  };

  const renderCharacterSheet = () => {
    if (!selectedChar) return null;
    const isOwnFamily = selectedChar.factionId === state.playerFactionId;
    const isBoss = selectedChar.role === 'Boss' && isOwnFamily;
    const effStats = getEffectiveCharacterStats(selectedChar);
    const loadout = getCharacterLoadoutSummary(selectedChar);
    const demesne = computeCharacterDemesne(selectedChar, state);
    const opinionData =
      isOwnFamily && !isBoss
        ? computeCharacterOpinionBreakdown(
            selectedChar,
            faction,
            boss,
            bossDemesne?.overDemesneCount ?? 0,
            hasDynastyPerk(state, 'iron_omerta'),
          )
        : null;
    const charFaction = state.factions.find((f) => f.id === selectedChar.factionId);
    const charArch = charFaction?.archetype ?? archetype;
    const charRoleTitle = getHistoricalRoleLabel(charArch, selectedChar.role, selectedChar.rankTier);
    const transferRecipients = playerCharacters.filter((c) => c.id !== selectedChar.id);
    const ownedTerritories = state.territories.filter(
      (t) => t.controllerFactionId === state.playerFactionId,
    );
    const assignableTerritories = ownedTerritories.filter(
      (t) => t.assignedCapoId !== selectedChar.id,
    );
    const resolvedAssignNode = assignableTerritories.some((t) => t.id === assignNodeId)
      ? assignNodeId
      : assignableTerritories[0]?.id ?? '';

    const promoChoices = PROMOTE_TARGETS.filter((r) => r !== selectedChar.role);
    const resolvedPromoRole = promoChoices.includes(promoteRoleChoice)
      ? promoteRoleChoice
      : promoChoices[0] ?? 'Capo';
    const makeCost = hasDynastyPerk(state, 'made_brotherhood') ? 750 : 1500;

    return (
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#1C1917]/12 pb-3">
          <div className="flex items-start gap-3">
            <CharacterMugshot character={selectedChar} size="lg" showPlacard />
            <div>
              <div className="font-ledger text-xs text-[#9A6E27]">
                {selectedChar.factionId === state.playerFactionId && career.rankTier === 0
                  ? 'Unaffiliated'
                  : charFaction?.shortName}{' '}
                · {charRoleTitle} · {selectedChar.madeStatus} · Age {selectedChar.age}
              </div>
              <h3 className="mt-0.5 font-display text-xl font-bold text-[#1C1917]">
                {selectedChar.name}
              </h3>
              <p className="text-xs italic text-[#57534E]">“{selectedChar.alias}”</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSheetOpen(false)}
            aria-label="Close character dossier"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#57534E] hover:bg-[#E6DAC0] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#57534E]">{selectedChar.bio}</p>

        {/* Speak / Parley & Field Assignment Actions */}
        {!isBoss && (
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              onOpenDialogue(selectedChar.id);
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#8B1E1E] bg-[#F2EAD7] px-4 py-2 text-xs font-semibold text-[#8B1E1E] transition-colors hover:bg-[#E6DAC0]"
          >
            <MessageSquare className="h-4 w-4" />
            <span>Speak / Parley with {selectedChar.name}</span>
          </button>
        )}

        {isOwnFamily && (
          <button
            type="button"
            disabled={(selectedChar.imprisonedDays ?? 0) > 0}
            onClick={() => {
              playTypewriterTick();
              setAssignCharPreset(selectedChar.id);
              setSheetOpen(false);
              setSubTab('assignments');
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Compass className="h-4 w-4 text-[#9A6E27]" />
            <span>
              {(selectedChar.imprisonedDays ?? 0) > 0
                ? `Incarcerated (${selectedChar.imprisonedDays}d) · Handle in Court & Prison`
                : 'Assign Task, Mission or Warfare'}
            </span>
          </button>
        )}

        {/* Mechanical Trait Breakdown, Ambition & Hook Metadata */}
        <div className="space-y-2 text-xs text-[#1C1917]">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-semibold">Character Traits ({selectedChar.traits.length}):</span>
              {(() => {
                const tfx = getCharacterTraitEffects(selectedChar.traits ?? []);
                const checkNotes: string[] = [];
                if (tfx.bluffBonus !== 0)
                  checkNotes.push(`Bluff ${tfx.bluffBonus > 0 ? `+${tfx.bluffBonus}` : tfx.bluffBonus}%`);
                if (tfx.evadeBonus !== 0)
                  checkNotes.push(`Evade ${tfx.evadeBonus > 0 ? `+${tfx.evadeBonus}` : tfx.evadeBonus}%`);
                if (tfx.combatBonus !== 0)
                  checkNotes.push(`Combat ${tfx.combatBonus > 0 ? `+${tfx.combatBonus}` : tfx.combatBonus}%`);
                if (tfx.bribeDiscountPct !== 0)
                  checkNotes.push(`Bribe ${tfx.bribeDiscountPct > 0 ? `-${tfx.bribeDiscountPct}` : `+${Math.abs(tfx.bribeDiscountPct)}`}% cost`);
                return checkNotes.length > 0 ? (
                  <span className="font-ledger text-[10px] text-[#9A6E27]">
                    {checkNotes.join(' · ')}
                  </span>
                ) : null;
              })()}
            </div>
            <ul className="mt-1.5 space-y-1">
              {selectedChar.traits.map((traitName) => {
                const def = getCharacterTraitEffects([traitName]).knownDefs[0];
                const tone =
                  def?.polarity === 'flaw'
                    ? 'border-[#8B1E1E]/35 bg-[#8B1E1E]/6 text-[#8B1E1E]'
                    : def?.polarity === 'mixed'
                      ? 'border-[#9A6E27]/40 bg-[#F2EAD7] text-[#1C1917]'
                      : 'border-[#1C1917]/15 bg-[#F2EAD7]/70 text-[#1C1917]';
                return (
                  <li
                    key={traitName}
                    className={`rounded-md border px-2.5 py-1.5 text-[11px] ${tone}`}
                  >
                    <span className="font-semibold">{traitName}</span>
                    {def && (
                      <span className="ml-1.5 text-[#57534E]">— {def.summary}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="text-[#57534E]">
            Ambition: {selectedChar.ambition}
            <span aria-hidden="true"> · </span>
            {selectedChar.bloodOath ? 'Blood Oath Sworn' : 'Unbound'}
            <span aria-hidden="true"> · </span>
            {selectedChar.playerHasHook ? 'You Hold Hook' : 'No Hook'}
            {selectedChar.holdsHookOnPlayer ? ' · Holds Dirt on Boss' : ''}
            {isOwnFamily && !isBoss
              ? ` · Payroll $${ROLE_MONTHLY_SALARY[selectedChar.role] ?? 300}/mo`
              : ''}
            {isOwnFamily && !isBoss && computeCapoSkimRate(selectedChar) > 0
              ? ` · Skimming ${Math.round(computeCapoSkimRate(selectedChar) * 100)}% of turf`
              : ''}
            {(selectedChar.injuredDays ?? 0) > 0
              ? ` · Recovering (${selectedChar.injuredDays}d)`
              : ''}
            {` · ${selectedChar.woundSeverity ?? 'Healthy'} · Composure ${selectedChar.composure ?? 78}%`}
            {(selectedChar.activeTraumas?.length ?? 0) > 0
              ? ` · Toll: ${selectedChar.activeTraumas!.join(', ')}`
              : ''}
          </div>
        </div>

        {/* CK2 Attribute Matrix (Base + Gear Bonuses) */}
        <dl className="grid grid-cols-5 gap-2 border-y border-[#1C1917]/12 py-3 text-center">
          {renderStatCell('Cunning', selectedChar.stats.cunning, effStats.cunning)}
          {renderStatCell(
            'Ruthless',
            selectedChar.stats.ruthlessness,
            effStats.ruthlessness,
          )}
          {renderStatCell('Diplomacy', selectedChar.stats.diplomacy, effStats.diplomacy)}
          {renderStatCell('Logistics', selectedChar.stats.logistics, effStats.logistics)}
          {renderStatCell('Paranoia', selectedChar.stats.paranoia, effStats.paranoia)}
        </dl>

        {/* Making Ceremony & Rank Promotions for Own Crew */}
        {isOwnFamily && !isBoss && (
          <section className="space-y-2.5 border-b border-[#1C1917]/12 pb-4">
            <div className="text-xs font-semibold text-[#1C1917]">
              {grouping.traditionName} Rank, Making &amp; Partnership
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedChar.madeStatus === 'Unmade' && (
                <button
                  type="button"
                  disabled={!promoteGate.allowed || faction.treasuryClean < makeCost}
                  onClick={() => {
                    playPromotionCue();
                    onMakeMember(selectedChar.id);
                  }}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#9A6E27] px-3 py-1.5 text-xs font-semibold text-[#FAF5E8] hover:bg-[#7f591d] disabled:opacity-45 whitespace-nowrap"
                >
                  {promoteGate.allowed ? (
                    <Award className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  <span>Make Member (${(makeCost / 1000).toFixed(2)}k)</span>
                </button>
              )}
              {selectedChar.madeStatus !== 'Sworn Partner' && (
                <button
                  type="button"
                  disabled={!partnerGate.allowed}
                  onClick={() => {
                    playPromotionCue();
                    onForgePartnership(selectedChar.id);
                  }}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#235E4A]/40 bg-[#F2EAD7] px-3 py-1.5 text-xs font-semibold text-[#235E4A] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                >
                  {partnerGate.allowed ? (
                    <Handshake className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  <span>Swear Partnership</span>
                </button>
              )}
            </div>

            {(!promoteGate.allowed || !partnerGate.allowed) && (
              <p className="flex items-center gap-1.5 text-[11px] text-[#8B1E1E]">
                <Lock className="h-3 w-3 shrink-0" />
                <span>{!promoteGate.allowed ? promoteGate.reason : partnerGate.reason}</span>
              </p>
            )}

            {promoChoices.length > 0 && (
              <div className="flex gap-2">
                <select
                  value={resolvedPromoRole}
                  disabled={!promoteGate.allowed}
                  onChange={(e) => setPromoteRoleChoice(e.target.value as CharacterRole)}
                  className="min-h-[40px] flex-1 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-2.5 text-xs text-[#1C1917] disabled:opacity-50"
                >
                  {promoChoices.map((roleOpt) => (
                    <option key={roleOpt} value={roleOpt}>
                      Promote to {getHistoricalRoleLabel(archetype, roleOpt)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!promoteGate.allowed}
                  onClick={() => {
                    playPromotionCue();
                    onPromoteRole(selectedChar.id, resolvedPromoRole);
                  }}
                  className="min-h-[40px] rounded-lg border border-[#1C1917]/25 bg-[#F2EAD7] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
                >
                  Promote
                </button>
              </div>
            )}
          </section>
        )}

        {/* Character Demesne & Associated Rackets */}
        <section className="border-b border-[#1C1917]/12 pb-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
              <Building2 className="h-3.5 w-3.5 text-[#9A6E27]" />
              <span>Character Demesne &amp; Rackets</span>
            </div>
            <span
              className={`font-ledger text-xs font-semibold ${
                demesne.overDemesneCount > 0 ? 'text-[#8B1E1E]' : 'text-[#235E4A]'
              }`}
            >
              Holdings {demesne.directHoldings.length}/{demesne.demesneLimit}
            </span>
          </div>

          <div className="mt-1.5 font-ledger text-[11px] text-[#57534E]">
            Racket Intake: ${demesne.totalMonthlyRacketIncome.toLocaleString()}/mo · Fronts Lv.
            {demesne.totalFrontTiers} · Avg Heat {demesne.averageLocalHeat}%
          </div>

          {demesne.overDemesneCount > 0 && isBoss && (
            <p className="mt-1.5 text-[11px] font-medium text-[#8B1E1E]">
              Over Demesne Limit (+{demesne.overDemesneCount}): -{demesne.overDemesnePenaltyPct}%
              direct racket yield &amp; lieutenant resentment. Assign Capos to districts below.
            </p>
          )}

          {demesne.directHoldings.length === 0 ? (
            <p className="mt-2 text-xs text-[#57534E]">
              No territories or rackets directly held in {selectedChar.name}’s demesne.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {demesne.directHoldings.map((h) => (
                <li
                  key={h.territory.id}
                  className="rounded-lg border border-[#1C1917]/12 bg-[#F2EAD7]/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#1C1917]">
                      {h.territory.name} ({h.territory.region})
                    </span>
                    <span className="font-ledger font-semibold text-[#235E4A]">
                      +${h.effectiveMonthlyYield.toLocaleString()}/mo
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#57534E]">
                    Racket: {h.racketType}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 font-ledger text-[11px] text-[#57534E]">
                    <span>
                      Front Lv.{h.territory.frontBusinessLevel} · Def {h.territory.defense}% ·
                      Heat {h.territory.localHeat}% · ${h.dailyYield}/day
                    </span>
                    {isOwnFamily && !isBoss && (
                      <button
                        type="button"
                        onClick={() => {
                          playTypewriterTick();
                          onAssignTerritoryCapo(h.territory.id, '');
                        }}
                        className="font-sans text-[11px] font-semibold text-[#8B1E1E] underline hover:text-[#701616]"
                      >
                        Return to Boss
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {isBoss && demesne.vassalHoldings.length > 0 && (
            <div className="mt-2.5">
              <div className="text-[11px] font-semibold text-[#57534E]">
                Lieutenant-Governed Districts ({demesne.vassalHoldings.length})
              </div>
              <ul className="mt-1 space-y-1 text-[11px] text-[#57534E]">
                {demesne.vassalHoldings.map((vh) => (
                  <li key={vh.territory.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      {vh.territory.name} ({vh.racketType})
                    </span>
                    <span className="font-ledger shrink-0 text-[#1C1917]">
                      {vh.capoBonusLabel}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {isOwnFamily && !isBoss && assignableTerritories.length > 0 && (
            <div className="mt-2.5 flex gap-2">
              <select
                value={resolvedAssignNode}
                disabled={!capoGate.allowed}
                onChange={(e) => setAssignNodeId(e.target.value)}
                className="min-h-[40px] flex-1 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-2.5 text-xs text-[#1C1917] disabled:opacity-50"
              >
                {assignableTerritories.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.racketType})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!capoGate.allowed}
                onClick={() => {
                  if (!resolvedAssignNode) return;
                  playStampSound();
                  onAssignTerritoryCapo(resolvedAssignNode, selectedChar.id);
                }}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45 whitespace-nowrap"
              >
                {!capoGate.allowed && <Lock className="h-3 w-3 text-[#8B1E1E]" />}
                <span>Grant District</span>
              </button>
            </div>
          )}
        </section>

        {/* Personal Inventory & Black Market Armory */}
        <section className="border-b border-[#1C1917]/12 pb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
              <Swords className="h-3.5 w-3.5 text-[#8B1E1E]" />
              <span>Personal Inventory ({selectedChar.inventory?.length ?? 0})</span>
            </div>
            <span className="font-ledger text-[11px] text-[#57534E]">
              Combat +{loadout.combatPower} · Armor +{loadout.protection} · Conceal{' '}
              {loadout.concealment >= 0 ? `+${loadout.concealment}` : loadout.concealment}
            </span>
          </div>

          <ul className="mt-2 space-y-2">
            {(selectedChar.inventory ?? []).map((item) => {
              const bonusSummary = Object.entries(item.statBonuses)
                .filter(([, v]) => typeof v === 'number' && v !== 0)
                .map(([k, v]) => `${k.slice(0, 4).toUpperCase()} +${v}`)
                .join(' · ');
              const recipientId =
                transferTargetByItem[item.id] ?? transferRecipients[0]?.id ?? '';

              return (
                <li
                  key={item.id}
                  className="rounded-lg border border-[#1C1917]/12 bg-[#F2EAD7]/70 p-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-ledger text-[10px] text-[#9A6E27]">
                        {item.category} · {item.equipped ? 'Equipped' : 'Stowed'}
                      </div>
                      <div className="font-semibold text-[#1C1917]">{item.name}</div>
                      <div className="mt-0.5 font-ledger text-[11px] text-[#57534E]">
                        {item.combatPower > 0 ? `Combat +${item.combatPower}` : 'Utility'}
                        {item.concealment !== 0
                          ? ` · Conceal ${item.concealment >= 0 ? `+${item.concealment}` : item.concealment}`
                          : ''}
                        {bonusSummary ? ` · ${bonusSummary}` : ''}
                      </div>
                    </div>

                    {isOwnFamily && (
                      <button
                        type="button"
                        onClick={() => {
                          playGearEquipSound();
                          onToggleEquipItem(selectedChar.id, item.id);
                        }}
                        className={`min-h-[38px] rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          item.equipped
                            ? 'bg-[#235E4A] text-[#FAF5E8]'
                            : 'border border-[#1C1917]/20 bg-[#FAF5E8] text-[#1C1917] hover:bg-[#E6DAC0]'
                        }`}
                      >
                        {item.equipped ? 'Equipped' : 'Equip'}
                      </button>
                    )}
                  </div>

                  {isOwnFamily && transferRecipients.length > 0 && (
                    <div className="mt-2 flex items-center gap-1.5 border-t border-[#1C1917]/8 pt-2">
                      <select
                        value={recipientId}
                        onChange={(e) =>
                          setTransferTargetByItem((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        className="min-h-[36px] flex-1 rounded-md border border-[#1C1917]/15 bg-[#FAF5E8] px-2 text-[11px] text-[#1C1917]"
                      >
                        {transferRecipients.map((rc) => (
                          <option key={rc.id} value={rc.id}>
                            Give to {rc.name} ({rc.role})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!recipientId) return;
                          playStampSound();
                          onTransferItem(selectedChar.id, recipientId, item.id);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#1C1917]/20 bg-[#FAF5E8] px-2.5 text-[11px] font-semibold text-[#1C1917] hover:bg-[#E6DAC0]"
                      >
                        <ArrowRightLeft className="h-3 w-3" />
                        <span>Transfer</span>
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {isOwnFamily && (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => {
                  playTypewriterTick();
                  setArmoryOpen((v) => !v);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0]"
              >
                <PackagePlus className="h-3.5 w-3.5 text-[#9A6E27]" />
                <span>
                  {armoryOpen ? 'Hide Black Market Armory' : 'Issue Weapons & Gear from Armory'}
                </span>
              </button>

              {armoryOpen && (
                <div className="mt-2.5 max-h-64 space-y-2 overflow-y-auto rounded-lg border border-[#1C1917]/15 bg-[#F2EAD7]/60 p-2.5">
                  {ARMORY_CATALOG.map((entry) => {
                    const canBuy = faction.treasuryClean >= entry.costClean;
                    return (
                      <div
                        key={entry.catalogId}
                        className="flex items-center justify-between gap-2 border-b border-[#1C1917]/10 pb-2 last:border-b-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#1C1917]">
                            {entry.name}
                          </div>
                          <div className="font-ledger text-[10px] text-[#57534E]">
                            {entry.category} · Combat +{entry.combatPower} · Conceal{' '}
                            {entry.concealment >= 0
                              ? `+${entry.concealment}`
                              : entry.concealment}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => {
                            playCoinChime();
                            onBuyItem(selectedChar.id, entry.catalogId);
                          }}
                          className="min-h-[38px] rounded-md bg-[#8B1E1E] px-2.5 py-1 text-[11px] font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45 whitespace-nowrap shrink-0"
                        >
                          Buy ${(entry.costClean / 1000).toFixed(1)}k
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Itemized Loyalty Breakdown */}
        {opinionData && (
          <div>
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[#1C1917]">Opinion of Boss</span>
              <span
                className={`font-ledger ${
                  opinionData.total >= 25
                    ? 'text-[#235E4A]'
                    : opinionData.total < 0
                      ? 'text-[#8B1E1E]'
                      : 'text-[#9A6E27]'
                }`}
              >
                {opinionData.total > 0 ? `+${opinionData.total}` : opinionData.total}
              </span>
            </div>
            <ul className="mt-2 space-y-1 border-t border-[#1C1917]/10 pt-2 text-xs text-[#57534E]">
              {opinionData.modifiers.map((m, idx) => (
                <li key={`${m.label}_${idx}`} className="flex items-center justify-between">
                  <span>{m.label}</span>
                  <span
                    className={`font-ledger font-medium ${
                      m.delta >= 0 ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
                    }`}
                  >
                    {m.delta >= 0 ? `+${m.delta}` : m.delta}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Action Grid */}
        {!isBoss && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {isOwnFamily ? (
              <>
                <button
                  type="button"
                  disabled={faction.treasuryClean < 2000}
                  onClick={() => {
                    playStampSound();
                    onCharacterAction(selectedChar.id, 'gift');
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#235E4A] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#1a4838] disabled:opacity-45"
                >
                  <HandCoins className="h-3.5 w-3.5" />
                  <span>Gift Tribute ($2k)</span>
                </button>
                <button
                  type="button"
                  disabled={selectedChar.bloodOath || faction.treasuryClean < 1500}
                  onClick={() => {
                    playStampSound();
                    onCharacterAction(selectedChar.id, 'blood_oath');
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#9A6E27]" />
                  <span>{selectedChar.bloodOath ? 'Oath Sworn' : 'Blood Oath ($1.5k)'}</span>
                </button>
                <button
                  type="button"
                  disabled={!selectedChar.playerHasHook}
                  onClick={() => {
                    playStampSound();
                    onCharacterAction(selectedChar.id, 'use_hook');
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#9A6E27]" />
                  <span>Enforce Hook</span>
                </button>
                <button
                  type="button"
                  disabled={selectedChar.isHeir}
                  onClick={() => {
                    playStampSound();
                    onCharacterAction(selectedChar.id, 'set_heir');
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0] disabled:opacity-45"
                >
                  <Crown className="h-3.5 w-3.5 text-[#9A6E27]" />
                  <span>{selectedChar.isHeir ? 'Current Heir' : 'Designate Heir'}</span>
                </button>
                <button
                  type="button"
                  disabled={!hitGate.allowed || faction.treasuryClean < 4500}
                  onClick={() => {
                    playStampSound();
                    onCharacterAction(selectedChar.id, 'plot_hit');
                  }}
                  className="col-span-full flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#8B1E1E] px-3 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45"
                >
                  {hitGate.allowed ? <Skull className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  <span>
                    {hitGate.allowed ? 'Plot Hit ($4.5k)' : `Plot Hit — ${hitGate.reason}`}
                  </span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!hitGate.allowed || faction.treasuryClean < 4500}
                onClick={() => {
                  playStampSound();
                  onCharacterAction(selectedChar.id, 'plot_hit');
                }}
                className="col-span-full flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-4 py-2 text-xs font-semibold text-[#FAF5E8] hover:bg-[#701616] disabled:opacity-45"
              >
                {hitGate.allowed ? <Skull className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                <span>
                  {hitGate.allowed
                    ? 'Sanction Rival Boss Hit ($4.5k)'
                    : `Sanction Hit — ${hitGate.reason}`}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Boss & Dynasty Header */}
      <section className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CrestArtwork
              src={faction.crestImage}
              alt={faction.name}
              archetype={faction.archetype}
              className="h-16 w-16 shrink-0"
            />
            {boss && (
              <CharacterMugshot character={boss} size="md" showPlacard />
            )}
            <div>
              <div className="font-ledger text-xs text-[#9A6E27]">
                {career.rankTier === 0
                  ? 'UNAFFILIATED OUTSIDER'
                  : state.dynasty.name.toUpperCase()}{' '}
                · {getCareerRankLabel(archetype, career.rankTier).toUpperCase()} ·{' '}
                {boss?.madeStatus ?? 'Unmade'}
              </div>
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                {boss?.name ?? 'Interregnum'} · Age {boss?.age ?? '—'}
              </h2>
              <p className="text-xs text-[#57534E]">
                {career.crewName ? `${career.crewName} · ` : ''}
                Demesne{' '}
                {bossDemesne
                  ? `${bossDemesne.directHoldings.length}/${bossDemesne.demesneLimit}`
                  : '0/0'}{' '}
                · Renown {state.dynasty.renown} · Heir:{' '}
                {heir ? `${heir.name} (${getHistoricalRoleLabel(archetype, heir.role)})` : 'Unassigned'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-[#1C1917]/12 pt-3 sm:border-t-0 sm:pt-0">
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-[#57534E]">Dread</dt>
                <dd className="font-ledger text-lg font-bold text-[#8B1E1E]">
                  {faction.dread}/100
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#57534E]">Respect</dt>
                <dd className="font-ledger text-lg font-bold text-[#235E4A]">
                  {faction.respect}/100
                </dd>
              </div>
            </dl>
            {boss && (
              <button
                type="button"
                onClick={() => {
                  setSubTab('crew');
                  handleSelectChar(boss.id);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#9A6E27] bg-[#F2EAD7] px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#E6DAC0]"
              >
                <Briefcase className="h-3.5 w-3.5 text-[#9A6E27]" />
                <span>Boss Gear &amp; Demesne</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-Navigation Segmented Control */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-[#1C1917]/15 bg-[#E6DAC0]/75 p-1 sm:grid-cols-6">
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              setSubTab('crew');
            }}
            className={`min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'crew'
                ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Crew &amp; Dossiers
          </button>
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              setSubTab('personal');
            }}
            className={`min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'personal'
                ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                : personalCrisisCount > 0
                  ? 'text-[#8B1E1E] hover:bg-[#FAF5E8]/60'
                  : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Personal Life{personalCrisisCount > 0 ? ` (${personalCrisisCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              setSubTab('assignments');
            }}
            className={`min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'assignments'
                ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Assign ({activeAssignments.length})
          </button>
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              setSubTab('dynasty');
            }}
            className={`min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'dynasty'
                ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Dynasty &amp; Perks
          </button>
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              setSubTab('history');
            }}
            className={`min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'history'
                ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Dynasty History
          </button>
          <button
            type="button"
            onClick={() => {
              playTypewriterTick();
              setSubTab('social');
            }}
            className={`min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'social'
                ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Recruit &amp; Rumors
          </button>
        </div>
      </section>

      {subTab === 'personal' && onPersonalAction && (
        <PersonalLifePanel state={state} onPersonalAction={onPersonalAction} />
      )}

      {subTab === 'assignments' && (
        <AssignmentsPanel
          state={state}
          initialCharacterId={assignCharPreset}
          initialTerritoryId={assignTerrPreset}
          onDispatchAssignment={onDispatchAssignment}
          onRecallAssignment={onRecallAssignment}
        />
      )}

      {subTab === 'dynasty' && (
        <DynastyEmpirePanel
          state={state}
          mode="dynasty"
          onBecomeMadeBoss={onBecomeMadeBoss}
          onAdvanceEmpireTier={onAdvanceEmpireTier}
          onUnlockPerk={onUnlockPerk}
          onRecruitCandidate={onRecruitCandidate}
          onOpenDynastyHistory={() => {
            playTypewriterTick();
            setSubTab('history');
          }}
        />
      )}

      {subTab === 'history' && (
        <DynastyHistory
          state={state}
          onArrangeMarriage={onArrangeMarriage}
        />
      )}

      {subTab === 'social' && (
        <DynastyEmpirePanel
          state={state}
          mode="social"
          onBecomeMadeBoss={onBecomeMadeBoss}
          onAdvanceEmpireTier={onAdvanceEmpireTier}
          onUnlockPerk={onUnlockPerk}
          onRecruitCandidate={onRecruitCandidate}
        />
      )}

      {subTab === 'crew' && (
        <div className="space-y-5">
          <CareerHierarchyPanel
            state={state}
            onPaySponsorTribute={onPaySponsorTribute}
            onRequestRankAdvance={onRequestRankAdvance}
            onConveneCouncil={onConveneCouncil}
            onLobbyVoter={onLobbyVoter}
            onFinalizeCouncilVote={onFinalizeCouncilVote}
            onDismissCouncilVote={onDismissCouncilVote}
            onResolveSanction={onResolveSanction}
          />

          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-7">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                  {grouping.crewTerm} Roster, Made Members &amp; Associates
                </h3>
                <p className="text-xs text-[#57534E]">
                  {retainers.length === 0
                    ? 'You operate alone with zero crew members. Parley with Made officers below or recruit after winning a Crew Charter.'
                    : 'Tap any character to parley, promote, issue weapons, or inspect demesne rackets.'}
                </p>
                {retainers.length === 0 ? (
                  <div className="mt-2.5 rounded-xl border border-dashed border-[#1C1917]/20 bg-[#FAF5E8]/70 p-4 text-xs text-[#57534E]">
                    0 crew retainers under your command. Build opinion with Made contacts below or
                    in the World tab to receive an Associate offer, then climb to {getCareerRankLabel(archetype, 4)} to recruit your own crew.
                  </div>
                ) : (
                  <div className="mt-2.5 divide-y divide-[#1C1917]/12 rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8]">
                    {retainers.map((c) => {
                      const active = c.id === selectedChar?.id;
                      const charDem = computeCharacterDemesne(c, state);
                      const loadout = getCharacterLoadoutSummary(c);
                      const activeAsg = activeAssignments.find((a) => a.characterId === c.id);
                      const cRoleLabel = getHistoricalRoleLabel(archetype, c.role, c.rankTier);
                      return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectChar(c.id)}
                      className={`flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        active ? 'bg-[#E6DAC0]/75' : 'hover:bg-[#E6DAC0]/40'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <CharacterMugshot character={c} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-[#1C1917] truncate">
                              {c.name}
                            </span>
                            {c.isHeir && (
                              <span className="font-ledger text-[11px] font-semibold text-[#9A6E27]">
                                Heir
                              </span>
                            )}
                            {c.madeStatus === 'Sworn Partner' && (
                              <span className="font-ledger text-[11px] font-semibold text-[#235E4A]">
                                Partner
                              </span>
                            )}
                          </div>
                            <div className="text-xs text-[#57534E] truncate">
                              {cRoleLabel} · {c.madeStatus} · {charDem.directHoldings.length} Turf · Combat +
                              {loadout.combatPower}
                              {(c.imprisonedDays ?? 0) > 0
                                ? ` · In Prison (${c.imprisonedDays}d)`
                                : (c.injuredDays ?? 0) > 0
                                  ? ` · Injured (${c.injuredDays}d)`
                                  : ''}
                              {activeAsg ? ` · Deployed: ${activeAsg.category} (${activeAsg.daysRemaining}d)` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-ledger shrink-0">
                          <div
                            className={`text-sm font-bold ${
                              c.opinionOfPlayer >= 25
                                ? 'text-[#235E4A]'
                                : c.opinionOfPlayer < 0
                                  ? 'text-[#8B1E1E]'
                                  : 'text-[#9A6E27]'
                            }`}
                          >
                            {c.opinionOfPlayer > 0 ? `+${c.opinionOfPlayer}` : c.opinionOfPlayer}
                          </div>
                          <div className="text-[11px] text-[#57534E]">Opinion</div>
                        </div>
                      </button>
                    );
                  })}
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                  {career.rankTier < 2
                    ? 'Syndicate Bosses & Made Capos (Parley for Crew Access)'
                    : 'Rival Syndicate & Gang Leaders'}
                </h3>
                <div className="mt-2.5 divide-y divide-[#1C1917]/12 rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8]">
                  {rivalTargets.map((c) => {
                    const rf = state.factions.find((f) => f.id === c.factionId);
                    const charDem = computeCharacterDemesne(c, state);
                    const rRole = rf
                      ? getHistoricalRoleLabel(rf.archetype, c.role)
                      : c.role;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectChar(c.id)}
                        className={`flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                          c.id === selectedChar?.id ? 'bg-[#E6DAC0]/75' : 'hover:bg-[#E6DAC0]/40'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <CharacterMugshot character={c} size="sm" />
                          <div className="min-w-0">
                            <div className="font-display text-sm font-bold text-[#1C1917] truncate">
                              {c.name}
                            </div>
                            <div className="text-xs text-[#57534E] truncate">
                              {rf?.shortName} · {rRole} · Op{' '}
                              {c.opinionOfPlayer >= 0 ? `+${c.opinionOfPlayer}` : c.opinionOfPlayer} ·{' '}
                              {charDem.directHoldings.length} Turf
                            </div>
                          </div>
                        </div>
                        <span className="font-ledger text-xs font-semibold text-[#8B1E1E] shrink-0">
                          Parley / Dossier
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <aside className="hidden rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-5 lg:block lg:col-span-5 lg:sticky lg:top-[68px]">
              {renderCharacterSheet()}
            </aside>
          </div>
        </div>
      )}

      {sheetOpen && selectedChar && subTab === 'crew' && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="w-full max-h-[84vh] overflow-y-auto rounded-t-3xl border-t border-[#1C1917]/20 bg-[#FAF5E8] p-5 pb-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#1C1917]/20" />
            {renderCharacterSheet()}
          </div>
        </div>
      )}
    </div>
  );
};
