import {
  ASSIGNMENT_DEFS,
  evaluateAssignmentPreview,
  getTerritoryVenues,
} from '../data/assignmentCatalog';
import {
  DYNASTY_PERKS,
  EMPIRE_TIERS,
  generateRecruitPool,
  getEmpireTierDef,
} from '../data/dynastyCatalog';
import {ARMORY_CATALOG, createInventoryItemFromCatalog} from '../data/inventoryCatalog';
import {buildContextualDilemma} from '../data/interactiveEvents';
import {
  BLACK_MARKET_CATALOG,
  buildInventoryItemFromBlackMarketLot,
  getSyndicateBlackMarketQuotes,
} from '../data/blackMarketCatalog';
import {
  BREAKOUT_PLANS,
  buildDefaultVisualDirective,
  createIndictmentCase,
  evaluateBreakoutOdds,
  evaluateCourtAcquittalOdds,
  pickFacilityForCharacter,
} from '../data/justiceCatalog';
import {generateEraLocalGroups} from '../data/localGroupsCatalog';
import {buildCharacterDialogue, generateDailySocialDrama} from '../data/socialDialogue';
import {buildEscalatedStage2, buildStreetEncounter} from '../data/streetEncounters';
import {
  getCharacterTraitEffects,
  grantTraitToList,
  removeTraitFromList,
} from '../data/traitCatalog';
import {formatCampaignDate} from '../utils/storage';
import {
  computeCapoSkimRate,
  computeCrewPayroll,
  computeRouteEconomicsDetailed,
  computeSyndicateLedgerSummary,
  computeTerritoryEconomics,
  ERA_COMMODITY_PROFILES,
  getEraCommodityProfile,
  getFactionEconomicStanding,
  getLaunderingFeeRate,
  getSyndicateIntelProfiles,
  ROLE_MONTHLY_SALARY,
} from './economics';
import {
  getArchetypeHierarchy,
  getCareerRankLabel,
  getCareerRankStep,
  getGroupingNames,
  getHistoricalRoleLabel,
  mapRoleToRankTier,
  rankTierToCharacterRole,
} from '../data/historicalHierarchies';
import {
  buildPersonalDilemmaIfTriggered,
  performPersonalLifeAction,
  tickPersonalContactsDaily,
} from '../data/personalLifeCatalog';
import {
  applyEncounterStepToCampaign,
  buildInitialEncounterSimState,
  resolveEncounterStepLocally,
} from './encounterEngine';
import type {EncounterStepAiResponse} from '../services/backgroundAi';
import {
  buildCouncilInductionVote,
  evaluateCapabilityAccess,
  evaluateCrewOfferEligibility,
  evaluateDynastyPerkAccess,
  evaluateHierarchyAuthorization,
  getEffectiveArchetype,
  getNextRankRequirements,
  getPlayerCareer,
  getProtagonistCharacter,
  getSponsorCharacter,
  recalcCouncilVoteTotals,
} from './progression';
export type {SyndicateIntelProfile} from './economics';
export type {
  CapabilityGateResult,
  HierarchyAuthorizationInfo,
  NextRankStepInfo,
} from './progression';
export {
  applyEncounterStepToCampaign,
  buildCouncilInductionVote,
  buildInitialEncounterSimState,
  computeCapoSkimRate,
  computeCrewPayroll,
  computeRouteEconomicsDetailed,
  computeSyndicateLedgerSummary,
  computeTerritoryEconomics,
  ERA_COMMODITY_PROFILES,
  evaluateCapabilityAccess,
  evaluateCrewOfferEligibility,
  evaluateDynastyPerkAccess,
  evaluateHierarchyAuthorization,
  getArchetypeHierarchy,
  getCareerRankLabel,
  getCareerRankStep,
  getEffectiveArchetype,
  getEraCommodityProfile,
  getFactionEconomicStanding,
  getGroupingNames,
  getHistoricalRoleLabel,
  getLaunderingFeeRate,
  getNextRankRequirements,
  getPlayerCareer,
  getProtagonistCharacter,
  getSponsorCharacter,
  getSyndicateIntelProfiles,
  mapRoleToRankTier,
  rankTierToCharacterRole,
  recalcCouncilVoteTotals,
  resolveEncounterStepLocally,
  ROLE_MONTHLY_SALARY,
};
import type {
  ActivePlot,
  ActiveWrit,
  AiSceneVisualDirective,
  AssignmentActionId,
  AssignmentReport,
  BossOperationResult,
  BossOperationType,
  BreakoutMethod,
  CampaignState,
  CapabilityId,
  CharacterAssignment,
  CharacterEntity,
  CharacterRole,
  CharacterStats,
  ChronicleEntry,
  CommodityType,
  CourtCase,
  CrimeGazetteIssue,
  DilemmaChoice,
  DilemmaEvent,
  DiplomacyAction,
  DynastyHistoryEvent,
  DynastyPerkId,
  HeistOutcome,
  HierarchySanction,
  InventoryItem,
  LocalCrewNpc,
  MarriageAllianceRecord,
  MicroEncounterOption,
  PersonalActionType,
  PlotType,
  RouteMeetingAgenda,
  ScheduledConfrontation,
  SocialFeedEntry,
  SupplyRoute,
  SyndicateFaction,
  TerritoryNode,
} from '../types/game';

export function ensureLocalGroups(state: CampaignState): LocalCrewNpc[] {
  if (state.localGroups && state.localGroups.length > 0) {
    return state.localGroups;
  }
  return generateEraLocalGroups(state.eraId);
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export interface LawEnforcementImpact {
  tier: 'Low Profile' | 'Surveillance' | 'Crackdown' | 'Federal Manhunt';
  yieldPenaltyPct: number;
  monthlyHeatDelta: number;
  routeRiskPenalty: number;
  raidChance: number;
  summary: string;
}

export function getLawEnforcementImpact(notoriety: number): LawEnforcementImpact {
  if (notoriety >= 75) {
    return {
      tier: 'Federal Manhunt',
      yieldPenaltyPct: 35,
      monthlyHeatDelta: 5,
      routeRiskPenalty: 20,
      raidChance: 48,
      summary: '-35% turf intake · +5 heat/mo · +20% seizure risk · 48% raid chance',
    };
  }
  if (notoriety >= 50) {
    return {
      tier: 'Crackdown',
      yieldPenaltyPct: 18,
      monthlyHeatDelta: 3,
      routeRiskPenalty: 11,
      raidChance: 24,
      summary: '-18% turf intake · +3 heat/mo · +11% seizure risk · 24% raid chance',
    };
  }
  if (notoriety >= 25) {
    return {
      tier: 'Surveillance',
      yieldPenaltyPct: 8,
      monthlyHeatDelta: 1,
      routeRiskPenalty: 5,
      raidChance: 8,
      summary: '-8% turf intake · +1 heat/mo · +5% seizure risk · 8% raid chance',
    };
  }
  return {
    tier: 'Low Profile',
    yieldPenaltyPct: 0,
    monthlyHeatDelta: 0,
    routeRiskPenalty: 0,
    raidChance: 0,
    summary: 'Routine local patrols · Full turf yield',
  };
}

export function getPlayerFaction(state: CampaignState): SyndicateFaction {
  return (
    state.factions.find((f) => f.id === state.playerFactionId) ?? state.factions[0]
  );
}

export function getPlayerBoss(state: CampaignState): CharacterEntity | undefined {
  if (state.career?.protagonistId) {
    const prot = state.characters.find(
      (c) => c.id === state.career!.protagonistId && c.alive,
    );
    if (prot) return prot;
  }
  return state.characters.find(
    (c) => c.factionId === state.playerFactionId && c.role === 'Boss' && c.alive,
  );
}

export function getEffectiveCharacterStats(char: CharacterEntity): CharacterStats {
  const base = {...char.stats};
  const traitFx = getCharacterTraitEffects(char.traits ?? []);
  base.cunning += traitFx.statBonuses.cunning;
  base.ruthlessness += traitFx.statBonuses.ruthlessness;
  base.diplomacy += traitFx.statBonuses.diplomacy;
  base.logistics += traitFx.statBonuses.logistics;
  base.paranoia += traitFx.statBonuses.paranoia;

  for (const item of char.inventory ?? []) {
    if (!item.equipped) continue;
    if (item.statBonuses.cunning) base.cunning += item.statBonuses.cunning;
    if (item.statBonuses.ruthlessness) base.ruthlessness += item.statBonuses.ruthlessness;
    if (item.statBonuses.diplomacy) base.diplomacy += item.statBonuses.diplomacy;
    if (item.statBonuses.logistics) base.logistics += item.statBonuses.logistics;
    if (item.statBonuses.paranoia) base.paranoia += item.statBonuses.paranoia;
  }
  return {
    cunning: clamp(base.cunning, 1, 25),
    ruthlessness: clamp(base.ruthlessness, 1, 25),
    diplomacy: clamp(base.diplomacy, 1, 25),
    logistics: clamp(base.logistics, 1, 25),
    paranoia: clamp(base.paranoia, 1, 25),
  };
}

export function getCharacterLoadoutSummary(char: CharacterEntity): {
  combatPower: number;
  concealment: number;
  protection: number;
  equippedItems: InventoryItem[];
} {
  const equippedItems = (char.inventory ?? []).filter((i) => i.equipped);
  let combatPower = 0;
  let concealment = 0;
  let protection = 0;
  for (const item of equippedItems) {
    combatPower += item.combatPower;
    concealment += item.concealment;
    if (item.category === 'Protection') {
      protection += item.combatPower;
    }
  }
  return {combatPower, concealment, protection, equippedItems};
}

export interface CharacterDemesneHolding {
  territory: TerritoryNode;
  racketType: string;
  effectiveMonthlyYield: number;
  weeklyYield: number;
  dailyYield: number;
  capoBonusLabel: string;
  isDirectBossHolding: boolean;
}

export interface CharacterDemesneSummary {
  directHoldings: CharacterDemesneHolding[];
  vassalHoldings: CharacterDemesneHolding[];
  demesneLimit: number;
  overDemesneCount: number;
  overDemesnePenaltyPct: number;
  totalMonthlyRacketIncome: number;
  totalFrontTiers: number;
  averageLocalHeat: number;
}

export function hasDynastyPerk(
  state: CampaignState,
  perkId: DynastyPerkId,
): boolean {
  return (state.dynasty?.unlockedPerks ?? []).includes(perkId);
}

export function getEmpireProgress(state: CampaignState) {
  const tier = state.dynasty?.empireTier ?? 1;
  const current = getEmpireTierDef(tier);
  const next = EMPIRE_TIERS.find((t) => t.tier === tier + 1) ?? null;
  const boss = getPlayerBoss(state);
  const madeCount = state.characters.filter(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      c.role !== 'Boss' &&
      c.madeStatus !== 'Unmade',
  ).length;
  const ownedCount = state.territories.filter(
    (t) => t.controllerFactionId === state.playerFactionId,
  ).length;
  const renown = state.dynasty?.renown ?? 0;

  const career = getPlayerCareer(state);
  const canAdvanceTier =
    !!next &&
    career.rankTier >= next.minRankTier &&
    ownedCount >= next.minTurf &&
    madeCount >= next.minMadeMembers &&
    renown >= next.minRenown &&
    (boss?.madeStatus !== 'Unmade' || next.tier <= 1);

  return {
    current,
    next,
    madeCount,
    ownedCount,
    renown,
    canAdvanceTier,
  };
}

export function computeCharacterDemesne(
  char: CharacterEntity,
  state: CampaignState,
): CharacterDemesneSummary {
  const effStats = getEffectiveCharacterStats(char);
  const leImpact = getLawEnforcementImpact(state.notoriety ?? 20);
  const factionTerritories = state.territories.filter(
    (t) => t.controllerFactionId === char.factionId,
  );
  const isBoss =
    char.role === 'Boss' || char.id === state.career?.protagonistId;
  const empireDef = getEmpireTierDef(state.dynasty?.empireTier ?? 1);
  const dynastyDemesneBonus =
    isBoss && char.factionId === state.playerFactionId
      ? empireDef.demesneBonus + (hasDynastyPerk(state, 'grand_demesne') ? 2 : 0)
      : 0;
  const demesneLimit = isBoss
    ? 2 + Math.floor(effStats.logistics / 6) + dynastyDemesneBonus
    : 1 + Math.floor(effStats.logistics / 8);

  const directNodes: TerritoryNode[] = [];
  const vassalNodes: TerritoryNode[] = [];

  for (const node of factionTerritories) {
    const assignedCapo = state.characters.find(
      (c) =>
        c.id === node.assignedCapoId &&
        c.alive &&
        (c.imprisonedDays ?? 0) === 0 &&
        c.factionId === char.factionId,
    );
    if (isBoss) {
      if (!assignedCapo || assignedCapo.id === char.id) {
        directNodes.push(node);
      } else {
        vassalNodes.push(node);
      }
    } else if (assignedCapo?.id === char.id) {
      directNodes.push(node);
    }
  }

  const overDemesneCount = Math.max(0, directNodes.length - demesneLimit);
  const overDemesnePenaltyPct =
    overDemesneCount > 0 ? Math.min(45, overDemesneCount * 15) : 0;

  const toHolding = (
    node: TerritoryNode,
    isDirectBossHolding: boolean,
  ): CharacterDemesneHolding => {
    const assignedCapo = state.characters.find(
      (c) =>
        c.id === node.assignedCapoId &&
        c.alive &&
        (c.imprisonedDays ?? 0) === 0 &&
        c.factionId === char.factionId,
    );
    const capoEff = assignedCapo ? getEffectiveCharacterStats(assignedCapo) : null;
    const te = computeTerritoryEconomics(node, state);
    const effectiveMonthlyYield = te.netMonthlyDirty;
    return {
      territory: node,
      racketType: node.racketType,
      effectiveMonthlyYield,
      weeklyYield: Math.round(effectiveMonthlyYield / 4),
      dailyYield: Math.round(effectiveMonthlyYield / 30),
      capoBonusLabel: assignedCapo
        ? `${assignedCapo.name} (+${Math.round(capoEff!.logistics * 2.5)}%${
            te.skimRatePct > 0 ? ` · -${te.skimRatePct}% Skim` : ''
          })`
        : isDirectBossHolding
          ? 'Boss Direct (-10% Admin)'
          : 'Boss Direct (-10% Admin)',
      isDirectBossHolding,
    };
  };

  const directHoldings = directNodes.map((n) => toHolding(n, isBoss));
  const vassalHoldings = vassalNodes.map((n) => toHolding(n, false));
  const allRelevant = isBoss ? [...directHoldings, ...vassalHoldings] : directHoldings;
  const totalMonthlyRacketIncome = directHoldings.reduce(
    (sum, h) => sum + h.effectiveMonthlyYield,
    0,
  );
  const totalFrontTiers = allRelevant.reduce(
    (sum, h) => sum + h.territory.frontBusinessLevel,
    0,
  );
  const averageLocalHeat =
    allRelevant.length > 0
      ? Math.round(
          allRelevant.reduce((sum, h) => sum + h.territory.localHeat, 0) /
            allRelevant.length,
        )
      : 0;

  return {
    directHoldings,
    vassalHoldings,
    demesneLimit,
    overDemesneCount,
    overDemesnePenaltyPct,
    totalMonthlyRacketIncome,
    totalFrontTiers,
    averageLocalHeat,
  };
}

export function computeRouteEconomics(
  route: SupplyRoute,
  state: CampaignState,
): {
  grossDirty: number;
  bribeCost: number;
  effectiveRisk: number;
} {
  const det = computeRouteEconomicsDetailed(route, state);
  return {
    grossDirty: det.netDirty,
    bribeCost: det.bribeCost,
    effectiveRisk: det.effectiveRisk,
  };
}

export function computeLaunderingCapacity(state: CampaignState): number {
  const ownedNodes = state.territories.filter(
    (t) => t.controllerFactionId === state.playerFactionId,
  );
  const frontSum = ownedNodes.reduce((s, n) => s + n.frontBusinessLevel, 0);
  const consigliere = state.characters.find(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      (c.role === 'Consigliere' || c.role === 'Capo'),
  );
  const eff = consigliere ? getEffectiveCharacterStats(consigliere) : null;
  const logBonus = (eff?.logistics ?? 10) * 350;
  const shellMult = hasDynastyPerk(state, 'shell_holdings') ? 1.22 : 1;
  const flags = state.worldFlags ?? [];
  const flagBonus =
    (flags.includes('Offshore Shadow Clearing') ? 3000 : 0) +
    (flags.includes('Reformed Double-Entry Audit') ? 1800 : 0);
  return Math.round((4500 + frontSum * 3600 + logBonus + flagBonus) * shellMult);
}

export function computeCharacterOpinionBreakdown(
  char: CharacterEntity,
  faction: SyndicateFaction,
  boss: CharacterEntity | undefined,
  overDemesneCount = 0,
  hasIronOmerta = false,
): {total: number; modifiers: {label: string; delta: number}[]} {
  const mods = [...char.loyaltyModifiers];
  if (char.bloodOath) {
    mods.push({label: 'Blood Oath (Omertà)', delta: 12});
  }
  if (char.madeStatus === 'Sworn Partner') {
    mods.push({label: 'Sworn Partner Bond', delta: 14});
  } else if (char.madeStatus === 'Made') {
    mods.push({label: 'Made Member Standing', delta: 5});
  }
  if (hasIronOmerta) {
    mods.push({label: 'Dynasty Perk: Iron Omertà', delta: 12});
  }
  if (faction.dread >= 60) {
    mods.push({label: 'Fear of Boss Dread', delta: 10});
  } else if (faction.dread < 25) {
    mods.push({label: 'Perceived Weakness', delta: -10});
  }
  if (faction.respect >= 60) {
    mods.push({label: 'Syndicate Prestige', delta: 12});
  }
  if (char.playerHasHook) {
    mods.push({label: 'Leveraged Blackmail Hook', delta: 16});
  }
  if (char.holdsHookOnPlayer) {
    mods.push({label: 'Holds Dirt on Boss', delta: -12});
  }
  if (boss && char.traits.includes('Suspicious')) {
    mods.push({label: 'Paranoid Temperament', delta: -10});
  }
  if (faction.heat >= 60) {
    mods.push({label: 'Police Crackdown Panic', delta: -14});
  }
  if (overDemesneCount > 0) {
    mods.push({
      label: `Boss Over-Demesne (${overDemesneCount} excess)`,
      delta: -Math.min(20, overDemesneCount * 8),
    });
  }
  const bossEff = boss ? getEffectiveCharacterStats(boss) : null;
  const base = 10 + (bossEff ? Math.round((bossEff.diplomacy - 10) * 1.5) : 0);
  const sumMods = mods.reduce((acc, m) => acc + m.delta, 0);
  return {
    total: clamp(base + sumMods, -100, 100),
    modifiers: [{label: 'Boss Diplomacy Baseline', delta: base}, ...mods],
  };
}

function appendChronicle(
  state: CampaignState,
  headline: string,
  detail: string,
  tone: ChronicleEntry['tone'] = 'neutral',
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: `chron_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    dateLabel: formatCampaignDate(state.year, state.month, state.day),
    headline,
    detail,
    tone,
  };
  return [entry, ...state.chronicle].slice(0, 45);
}

function appendSocialFeed(
  state: CampaignState,
  entry: Omit<SocialFeedEntry, 'id' | 'dateLabel'>,
): SocialFeedEntry[] {
  const next: SocialFeedEntry = {
    ...entry,
    id: `soc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    dateLabel: formatCampaignDate(state.year, state.month, state.day),
  };
  return [next, ...(state.socialFeed ?? [])].slice(0, 30);
}

function appendDynastyHistory(
  state: CampaignState,
  entry: Omit<
    DynastyHistoryEvent,
    'id' | 'year' | 'month' | 'day' | 'dateLabel' | 'generation'
  >,
): void {
  const next: DynastyHistoryEvent = {
    ...entry,
    id: `dhist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    year: state.year,
    month: state.month,
    day: state.day,
    dateLabel: formatCampaignDate(state.year, state.month, state.day),
    generation: state.dynasty.generation,
  };
  state.dynasty.history = [next, ...(state.dynasty.history ?? [])].slice(0, 80);
}

function triggerBossDeathAndSuccession(
  state: CampaignState,
  fallenBoss: CharacterEntity | undefined,
  causeOfDeath: string,
): void {
  const playerFaction = getPlayerFaction(state);
  const ownedCount = state.territories.filter(
    (t) => t.controllerFactionId === state.playerFactionId,
  ).length;

  if (fallenBoss) {
    fallenBoss.alive = false;
    const spouse = fallenBoss.partnerId
      ? state.characters.find((c) => c.id === fallenBoss.partnerId)?.name
      : undefined;
    state.dynasty.ancestors = [
      {
        id: `anc_${fallenBoss.id}_${Date.now()}`,
        name: fallenBoss.name,
        alias: fallenBoss.alias,
        generation: state.dynasty.generation,
        yearsLabel: `To ${state.year}`,
        causeOfEnd: causeOfDeath,
        kills: fallenBoss.kills ?? 0,
        peakTurf: ownedCount,
        spouseName: spouse,
      },
      ...(state.dynasty.ancestors ?? []),
    ];
    appendDynastyHistory(state, {
      category: 'deceased_boss',
      title: `${fallenBoss.name} (“${fallenBoss.alias}”) Laid to Rest`,
      subtitle: `Generation ${state.dynasty.generation} Boss`,
      detail: causeOfDeath,
      bossName: fallenBoss.name,
      statsNote: `Peak ${ownedCount} Turf · ${fallenBoss.kills ?? 0} Hits${
        spouse ? ` · Spouse: ${spouse}` : ''
      }`,
    });
  }

  const roleRank: Record<CharacterRole, number> = {
    Boss: 0,
    Underboss: 1,
    Consigliere: 2,
    Capo: 3,
    Enforcer: 4,
    Soldier: 5,
    Associate: 6,
    'Corrupt Official': 7,
  };

  const candidates = state.characters
    .filter(
      (c) =>
        c.factionId === state.playerFactionId &&
        c.alive &&
        c.id !== fallenBoss?.id &&
        c.role !== 'Corrupt Official',
    )
    .sort((a, b) => {
      if (a.isHeir !== b.isHeir) return a.isHeir ? -1 : 1;
      const aPartner = a.madeStatus === 'Sworn Partner' || a.partnerId === fallenBoss?.id;
      const bPartner = b.madeStatus === 'Sworn Partner' || b.partnerId === fallenBoss?.id;
      if (aPartner !== bPartner) return aPartner ? -1 : 1;
      return roleRank[a.role] - roleRank[b.role];
    });

  if (candidates.length === 0) {
    state.gameOverReason = `${fallenBoss?.name ?? 'The Boss'} fell alone (${causeOfDeath}) with no heir, sworn partner, or surviving crew to carry ${state.dynasty.name}.`;
    state.chronicle = appendChronicle(
      state,
      `Dynasty Extinguished: ${state.dynasty.name}`,
      state.gameOverReason,
      'crisis',
    );
    return;
  }

  state.pendingSuccession = {
    fallenBossName: fallenBoss?.name ?? 'The Former Boss',
    fallenBossAlias: fallenBoss?.alias ?? 'Don',
    causeOfDeath,
    generation: state.dynasty.generation,
    candidateIds: candidates.map((c) => c.id),
  };

  state.chronicle = appendChronicle(
    state,
    `Boss Fallen: ${fallenBoss?.name ?? 'Syndicate Leader'}`,
    `${causeOfDeath}. ${candidates.length} eligible successor(s) await council confirmation—${playerFaction.shortName} braces for transition.`,
    'crisis',
  );
}

export function confirmSuccession(
  prev: CampaignState,
  successorId: string,
): CampaignState {
  if (!prev.pendingSuccession) return prev;
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const successor = state.characters.find(
    (c) => c.id === successorId && c.factionId === state.playerFactionId && c.alive,
  );
  if (!successor) return prev;

  const fallen = state.characters
    .filter((c) => c.factionId === state.playerFactionId && !c.alive)
    .slice(-1)[0];

  // Transfer fallen Boss's personal inventory to successor
  if (fallen && fallen.inventory.length > 0) {
    const inherited = fallen.inventory.map((it) => ({
      ...it,
      equipped: !successor.inventory.some((sIt) => sIt.category === it.category && sIt.equipped),
    }));
    successor.inventory = [...successor.inventory, ...inherited];
    fallen.inventory = [];
  }

  for (const c of state.characters) {
    if (c.factionId === state.playerFactionId && c.role === 'Boss' && c.alive) {
      c.role = 'Capo';
    }
    if (c.factionId === state.playerFactionId) {
      c.isHeir = false;
    }
  }

  successor.role = 'Boss';
  successor.madeStatus = successor.madeStatus === 'Unmade' ? 'Made' : successor.madeStatus;
  successor.partnerId = null;

  const anointed = hasDynastyPerk(state, 'anointed_lineage');
  if (!anointed) {
    faction.dread = clamp(faction.dread - 10, 10, 100);
    faction.respect = clamp(faction.respect - 6, 10, 100);
  }

  for (const c of state.characters) {
    if (c.factionId === state.playerFactionId && c.alive && c.role !== 'Boss') {
      if (anointed) {
        c.loyaltyModifiers.push({label: 'Anointed Lineage Transition', delta: 15});
      } else if (c.opinionOfPlayer < 0) {
        c.loyaltyModifiers.push({label: 'Contested Succession Doubts', delta: -8});
      }
      c.opinionOfPlayer = computeCharacterOpinionBreakdown(
        c,
        faction,
        successor,
        0,
        hasDynastyPerk(state, 'iron_omerta'),
      ).total;
    }
  }

  state.dynasty.generation += 1;
  state.dynasty.renown += 15;
  state.pendingSuccession = null;

  state.chronicle = appendChronicle(
    state,
    `Generation ${state.dynasty.generation}: ${successor.name} Takes the Chair`,
    `Assuming ${state.dynasty.name} leadership after ${prev.pendingSuccession.fallenBossName}.`,
    'gain',
  );
  appendDynastyHistory(state, {
    category: 'milestone',
    title: `Generation ${state.dynasty.generation}: ${successor.name} Assumes the Chair`,
    subtitle: `${state.dynasty.name} Succession`,
    detail: `Confirmed by family capos after ${prev.pendingSuccession.fallenBossName}.`,
    bossName: successor.name,
    renownDelta: 15,
    statsNote: `${successor.madeStatus}`,
  });
  state.socialFeed = appendSocialFeed(state, {
    speakerName: successor.name,
    kind: 'promotion',
    quote: `"Pour one out for ${prev.pendingSuccession.fallenBossName}. The books stay open, and nobody tests our block while I sit here."`,
    summary: `${successor.name} assumed command of ${state.dynasty.name}.`,
  });

  return state;
}

function generateMonthlyDilemma(state: CampaignState): DilemmaEvent | null {
  return buildContextualDilemma(state, 0);
}

function stepOneDay(prev: CampaignState): CampaignState {
  if (prev.gameOverReason) return prev;

  const state: CampaignState = structuredClone(prev);
  state.day = (state.day ?? 1) + 1;
  const monthRolled = state.day > 30;
  if (monthRolled) {
    state.day = 1;
    state.turnCount += 1;
    state.month += 1;
    if (state.month > 12) {
      state.month = 1;
      state.year += 1;
      for (const c of state.characters) {
        if (c.alive) c.age += 1;
      }
    }
  }

  const playerFaction = getPlayerFaction(state);
  const empireDef = getEmpireTierDef(state.dynasty?.empireTier ?? 1);
  if (state.career) {
    if ((state.career.offerCooldownDays ?? 0) > 0) {
      state.career.offerCooldownDays = Math.max(
        0,
        (state.career.offerCooldownDays ?? 0) - 1,
      );
    }
    if (
      !state.career.hasHeldTurf &&
      state.territories.some((t) => t.controllerFactionId === state.playerFactionId)
    ) {
      state.career.hasHeldTurf = true;
    }
  }
  let boss = getPlayerBoss(state);
  const bossEff = boss ? getEffectiveCharacterStats(boss) : null;
  const bossImprisoned = (boss?.imprisonedDays ?? 0) > 0;
  const hasFreeRelay = state.characters.some(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      (c.imprisonedDays ?? 0) === 0 &&
      (c.role === 'Underboss' || c.role === 'Consigliere'),
  );
  const prisonOpPenalty =
    bossImprisoned && !hasFreeRelay && !hasDynastyPerk(state, 'commission_hegemon') ? 1 : 0;
  state.maxBossActionsPerDay = clamp(
    2 +
      (bossEff && (bossEff.cunning >= 16 || bossEff.logistics >= 17) ? 1 : 0) +
      empireDef.dailyOpsBonus +
      (hasDynastyPerk(state, 'commission_hegemon') ? 1 : 0) -
      prisonOpPenalty,
    1,
    4,
  );
  state.bossActionsRemaining = state.maxBossActionsPerDay;

  // Recover injured operatives daily, tick prison sentences & local gang/NPC cooldowns
  for (const c of state.characters) {
    const curDays = c.injuredDays ?? (c.injuredMonths ?? 0) * 30;
    if (curDays > 0) {
      c.injuredDays = Math.max(0, curDays - 1);
      c.injuredMonths = Math.ceil(c.injuredDays / 30);
    }

    if (c.alive && (c.imprisonedDays ?? 0) > 0) {
      c.imprisonedDays = Math.max(0, (c.imprisonedDays ?? 0) - 1);
      if (c.imprisonedDays === 0) {
        const formerFacility = c.prisonFacility ?? 'Federal Penitentiary';
        c.prisonFacility = undefined;
        c.convictionCharge = undefined;
        if (c.factionId === state.playerFactionId) {
          c.loyaltyModifiers.push({label: 'Kept Omertà Inside Prison', delta: 8});
          c.opinionOfPlayer = computeCharacterOpinionBreakdown(
            c,
            playerFaction,
            boss,
            0,
            hasDynastyPerk(state, 'iron_omerta'),
          ).total;
          state.dynasty.renown += 8;
          state.chronicle = appendChronicle(
            state,
            `Released from Prison: ${c.name}`,
            `${c.name} walked out of ${formerFacility} with omertà intact (+8 Dynasty Renown).`,
            'gain',
          );
          state.socialFeed = appendSocialFeed(state, {
            speakerName: c.name,
            kind: 'promotion',
            quote: `"Did my time without singing a single bar. Back on the avenue, Boss."`,
            summary: `${c.name} completed sentence at ${formerFacility}.`,
          });
        }
      } else if (
        c.factionId === state.playerFactionId &&
        c.role !== 'Boss' &&
        c.opinionOfPlayer < -5 &&
        c.madeStatus !== 'Sworn Partner' &&
        !hasDynastyPerk(state, 'iron_omerta') &&
        state.day % 10 === 0
      ) {
        const ratRoll = ((state.turnCount * 37 + state.day * 13 + c.name.length * 7) % 100) + 1;
        if (ratRoll <= 32) {
          state.notoriety = clamp((state.notoriety ?? 20) + 6, 0, 100);
          state.globalHeat = clamp(state.globalHeat + 4, 0, 100);
          for (const oc of state.courtCases ?? []) {
            oc.evidenceStrength = clamp(oc.evidenceStrength + 10, 10, 98);
            oc.witnessStrength = clamp(oc.witnessStrength + 8, 10, 98);
          }
          state.chronicle = appendChronicle(
            state,
            `Cellblock Informant Rumor: ${c.name}`,
            `Disgruntled ${c.name} met federal detectives inside ${c.prisonFacility ?? 'prison'} (+6 Notoriety, stronger state evidence). Smuggle comforts or silence the leak.`,
            'crisis',
          );
          state.socialFeed = appendSocialFeed(state, {
            speakerName: c.name,
            kind: 'betrayal',
            quote: `"If nobody sends envelopes to this tier soon, maybe the AUSA listens better..."`,
            summary: `${c.name} may flip in prison if opinion stays negative!`,
          });
        }
      }
    }
  }
  state.localGroups = ensureLocalGroups(state);
  for (const lg of state.localGroups) {
    if (lg.cooldownDays > 0) {
      lg.cooldownDays = Math.max(0, lg.cooldownDays - 1);
    }
  }

  // 1. Daily Territory Racket Trickle, Capo Skimming, Front/Garrison Upkeep & Crew Payroll
  state.notoriety = clamp(state.notoriety ?? 20, 0, 100);
  const leImpact = getLawEnforcementImpact(state.notoriety);
  const bossDemesne = boss ? computeCharacterDemesne(boss, state) : null;
  const overDemesneCount = bossDemesne?.overDemesneCount ?? 0;

  let dailyRacketDirty = 0;
  let dailySkimLoss = 0;
  let dailyFrontNetClean = 0;
  for (const node of state.territories) {
    if (node.controllerFactionId === state.playerFactionId) {
      const te = computeTerritoryEconomics(node, state);
      dailyRacketDirty += Math.round(te.netMonthlyDirty / 30);
      dailySkimLoss += Math.round(te.skimMonthlyDirty / 30);
      dailyFrontNetClean += Math.round(te.netCleanContribution / 30);
    }
  }
  const payroll = computeCrewPayroll(state);

  // 2. Weekly Smuggling Corridor Dispatch, Chokepoint Tolls & Structuring Check (days 7, 14, 21, 28)
  let weeklyRouteDirty = 0;
  let weeklyRouteBribes = 0;
  let interceptedCount = 0;
  const activeRoutes = state.routes.filter((r) => r.active);
  if (state.day % 7 === 0) {
    for (const route of activeRoutes) {
      const econ = computeRouteEconomicsDetailed(route, state);
      weeklyRouteBribes += Math.round(econ.bribeCost / 4);

      // Chokepoint tolls flow directly into rival syndicates' warchests!
      for (const legToll of econ.tollsByFaction) {
        if (legToll.status === 'Toll' || legToll.status === 'Pact Cut') {
          const rf = state.factions.find((f) => f.id === legToll.factionId);
          if (rf) {
            rf.treasuryDirty += Math.round(legToll.amount / 4);
          }
        }
      }

      const roll =
        ((state.turnCount * 37 + state.day * 13 + route.name.length * 19) % 100) + 1;
      if (roll <= econ.effectiveRisk) {
        interceptedCount += 1;
        const blockadedLeg = econ.tollsByFaction.find((l) => l.status === 'Blockade');
        if (blockadedLeg) {
          const hijacker = state.factions.find((f) => f.id === blockadedLeg.factionId);
          const hijackedCut = Math.max(400, Math.round(econ.wholesaleCost / 5));
          if (hijacker) {
            hijacker.treasuryDirty += hijackedCut;
          }
          state.notoriety = clamp(state.notoriety + 2, 0, 100);
          state.chronicle = appendChronicle(
            state,
            `Shipment Hijacked on ${route.name}`,
            `${hijacker?.shortName ?? 'Vendetta rivals'} ambushed ${route.commodity} cargo at ${blockadedLeg.leg} blockade (+$${hijackedCut.toLocaleString()} rival take).`,
            'crisis',
          );
        } else {
          state.globalHeat = clamp(state.globalHeat + 3, 0, 100);
          state.notoriety = clamp(state.notoriety + 2, 0, 100);
          state.economicStability = clamp(state.economicStability - 2, 0, 100);
          state.chronicle = appendChronicle(
            state,
            `Shipment Seized on ${route.name}`,
            `Authorities intercepted weekly ${route.commodity} cargo (${econ.effectiveRisk}% exposure).`,
            'warning',
          );
        }
      } else {
        weeklyRouteDirty += Math.round(econ.netDirty / 4);
      }
    }

    // Weekly turf heat drift driven by Notoriety tier
    for (const node of state.territories) {
      if (node.controllerFactionId === state.playerFactionId) {
        const weeklyHeatShift = state.notoriety >= 65 ? 1 : state.notoriety < 35 ? -1 : 0;
        node.localHeat = clamp(node.localHeat + weeklyHeatShift, 4, 95);
      }
    }
    if (interceptedCount === 0 && weeklyRouteDirty > 0) {
      state.chronicle = appendChronicle(
        state,
        `Weekly Smuggling Clearance (Week ${Math.ceil(state.day / 7)})`,
        `${activeRoutes.length} active corridor(s) netted +$${weeklyRouteDirty.toLocaleString()} dirty street intake.`,
        'gain',
      );
    }

    // Weekly Capo Skimming warning if disloyal Capos are pocketing significant racket money
    if (dailySkimLoss * 7 >= 350) {
      state.chronicle = appendChronicle(
        state,
        'Capo Skimming Detected on Street Books',
        `Disloyal lieutenants skimmed ~$${(dailySkimLoss * 7).toLocaleString()}/wk from district collections. Appease, blackmail, or replace them.`,
        'warning',
      );
    }

    // IRS / Treasury Unwashed Cash Structuring Scrutiny when hoarded dirty cash far exceeds front laundering cap
    state.launderingCapacity = computeLaunderingCapacity(state);
    if (playerFaction.treasuryDirty > state.launderingCapacity * 1.45) {
      state.notoriety = clamp(state.notoriety + 2, 0, 100);
      state.globalHeat = clamp(state.globalHeat + 2, 0, 100);
      state.chronicle = appendChronicle(
        state,
        'Treasury Audit Alert: Excess Unwashed Cash',
        `Hoarding $${playerFaction.treasuryDirty.toLocaleString()} dirty cash above $${state.launderingCapacity.toLocaleString()}/mo front capacity drew +2 Notoriety & +2 Heat.`,
        'warning',
      );
    }
  }

  // 3. Daily Laundering Conversion, Payroll & Clean Solvency
  state.launderingCapacity = computeLaunderingCapacity(state);
  const addedDirty = Math.max(0, dailyRacketDirty + weeklyRouteDirty);
  playerFaction.treasuryDirty += addedDirty;

  const dailyLaunderCap = Math.round(state.launderingCapacity / 30);
  const launderedAmount = Math.min(playerFaction.treasuryDirty, dailyLaunderCap);
  const launderFeeRate = getLaunderingFeeRate(state);
  const launderFee = Math.round(launderedAmount * launderFeeRate);
  const yakuzaFrontBoost =
    getEffectiveArchetype(state) === 'yakuza' && dailyFrontNetClean > 0
      ? Math.round(dailyFrontNetClean * 0.15)
      : 0;
  playerFaction.treasuryDirty -= launderedAmount;
  playerFaction.treasuryClean +=
    launderedAmount -
    launderFee -
    weeklyRouteBribes +
    dailyFrontNetClean +
    yakuzaFrontBoost -
    payroll.totalDaily;

  if (playerFaction.treasuryClean < 0) {
    const shortfall = Math.abs(playerFaction.treasuryClean);
    playerFaction.treasuryClean = 0;
    if (playerFaction.treasuryDirty >= shortfall * 2) {
      playerFaction.treasuryDirty -= shortfall * 2;
    } else {
      // Genuine Payroll Arrears! Crew unrest & officials drop heat cover
      playerFaction.treasuryDirty = 0;
      playerFaction.respect = clamp(playerFaction.respect - 1, 0, 100);
      if (state.day % 7 === 0) {
        state.notoriety = clamp(state.notoriety + 2, 0, 100);
        for (const c of state.characters) {
          if (c.factionId === state.playerFactionId && c.alive && c.role !== 'Boss') {
            c.loyaltyModifiers.push({label: 'Missed Crew Payroll', delta: -4});
          }
        }
        state.chronicle = appendChronicle(
          state,
          'Crew Payroll Arrears!',
          'Clean and dirty coffers ran dry—lieutenants lost loyalty (-4) and corrupt officials let Notoriety slip (+2).',
          'crisis',
        );
      }
    }
  }

  // 4. Advance Active Plots Daily
  const remainingPlots: ActivePlot[] = [];
  for (const plot of state.plots) {
    const nextDays = (plot.daysRemaining ?? plot.monthsRemaining * 30) - 1;
    plot.daysRemaining = nextDays;
    plot.monthsRemaining = Math.max(0, Math.ceil(nextDays / 30));
    if (nextDays <= 0) {
      const roll = ((state.turnCount * 53 + state.day * 11 + plot.power * 7) % 100) + 1;
      const succeeded = roll <= plot.successChance;
      if (succeeded) {
        if (plot.type === 'Assassinate') {
          const target = state.characters.find((c) => c.id === plot.targetId);
          if (target) {
            target.alive = false;
            playerFaction.dread = clamp(playerFaction.dread + 10, 0, 100);
            state.globalHeat = clamp(state.globalHeat + 7, 0, 100);
            state.notoriety = clamp(state.notoriety + 9, 0, 100);
            state.chronicle = appendChronicle(
              state,
              `Contract Fulfilled: ${target.name} Eliminated`,
              `Silent operatives struck in the dark. Rivals whisper of ${playerFaction.shortName}'s reach (+9 Notoriety).`,
              'gain',
            );
            const rivalFac = state.factions.find((f) => f.id === target.factionId);
            if (rivalFac && target.role === 'Boss') {
              rivalFac.dread = clamp(rivalFac.dread - 14, 0, 100);
              rivalFac.heat = clamp(rivalFac.heat + 8, 0, 100);
            }
          }
        } else if (plot.type === 'Fabricate Hook') {
          const target = state.characters.find((c) => c.id === plot.targetId);
          if (target) {
            target.playerHasHook = true;
            state.chronicle = appendChronicle(
              state,
              `Blackmail Dossier Secured on ${target.name}`,
              `Signed receipts and wire transcripts now bind ${target.name} to your will.`,
              'gain',
            );
          }
        } else if (plot.type === 'Bribe Judge') {
          state.globalHeat = clamp(state.globalHeat - 14, 0, 100);
          state.notoriety = clamp(state.notoriety - 18, 0, 100);
          playerFaction.heat = clamp(playerFaction.heat - 14, 0, 100);
          state.underworldInfluence = clamp(state.underworldInfluence + 5, 0, 100);
          state.chronicle = appendChronicle(
            state,
            'Appellate Indictments Quashed (-18 Notoriety)',
            'Bribed magistrates sealed key wiretap affidavits, rolling back task-force scrutiny.',
            'gain',
          );
        } else if (plot.type === 'Subvert Turf') {
          const node = state.territories.find((t) => t.id === plot.targetId);
          if (node) {
            node.controllerFactionId = state.playerFactionId;
            node.defense = clamp(node.defense - 12, 20, 100);
            state.underworldInfluence = clamp(state.underworldInfluence + 6, 0, 100);
            state.chronicle = appendChronicle(
              state,
              `${node.name} Flipped to ${playerFaction.shortName}`,
              'Defectors opened warehouse gates overnight, transferring local rackets without a street war.',
              'gain',
            );
          }
        } else if (plot.type === 'Launder Surge') {
          const bonus = Math.min(playerFaction.treasuryDirty, 15000);
          playerFaction.treasuryDirty -= bonus;
          playerFaction.treasuryClean += Math.round(bonus * 0.92);
          state.chronicle = appendChronicle(
            state,
            'Offshore Trust Batch Cleared',
            `Converted $${bonus.toLocaleString()} dirty street bills into clean capital.`,
            'gain',
          );
        }
      } else {
        state.globalHeat = clamp(state.globalHeat + 6, 0, 100);
        playerFaction.respect = clamp(playerFaction.respect - 4, 0, 100);
        state.chronicle = appendChronicle(
          state,
          `Scheme Compromised: ${plot.targetLabel}`,
          'Operatives burned cover and barely escaped surveillance; heat increased.',
          'warning',
        );
      }
    } else {
      remainingPlots.push(plot);
    }
  }
  state.plots = remainingPlots;

  // 4b. Advance Active Character Assignments & Trigger Dynamic Environmental Encounters
  const remainingAssignments: CharacterAssignment[] = [];
  for (const assign of state.assignments ?? []) {
    const operative = state.characters.find(
      (c) => c.id === assign.characterId && c.factionId === state.playerFactionId && c.alive,
    );
    const node = state.territories.find((t) => t.id === assign.territoryId);
    if (!operative || !node) {
      continue;
    }

    assign.daysRemaining = Math.max(0, assign.daysRemaining - 1);
    const opEff = getEffectiveCharacterStats(operative);
    const opLoadout = getCharacterLoadoutSummary(operative);
    const ownerFac = state.factions.find((f) => f.id === node.controllerFactionId);
    const isOwnTurf = node.controllerFactionId === state.playerFactionId;
    const vendettaHere = !isOwnTurf && ownerFac?.treatyStatus === 'Vendetta';
    const anyVendetta = state.factions.some((f) => !f.annexed && f.treatyStatus === 'Vendetta');

    // Dynamic Environmental Encounter while deployed
    if (assign.daysRemaining > 0 && operative.alive) {
      const encRoll =
        ((state.turnCount * 29 +
          state.day * 19 +
          operative.name.length * 11 +
          node.id.length * 7 +
          assign.actionId.length * 13) %
          100) +
        1;
      const envTriggerChance =
        (assign.category === 'Warfare' ? 34 : assign.category === 'Mission' ? 24 : 14) +
        (vendettaHere || (anyVendetta && assign.category === 'Warfare') ? 16 : 0) +
        (state.notoriety >= 60 ? 12 : 0) +
        (node.localHeat >= 50 ? 10 : 0);

      if (encRoll <= envTriggerChance) {
        const escort = hasDynastyPerk(state, 'bulletproof_escort');
        if (vendettaHere || assign.category === 'Warfare') {
          const opCombat = opEff.ruthlessness + opLoadout.combatPower * 1.6;
          const threat = node.defense * 0.28 + 10;
          if (opCombat >= threat) {
            operative.kills = (operative.kills ?? 0) + 1;
            assign.successChance = clamp(assign.successChance + 6, 15, 95);
            state.dynasty.renown += 4;
            const note = `Day ${assign.daysTotal - assign.daysRemaining}: Repelled rival gunmen at ${assign.venueName} (+6% odds, +1 Kill).`;
            assign.encounterLog = [note, ...assign.encounterLog].slice(0, 6);
            state.socialFeed = appendSocialFeed(state, {
              speakerName: operative.name,
              kind: 'banter',
              quote: `"Caught rival lookouts outside ${assign.venueName}. They won’t be reporting back."`,
              summary: `${operative.name} won a skirmish during ${assign.title} in ${node.name}.`,
            });
          } else {
            const woundDays = Math.max(2, (escort ? 3 : 6) - Math.floor(opLoadout.protection / 2));
            operative.injuredDays = (operative.injuredDays ?? 0) + woundDays;
            operative.injuredMonths = Math.ceil(operative.injuredDays / 30);
            operative.scars = (operative.scars ?? 0) + 1;
            assign.successChance = clamp(assign.successChance - 7, 15, 95);
            const note = `Day ${assign.daysTotal - assign.daysRemaining}: Ambushed near ${assign.venueName} (${woundDays}d wounds, -7% odds).`;
            assign.encounterLog = [note, ...assign.encounterLog].slice(0, 6);

            if (operative.injuredDays >= 18 && opLoadout.protection < 3 && !escort) {
              if (operative.role === 'Boss') {
                triggerBossDeathAndSuccession(
                  state,
                  operative,
                  `Killed leading ${assign.title} at ${assign.venueName}`,
                );
                continue;
              } else {
                operative.alive = false;
                state.chronicle = appendChronicle(
                  state,
                  `Operative Fallen in Action: ${operative.name}`,
                  `${operative.name} fell defending position at ${assign.venueName} (${node.name}) during ${assign.title}.`,
                  'crisis',
                );
                continue;
              }
            }
          }
        } else if (state.notoriety >= 50 || node.localHeat >= 45) {
          if (assign.venueType === 'hideout') {
            assign.successChance = clamp(assign.successChance + 5, 15, 95);
            const note = `Day ${assign.daysTotal - assign.daysRemaining}: Police sweep missed hidden cellar at ${assign.venueName} (+5% odds).`;
            assign.encounterLog = [note, ...assign.encounterLog].slice(0, 6);
          } else if (playerFaction.treasuryDirty >= 800) {
            playerFaction.treasuryDirty -= 800;
            const note = `Day ${assign.daysTotal - assign.daysRemaining}: Paid $800 street cash to wave off patrol inspection at ${assign.venueName}.`;
            assign.encounterLog = [note, ...assign.encounterLog].slice(0, 6);
          } else {
            node.localHeat = clamp(node.localHeat + 6, 4, 95);
            state.notoriety = clamp(state.notoriety + 4, 0, 100);
            assign.successChance = clamp(assign.successChance - 5, 15, 95);
            const note = `Day ${assign.daysTotal - assign.daysRemaining}: Task-force checkpoint near ${assign.venueName} (+6% Heat, +4 Notoriety).`;
            assign.encounterLog = [note, ...assign.encounterLog].slice(0, 6);
          }
        } else if (operative.role !== 'Boss' && operative.opinionOfPlayer < 0) {
          const skim = Math.min(playerFaction.treasuryDirty, 650);
          playerFaction.treasuryDirty -= skim;
          const note = `Day ${assign.daysTotal - assign.daysRemaining}: Disloyal hesitation—$${skim} went missing from ${assign.venueName} expenses.`;
          assign.encounterLog = [note, ...assign.encounterLog].slice(0, 6);
        } else if (!state.activeEvent && !state.pendingSuccession && state.day % 4 === 0) {
          // Spawn an interactive tactical Field Encounter dilemma with artwork, mugshot & branching sub-event!
          state.activeEvent = {
            id: `evt_assign_${state.turnCount}_${state.day}`,
            title: `Field Encounter at ${assign.venueName}`,
            category: assign.category === 'Mission' ? 'Syndicate' : 'Law Enforcement',
            sceneKey: assign.category === 'Mission' ? 'parley' : 'raid',
            featuredCharacterId: operative.id,
            triggerContext: `Active ${assign.category}: ${assign.title} (${node.name})`,
            stage: 1,
            description: `${operative.name} radios from ${assign.venueName} (${node.name}) during "${assign.title}": ${
              assign.category === 'Mission'
                ? 'a corrupt customs courier just stepped into the back office carrying unsealed books.'
                : 'rival enforcers and plainclothes detectives are converging two blocks away.'
            }`,
            choices: [
              {
                id: 'enc_press_hard',
                label: 'Order Bold Strike Through the Front Door',
                requirementText: 'Requires Boss Ruthlessness ≥ 12',
                minStat: {stat: 'ruthlessness', value: 12},
                futureImpactLabel: 'Branches Into Immediate Vault Sub-Event',
                outcomeSummary: 'Crew breached the back room—seizing raw cash and locked ledgers.',
                effects: {
                  dirtyCash: 2200,
                  dread: 6,
                  notoriety: 5,
                  renown: 8,
                },
                subEvent: {
                  id: `sub_assign_vault_${state.day}`,
                  title: `Sub-Event: Locked Safe Inside ${assign.venueName}`,
                  sceneKey: 'ambush',
                  featuredCharacterId: operative.id,
                  contextTag: `${operative.name} has 90 seconds before backup arrives`,
                  description: `Behind a false oak panel, ${operative.name} finds a safe containing unwashed bills and municipal payoff tapes.`,
                  choices: [
                    {
                      id: 'sub_grab_tapes',
                      label: 'Take the Payoff Tapes for Long-Term Shield',
                      futureImpactLabel: '-7 Notoriety · -5 Heat · +15% Turf Defense',
                      outcomeSummary: 'Blackmail tapes silenced precinct interference across the district.',
                      effects: {
                        notoriety: -7,
                        heat: -5,
                        territoryId: node.id,
                        territoryDefenseDelta: 15,
                      },
                    },
                    {
                      id: 'sub_crack_cash',
                      label: 'Crack the Cash Box & Torch the Ledger',
                      futureImpactLabel: '+$3,000 Dirty Cash · Street-Hardened Operative',
                      outcomeSummary: 'Extracted $3,000 street cash as the fire escape clattered behind you.',
                      effects: {
                        dirtyCash: 3000,
                        grantTraitToTarget: 'Street-Hardened',
                        targetCharacterId: operative.id,
                      },
                    },
                  ],
                },
              },
              {
                id: 'enc_grease_palms',
                label: 'Wire $1,000 Clean to Clear the Block',
                minCleanCash: 1000,
                requirementText: 'Costs $1,000 Clean',
                futureImpactLabel: '-5 Notoriety · -4 Heat · +5 Renown',
                outcomeSummary: 'Buys silence cleanly and cools district Notoriety.',
                effects: {
                  cleanCash: -1000,
                  notoriety: -5,
                  heat: -4,
                  renown: 5,
                },
              },
              {
                id: 'enc_hold_cover',
                label: 'Wait Out the Sweep Under Deep Cover',
                futureImpactLabel: '+2 Respect · -2 Global Heat',
                outcomeSummary: 'Protects operative safety and keeps heat contained.',
                effects: {
                  respect: 2,
                  heat: -2,
                },
              },
            ],
          };
          const note = `Day ${assign.daysTotal - assign.daysRemaining}: Urgent field dispatch awaited Boss orders from ${assign.venueName}.`;
          assign.encounterLog = [note, ...assign.encounterLog].slice(0, 6);
        }
      }
    }

    if (assign.daysRemaining > 0) {
      remainingAssignments.push(assign);
      continue;
    }

    // Assignment Resolution on Completion!
    const resolveRoll =
      ((state.turnCount * 47 +
        state.day * 23 +
        operative.name.length * 13 +
        node.name.length * 9 +
        assign.actionId.length * 17) %
        100) +
      1;
    const succeeded = resolveRoll <= assign.successChance;
    let summary = '';
    const escort = hasDynastyPerk(state, 'bulletproof_escort');

    if (assign.actionId === 'front_audit') {
      if (succeeded) {
        const cleaned = Math.min(playerFaction.treasuryDirty, 3400);
        playerFaction.treasuryDirty -= cleaned;
        const stabilityBonus = Math.round((state.economicStability / 100) * 1400);
        const netClean = Math.round(cleaned * 0.94) + 1200 + stabilityBonus;
        playerFaction.treasuryClean += netClean;
        node.localHeat = clamp(node.localHeat - 6, 4, 95);
        operative.stats.logistics = clamp(operative.stats.logistics + 1, 1, 22);
        state.dynasty.renown += 6;
        summary = `Cleared $${netClean.toLocaleString()} clean via ${assign.venueName}, cooled heat (-6%), and raised ${operative.name}'s Logistics.`;
      } else {
        const fine = Math.min(playerFaction.treasuryClean, 700);
        playerFaction.treasuryClean -= fine;
        node.localHeat = clamp(node.localHeat + 4, 4, 95);
        summary = `Tax inspectors flagged receipts at ${assign.venueName} (-$${fine} clean, +4% local heat).`;
      }
    } else if (assign.actionId === 'stockpile_guard') {
      if (succeeded) {
        node.defense = clamp(node.defense + 10, 15, 100);
        node.localHeat = clamp(node.localHeat - 4, 4, 95);
        playerFaction.treasuryDirty += 2400;
        state.dynasty.renown += 5;
        summary = `Locked down ${assign.venueName}: +10% Defense, +$2,400 recovered dirty stock, -4% Heat.`;
      } else {
        node.defense = clamp(node.defense - 5, 15, 100);
        summary = `Pilferers slipped past pickets at ${assign.venueName} (-5% Defense).`;
      }
    } else if (assign.actionId === 'cool_precinct') {
      if (succeeded) {
        const perkMult = hasDynastyPerk(state, 'bribed_precincts') ? 1.3 : 1;
        const heatDrop = Math.round(16 * perkMult);
        const notorDrop = Math.round(10 * perkMult);
        node.localHeat = clamp(node.localHeat - heatDrop, 4, 95);
        state.notoriety = clamp(state.notoriety - notorDrop, 0, 100);
        state.globalHeat = clamp(state.globalHeat - 6, 0, 100);
        state.dynasty.renown += 5;
        summary = `Precinct captains pocketed envelopes at ${assign.venueName}: -${heatDrop}% District Heat, -${notorDrop} Notoriety.`;
      } else {
        state.notoriety = clamp(state.notoriety + 4, 0, 100);
        summary = `Internal affairs tailed the courier near ${assign.venueName} (+4 Notoriety).`;
      }
    } else if (assign.actionId === 'racket_extort') {
      if (succeeded) {
        const haul = 2400 + node.frontBusinessLevel * 550 + opEff.ruthlessness * 90;
        playerFaction.treasuryDirty += haul;
        playerFaction.dread = clamp(playerFaction.dread + 4, 0, 100);
        node.localHeat = clamp(node.localHeat + 5, 4, 95);
        state.notoriety = clamp(state.notoriety + 3, 0, 100);
        state.dynasty.renown += 4;
        summary = `Collected $${haul.toLocaleString()} dirty street tribute at ${assign.venueName} (+4 Dread).`;
      } else {
        node.localHeat = clamp(node.localHeat + 5, 4, 95);
        summary = `Merchants bolted shutters at ${assign.venueName}; crew withdrew empty-handed.`;
      }
    } else if (assign.actionId === 'counter_intel') {
      if (succeeded) {
        state.globalHeat = clamp(state.globalHeat - 5, 0, 100);
        operative.stats.paranoia = clamp(operative.stats.paranoia + 1, 1, 22);
        state.dynasty.renown += 8;
        const hookTarget =
          state.characters.find(
            (c) =>
              c.factionId === state.playerFactionId &&
              c.alive &&
              c.role !== 'Boss' &&
              !c.playerHasHook &&
              c.opinionOfPlayer < 25,
          ) ??
          state.characters.find(
            (c) => c.factionId !== state.playerFactionId && c.alive && !c.playerHasHook,
          );
        if (hookTarget) {
          hookTarget.playerHasHook = true;
          summary = `Swept ${assign.venueName}, killed wiretaps (-5 Global Heat), and uncovered a Blackmail Hook on ${hookTarget.name}.`;
        } else {
          summary = `Swept ${assign.venueName}, cleared bugs (-5 Global Heat), and sharpened ${operative.name}'s Paranoia.`;
        }
      } else {
        node.localHeat = clamp(node.localHeat + 3, 4, 95);
        summary = `Surveillance sweep at ${assign.venueName} tripped a false alarm (+3% Heat).`;
      }
    } else if (assign.actionId === 'infiltrate_ledger') {
      if (succeeded) {
        const cleanTake = 3800;
        const dirtyTake = 2500;
        playerFaction.treasuryClean += cleanTake;
        playerFaction.treasuryDirty += dirtyTake;
        node.defense = clamp(node.defense - 10, 12, 100);
        state.dynasty.renown += 10;
        const rivalBoss = state.characters.find(
          (c) => c.factionId === node.controllerFactionId && c.alive && c.role === 'Boss',
        );
        if (rivalBoss) rivalBoss.playerHasHook = true;
        summary = `Copied ledgers inside ${assign.venueName}: +$${cleanTake.toLocaleString()} clean, +$${dirtyTake.toLocaleString()} dirty, -10% Defense${rivalBoss ? `, Hook on ${rivalBoss.name}` : ''}.`;
      } else {
        const woundDays = Math.max(3, 8 - opLoadout.protection);
        operative.injuredDays = (operative.injuredDays ?? 0) + woundDays;
        operative.injuredMonths = Math.ceil(operative.injuredDays / 30);
        state.notoriety = clamp(state.notoriety + 7, 0, 100);
        state.globalHeat = clamp(state.globalHeat + 6, 0, 100);
        summary = `Alarm tripped inside ${assign.venueName}; ${operative.name} took ${woundDays}d injury (+7 Notoriety).`;
      }
    } else if (assign.actionId === 'sabotage_depot') {
      if (succeeded) {
        node.defense = clamp(node.defense - 18, 12, 100);
        node.frontBusinessLevel = Math.max(1, node.frontBusinessLevel - 1);
        playerFaction.dread = clamp(playerFaction.dread + 6, 0, 100);
        state.notoriety = clamp(state.notoriety + 8, 0, 100);
        state.dynasty.renown += 10;
        if (ownerFac && ownerFac.id !== state.playerFactionId) {
          ownerFac.treasuryDirty = Math.max(0, ownerFac.treasuryDirty - 4000);
          ownerFac.relationToPlayer = clamp(ownerFac.relationToPlayer - 20, -100, 100);
        }
        summary = `Sabotaged ${assign.venueName}: -18% enemy Defense, front burned down 1 level, rival lost $4,000 dirty stock.`;
      } else {
        const woundDays = Math.max(3, 7 - opLoadout.protection);
        operative.injuredDays = (operative.injuredDays ?? 0) + woundDays;
        operative.injuredMonths = Math.ceil(operative.injuredDays / 30);
        state.notoriety = clamp(state.notoriety + 8, 0, 100);
        if (ownerFac) ownerFac.relationToPlayer = clamp(ownerFac.relationToPlayer - 14, -100, 100);
        summary = `Guards intercepted charges at ${assign.venueName} (${woundDays}d wounds, +8 Notoriety).`;
      }
    } else if (assign.actionId === 'backchannel_envoy') {
      if (succeeded && ownerFac) {
        ownerFac.relationToPlayer = clamp(ownerFac.relationToPlayer + 18, -100, 100);
        if (ownerFac.treatyStatus === 'Vendetta' && ownerFac.relationToPlayer >= -15) {
          ownerFac.treatyStatus = 'Truce';
        }
        state.economicStability = clamp(state.economicStability + 4, 10, 100);
        state.dynasty.renown += 10;
        operative.stats.diplomacy = clamp(operative.stats.diplomacy + 1, 1, 22);
        summary = `Backchannel summit at ${assign.venueName} warmed ${ownerFac.shortName} (+18 Relations, +1 Diplomacy).`;
      } else {
        if (ownerFac) ownerFac.relationToPlayer = clamp(ownerFac.relationToPlayer - 8, -100, 100);
        state.globalHeat = clamp(state.globalHeat + 3, 0, 100);
        summary = `Envoys walked out of ${assign.venueName} (-8 Relations).`;
      }
    } else if (assign.actionId === 'kidnap_broker') {
      if (succeeded) {
        const ransom = 5500 + opLoadout.combatPower * 220;
        playerFaction.treasuryDirty += ransom;
        playerFaction.dread = clamp(playerFaction.dread + 6, 0, 100);
        state.notoriety = clamp(state.notoriety + 8, 0, 100);
        state.dynasty.renown += 12;
        const rivalBoss = state.characters.find(
          (c) => c.factionId === node.controllerFactionId && c.alive && c.role === 'Boss',
        );
        if (rivalBoss) rivalBoss.playerHasHook = true;
        if (ownerFac) ownerFac.relationToPlayer = clamp(ownerFac.relationToPlayer - 18, -100, 100);
        summary = `Snatched paymaster from ${assign.venueName}: +$${ransom.toLocaleString()} dirty ransom and Blackmail Hook secured.`;
      } else {
        const woundDays = Math.max(4, 10 - opLoadout.protection);
        operative.injuredDays = (operative.injuredDays ?? 0) + woundDays;
        operative.injuredMonths = Math.ceil(operative.injuredDays / 30);
        state.notoriety = clamp(state.notoriety + 9, 0, 100);
        summary = `Extraction turned into a gunfight at ${assign.venueName} (${woundDays}d injury, +9 Notoriety).`;
      }
    } else if (assign.actionId === 'turf_blitz') {
      if (succeeded) {
        const oldOwnerName = ownerFac?.shortName ?? 'Rivals';
        node.controllerFactionId = state.playerFactionId;
        node.assignedCapoId = operative.role === 'Boss' ? null : operative.id;
        node.defense = clamp(node.defense - 10, 22, 100);
        node.localHeat = clamp(node.localHeat + 14, 4, 95);
        playerFaction.dread = clamp(playerFaction.dread + 12, 0, 100);
        state.underworldInfluence = clamp(state.underworldInfluence + 7, 0, 100);
        state.notoriety = clamp(state.notoriety + 11, 0, 100);
        state.globalHeat = clamp(state.globalHeat + 8, 0, 100);
        state.dynasty.renown += 18;
        operative.kills = (operative.kills ?? 0) + 1;
        operative.stats.ruthlessness = clamp(operative.stats.ruthlessness + 1, 1, 22);
        if (ownerFac && ownerFac.id !== state.playerFactionId) {
          ownerFac.relationToPlayer = clamp(ownerFac.relationToPlayer - 32, -100, 100);
          ownerFac.treatyStatus = 'Vendetta';
        }
        summary = `VICTORY: ${operative.name} overran ${assign.venueName} and seized ${node.name} from ${oldOwnerName}!`;
      } else {
        node.defense = clamp(node.defense - 10, 12, 100);
        const woundDays = Math.max(4, (escort ? 7 : 12) - opLoadout.protection);
        operative.injuredDays = (operative.injuredDays ?? 0) + woundDays;
        operative.injuredMonths = Math.ceil(operative.injuredDays / 30);
        operative.scars = (operative.scars ?? 0) + 1;
        state.notoriety = clamp(state.notoriety + 7, 0, 100);
        state.globalHeat = clamp(state.globalHeat + 6, 0, 100);
        summary = `Street war stalled at ${assign.venueName} (-10% enemy Defense, ${operative.name} wounded ${woundDays}d).`;
        if (operative.role === 'Boss' && operative.injuredDays >= 18 && opLoadout.protection < 3 && !escort) {
          triggerBossDeathAndSuccession(
            state,
            operative,
            `Killed in Turf Warfare at ${assign.venueName}`,
          );
        }
      }
    } else if (assign.actionId === 'siege_hq') {
      if (succeeded) {
        const warBooty = 4800 + opLoadout.combatPower * 250;
        playerFaction.treasuryDirty += warBooty;
        node.defense = clamp(node.defense - 16, 12, 100);
        playerFaction.dread = clamp(playerFaction.dread + 11, 0, 100);
        state.notoriety = clamp(state.notoriety + 10, 0, 100);
        state.globalHeat = clamp(state.globalHeat + 7, 0, 100);
        state.dynasty.renown += 22;
        operative.kills = (operative.kills ?? 0) + 2;
        if (ownerFac && ownerFac.id !== state.playerFactionId) {
          ownerFac.dread = clamp(ownerFac.dread - 15, 0, 100);
          ownerFac.relationToPlayer = clamp(ownerFac.relationToPlayer - 35, -100, 100);
          ownerFac.treatyStatus = 'Vendetta';
        }
        const rivalLeader = state.characters.find(
          (c) => c.factionId === node.controllerFactionId && c.alive && c.role === 'Boss',
        );
        if (rivalLeader && opLoadout.combatPower >= 10 && opEff.ruthlessness >= 15) {
          rivalLeader.alive = false;
          summary = `HQ STORMED: ${operative.name} breached ${assign.venueName}, killed ${rivalLeader.name}, and seized $${warBooty.toLocaleString()}!`;
        } else {
          if (rivalLeader) {
            rivalLeader.injuredDays = Math.max(rivalLeader.injuredDays ?? 0, 15);
            rivalLeader.injuredMonths = 1;
          }
          summary = `HQ STORMED: ${operative.name} shattered ${assign.venueName}, wounded ${rivalLeader?.name ?? 'enemy command'}, and seized $${warBooty.toLocaleString()}!`;
        }
      } else {
        const woundDays = Math.max(5, (escort ? 8 : 13) - opLoadout.protection);
        operative.injuredDays = (operative.injuredDays ?? 0) + woundDays;
        operative.injuredMonths = Math.ceil(operative.injuredDays / 30);
        operative.scars = (operative.scars ?? 0) + 1;
        state.notoriety = clamp(state.notoriety + 9, 0, 100);
        summary = `Heavy crossfire repulsed HQ assault at ${assign.venueName} (${operative.name} wounded ${woundDays}d).`;
        if (operative.role === 'Boss' && operative.injuredDays >= 18 && opLoadout.protection < 3 && !escort) {
          triggerBossDeathAndSuccession(
            state,
            operative,
            `Killed Storming Rival Headquarters (${assign.venueName})`,
          );
        }
      }
    } else if (assign.actionId === 'garrison_defense') {
      if (succeeded) {
        node.defense = clamp(node.defense + 16, 15, 100);
        node.localHeat = clamp(node.localHeat - 6, 4, 95);
        playerFaction.respect = clamp(playerFaction.respect + 5, 0, 100);
        state.dynasty.renown += 8;
        if (anyVendetta) {
          operative.kills = (operative.kills ?? 0) + 1;
        }
        summary = `Garrison secured ${assign.venueName}: +16% Defense, -6% Heat, +5 Respect.`;
      } else {
        const woundDays = Math.max(2, 5 - opLoadout.protection);
        operative.injuredDays = (operative.injuredDays ?? 0) + woundDays;
        operative.injuredMonths = Math.ceil(operative.injuredDays / 30);
        node.localHeat = clamp(node.localHeat + 4, 4, 95);
        summary = `Perimeter clash near ${assign.venueName} left ${operative.name} bruised (${woundDays}d).`;
      }
    } else if (assign.actionId === 'joint_corridor_escort') {
      const partnerFac = assign.partnerFactionId
        ? state.factions.find((f) => f.id === assign.partnerFactionId && !f.annexed)
        : undefined;
      if (succeeded) {
        playerFaction.treasuryClean += 2400;
        playerFaction.treasuryDirty += 1800;
        node.localHeat = clamp(node.localHeat - 5, 4, 95);
        operative.stats.logistics = clamp(operative.stats.logistics + 1, 1, 22);
        state.dynasty.renown += 8;
        for (const r of state.routes) {
          if (r.active) {
            r.interceptionRisk = clamp(r.interceptionRisk - 4, 4, 85);
          }
        }
        if (partnerFac) {
          partnerFac.treasuryDirty += 1600;
          partnerFac.relationToPlayer = clamp(partnerFac.relationToPlayer + 10, -100, 100);
        }
        summary = `Joint corridor patrol with ${partnerFac?.shortName ?? 'coalition crews'} cleared shipping lanes (-4% route risk, +$2,400 clean, +$1,800 dirty).`;
      } else {
        node.localHeat = clamp(node.localHeat + 4, 4, 95);
        state.notoriety = clamp(state.notoriety + 3, 0, 100);
        if (partnerFac) {
          partnerFac.relationToPlayer = clamp(partnerFac.relationToPlayer - 4, -100, 100);
        }
        summary = `Customs patrol disrupted the joint corridor detail at ${assign.venueName} (+4% Heat).`;
      }
    } else if (assign.actionId === 'coalition_ledger_audit') {
      const partnerFac = assign.partnerFactionId
        ? state.factions.find((f) => f.id === assign.partnerFactionId && !f.annexed)
        : undefined;
      if (succeeded) {
        const washed = Math.min(playerFaction.treasuryDirty, 4800);
        playerFaction.treasuryDirty -= washed;
        const cleanTake = Math.round(washed * 0.95) + 1400;
        playerFaction.treasuryClean += cleanTake;
        state.economicStability = clamp(state.economicStability + 6, 10, 100);
        state.dynasty.renown += 10;
        operative.stats.diplomacy = clamp(operative.stats.diplomacy + 1, 1, 22);
        if (partnerFac) {
          partnerFac.treasuryClean += 1500;
          partnerFac.relationToPlayer = clamp(partnerFac.relationToPlayer + 12, -100, 100);
        }
        summary = `Joint ledger audit with ${partnerFac?.shortName ?? 'partner accountants'} cleared $${cleanTake.toLocaleString()} clean (+6% Stability, +12 Relations).`;
      } else {
        const auditFine = Math.min(playerFaction.treasuryClean, 900);
        playerFaction.treasuryClean -= auditFine;
        node.localHeat = clamp(node.localHeat + 4, 4, 95);
        state.notoriety = clamp(state.notoriety + 3, 0, 100);
        summary = `Banking clerks flagged cross-syndicate transfers at ${assign.venueName} (-$${auditFine} clean).`;
      }
    } else if (assign.actionId === 'joint_cartel_strike') {
      const partnerFac = assign.partnerFactionId
        ? state.factions.find((f) => f.id === assign.partnerFactionId && !f.annexed)
        : undefined;
      if (succeeded) {
        const dirtyShare = 3600 + opLoadout.combatPower * 180;
        playerFaction.treasuryDirty += dirtyShare;
        playerFaction.dread = clamp(playerFaction.dread + 7, 0, 100);
        node.defense = clamp(node.defense - 20, 12, 100);
        state.dynasty.renown += 12;
        operative.kills = (operative.kills ?? 0) + 1;
        if (ownerFac && ownerFac.id !== state.playerFactionId) {
          ownerFac.treasuryDirty = Math.max(0, ownerFac.treasuryDirty - 3500);
          ownerFac.relationToPlayer = clamp(ownerFac.relationToPlayer - 22, -100, 100);
        }
        if (partnerFac) {
          partnerFac.treasuryDirty += 1800;
          partnerFac.relationToPlayer = clamp(partnerFac.relationToPlayer + 12, -100, 100);
        }
        summary = `Joint strike with ${partnerFac?.shortName ?? 'allies'} shattered ${assign.venueName}: -20% Defense, +$${dirtyShare.toLocaleString()} dirty share.`;
      } else {
        const woundDays = Math.max(3, 8 - opLoadout.protection);
        operative.injuredDays = (operative.injuredDays ?? 0) + woundDays;
        operative.injuredMonths = Math.ceil(operative.injuredDays / 30);
        state.notoriety = clamp(state.notoriety + 7, 0, 100);
        if (partnerFac) {
          partnerFac.relationToPlayer = clamp(partnerFac.relationToPlayer - 6, -100, 100);
        }
        summary = `Coalition raid bogged down at ${assign.venueName} (${woundDays}d injury, +7 Notoriety).`;
      }
    } else if (assign.actionId === 'commission_coalition_warfare') {
      const partnerFac = assign.partnerFactionId
        ? state.factions.find((f) => f.id === assign.partnerFactionId && !f.annexed)
        : undefined;
      if (succeeded) {
        const oldOwnerName = ownerFac?.shortName ?? 'Rivals';
        node.controllerFactionId = state.playerFactionId;
        node.assignedCapoId = operative.role === 'Boss' ? null : operative.id;
        node.defense = clamp(node.defense - 6, 26, 100);
        node.localHeat = clamp(node.localHeat + 10, 4, 95);
        playerFaction.dread = clamp(playerFaction.dread + 10, 0, 100);
        state.underworldInfluence = clamp(state.underworldInfluence + 8, 0, 100);
        state.notoriety = clamp(state.notoriety + 9, 0, 100);
        state.dynasty.renown += 20;
        operative.kills = (operative.kills ?? 0) + 2;
        if (ownerFac && ownerFac.id !== state.playerFactionId) {
          ownerFac.relationToPlayer = clamp(ownerFac.relationToPlayer - 30, -100, 100);
          ownerFac.treatyStatus = 'Vendetta';
        }
        if (partnerFac) {
          partnerFac.treasuryClean += 3000;
          partnerFac.relationToPlayer = clamp(partnerFac.relationToPlayer + 15, -100, 100);
        }
        summary = `COALITION VICTORY: ${operative.name} & ${partnerFac?.shortName ?? 'coalition forces'} captured ${node.name} from ${oldOwnerName}!`;
      } else {
        node.defense = clamp(node.defense - 12, 12, 100);
        const woundDays = Math.max(4, (escort ? 6 : 11) - opLoadout.protection);
        operative.injuredDays = (operative.injuredDays ?? 0) + woundDays;
        operative.injuredMonths = Math.ceil(operative.injuredDays / 30);
        operative.scars = (operative.scars ?? 0) + 1;
        state.notoriety = clamp(state.notoriety + 8, 0, 100);
        if (partnerFac) {
          partnerFac.relationToPlayer = clamp(partnerFac.relationToPlayer - 8, -100, 100);
        }
        summary = `Coalition offensive stalled outside ${assign.venueName} (${operative.name} wounded ${woundDays}d).`;
        if (operative.role === 'Boss' && operative.injuredDays >= 18 && opLoadout.protection < 3 && !escort) {
          triggerBossDeathAndSuccession(
            state,
            operative,
            `Killed leading Coalition Warfare at ${assign.venueName}`,
          );
        }
      }
    }

    const partnerFactionName = assign.partnerFactionId
      ? state.factions.find((f) => f.id === assign.partnerFactionId)?.shortName
      : undefined;

    if (succeeded && state.career) {
      state.career.achievements.jobsCompleted += 1;
      if (
        assign.actionId === 'sabotage_depot' ||
        assign.actionId === 'turf_blitz' ||
        assign.actionId === 'siege_hq'
      ) {
        state.career.achievements.streetWins += 1;
      }
      if (assign.actionId === 'backchannel_envoy') {
        state.career.achievements.favorsBrokered += 1;
      }
    }

    const report: AssignmentReport = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      dateLabel: formatCampaignDate(state.year, state.month, state.day),
      characterId: operative.id,
      characterName: operative.name,
      territoryName: node.name,
      venueName: assign.venueName,
      venueType: assign.venueType,
      category: assign.category,
      title: assign.title,
      success: succeeded,
      summary,
      encounterNotes: assign.encounterLog,
      partnerFactionName,
    };
    state.assignmentReports = [report, ...(state.assignmentReports ?? [])].slice(0, 25);
    state.chronicle = appendChronicle(
      state,
      `${assign.category} ${succeeded ? 'Completed' : 'Compromised'}: ${assign.title}`,
      `${operative.name} @ ${assign.venueName} (${node.name}) — ${summary}`,
      succeeded ? 'gain' : 'warning',
    );
    state.socialFeed = appendSocialFeed(state, {
      speakerName: operative.name,
      kind: assign.category === 'Warfare' ? 'scheme' : 'banter',
      quote: succeeded
        ? `"Job at ${assign.venueName} is wrapped up clean, Boss."`
        : `"Things got hot fast over at ${assign.venueName}—we had to pull back."`,
      summary,
    });
  }
  state.assignments = remainingAssignments;

  // 4c. Advance Federal Court Docket & Trigger Prosecution Indictments
  const openCases: CourtCase[] = [];
  for (const courtCase of state.courtCases ?? []) {
    courtCase.daysUntilHearing = Math.max(0, courtCase.daysUntilHearing - 1);
    if (courtCase.daysUntilHearing > 0) {
      openCases.push(courtCase);
      continue;
    }

    if (courtCase.stage === 'Grand Jury') {
      courtCase.stage = 'Pre-Trial';
      courtCase.daysUntilHearing = 4;
      openCases.push(courtCase);
      state.chronicle = appendChronicle(
        state,
        `Grand Jury True Bill: ${courtCase.defendantName}`,
        `${courtCase.prosecutorName} advanced ${courtCase.chargeTitle} (${courtCase.statuteCode}) to Pre-Trial Motions.`,
        'warning',
      );
      continue;
    }

    if (courtCase.stage === 'Pre-Trial') {
      courtCase.stage = 'Trial';
      courtCase.daysUntilHearing = 5;
      openCases.push(courtCase);
      state.chronicle = appendChronicle(
        state,
        `Trial Opens at ${courtCase.courthouse}`,
        `Jury seated in U.S. v. ${courtCase.defendantName}. Five days remain for bribes, witness pressure, or fall-guy deals.`,
        'warning',
      );
      continue;
    }

    // Trial / Sentencing Verdict!
    const defendant = state.characters.find((c) => c.id === courtCase.defendantId);
    if (!defendant || !defendant.alive) {
      continue;
    }

    const {odds} = evaluateCourtAcquittalOdds(state, courtCase);
    const verdictRoll =
      ((state.turnCount * 59 +
        state.day * 23 +
        courtCase.defendantName.length * 13 +
        courtCase.evidenceStrength * 7) %
        100) +
      1;
    const acquitted = verdictRoll <= odds;

    defendant.indictedCaseId = null;
    if (acquitted) {
      playerFaction.respect = clamp(playerFaction.respect + 5, 0, 100);
      state.notoriety = clamp(state.notoriety - 5, 0, 100);
      state.dynasty.renown += 12;
      state.chronicle = appendChronicle(
        state,
        `Acquitted! ${courtCase.defendantName} Walks Free`,
        `${courtCase.judgeName} dismissed ${courtCase.chargeTitle} (${odds}% defense odds; +5 Respect, +12 Renown).`,
        'gain',
      );
      state.socialFeed = appendSocialFeed(state, {
        speakerName: courtCase.defendantName,
        kind: 'promotion',
        quote: `"Not guilty on every count. Tell the U.S. Attorney to buy a sharper pencil."`,
        summary: `${courtCase.defendantName} beat the indictment in ${courtCase.courthouse}.`,
      });
    } else {
      const facility = pickFacilityForCharacter(
        state.eraId,
        state.turnCount + state.day + courtCase.defendantName.length,
      );
      const sentenceDays = clamp(
        Math.round(courtCase.potentialSentenceDays * (courtCase.defenseCounselHired ? 0.75 : 1)),
        90,
        1080,
      );
      defendant.imprisonedDays = sentenceDays;
      defendant.prisonFacility = facility.name;
      defendant.convictionCharge = courtCase.chargeTitle;

      // Remove imprisoned character from field assignments and turf capo seat
      state.assignments = (state.assignments ?? []).filter(
        (a) => a.characterId !== defendant.id,
      );
      for (const node of state.territories) {
        if (node.assignedCapoId === defendant.id) {
          node.assignedCapoId = null;
        }
      }

      const fine = Math.min(playerFaction.treasuryDirty, 2500);
      playerFaction.treasuryDirty -= fine;
      state.globalHeat = clamp(state.globalHeat + 4, 0, 100);
      state.notoriety = clamp(state.notoriety + 5, 0, 100);
      playerFaction.respect = clamp(playerFaction.respect - 4, 0, 100);

      state.chronicle = appendChronicle(
        state,
        `Sentenced to Prison: ${courtCase.defendantName} (${sentenceDays}d)`,
        `Convicted of ${courtCase.chargeTitle} and remanded to ${facility.name}${fine > 0 ? ` ($${fine.toLocaleString()} dirty assets forfeited)` : ''}. Stage an appeal, parole bribe, or breakout in Intrigue.`,
        'crisis',
      );
      state.socialFeed = appendSocialFeed(state, {
        speakerName: courtCase.defendantName,
        kind: 'rivalry',
        quote: `"They gave me ${Math.round(sentenceDays / 30)} months inside ${facility.name}. Keep my envelopes warm—or spring me."`,
        summary: `${courtCase.defendantName} was sentenced to ${sentenceDays}d in ${facility.name}.`,
      });

      if (!state.activeEvent && !state.pendingSuccession && !state.gameOverReason) {
        state.activeEvent = {
          id: `evt_sentenced_${defendant.id}_${state.day}`,
          title: `Guilty Verdict: ${courtCase.defendantName} Remanded`,
          category: 'Law Enforcement',
          sceneKey: 'prison',
          featuredCharacterId: defendant.id,
          triggerContext: `${courtCase.courthouse} · ${sentenceDays}-Day Sentence at ${facility.name}`,
          stage: 1,
          description: `${courtCase.judgeName} pounded the gavel and remanded ${courtCase.defendantName} to ${facility.name} for ${sentenceDays} days on "${courtCase.chargeTitle}". Decide your immediate family response.`,
          visualDirective: buildDefaultVisualDirective(
            'prison',
            state.turnCount + state.day,
            `SENTENCED · ${sentenceDays} DAYS`,
            `${facility.name.toUpperCase()} · ${defendant.name.toUpperCase()}`,
            `CHARGE: ${courtCase.statuteCode}`,
          ),
          choices: [
            {
              id: 'sent_appeal_retainer',
              label: 'File Appellate Stay & Suppress Wiretaps ($1,800 Clean)',
              minCleanCash: 1800,
              requirementText: 'Costs $1,800 Clean',
              futureImpactLabel: 'Cuts Sentence by 30% Immediately',
              outcomeSummary:
                'Defense lawyers filed emergency bail-pending-appeal motions and knocked time off the sentence.',
              effects: {
                cleanCash: -1800,
                notoriety: -3,
              },
            },
            {
              id: 'sent_keep_quiet',
              label: 'Send $900 Commissary & Enforce Iron Silence',
              minCleanCash: 900,
              requirementText: 'Costs $900 Clean',
              futureImpactLabel: '+15 Defendant Loyalty · +4 Respect',
              outcomeSummary:
                'Ensures the prisoner lives like royalty inside the block and never flips.',
              effects: {
                cleanCash: -900,
                respect: 4,
                targetCharacterId: defendant.id,
                targetOpinion: 15,
              },
            },
            {
              id: 'sent_burn_ledger',
              label: 'Cut Ties Publicly & Burn Co-Conspirator Files',
              futureImpactLabel: '-6 Notoriety · -14 Defendant Loyalty',
              outcomeSummary:
                'Shields upper syndicate seats from spillover subpoenas at the cost of cellblock resentment.',
              effects: {
                notoriety: -6,
                targetCharacterId: defendant.id,
                targetOpinion: -14,
              },
            },
          ],
        };
      }
    }
  }
  state.courtCases = openCases;

  // Daily federal Grand Jury indictment check when Notoriety or Global Heat runs hot
  if (
    state.courtCases.length < 3 &&
    (state.notoriety >= 42 || state.globalHeat >= 58) &&
    state.day % 5 === 0
  ) {
    const indRoll = ((state.turnCount * 43 + state.day * 29 + state.notoriety * 7) % 100) + 1;
    const indThreshold =
      (state.notoriety >= 65 ? 36 : state.notoriety >= 42 ? 20 : 14) -
      (hasDynastyPerk(state, 'bribed_precincts') ? 8 : 0);
    if (indRoll <= Math.max(5, indThreshold)) {
      const candidates = state.characters.filter(
        (c) =>
          c.factionId === state.playerFactionId &&
          c.alive &&
          (c.imprisonedDays ?? 0) === 0 &&
          !c.indictedCaseId &&
          c.role !== 'Corrupt Official',
      );
      const target =
        candidates.find((c) => c.role !== 'Boss' && (state.assignments ?? []).some((a) => a.characterId === c.id)) ??
        candidates.find((c) => c.role !== 'Boss') ??
        candidates[0];
      if (target) {
        const newCase = createIndictmentCase(
          state,
          target,
          `Task-Force Sweep (Notoriety ${state.notoriety}%)`,
          state.courtCases.length + 3,
        );
        target.indictedCaseId = newCase.id;
        state.courtCases.push(newCase);
        state.chronicle = appendChronicle(
          state,
          `Federal Indictment Issued: ${target.name}`,
          `${newCase.prosecutorName} filed ${newCase.chargeTitle} (${newCase.statuteCode}). Respond in Intrigue -> Court & Prison.`,
          'crisis',
        );
      }
    }
  }

  // 5. Monthly Rollover Events (Heat Drift, Raids, Commodity Prices, Opinions, Succession, Dilemmas)
  if (monthRolled) {
    for (const node of state.territories) {
      if (node.controllerFactionId === state.playerFactionId) {
        const netHeatDrift = leImpact.monthlyHeatDelta - 2;
        node.localHeat = clamp(node.localHeat + netHeatDrift, 4, 95);
      } else {
        node.localHeat = clamp(node.localHeat - 1, 5, 90);
      }
    }

    // Law Enforcement Territorial Raid check driven by Notoriety tier
    if (leImpact.raidChance > 0) {
      const raidRoll = ((state.turnCount * 43 + state.notoriety * 11) % 100) + 1;
      if (raidRoll <= leImpact.raidChance) {
        const targetHub = state.territories
          .filter((t) => t.controllerFactionId === state.playerFactionId)
          .sort((a, b) => b.localHeat - a.localHeat)[0];
        if (targetHub) {
          const seizedDirty = Math.min(
            playerFaction.treasuryDirty,
            Math.max(1200, Math.round(playerFaction.treasuryDirty * 0.14)),
          );
          playerFaction.treasuryDirty = Math.max(0, playerFaction.treasuryDirty - seizedDirty);
          targetHub.localHeat = clamp(targetHub.localHeat + 9, 5, 95);
          targetHub.defense = clamp(targetHub.defense - 6, 15, 100);
          state.globalHeat = clamp(state.globalHeat + 4, 0, 100);
          state.chronicle = appendChronicle(
            state,
            `Police Task-Force Raid in ${targetHub.name}`,
            `Heightened Notoriety (${state.notoriety}% · ${leImpact.tier}) triggered warrants: $${seizedDirty.toLocaleString()} dirty cash seized and local defenses weakened.`,
            'crisis',
          );

          // Task-force raid spawns an indictment if docket has room
          state.courtCases = state.courtCases ?? [];
          if (state.courtCases.length < 3) {
            const raidTarget =
              state.characters.find(
                (c) =>
                  c.id === targetHub.assignedCapoId &&
                  c.alive &&
                  (c.imprisonedDays ?? 0) === 0 &&
                  !c.indictedCaseId,
              ) ??
              state.characters.find(
                (c) =>
                  c.factionId === state.playerFactionId &&
                  c.alive &&
                  (c.imprisonedDays ?? 0) === 0 &&
                  !c.indictedCaseId &&
                  c.role !== 'Corrupt Official',
              );
            if (raidTarget) {
              const raidCase = createIndictmentCase(
                state,
                raidTarget,
                `District Raid Warrant (${targetHub.name})`,
                state.courtCases.length + 11,
              );
              raidTarget.indictedCaseId = raidCase.id;
              state.courtCases.push(raidCase);
            }
          }
        }
      }
    }

    const commodityList: CommodityType[] = [
      'Bootleg Spirits',
      'Heroin & Opium',
      'Cocaine',
      'Illicit Firearms',
      'Offshore Assets',
    ];
    const anyVendettaWar = state.factions.some((f) => !f.annexed && f.treatyStatus === 'Vendetta');
    for (const comm of commodityList) {
      const prof = getEraCommodityProfile(state.eraId, comm);
      const activeCount = activeRoutes.filter((r) => r.commodity === comm).length;
      const supplyShift = activeCount >= 2 ? -55 : activeCount === 0 ? 40 : 8;
      const noise = ((state.turnCount * 17 + comm.length * 13) % 90) - 42;
      const warShift =
        comm === 'Illicit Firearms' && anyVendettaWar
          ? 120
          : comm === 'Offshore Assets' && state.globalHeat >= 60
            ? -55
            : 0;
      const crackdownBoost =
        state.globalHeat >= 55 &&
        (comm === 'Heroin & Opium' || comm === 'Cocaine' || comm === 'Bootleg Spirits')
          ? 65
          : 0;
      state.commodityPrices[comm] = clamp(
        state.commodityPrices[comm] + supplyShift + noise + warShift + crackdownBoost,
        prof.minPrice,
        prof.maxPrice,
      );
    }

    // Living Rival Syndicate Economies & Power-Struggle Actions
    for (const rf of state.factions) {
      if (rf.id === state.playerFactionId || rf.annexed) continue;
      const rfNodes = state.territories.filter((t) => t.controllerFactionId === rf.id);
      const rfIncome = rfNodes.reduce(
        (sum, t) => sum + Math.round(t.baseYield * 0.72 * Math.max(0.5, 1 - t.localHeat / 150)),
        0,
      );
      const rfUpkeep = rfNodes.length * 950;
      const netCleanRival = Math.round(rfIncome * 0.42) - rfUpkeep;
      rf.treasuryDirty = Math.max(0, rf.treasuryDirty + Math.round(rfIncome * 0.58));
      rf.treasuryClean = Math.max(0, rf.treasuryClean + netCleanRival);

      if (rf.treasuryClean >= 28000 && rfNodes.length > 0) {
        // Wealthy rival fortifies its weakest turf
        const weakest = [...rfNodes].sort((a, b) => a.defense - b.defense)[0];
        if (weakest && weakest.defense < 82) {
          rf.treasuryClean -= 3200;
          weakest.defense = clamp(weakest.defense + 6, 15, 100);
        }
        // Hostile cash-rich rival funds capo poaching or border pressure!
        if (
          (rf.treatyStatus === 'Vendetta' || rf.relationToPlayer <= -25) &&
          state.turnCount % 2 === 0 &&
          rf.treasuryClean >= 24000
        ) {
          rf.treasuryClean -= 3000;
          const restlessCapo = state.characters
            .filter(
              (c) =>
                c.factionId === state.playerFactionId &&
                c.alive &&
                c.role !== 'Boss' &&
                c.madeStatus !== 'Sworn Partner',
            )
            .sort((a, b) => a.opinionOfPlayer - b.opinionOfPlayer)[0];
          if (restlessCapo) {
            restlessCapo.loyaltyModifiers.push({
              label: `${rf.shortName} Secret Bribe Bid`,
              delta: -6,
            });
            state.socialFeed = appendSocialFeed(state, {
              speakerName: restlessCapo.name,
              kind: 'scheme',
              quote: `"${rf.shortName}'s bagman left a crisp card on my windshield with double what we clear here..."`,
              summary: `Wealthy ${rf.shortName} spent $3k trying to poach ${restlessCapo.name}.`,
            });
          }
        }
      } else if (rf.treasuryClean + rf.treasuryDirty < 10000 && rfNodes.length > 0) {
        // Cash-starved rival suffers crumbling turf defense & war exhaustion
        for (const n of rfNodes) {
          n.defense = clamp(n.defense - 4, 15, 100);
        }
        rf.heat = clamp(rf.heat + 3, 0, 100);
        if (rf.treatyStatus === 'Vendetta') {
          rf.relationToPlayer = clamp(rf.relationToPlayer + 6, -100, 100);
        }
      }
    }

    for (const soc of state.societies) {
      if (soc.missionCooldown > 0) soc.missionCooldown -= 1;
    }

    const hasIronOmerta = hasDynastyPerk(state, 'iron_omerta');
    for (const c of state.characters) {
      if (c.factionId === state.playerFactionId && c.alive && c.role !== 'Boss') {
        const breakdown = computeCharacterOpinionBreakdown(
          c,
          playerFaction,
          boss,
          overDemesneCount,
          hasIronOmerta,
        );
        c.opinionOfPlayer = breakdown.total;

        // Organic Betrayal & Mutiny check for deeply alienated insiders
        const betrayalFloor = hasIronOmerta ? -50 : -35;
        if (
          c.opinionOfPlayer <= betrayalFloor &&
          c.madeStatus !== 'Sworn Partner' &&
          playerFaction.dread < 55 &&
          state.turnCount % 2 === 0
        ) {
          const roll = ((state.turnCount * 29 + c.name.length * 13) % 100) + 1;
          if (roll <= 45) {
            const rivalFac = state.factions.find((f) => f.id !== state.playerFactionId && !f.annexed);
            if (rivalFac && roll <= 20) {
              // Full Defection!
              c.factionId = rivalFac.id;
              c.isHeir = false;
              const heldTurf = state.territories.find(
                (t) => t.controllerFactionId === state.playerFactionId && t.assignedCapoId === c.id,
              );
              if (heldTurf) {
                heldTurf.controllerFactionId = rivalFac.id;
                heldTurf.assignedCapoId = null;
              }
              state.chronicle = appendChronicle(
                state,
                `Betrayal! ${c.name} Defected to ${rivalFac.shortName}`,
                `${c.name} broke omertà and flipped ${heldTurf ? `${heldTurf.name} ` : ''}to ${rivalFac.name}.`,
                'crisis',
              );
              state.socialFeed = appendSocialFeed(state, {
                speakerName: c.name,
                kind: 'betrayal',
                quote: `"Tell ${boss?.name ?? 'the Boss'} his envelopes don’t cover the risk anymore. I work for ${rivalFac.shortName} now."`,
                summary: `${c.name} defected in open betrayal!`,
              });
            } else {
              const loss = Math.min(playerFaction.treasuryClean, 3500);
              playerFaction.treasuryClean -= loss;
              playerFaction.respect = clamp(playerFaction.respect - 5, 0, 100);
              state.globalHeat = clamp(state.globalHeat + 4, 0, 100);
              state.chronicle = appendChronicle(
                state,
                `Disloyalty Inside the Family: ${c.name}`,
                `${c.name} leaked route schedules and siphoned $${loss.toLocaleString()} before slipping underground.`,
                'crisis',
              );
              state.socialFeed = appendSocialFeed(state, {
                speakerName: c.name,
                kind: 'betrayal',
                quote: `"Nobody noticed two ledgers on the desk until the cash was already across town."`,
                summary: `${c.name} skimmed $${loss.toLocaleString()} and leaked intel.`,
              });
            }
          }
        }
      }
    }

    const worldFlags = state.worldFlags ?? [];
    const moleHeatRelief = worldFlags.includes('Precinct Inside Source') ? -2 : 0;
    const wiretapNotorRelief = worldFlags.includes('Federal Wiretap Sealed') ? -2 : 0;

    state.globalHeat = clamp(
      state.globalHeat + (interceptedCount > 0 ? 2 : -2) + moleHeatRelief,
      8,
      100,
    );
    state.notoriety = clamp(
      state.notoriety + (interceptedCount > 0 ? 3 : -1) + wiretapNotorRelief,
      0,
      100,
    );
    playerFaction.heat = clamp(
      Math.round(playerFaction.heat * 0.7 + state.globalHeat * 0.3),
      0,
      100,
    );

    const stabilityDelta = state.globalHeat > 70 ? -4 : activeRoutes.length >= 2 ? 1 : 0;
    state.economicStability = clamp(state.economicStability + stabilityDelta, 10, 100);
    state.dynasty.renown += 6 + ownedNodesCount(state) * 2;

    // Dangerous street ambush during active Vendettas or extreme Notoriety
    boss = getPlayerBoss(state);
    const activeVendetta = state.factions.some((f) => !f.annexed && f.treatyStatus === 'Vendetta');
    if (boss && (activeVendetta || state.notoriety >= 65)) {
      const ambushRoll = ((state.turnCount * 41 + state.notoriety * 7) % 100) + 1;
      const ambushThreshold = activeVendetta ? 18 : 10;
      if (ambushRoll <= ambushThreshold) {
        const bossLoadout = getCharacterLoadoutSummary(boss);
        const escort = hasDynastyPerk(state, 'bulletproof_escort');
        const lethalChance = Math.max(
          2,
          (escort ? 6 : 14) - Math.floor(bossLoadout.protection * 1.1),
        );
        const woundRoll = ((state.turnCount * 19 + boss.age) % 100) + 1;
        if (woundRoll <= lethalChance) {
          triggerBossDeathAndSuccession(state, boss, 'Assassinated in Rival Vendetta Ambush');
        } else {
          const days = escort ? 6 : 12;
          boss.injuredDays = (boss.injuredDays ?? 0) + days;
          boss.injuredMonths = Math.ceil(boss.injuredDays / 30);
          boss.scars = (boss.scars ?? 0) + 1;
          state.chronicle = appendChronicle(
            state,
            `Street Ambush Near ${boss.name}’s Sedan`,
            `Gunmen opened fire in a vendetta crossfire. ${boss.name} survived with wounds (${days}d recovery).`,
            'warning',
          );
        }
      }
    }

    boss = getPlayerBoss(state);
    if (!state.pendingSuccession && !state.gameOverReason) {
      if (!boss || (boss.age >= 78 && state.turnCount % 5 === 0)) {
        triggerBossDeathAndSuccession(
          state,
          boss,
          boss ? 'Passed Away from Age & Old Wounds' : 'Unexpected Vacancy in Leadership',
        );
      }
    }

    if (!state.activeEvent && !state.pendingSuccession && !state.gameOverReason) {
      state.activeEvent = generateMonthlyDilemma(state);
    }

    state.chronicle = appendChronicle(
      state,
      `Monthly Ledger Closed`,
      `Syndicate accounts settled for ${formatCampaignDate(state.year, state.month)} across ${activeRoutes.length} active smuggling line(s).`,
      'neutral',
    );
  }

  // Tick Active Writs expiration & Rated-M personal recovery/stress
  state.activeWrits = (state.activeWrits ?? [])
    .map((w) => ({...w, expiresInDays: w.expiresInDays - 1}))
    .filter((w) => w.expiresInDays > 0);

  const protagonistDaily = getProtagonistCharacter(state);
  if (protagonistDaily) {
    protagonistDaily.fatigue = clamp((protagonistDaily.fatigue ?? 10) - 8, 0, 100);
    if ((protagonistDaily.injuredDays ?? 0) === 0) {
      protagonistDaily.woundSeverity = 'Healthy';
      protagonistDaily.activeTraumas = (protagonistDaily.activeTraumas ?? []).filter(
        (t) => t === 'Grief-Stricken' || t === 'Marked for Sitdown',
      );
    }
    tickPersonalContactsDaily(state, protagonistDaily);
  }

  // Evaluate Off-Book Deeds: stealth hold vs rat-out / witness exposure -> Sitdown Sanction
  const unresolvedDeeds = state.offBookDeeds ?? [];
  const nextOffBookList = [];
  for (const deed of unresolvedDeeds) {
    if (deed.exposed) {
      nextOffBookList.push(deed);
      continue;
    }
    const age = state.turnCount - deed.dayCreated;
    const ratCandidate = state.characters.find(
      (c) =>
        c.factionId === state.playerFactionId &&
        c.alive &&
        c.id !== protagonistDaily?.id &&
        c.opinionOfPlayer < 12,
    );
    const leakChance = clamp(
      deed.witnessRisk + (ratCandidate ? 20 : 0) - Math.round(deed.stealthRating * 0.45),
      8,
      85,
    );
    const roll = ((state.turnCount * 29 + state.day * 19 + deed.targetName.length * 11) % 100) + 1;
    if (age >= 1 && roll <= leakChance) {
      const exposedDeed = {
        ...deed,
        exposed: true,
        rattedBy: ratCandidate?.name ?? 'Neighborhood Informant',
      };
      nextOffBookList.push(exposedDeed);
      const auth = evaluateHierarchyAuthorization(state, deed.capabilityId);
      const issuer = auth.issuerName ?? 'Syndicate Elders';
      const fine = 1100;
      const sanction: HierarchySanction = {
        id: `sanc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        severity: state.career && state.career.rankTier >= 2 ? 'Sitdown Fine' : 'Warning',
        title: `Ratted Out: Unsanctioned ${deed.actionLabel}`,
        detail: `${exposedDeed.rattedBy} whispered to ${issuer} about your off-book move in ${deed.targetName}. Settle a $${fine} sitdown fine or face open retaliation.`,
        fineClean: fine,
        issuerName: issuer,
        dayIssued: state.turnCount,
        resolved: false,
      };
      state.hierarchySanctions = [sanction, ...(state.hierarchySanctions ?? [])].slice(0, 8);
      state.chronicle = appendChronicle(
        state,
        `Sitdown Summons: Off-Book Move Exposed`,
        sanction.detail,
        'crisis',
      );
    } else if (age >= 3) {
      state.chronicle = appendChronicle(
        state,
        `Stealth Held: ${deed.actionLabel}`,
        `Witnesses kept silent on ${deed.targetName}—nobody traced the off-book job to you.`,
        'gain',
      );
    } else {
      nextOffBookList.push(deed);
    }
  }
  state.offBookDeeds = nextOffBookList.slice(0, 10);

  // Mid-month gameplay-reactive dramatic event on day 10 or day 20, or Personal Life event on day 6 / 15 / 24
  if (
    !monthRolled &&
    (state.day === 6 || state.day === 15 || state.day === 24) &&
    !state.activeEvent &&
    !state.activeEncounter &&
    !state.pendingSuccession &&
    !state.gameOverReason &&
    protagonistDaily
  ) {
    const personalEv = buildPersonalDilemmaIfTriggered(state, protagonistDaily);
    if (personalEv) {
      state.activeEvent = personalEv;
    }
  }

  if (
    !monthRolled &&
    (state.day === 10 || state.day === 20) &&
    !state.activeEvent &&
    !state.activeEncounter &&
    !state.pendingSuccession &&
    !state.gameOverReason
  ) {
    const anyVendetta = state.factions.some((f) => f.treatyStatus === 'Vendetta');
    const anyRestless = state.characters.some(
      (c) => c.factionId === state.playerFactionId && c.alive && c.role !== 'Boss' && c.opinionOfPlayer < 25,
    );
    const hasCrewLife =
      state.characters.filter((c) => c.factionId === state.playerFactionId && c.alive).length >= 2;
    if (state.notoriety >= 30 || anyVendetta || anyRestless || activeRoutes.length > 0 || hasCrewLife) {
      state.activeEvent = buildContextualDilemma(state, state.day);
    }
  }

  // Daily organic character social drama every 3rd day
  if (state.day % 3 === 0 && !state.pendingSuccession && !state.gameOverReason) {
    const drama = generateDailySocialDrama(state);
    if (drama) {
      state.socialFeed = [drama, ...(state.socialFeed ?? [])].slice(0, 30);
    }
  }

  // Advance Scheduled Decision Confrontations daily (1-2d kidnappings/hits, 7-14d bribes)
  const pendingConfrontations: ScheduledConfrontation[] = [];
  let triggeredDueConfrontation: ScheduledConfrontation | null = null;
  for (const sc of state.scheduledConfrontations ?? []) {
    const nextDays = Math.max(0, (sc.daysRemaining ?? 1) - 1);
    if (
      nextDays <= 0 &&
      !triggeredDueConfrontation &&
      !state.activeEncounter &&
      !state.activeEvent &&
      !state.pendingSuccession &&
      !state.gameOverReason
    ) {
      triggeredDueConfrontation = {...sc, daysRemaining: 0};
    } else {
      pendingConfrontations.push({...sc, daysRemaining: nextDays});
    }
  }
  state.scheduledConfrontations = pendingConfrontations;

  if (triggeredDueConfrontation) {
    const dueChar =
      state.characters.find(
        (c) => c.id === triggeredDueConfrontation!.characterId && c.alive,
      ) ??
      getPlayerBoss(state) ??
      state.characters.find((c) => c.factionId === state.playerFactionId && c.alive);
    const dueNode =
      state.territories.find((t) => t.id === triggeredDueConfrontation!.territoryId) ??
      state.territories.find((t) => t.controllerFactionId === state.playerFactionId) ??
      state.territories[0];
    if (dueChar && dueNode) {
      state.activeEncounter = buildStreetEncounter(
        state,
        dueChar,
        dueNode,
        triggeredDueConfrontation.venueName,
        state.day + state.turnCount,
        {
          forcedTemplateId: triggeredDueConfrontation.templateId,
          triggerSource: 'decision',
          triggerLabel: triggeredDueConfrontation.sourceLabel,
        },
      );
    }
  }

  // Car Thief 5 style dynamic multi-stage random street encounter trigger
  if (
    !state.activeEncounter &&
    !state.activeEvent &&
    !state.pendingSuccession &&
    !state.gameOverReason
  ) {
    const hasAssignments = (state.assignments ?? []).length > 0;
    const anyVendetta = state.factions.some((f) => f.treatyStatus === 'Vendetta');
    const triggerChance =
      (hasAssignments ? 16 : 9) +
      (state.notoriety >= 40 ? 12 : 0) +
      (anyVendetta ? 10 : 0);
    const encRoll = ((state.turnCount * 37 + state.day * 19 + state.notoriety * 7) % 100) + 1;

    if (encRoll <= triggerChance && (state.day % 2 === 0 || hasAssignments)) {
      const activeAssign = (state.assignments ?? [])[
        (state.day + state.turnCount) % Math.max(1, (state.assignments ?? []).length)
      ];
      const assignedOp = activeAssign
        ? state.characters.find((c) => c.id === activeAssign.characterId && c.alive)
        : undefined;
      const liveCrewPool = state.characters.filter(
        (c) =>
          c.factionId === state.playerFactionId &&
          c.alive &&
          c.role !== 'Corrupt Official',
      );
      const fallbackMember =
        liveCrewPool.length > 0
          ? liveCrewPool[(state.day + state.turnCount) % liveCrewPool.length]
          : getPlayerBoss(state);
      const encounterChar = assignedOp ?? fallbackMember;
      const encounterNode =
        (activeAssign
          ? state.territories.find((t) => t.id === activeAssign.territoryId)
          : undefined) ??
        state.territories.find((t) => t.controllerFactionId === state.playerFactionId) ??
        state.territories[0];

      if (encounterChar && encounterNode) {
        const venueName =
          activeAssign?.venueName ??
          getTerritoryVenues(encounterNode, state.eraId)[0]?.name ??
          `${encounterNode.name} Back Alley`;
        state.activeEncounter = buildStreetEncounter(
          state,
          encounterChar,
          encounterNode,
          venueName,
          state.day + state.turnCount,
          {
            triggerSource: 'random',
            triggerLabel: activeAssign
              ? `Field Complication · ${activeAssign.title}`
              : undefined,
          },
        );
      }
    }
  }

  if (
    !state.activeEncounter &&
    !state.activeEvent &&
    !state.pendingSuccession &&
    !state.gameOverReason
  ) {
    checkAndAttachCrewOffer(state);
  }

  const ownedCount = state.territories.filter(
    (t) => t.controllerFactionId === state.playerFactionId,
  ).length;
  const turfLossApplies =
    state.originMode !== 'solo_outsider' || !!state.career?.hasHeldTurf;
  if (ownedCount === 0 && turfLossApplies) {
    state.gameOverReason =
      'Your syndicate lost its final territory stronghold and dissolved under federal and rival pressure.';
  } else if (state.globalHeat >= 96 || state.notoriety >= 98) {
    state.gameOverReason =
      'RICO and international task forces froze all accounts and indicted the entire Inner Council.';
  }

  return state;
}

function ownedNodesCount(state: CampaignState): number {
  return state.territories.filter((t) => t.controllerFactionId === state.playerFactionId).length;
}

export function advanceDay(prev: CampaignState): CampaignState {
  if (
    prev.gameOverReason ||
    prev.activeEvent ||
    prev.activeEncounter ||
    prev.pendingSuccession
  ) {
    return prev;
  }
  return stepOneDay(prev);
}

export function advanceWeek(prev: CampaignState): CampaignState {
  if (
    prev.gameOverReason ||
    prev.activeEvent ||
    prev.activeEncounter ||
    prev.pendingSuccession
  ) {
    return prev;
  }
  let cur = prev;
  for (let i = 0; i < 7; i++) {
    if (
      cur.gameOverReason ||
      cur.activeEvent ||
      cur.activeEncounter ||
      cur.pendingSuccession
    ) {
      break;
    }
    cur = stepOneDay(cur);
  }
  return cur;
}

export function advanceMonth(prev: CampaignState): CampaignState {
  if (
    prev.gameOverReason ||
    prev.activeEvent ||
    prev.activeEncounter ||
    prev.pendingSuccession
  ) {
    return prev;
  }
  const daysToNextMonth = Math.max(1, 31 - (prev.day ?? 1));
  let cur = prev;
  for (let i = 0; i < daysToNextMonth; i++) {
    if (
      cur.gameOverReason ||
      cur.activeEvent ||
      cur.activeEncounter ||
      cur.pendingSuccession
    ) {
      break;
    }
    cur = stepOneDay(cur);
  }
  return cur;
}

export function performCharacterAction(
  prev: CampaignState,
  characterId: string,
  action: 'gift' | 'blood_oath' | 'use_hook' | 'promote_council' | 'set_heir' | 'plot_hit',
): CampaignState {
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const target = state.characters.find((c) => c.id === characterId);
  if (!target || !target.alive) return prev;

  if (action === 'gift') {
    if (faction.treasuryClean < 2000) return prev;
    faction.treasuryClean -= 2000;
    target.loyaltyModifiers.push({label: 'Generous Tribute ($2,000)', delta: 16});
    state.chronicle = appendChronicle(
      state,
      `Tribute Paid to ${target.name}`,
      'A discreet envelope smoothed tensions and strengthened personal loyalty.',
      'gain',
    );
  } else if (action === 'blood_oath') {
    if (target.bloodOath || faction.treasuryClean < 1500) return prev;
    faction.treasuryClean -= 1500;
    target.bloodOath = true;
    faction.respect = clamp(faction.respect + 4, 0, 100);
    state.chronicle = appendChronicle(
      state,
      `Blood Oath Sworn with ${target.name}`,
      'Candle and blade sealed an unbreakable omertà bond before witnesses.',
      'gain',
    );
  } else if (action === 'use_hook') {
    if (!target.playerHasHook) return prev;
    target.playerHasHook = false;
    target.loyaltyModifiers.push({label: 'Blackmail Coercion', delta: 24});
    faction.dread = clamp(faction.dread + 5, 0, 100);
    state.chronicle = appendChronicle(
      state,
      `Leverage Enforced on ${target.name}`,
      'Facing exposure, the target fell sharply back into line.',
      'neutral',
    );
  } else if (action === 'promote_council') {
    if (target.role === 'Consigliere' || target.role === 'Underboss') return prev;
    target.role = 'Underboss';
    target.loyaltyModifiers.push({label: 'Elevated to Underboss', delta: 20});
    state.chronicle = appendChronicle(
      state,
      `${target.name} Elevated to Underboss`,
      'Command of street capos now runs directly through your newly anointed deputy.',
      'gain',
    );
  } else if (action === 'set_heir') {
    for (const c of state.characters) {
      if (c.factionId === state.playerFactionId) c.isHeir = false;
    }
    target.isHeir = true;
    target.loyaltyModifiers.push({label: 'Named Designated Heir', delta: 22});
    state.chronicle = appendChronicle(
      state,
      `${target.name} Named Syndicate Heir`,
      'Capos acknowledged the succession line across the family ledger.',
      'neutral',
    );
  } else if (action === 'plot_hit') {
    return launchPlot(state, 'Assassinate', target.id, target.name);
  }

  const boss = getPlayerBoss(state);
  if (target.factionId === state.playerFactionId) {
    target.opinionOfPlayer = computeCharacterOpinionBreakdown(
      target,
      faction,
      boss,
      0,
      hasDynastyPerk(state, 'iron_omerta'),
    ).total;
  }

  return state;
}

export function unlockDynastyPerk(
  prev: CampaignState,
  perkId: DynastyPerkId,
): CampaignState {
  const perk = DYNASTY_PERKS.find((p) => p.id === perkId);
  if (!perk || hasDynastyPerk(prev, perkId)) return prev;
  if (!evaluateDynastyPerkAccess(prev, perk).allowed) return prev;

  const state: CampaignState = structuredClone(prev);
  state.dynasty.renown -= perk.costRenown;
  state.dynasty.unlockedPerks.push(perkId);
  const faction = getPlayerFaction(state);
  const boss = getPlayerBoss(state);
  if (perkId === 'iron_omerta') {
    for (const c of state.characters) {
      if (c.factionId === state.playerFactionId && c.alive && c.role !== 'Boss') {
        c.opinionOfPlayer = computeCharacterOpinionBreakdown(c, faction, boss, 0, true).total;
      }
    }
  }
  state.chronicle = appendChronicle(
    state,
    `Dynasty Perk Unlocked: ${perk.name}`,
    perk.effectSummary,
    'gain',
  );
  appendDynastyHistory(state, {
    category: 'milestone',
    title: `Doctrine Enacted: ${perk.name}`,
    subtitle: perk.branch,
    detail: perk.effectSummary,
    statsNote: `-${perk.costRenown} Renown`,
  });
  return state;
}

export function advanceEmpireTier(prev: CampaignState): CampaignState {
  const prog = getEmpireProgress(prev);
  if (!prog.canAdvanceTier || !prog.next) return prev;

  const state: CampaignState = structuredClone(prev);
  state.dynasty.empireTier = prog.next.tier;
  const faction = getPlayerFaction(state);
  faction.respect = clamp(faction.respect + 10, 0, 100);
  state.underworldInfluence = clamp(state.underworldInfluence + 8, 0, 100);
  state.chronicle = appendChronicle(
    state,
    `Empire Elevated: ${prog.next.title}`,
    `${state.dynasty.name} rose to Tier ${prog.next.tier} (${prog.next.subtitle}).`,
    'gain',
  );
  appendDynastyHistory(state, {
    category: 'milestone',
    title: `Empire Tier ${prog.next.tier}: ${prog.next.title}`,
    subtitle: `${state.dynasty.name} Ascendancy`,
    detail: prog.next.subtitle,
    statsNote: `+${prog.next.incomeBonusPct}% Turf · +10 Respect`,
  });
  state.socialFeed = appendSocialFeed(state, {
    speakerName: getPlayerBoss(state)?.name ?? faction.shortName,
    kind: 'promotion',
    quote: `"From the corner to ${prog.next.title}. Remember every handshake and every debt that got us here."`,
    summary: `Syndicate Empire Tier promoted to ${prog.next.title}.`,
  });
  return state;
}

export function becomeMadeBoss(prev: CampaignState): CampaignState {
  // In solo_outsider or when a career council path applies, Made status requires winning the Factional Council Vote
  if (prev.originMode === 'solo_outsider') {
    return conveneInductionCouncil(prev, 'made_induction');
  }
  const boss = getPlayerBoss(prev);
  if (!boss || boss.madeStatus !== 'Unmade') return prev;
  const faction = getPlayerFaction(prev);
  if (faction.treasuryClean < 1800 || (prev.dynasty?.renown ?? 0) < 30) return prev;

  const state: CampaignState = structuredClone(prev);
  const nextBoss = getPlayerBoss(state)!;
  const nextFaction = getPlayerFaction(state);
  nextFaction.treasuryClean -= 1800;
  nextBoss.madeStatus = 'Made';
  nextBoss.bloodOath = true;
  if (state.career && state.career.rankTier < 2) {
    state.career.rankTier = 2;
    state.career.patronStatus = 'made_member';
    nextBoss.rankTier = 2;
  }
  nextBoss.stats.cunning = clamp(nextBoss.stats.cunning + 2, 1, 25);
  nextBoss.stats.ruthlessness = clamp(nextBoss.stats.ruthlessness + 2, 1, 25);
  nextFaction.respect = clamp(nextFaction.respect + 12, 0, 100);
  state.dynasty.renown += 25;
  state.chronicle = appendChronicle(
    state,
    `Induction Ceremony: ${nextBoss.name} Is Now Made`,
    `Before witnesses, candle, and steel, ${nextBoss.name} earned full Made standing (+25 Renown, +12 Respect).`,
    'gain',
  );
  appendDynastyHistory(state, {
    category: 'milestone',
    title: `Made Induction: ${nextBoss.name}`,
    subtitle: 'Candle & Oath Ceremony',
    detail: `${nextBoss.name} entered the inner brotherhood with full Commission recognition.`,
    bossName: nextBoss.name,
    renownDelta: 25,
    statsNote: '+12 Respect · +2 Cun/Ruth',
  });
  state.socialFeed = appendSocialFeed(state, {
    speakerName: nextBoss.name,
    kind: 'promotion',
    quote: `"The card burned in my palm and the oath is sealed. Nobody calls us corner kids after tonight."`,
    summary: `${nextBoss.name} officially became a Made leader.`,
  });
  return state;
}

export function recruitCandidate(
  prev: CampaignState,
  candidateId: string,
): CampaignState {
  if (!evaluateCapabilityAccess(prev, 'recruit_crew').allowed) return prev;
  const cand = (prev.recruitPool ?? []).find((c) => c.id === candidateId);
  if (!cand) return prev;
  const faction = getPlayerFaction(prev);
  const tierDef = getEmpireTierDef(prev.dynasty?.empireTier ?? 1);
  const currentCount = prev.characters.filter(
    (c) => c.factionId === prev.playerFactionId && c.alive,
  ).length;
  if (currentCount >= tierDef.maxRoster || faction.treasuryClean < cand.hireCostClean) {
    return prev;
  }

  const state: CampaignState = structuredClone(prev);
  const nextFaction = getPlayerFaction(state);
  nextFaction.treasuryClean -= cand.hireCostClean;

  const newChar: CharacterEntity = {
    id: `char_rec_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    name: cand.name,
    alias: cand.alias,
    factionId: state.playerFactionId,
    role: cand.role,
    madeStatus: cand.role === 'Associate' || cand.role === 'Corrupt Official' ? 'Unmade' : 'Made',
    age: cand.age,
    alive: true,
    injuredMonths: 0,
    injuredDays: 0,
    traits: cand.traits,
    ambition: cand.ambition,
    stats: cand.stats,
    inventory: [
      createInventoryItemFromCatalog(
        cand.role === 'Corrupt Official'
          ? 'doc_forged_passport'
          : state.eraId === '1920s'
            ? 'wpn_colt_38'
            : 'wpn_glock_9',
        true,
      ),
    ],
    opinionOfPlayer: 32,
    loyaltyModifiers: [{label: 'Recruited Into Crew', delta: 16}],
    playerHasHook: false,
    holdsHookOnPlayer: false,
    bloodOath: cand.role === 'Enforcer' || cand.role === 'Soldier',
    isHeir: false,
    partnerId: null,
    kills: 0,
    scars: 0,
    secretSocietyId: null,
    bio: cand.bio,
  };

  state.characters.push(newChar);
  const remaining = state.recruitPool.filter((r) => r.id !== candidateId);
  const replacement = generateRecruitPool(
    state.eraId,
    nextFaction.archetype,
    state.turnCount + state.characters.length + state.day,
    1,
  );
  state.recruitPool = [...remaining, ...replacement];
  state.dynasty.renown += 6;
  state.chronicle = appendChronicle(
    state,
    `Recruited: ${newChar.name} (${getHistoricalRoleLabel(getEffectiveArchetype(state), newChar.role)})`,
    `Joined ${nextFaction.shortName} for $${cand.hireCostClean.toLocaleString()} clean.`,
    'gain',
  );
  state.socialFeed = appendSocialFeed(state, {
    speakerName: newChar.name,
    kind: 'promotion',
    quote: `"Point me at a corner, Boss. I’ll earn double what you paid to bring me inside."`,
    summary: `${newChar.name} joined the crew as ${newChar.role}.`,
  });
  return state;
}

export function makeCharacterMember(
  prev: CampaignState,
  characterId: string,
): CampaignState {
  if (!evaluateCapabilityAccess(prev, 'promote_members').allowed) return prev;
  const target = prev.characters.find(
    (c) => c.id === characterId && c.factionId === prev.playerFactionId && c.alive,
  );
  if (!target || target.madeStatus !== 'Unmade') return prev;
  const cost = hasDynastyPerk(prev, 'made_brotherhood') ? 750 : 1500;
  const faction = getPlayerFaction(prev);
  if (faction.treasuryClean < cost) return prev;

  const state: CampaignState = structuredClone(prev);
  const nextFaction = getPlayerFaction(state);
  const nextTarget = state.characters.find((c) => c.id === characterId)!;
  nextFaction.treasuryClean -= cost;
  nextTarget.madeStatus = 'Made';
  nextTarget.bloodOath = true;
  if (nextTarget.role === 'Associate') {
    nextTarget.role = 'Soldier';
  }
  if (hasDynastyPerk(state, 'made_brotherhood')) {
    nextTarget.stats.cunning = clamp(nextTarget.stats.cunning + 2, 1, 25);
    nextTarget.stats.ruthlessness = clamp(nextTarget.stats.ruthlessness + 2, 1, 25);
  }
  nextTarget.loyaltyModifiers.push({label: 'Made Member Ceremony', delta: 18});
  nextTarget.opinionOfPlayer = computeCharacterOpinionBreakdown(
    nextTarget,
    nextFaction,
    getPlayerBoss(state),
    0,
    hasDynastyPerk(state, 'iron_omerta'),
  ).total;
  nextFaction.respect = clamp(nextFaction.respect + 4, 0, 100);
  state.dynasty.renown += 14;

  state.chronicle = appendChronicle(
    state,
    `${nextTarget.name} Made a Full Member`,
    `Inducted via sacred oath as ${getHistoricalRoleLabel(getEffectiveArchetype(state), nextTarget.role)} (+14 Dynasty Renown).`,
    'gain',
  );
  state.socialFeed = appendSocialFeed(state, {
    speakerName: nextTarget.name,
    kind: 'promotion',
    quote: `"May my soul burn like this card if I ever break faith with this family."`,
    summary: `${nextTarget.name} became a Made member.`,
  });
  return state;
}

export function promoteCharacterRank(
  prev: CampaignState,
  characterId: string,
  targetRole: CharacterRole,
): CampaignState {
  if (!evaluateCapabilityAccess(prev, 'promote_members').allowed) return prev;
  const target = prev.characters.find(
    (c) => c.id === characterId && c.factionId === prev.playerFactionId && c.alive,
  );
  if (!target || target.role === 'Boss' || target.role === targetRole) return prev;

  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const nextTarget = state.characters.find((c) => c.id === characterId)!;
  nextTarget.role = targetRole;
  if (nextTarget.madeStatus === 'Unmade' && targetRole !== 'Associate' && targetRole !== 'Corrupt Official') {
    nextTarget.madeStatus = 'Made';
    nextTarget.bloodOath = true;
  }
  nextTarget.loyaltyModifiers.push({label: `Promoted to ${targetRole}`, delta: 16});
  nextTarget.opinionOfPlayer = computeCharacterOpinionBreakdown(
    nextTarget,
    faction,
    getPlayerBoss(state),
    0,
    hasDynastyPerk(state, 'iron_omerta'),
  ).total;
  state.dynasty.renown += 8;
  state.chronicle = appendChronicle(
    state,
    `Promoted: ${nextTarget.name} -> ${getHistoricalRoleLabel(getEffectiveArchetype(state), targetRole)}`,
    `Elevated inside ${faction.shortName} (+16 Opinion, +8 Renown).`,
    'gain',
  );
  return state;
}

export function forgePartnership(
  prev: CampaignState,
  characterId: string,
): CampaignState {
  if (!evaluateCapabilityAccess(prev, 'forge_partnership').allowed) return prev;
  const boss = getPlayerBoss(prev);
  const target = prev.characters.find(
    (c) => c.id === characterId && c.factionId === prev.playerFactionId && c.alive && c.id !== boss?.id,
  );
  if (!boss || !target) return prev;

  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const nextBoss = getPlayerBoss(state)!;
  for (const c of state.characters) {
    if (c.factionId === state.playerFactionId && c.partnerId === nextBoss.id) {
      c.partnerId = null;
      if (c.madeStatus === 'Sworn Partner') c.madeStatus = 'Made';
    }
  }
  const nextTarget = state.characters.find((c) => c.id === characterId)!;
  nextTarget.madeStatus = 'Sworn Partner';
  nextTarget.partnerId = nextBoss.id;
  nextTarget.bloodOath = true;
  nextBoss.partnerId = nextTarget.id;
  nextTarget.loyaltyModifiers.push({label: 'Sworn Inner-Circle Partnership', delta: 22});
  nextTarget.opinionOfPlayer = computeCharacterOpinionBreakdown(
    nextTarget,
    faction,
    nextBoss,
    0,
    hasDynastyPerk(state, 'iron_omerta'),
  ).total;
  state.dynasty.renown += 12;
  const dateStr = formatCampaignDate(state.year, state.month, state.day);
  const unionRec: MarriageAllianceRecord = {
    id: `mar_union_${Date.now()}`,
    factionId: state.playerFactionId,
    houseName: state.dynasty.name,
    familyMemberName: nextBoss.name,
    spouseName: nextTarget.name,
    dateLabel: dateStr,
    generation: state.dynasty.generation,
    dowryClean: 0,
    kind: 'Sworn Union',
  };
  state.dynasty.marriageAlliances = [
    unionRec,
    ...(state.dynasty.marriageAlliances ?? []),
  ];
  appendDynastyHistory(state, {
    category: 'marriage_alliance',
    title: `Sworn Union: ${nextBoss.name} & ${nextTarget.name}`,
    subtitle: `${state.dynasty.name} Inner-Circle Bond`,
    detail: `${nextBoss.name} and ${nextTarget.name} swore mutual bloodline continuity across the family ledger.`,
    partnerHouse: state.dynasty.name,
    renownDelta: 12,
    statsNote: 'Succession Secured',
  });
  state.chronicle = appendChronicle(
    state,
    `Sworn Partnership: ${nextBoss.name} & ${nextTarget.name}`,
    `Bound as trusted dynasty partners—guaranteeing continuity if one falls.`,
    'gain',
  );
  return state;
}

export function openCharacterDialogue(
  prev: CampaignState,
  characterId: string,
): CampaignState {
  const target = prev.characters.find((c) => c.id === characterId && c.alive);
  if (!target || target.id === getPlayerBoss(prev)?.id) return prev;
  const state: CampaignState = structuredClone(prev);
  state.activeDialogue = buildCharacterDialogue(target, state);
  return state;
}

export function resolveDialogueChoice(
  prev: CampaignState,
  choiceId: string,
): CampaignState {
  if (!prev.activeDialogue) return prev;
  const dlg = prev.activeDialogue;
  const choice = dlg.choices.find((c) => c.id === choiceId);
  if (!choice) return prev;

  if (choice.actionType === 'dismiss') {
    return {...prev, activeDialogue: null};
  }

  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const boss = getPlayerBoss(state);
  const bossEff = boss ? getEffectiveCharacterStats(boss) : null;
  const target = state.characters.find((c) => c.id === dlg.characterId);
  if (!target || !target.alive) {
    state.activeDialogue = null;
    return state;
  }

  if (choice.costClean && faction.treasuryClean < choice.costClean) {
    return prev;
  }
  if (choice.minStat && (!bossEff || bossEff[choice.minStat.stat] < choice.minStat.value)) {
    return prev;
  }
  if (choice.requiresHook && !target.playerHasHook) {
    return prev;
  }

  if (choice.costClean) {
    faction.treasuryClean -= choice.costClean;
  }

  let outcomeText = '';
  if (choice.actionType === 'toast_loyalty') {
    target.loyaltyModifiers.push({label: 'Shared Table & Trust', delta: 8});
    outcomeText = `${target.name} raised a glass: "Say the word anytime, Boss." (+8 Opinion)`;
    state.socialFeed = appendSocialFeed(state, {
      speakerName: target.name,
      kind: 'banter',
      quote: `"Glad we cleared the air over good whiskey, Boss."`,
      summary: `${boss?.name ?? 'Boss'} strengthened personal trust with ${target.name}.`,
    });
  } else if (choice.actionType === 'bribe_cut') {
    target.loyaltyModifiers.push({label: 'Back-Room Envelope ($1.2k)', delta: 16});
    target.stats.logistics = clamp(target.stats.logistics + 1, 1, 25);
    outcomeText = `${target.name} pocketed the $1,200 envelope with a sharp nod (+16 Opinion, +1 Logistics).`;
  } else if (choice.actionType === 'family_favor') {
    target.loyaltyModifiers.push({label: 'Helped Family Kin ($600)', delta: 11});
    faction.respect = clamp(faction.respect + 3, 0, 100);
    state.dynasty.renown += 4;
    outcomeText = `You cleared ${target.name}’s relatives’ troubles quietly ($600 Clean · +11 Opinion, +3 Respect).`;
    state.socialFeed = appendSocialFeed(state, {
      speakerName: target.name,
      kind: 'banter',
      quote: `"My family won’t forget who paid the clinic bill when the precinct came sniffing, Boss."`,
      summary: `${boss?.name ?? 'Boss'} settled a personal kin favor for ${target.name}.`,
    });
  } else if (choice.actionType === 'confront_rumor') {
    if (target.opinionOfPlayer < 0) {
      target.playerHasHook = true;
      target.loyaltyModifiers.push({label: 'Checked in Confrontation', delta: 10});
      faction.dread = clamp(faction.dread + 4, 0, 100);
      outcomeText = `Under hard questioning, ${target.name} confessed to side dealings—you secured a Blackmail Hook and +4 Dread.`;
    } else {
      target.loyaltyModifiers.push({label: 'Plain-Spoken Respect', delta: 10});
      outcomeText = `${target.name} laid out the street books cleanly, earning +10 mutual Opinion.`;
    }
  } else if (choice.actionType === 'swear_partnership') {
    const updated = forgePartnership(state, target.id);
    const rebuilt = buildCharacterDialogue(
      updated.characters.find((c) => c.id === target.id)!,
      updated,
    );
    rebuilt.lastOutcomeText = `You and ${target.name} swore an inner-circle Partnership (+22 Opinion, succession secured).`;
    updated.activeDialogue = rebuilt;
    return updated;
  } else if (choice.actionType === 'purge_traitor') {
    target.alive = false;
    if (boss) boss.kills = (boss.kills ?? 0) + 1;
    faction.dread = clamp(faction.dread + 8, 0, 100);
    state.notoriety = clamp(state.notoriety + 5, 0, 100);
    state.chronicle = appendChronicle(
      state,
      `Purged Insider: ${target.name}`,
      `${boss?.name ?? 'The Boss'} ordered ${target.name} silenced after tense parley (+8 Dread).`,
      'warning',
    );
    state.socialFeed = appendSocialFeed(state, {
      speakerName: boss?.name ?? faction.shortName,
      targetName: target.name,
      kind: 'betrayal',
      quote: `"Loose lips sink whole piers. Empty his chair."`,
      summary: `${target.name} was purged for disloyalty.`,
    });
    state.activeDialogue = null;
    return state;
  } else if (choice.actionType === 'joint_smuggling') {
    const rf = state.factions.find((f) => f.id === target.factionId);
    faction.treasuryDirty += 3200;
    if (rf) {
      rf.relationToPlayer = clamp(rf.relationToPlayer + 14, -100, 100);
    }
    state.dynasty.renown += 8;
    outcomeText = `Joint run cleared! You netted $3,200 dirty cash and +14 relations with ${rf?.shortName}.`;
    state.socialFeed = appendSocialFeed(state, {
      speakerName: target.name,
      kind: 'diplomacy',
      quote: `"Both our trucks rolled clean through customs tonight. Let’s do business again."`,
      summary: `Backchannel smuggling split completed with ${target.name}.`,
    });
  } else if (choice.actionType === 'demand_tribute') {
    const rf = state.factions.find((f) => f.id === target.factionId);
    const payout = hasDynastyPerk(state, 'commission_hegemon') ? 3200 : 2500;
    faction.treasuryClean += payout;
    faction.dread = clamp(faction.dread + 5, 0, 100);
    if (rf) rf.relationToPlayer = clamp(rf.relationToPlayer - 16, -100, 100);
    outcomeText = `${target.name} blinked first and wired $${payout.toLocaleString()} clean tribute (-16 ${rf?.shortName} Relations).`;
  } else if (choice.actionType === 'defect_recruit') {
    if (choice.requiresHook) target.playerHasHook = false;
    target.factionId = state.playerFactionId;
    target.role = target.role === 'Capo' ? 'Capo' : 'Enforcer';
    target.madeStatus = 'Made';
    target.isHeir = false;
    target.loyaltyModifiers = [{label: 'Recruited Defector', delta: 24}];
    state.dynasty.renown += 16;
    state.chronicle = appendChronicle(
      state,
      `Rival Defection: ${target.name} Joined ${faction.shortName}`,
      `Flanked out from rival ranks during covert parley (+16 Renown).`,
      'gain',
    );
    outcomeText = `${target.name} burned their old ties and swore onto your payroll!`;
  } else if (choice.actionType === 'pledge_errand') {
    const rf = state.factions.find((f) => f.id === target.factionId);
    target.opinionOfPlayer = clamp(target.opinionOfPlayer + 12, -100, 100);
    target.loyaltyModifiers.push({label: 'Ran Street Errand Clean', delta: 12});
    if (rf) {
      rf.relationToPlayer = clamp(rf.relationToPlayer + 6, -100, 100);
    }
    faction.treasuryDirty += 250;
    state.dynasty.renown += 2;
    if (state.career) {
      state.career.achievements.jobsCompleted += 1;
      state.career.achievements.favorsBrokered += 1;
    }
    outcomeText = `Delivered the street errand cleanly for ${target.name} (+12 Opinion, +6 ${rf?.shortName ?? 'Syndicate'} Rel, +$250 Dirty).`;
    state.socialFeed = appendSocialFeed(state, {
      speakerName: target.name,
      kind: 'banter',
      quote: `"Quiet shoes, clean count. Remember this favor next time our books open."`,
      summary: `${boss?.name ?? 'Outsider'} ran an errand for ${target.name}.`,
    });
    checkAndAttachCrewOffer(state);
  } else if (choice.actionType === 'gift_tribute_npc') {
    const rf = state.factions.find((f) => f.id === target.factionId);
    target.opinionOfPlayer = clamp(target.opinionOfPlayer + 18, -100, 100);
    target.loyaltyModifiers.push({label: 'Clean Tribute Envelope', delta: 18});
    if (rf) {
      rf.relationToPlayer = clamp(rf.relationToPlayer + 10, -100, 100);
      rf.treasuryClean += choice.costClean ?? 450;
    }
    state.dynasty.renown += 3;
    if (state.career) {
      state.career.achievements.tributePaidClean += choice.costClean ?? 450;
      state.career.achievements.favorsBrokered += 1;
    }
    outcomeText = `${target.name} tucked the envelope inside their coat (+18 Opinion, +10 ${rf?.shortName ?? 'Syndicate'} Rel).`;
    state.socialFeed = appendSocialFeed(state, {
      speakerName: target.name,
      kind: 'diplomacy',
      quote: `"You understand how respect travels upward. Keep earning."`,
      summary: `${boss?.name ?? 'Outsider'} passed clean tribute to ${target.name}.`,
    });
    checkAndAttachCrewOffer(state);
  } else if (choice.actionType === 'mediate_feud') {
    const rf = state.factions.find((f) => f.id === target.factionId);
    if (rf) {
      rf.relationToPlayer = clamp(rf.relationToPlayer + 14, -100, 100);
      if (rf.treatyStatus === 'Vendetta') rf.treatyStatus = 'Truce';
    }
    state.globalHeat = clamp(state.globalHeat - 5, 0, 100);
    outcomeText = `Cool heads prevailed with ${target.name} (+14 Relations, -5 Heat).`;
  }

  if (target.factionId === state.playerFactionId) {
    target.opinionOfPlayer = computeCharacterOpinionBreakdown(
      target,
      faction,
      boss,
      0,
      hasDynastyPerk(state, 'iron_omerta'),
    ).total;
  }

  const nextDlg = buildCharacterDialogue(target, state);
  nextDlg.lastOutcomeText = outcomeText;
  state.activeDialogue = nextDlg;
  return state;
}

export function performTerritoryAction(
  prev: CampaignState,
  nodeId: string,
  action: 'upgrade_front' | 'fortify' | 'cool_heat' | 'claim_turf' | 'assign_capo',
  capoId?: string,
): CampaignState {
  const capCheck =
    action === 'claim_turf'
      ? evaluateCapabilityAccess(prev, 'turf_claim')
      : action === 'fortify'
        ? evaluateCapabilityAccess(prev, 'turf_fortify')
        : action === 'upgrade_front'
          ? evaluateCapabilityAccess(prev, 'turf_upgrade_front')
          : action === 'assign_capo'
            ? evaluateCapabilityAccess(prev, 'turf_assign_capo')
            : null;
  if (capCheck && !capCheck.allowed) return prev;

  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const node = state.territories.find((t) => t.id === nodeId);
  if (!node) return prev;

  if (action === 'upgrade_front') {
    const cost = 3500 + node.frontBusinessLevel * 1500;
    if (node.controllerFactionId !== state.playerFactionId || faction.treasuryClean < cost) {
      return prev;
    }
    faction.treasuryClean -= cost;
    node.frontBusinessLevel += 1;
    node.baseYield += 650;
    state.launderingCapacity = computeLaunderingCapacity(state);
    state.chronicle = appendChronicle(
      state,
      `Front Businesses Expanded in ${node.name}`,
      `Laundering capacity climbed to $${state.launderingCapacity.toLocaleString()}/month.`,
      'gain',
    );
  } else if (action === 'fortify') {
    if (node.controllerFactionId !== state.playerFactionId || faction.treasuryClean < 2500) {
      return prev;
    }
    faction.treasuryClean -= 2500;
    node.defense = clamp(node.defense + 12, 10, 100);
    faction.dread = clamp(faction.dread + 2, 0, 100);
  } else if (action === 'cool_heat') {
    if (faction.treasuryClean < 2000) return prev;
    faction.treasuryClean -= 2000;
    node.localHeat = clamp(node.localHeat - 14, 0, 100);
    state.globalHeat = clamp(state.globalHeat - 2, 0, 100);
    state.notoriety = clamp((state.notoriety ?? 20) - 6, 0, 100);
    const boss = getPlayerBoss(state);
    const venues = getTerritoryVenues(node, state.eraId);
    if (boss) {
      state.scheduledConfrontations = [
        ...(state.scheduledConfrontations ?? []),
        {
          id: `sc_precinct_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          sourceLabel: `Precinct Bribe Follow-Up (${node.name})`,
          templateId: 'bribe_sting',
          daysRemaining: state.notoriety >= 50 ? 7 : 10,
          characterId: boss.id,
          territoryId: node.id,
          venueName: venues[1]?.name ?? `${node.name} Front Office`,
          createdDateLabel: formatCampaignDate(state.year, state.month, state.day),
        },
      ];
    }
    state.chronicle = appendChronicle(
      state,
      `Precinct Bribe Dispatched in ${node.name}`,
      'Envelopes paid off local detectives (-14% district heat, -6 Notoriety; IA audit window in ~1 week).',
      'gain',
    );
  } else if (action === 'claim_turf') {
    const cost = 7500;
    if (node.controllerFactionId === state.playerFactionId || faction.treasuryClean < cost) {
      return prev;
    }
    const oldOwner = state.factions.find((f) => f.id === node.controllerFactionId);
    faction.treasuryClean -= cost;
    const boss = getPlayerBoss(state);
    const bossEff = boss ? getEffectiveCharacterStats(boss) : null;
    const bossLoadout = boss ? getCharacterLoadoutSummary(boss) : null;
    const powerScore =
      50 +
      (bossEff?.ruthlessness ?? 12) * 2 +
      (bossLoadout?.combatPower ?? 0) * 1.4 +
      faction.dread * 0.35 -
      node.defense * 0.45;
    if (powerScore >= 40) {
      node.controllerFactionId = state.playerFactionId;
      if (state.career) state.career.hasHeldTurf = true;
      node.localHeat = clamp(node.localHeat + 14, 0, 100);
      state.globalHeat = clamp(state.globalHeat + 6, 0, 100);
      state.notoriety = clamp((state.notoriety ?? 20) + 10, 0, 100);
      faction.dread = clamp(faction.dread + 6, 0, 100);
      state.underworldInfluence = clamp(state.underworldInfluence + 6, 0, 100);
      state.economicStability = clamp(state.economicStability - 4, 0, 100);
      if (oldOwner) {
        oldOwner.relationToPlayer = clamp(oldOwner.relationToPlayer - 28, -100, 100);
        oldOwner.treatyStatus = 'Vendetta';
      }
      state.chronicle = appendChronicle(
        state,
        `Turf Seized: ${node.name}`,
        `Armed crews overran ${oldOwner?.shortName ?? 'rival'} rackets in ${node.name}, sparking a vendetta (+10 Notoriety).`,
        'crisis',
      );
    } else {
      node.localHeat = clamp(node.localHeat + 10, 0, 100);
      state.globalHeat = clamp(state.globalHeat + 4, 0, 100);
      state.notoriety = clamp((state.notoriety ?? 20) + 6, 0, 100);
      state.chronicle = appendChronicle(
        state,
        `Turf Assault Repelled at ${node.name}`,
        `Entrenched defenses held off your crew. Soften ${node.name} via bombing, shootout, or stealth sabotage first.`,
        'warning',
      );
    }
  } else if (action === 'assign_capo') {
    if (node.controllerFactionId !== state.playerFactionId) return prev;
    if (capoId && capoId.length > 0) {
      const chosen = state.characters.find((c) => c.id === capoId && c.alive);
      if (!chosen || (chosen.imprisonedDays ?? 0) > 0) return prev;
      node.assignedCapoId = capoId;
    } else {
      node.assignedCapoId = null;
    }
  }

  return state;
}

export function createSupplyRoute(
  prev: CampaignState,
  payload: {
    name: string;
    commodity: CommodityType;
    originNodeId: string;
    transitNodeId: string;
    marketNodeId: string;
    bribeShieldLevel: number;
  },
): CampaignState {
  if (!evaluateCapabilityAccess(prev, 'route_create').allowed) return prev;
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const setupCost = 3000 + payload.bribeShieldLevel * 1200;
  if (faction.treasuryClean < setupCost) return prev;

  faction.treasuryClean -= setupCost;
  const isCartel = getEffectiveArchetype(state) === 'cartel';
  const newRoute: SupplyRoute = {
    id: `route_${Date.now()}`,
    name: payload.name.trim() || `${payload.commodity} Line`,
    commodity: payload.commodity,
    originNodeId: payload.originNodeId,
    transitNodeId: payload.transitNodeId,
    marketNodeId: payload.marketNodeId,
    volume: 3,
    bribeShieldLevel: payload.bribeShieldLevel,
    interceptionRisk: isCartel ? 12 : 16,
    active: true,
  };
  state.routes.push(newRoute);
  state.underworldInfluence = clamp(state.underworldInfluence + 3, 0, 100);
  state.chronicle = appendChronicle(
    state,
    `New Smuggling Corridor Opened: ${newRoute.name}`,
    `Moving ${newRoute.commodity} with Tier-${newRoute.bribeShieldLevel} customs bribery protection.`,
    'gain',
  );
  return state;
}

export function toggleSupplyRoute(prev: CampaignState, routeId: string): CampaignState {
  const state: CampaignState = structuredClone(prev);
  const route = state.routes.find((r) => r.id === routeId);
  if (!route) return prev;
  route.active = !route.active;
  return state;
}

export function upgradeRouteBribe(prev: CampaignState, routeId: string): CampaignState {
  if (!evaluateCapabilityAccess(prev, 'route_upgrade').allowed) return prev;
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const route = state.routes.find((r) => r.id === routeId);
  if (!route || route.bribeShieldLevel >= 3 || faction.treasuryClean < 2200) return prev;
  faction.treasuryClean -= 2200;
  route.bribeShieldLevel += 1;
  state.notoriety = clamp((state.notoriety ?? 20) - 5, 0, 100);
  state.chronicle = appendChronicle(
    state,
    `Customs Bribe Tier Upgraded on ${route.name}`,
    'Port inspectors pocketed retainers, lowering Notoriety (-5) and seizure risk.',
    'gain',
  );
  return state;
}

export function upgradeRouteVolume(prev: CampaignState, routeId: string): CampaignState {
  if (!evaluateCapabilityAccess(prev, 'route_upgrade').allowed) return prev;
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const route = state.routes.find((r) => r.id === routeId);
  if (!route || route.volume >= 5) return prev;
  const cost = 2400 + route.volume * 900;
  if (faction.treasuryClean < cost) return prev;
  faction.treasuryClean -= cost;
  route.volume += 1;
  state.notoriety = clamp((state.notoriety ?? 20) + 1, 0, 100);
  state.chronicle = appendChronicle(
    state,
    `Expanded Smuggling Fleet: ${route.name} (Vol ${route.volume})`,
    `Scaled cargo capacity for $${cost.toLocaleString()} clean capital (+1 Notoriety exposure).`,
    'gain',
  );
  return state;
}

export function emergencySpotWash(prev: CampaignState): CampaignState {
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const batch = Math.min(faction.treasuryDirty, 6000);
  if (batch < 500) return prev;
  const cleanOut = Math.round(batch * 0.72); // 28% urgent street-broker haircut
  faction.treasuryDirty -= batch;
  faction.treasuryClean += cleanOut;
  state.notoriety = clamp((state.notoriety ?? 20) + 3, 0, 100);
  state.globalHeat = clamp(state.globalHeat + 2, 0, 100);
  state.chronicle = appendChronicle(
    state,
    `Emergency Curbside Cash Wash (+$${cleanOut.toLocaleString()} Clean)`,
    `Swapped $${batch.toLocaleString()} unwashed street bills at a steep 28% broker cut (+3 Notoriety, +2 Heat).`,
    'warning',
  );
  return state;
}

export function launchPlot(
  prev: CampaignState,
  type: PlotType,
  targetId: string,
  targetLabel: string,
): CampaignState {
  const plotCap: Record<PlotType, Parameters<typeof evaluateCapabilityAccess>[1]> = {
    Assassinate: 'op_hit',
    'Fabricate Hook': 'plot_fabricate_hook',
    'Launder Surge': 'plot_launder_surge',
    'Bribe Judge': 'plot_bribe_judge',
    'Subvert Turf': 'plot_subvert_turf',
  };
  if (!evaluateCapabilityAccess(prev, plotCap[type]).allowed) return prev;

  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const cost = type === 'Assassinate' ? 4500 : type === 'Subvert Turf' ? 5000 : 2800;
  if (faction.treasuryClean < cost) return prev;
  if (state.plots.some((p) => p.type === type && p.targetId === targetId)) return prev;

  faction.treasuryClean -= cost;
  const boss = getPlayerBoss(state);
  const bossEff = boss ? getEffectiveCharacterStats(boss) : null;
  const cunning = bossEff?.cunning ?? 12;
  const successChance = clamp(48 + cunning * 2.2 + faction.respect * 0.15, 35, 92);
  const daysRemaining =
    type === 'Assassinate'
      ? Math.max(3, 5 - (cunning >= 16 ? 1 : 0))
      : type === 'Fabricate Hook'
        ? 7
        : type === 'Launder Surge'
          ? 8
          : type === 'Bribe Judge'
            ? clamp(12 - (bossEff && bossEff.diplomacy >= 16 ? 2 : 0) + (state.notoriety >= 70 ? 2 : 0), 9, 14)
            : 11;

  state.plots.push({
    id: `plot_${Date.now()}`,
    type,
    targetId,
    targetLabel,
    power: cunning * 5,
    monthsRemaining: Math.ceil(daysRemaining / 30),
    daysRemaining,
    successChance,
  });

  if (boss) {
    const ownedNode =
      state.territories.find((t) => t.controllerFactionId === state.playerFactionId) ??
      state.territories[0];
    if (ownedNode) {
      const venues = getTerritoryVenues(ownedNode, state.eraId);
      if (type === 'Bribe Judge') {
        state.scheduledConfrontations = [
          ...(state.scheduledConfrontations ?? []),
          {
            id: `sc_judge_${Date.now()}`,
            sourceLabel: `Judicial Bribe Scrutiny (${targetLabel})`,
            templateId: 'bribe_sting',
            daysRemaining: Math.max(7, daysRemaining - 3),
            characterId: boss.id,
            territoryId: ownedNode.id,
            venueName: venues[1]?.name ?? `${ownedNode.name} Front Office`,
            createdDateLabel: formatCampaignDate(state.year, state.month, state.day),
          },
        ];
      } else if (type === 'Assassinate') {
        state.scheduledConfrontations = [
          ...(state.scheduledConfrontations ?? []),
          {
            id: `sc_hitplot_${Date.now()}`,
            sourceLabel: `Contract Hit Blowback (${targetLabel})`,
            templateId: 'hit_blowback',
            daysRemaining: 2,
            characterId: boss.id,
            territoryId: ownedNode.id,
            venueName: venues[0]?.name ?? `${ownedNode.name} Avenue`,
            createdDateLabel: formatCampaignDate(state.year, state.month, state.day),
          },
        ];
      } else if (type === 'Subvert Turf') {
        const subNode = state.territories.find((t) => t.id === targetId) ?? ownedNode;
        const subVenues = getTerritoryVenues(subNode, state.eraId);
        state.scheduledConfrontations = [
          ...(state.scheduledConfrontations ?? []),
          {
            id: `sc_subvert_${Date.now()}`,
            sourceLabel: `Turf Defector Meet (${targetLabel})`,
            templateId: 'turf_defector',
            daysRemaining: 7,
            characterId: boss.id,
            territoryId: subNode.id,
            venueName: subVenues[3]?.name ?? `${subNode.name} Safe Hideout`,
            createdDateLabel: formatCampaignDate(state.year, state.month, state.day),
          },
        ];
      }
    }
  }

  state.chronicle = appendChronicle(
    state,
    `Covert Scheme Initiated: ${type}`,
    `Target: ${targetLabel}. Resolves in ${daysRemaining} days · ${successChance}% odds.`,
    'neutral',
  );
  return state;
}

export function performSocietyMission(prev: CampaignState, societyId: string): CampaignState {
  if (!evaluateCapabilityAccess(prev, 'society_mission').allowed) return prev;
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const soc = state.societies.find((s) => s.id === societyId);
  if (!soc || soc.missionCooldown > 0) return prev;

  if (soc.rank === 0) {
    if (faction.treasuryClean < 2500) return prev;
    faction.treasuryClean -= 2500;
    soc.rank = 1;
    soc.missionCooldown = 1;
    state.underworldInfluence = clamp(state.underworldInfluence + 4, 0, 100);
    state.chronicle = appendChronicle(
      state,
      `Inducted into ${soc.name}`,
      'Cipher rings and lodge tokens now grant covert judicial and financial reach.',
      'gain',
    );
  } else {
    soc.rank = Math.min(4, soc.rank + 1);
    soc.missionCooldown = 2;
    soc.exposureRisk = clamp(soc.exposureRisk + 4, 0, 85);
    state.globalHeat = clamp(state.globalHeat - 6, 0, 100);
    state.underworldInfluence = clamp(state.underworldInfluence + 5, 0, 100);
    faction.respect = clamp(faction.respect + 5, 0, 100);
    state.chronicle = appendChronicle(
      state,
      `${soc.name}: Lodge Task Completed`,
      `Advanced to Rank ${soc.rank}. Covert brokers suppressed investigators and boosted influence.`,
      'gain',
    );
  }
  return state;
}

export function voteCouncilMotion(
  prev: CampaignState,
  motionId: string,
  vote: 'For' | 'Against',
): CampaignState {
  if (!evaluateCapabilityAccess(prev, 'council_vote').allowed) return prev;
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const motion = state.councilMotions.find((m) => m.id === motionId);
  if (!motion || motion.status !== 'Open') return prev;

  motion.playerVote = vote;
  if (vote === 'For') {
    motion.supportCount += 1;
  } else {
    motion.opposeCount += 1;
  }
  const passed = motion.supportCount >= motion.opposeCount;
  motion.status = passed ? 'Passed' : 'Rejected';

  if (passed) {
    state.globalHeat = clamp(state.globalHeat - 10, 0, 100);
    state.notoriety = clamp((state.notoriety ?? 20) - 8, 0, 100);
    state.economicStability = clamp(state.economicStability + 8, 0, 100);
    state.underworldInfluence = clamp(state.underworldInfluence + 5, 0, 100);
    faction.respect = clamp(faction.respect + 6, 0, 100);
    state.chronicle = appendChronicle(
      state,
      `Syndicate Council Passed: ${motion.title}`,
      `${motion.effectLabel} · -8 Notoriety`,
      'gain',
    );
  } else {
    state.chronicle = appendChronicle(
      state,
      `Council Motion Blocked: ${motion.title}`,
      'Factional deadlock kept existing smuggling tariffs intact.',
      'neutral',
    );
  }
  return state;
}

export function bribeTaskForce(prev: CampaignState): CampaignState {
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  if (faction.treasuryClean < 3500) return prev;
  faction.treasuryClean -= 3500;
  state.notoriety = clamp((state.notoriety ?? 20) - 10, 0, 100);
  state.globalHeat = clamp(state.globalHeat - 4, 0, 100);
  for (const node of state.territories) {
    if (node.controllerFactionId === state.playerFactionId) {
      node.localHeat = clamp(node.localHeat - 5, 4, 95);
    }
  }
  const boss = getPlayerBoss(state);
  const ownedNode =
    state.territories.find((t) => t.controllerFactionId === state.playerFactionId) ??
    state.territories[0];
  if (boss && ownedNode) {
    const venues = getTerritoryVenues(ownedNode, state.eraId);
    state.scheduledConfrontations = [
      ...(state.scheduledConfrontations ?? []),
      {
        id: `sc_tf_${Date.now()}`,
        sourceLabel: 'Federal Task-Force Bribe Audit (1–2w Review)',
        templateId: 'bribe_sting',
        daysRemaining: state.notoriety >= 55 ? 7 : 11,
        characterId: boss.id,
        territoryId: ownedNode.id,
        venueName: venues[1]?.name ?? `${ownedNode.name} Front Office`,
        createdDateLabel: formatCampaignDate(state.year, state.month, state.day),
      },
    ];
  }
  state.chronicle = appendChronicle(
    state,
    'Task-Force Liaison Bribe Dispatched (-10 Notoriety)',
    'Bearer bonds reached federal desks; an internal clearance audit will surface in 1–2 weeks.',
    'gain',
  );
  return state;
}

export function performFactionDiplomacy(
  prev: CampaignState,
  targetFactionId: string,
  action: DiplomacyAction,
): CampaignState {
  const dipCapMap: Record<DiplomacyAction, Parameters<typeof evaluateCapabilityAccess>[1]> = {
    tribute: 'diplomacy_tribute',
    trade_pact: 'diplomacy_trade_pact',
    truce: 'diplomacy_peace',
    peace_agreement: 'diplomacy_peace',
    peace_summit: 'diplomacy_peace',
    marriage_alliance: 'diplomacy_marriage',
    blood_pact: 'diplomacy_alliance',
    alliance: 'diplomacy_alliance',
    extort: 'diplomacy_extort',
    vendetta: 'diplomacy_vendetta',
    annex_turf: 'diplomacy_annex',
    hostile_takeover: 'diplomacy_takeover',
  };
  if (!evaluateCapabilityAccess(prev, dipCapMap[action]).allowed) return prev;

  const state: CampaignState = structuredClone(prev);
  const player = getPlayerFaction(state);
  const target = state.factions.find((f) => f.id === targetFactionId);
  if (!target || target.id === player.id || target.annexed) return prev;
  const hegemon = hasDynastyPerk(state, 'commission_hegemon');

  let headline = `Diplomatic Envoy to ${target.shortName}: ${action.replace('_', ' ').toUpperCase()}`;
  let detail = `Treaty stance: ${target.treatyStatus}${target.tradePact ? ' · Trade Corridor Active' : ''}.`;
  let quote = `"Envoys shook hands with ${target.shortName} (${target.treatyStatus})."`;
  let tone: ChronicleEntry['tone'] = action === 'vendetta' || action === 'extort' ? 'warning' : 'neutral';

  if (action === 'tribute') {
    if (player.treasuryClean < 3000) return prev;
    player.treasuryClean -= 3000;
    target.relationToPlayer = clamp(target.relationToPlayer + (hegemon ? 24 : 18), -100, 100);
    if (state.career) {
      state.career.achievements.tributePaidClean += 3000;
      state.career.achievements.favorsBrokered += 1;
    }
    detail = `Tribute envelope delivered. Relations warmed (${target.relationToPlayer > 0 ? `+${target.relationToPlayer}` : target.relationToPlayer}).`;
    checkAndAttachCrewOffer(state);
  } else if (action === 'trade_pact') {
    if (target.tradePact || target.relationToPlayer < 0 || player.treasuryClean < 2500) {
      return prev;
    }
    player.treasuryClean -= 2500;
    target.tradePact = true;
    target.relationToPlayer = clamp(target.relationToPlayer + 14, -100, 100);
    state.economicStability = clamp(state.economicStability + 5, 0, 100);
    state.dynasty.renown += 10;
    tone = 'gain';
    detail = `Signed cross-corridor trade pact with ${target.shortName}: lower chokepoint tolls and stable wholesale costs.`;
    quote = `"Cargo passes cleanly between our yards and ${target.shortName} docks from tonight on."`;
  } else if (action === 'truce') {
    if (player.treasuryClean < 2000) return prev;
    player.treasuryClean -= 2000;
    target.treatyStatus = 'Truce';
    target.relationToPlayer = clamp(target.relationToPlayer + 12, -100, 100);
    state.economicStability = clamp(state.economicStability + 4, 0, 100);
  } else if (action === 'peace_agreement') {
    if (
      player.treasuryClean < 2400 ||
      (target.treatyStatus !== 'Vendetta' && target.relationToPlayer >= 10)
    ) {
      return prev;
    }
    player.treasuryClean -= 2400;
    target.treatyStatus = 'Truce';
    target.relationToPlayer = clamp(target.relationToPlayer + 18, -100, 100);
    state.globalHeat = clamp(state.globalHeat - 5, 0, 100);
    state.notoriety = clamp((state.notoriety ?? 20) - 4, 0, 100);
    state.economicStability = clamp(state.economicStability + 4, 0, 100);
    state.dynasty.renown += 8;
    tone = 'gain';
    headline = `Peace Agreement Ratified with ${target.shortName}`;
    detail = `Formal peace agreement halted border reprisals (-5% Global Heat, -4 Notoriety, +18 Relations).`;
    quote = `"Guns stay holstered across the dividing avenues—${target.shortName} signed the peace sheet."`;
  } else if (action === 'marriage_alliance') {
    const alreadyMarried = (state.dynasty.marriageAlliances ?? []).some(
      (m) => m.factionId === target.id,
    );
    if (
      alreadyMarried ||
      target.treatyStatus === 'Vendetta' ||
      target.relationToPlayer < 5 ||
      player.treasuryClean < 3200
    ) {
      return prev;
    }
    player.treasuryClean -= 3200;
    if (target.treatyStatus === 'Neutral') {
      target.treatyStatus = 'Truce';
    }
    target.relationToPlayer = clamp(target.relationToPlayer + 22, -100, 100);
    player.respect = clamp(player.respect + 8, 0, 100);
    state.underworldInfluence = clamp(state.underworldInfluence + 6, 0, 100);
    state.dynasty.renown += 16;

    const houseBridePools: Record<string, string[]> = {
      mafia: ['Rosalia', 'Serafina', 'Gemma', 'Caterina', 'Carmela'],
      camorra: ['Giulia', 'Assunta', 'Margherita', 'Chiara'],
      cartel: ['Valeria', 'Camila', 'Sofía', 'Mariana'],
      yakuza: ['Haruka', 'Aiko', 'Yumi', 'Keiko'],
    };
    const pool = houseBridePools[target.archetype] ?? houseBridePools.mafia;
    const targetBoss = state.characters.find(
      (c) => c.factionId === target.id && c.role === 'Boss',
    );
    const targetSurname =
      targetBoss?.name.split(' ').slice(-1)[0] ?? target.shortName;
    const spouseFirst =
      pool[(state.turnCount + state.day + target.name.length) % pool.length];
    const spouseName = `${spouseFirst} ${targetSurname}`;

    const heirOrCapo =
      state.characters.find(
        (c) =>
          c.factionId === state.playerFactionId &&
          c.alive &&
          c.role !== 'Boss' &&
          c.isHeir,
      ) ??
      state.characters.find(
        (c) =>
          c.factionId === state.playerFactionId &&
          c.alive &&
          c.role !== 'Boss' &&
          c.role !== 'Corrupt Official',
      ) ??
      getPlayerBoss(state);
    const familyMemberName = heirOrCapo?.name ?? player.shortName;
    const dateLabel = formatCampaignDate(state.year, state.month, state.day);

    state.dynasty.marriageAlliances = [
      {
        id: `mar_${target.id}_${Date.now()}`,
        factionId: target.id,
        houseName: target.shortName,
        familyMemberName,
        spouseName,
        dateLabel,
        generation: state.dynasty.generation,
        dowryClean: 3200,
        kind: 'Dynastic Marriage',
      },
      ...(state.dynasty.marriageAlliances ?? []),
    ];
    appendDynastyHistory(state, {
      category: 'marriage_alliance',
      title: `Marriage Alliance: ${familyMemberName} & ${spouseName}`,
      subtitle: `${state.dynasty.name} × ${target.shortName}`,
      detail: `Formal wedding united ${state.dynasty.name} with ${target.name} (+22 Relations, +16 Renown, -8% Black Market surcharge).`,
      partnerHouse: target.shortName,
      renownDelta: 16,
      statsNote: '$3.2k Dowry · +22 Rel',
    });

    tone = 'gain';
    headline = `Dynastic Marriage Sealed with ${target.shortName}`;
    detail = `${familyMemberName} wed ${spouseName} of ${target.shortName} (+22 Relations, +16 Dynasty Renown, +8 Respect).`;
    quote = `"Two families broke bread at the wedding table—${target.shortName} and ${player.shortName} share blood now."`;
  } else if (action === 'blood_pact' || action === 'alliance') {
    if (
      target.relationToPlayer < 15 ||
      player.treasuryClean < 4000 ||
      target.treatyStatus === 'Blood Pact'
    ) {
      return prev;
    }
    player.treasuryClean -= 4000;
    target.treatyStatus = 'Blood Pact';
    target.tradePact = true;
    target.relationToPlayer = clamp(
      target.relationToPlayer + (action === 'alliance' ? 22 : 25),
      -100,
      100,
    );
    state.underworldInfluence = clamp(state.underworldInfluence + 6, 0, 100);
    state.dynasty.renown += 15;
    tone = 'gain';
    headline =
      action === 'alliance'
        ? `Strategic Alliance Forged with ${target.shortName}`
        : `Blood Pact Sealed with ${target.shortName}`;
    detail = `Full syndicate alliance and trade pact active—joint coalition missions and warfare unlocked.`;
    quote = `"Whoever moves against ${target.shortName} answers to our guns too."`;
    appendDynastyHistory(state, {
      category: 'milestone',
      title:
        action === 'alliance'
          ? `Syndicate Alliance: ${target.shortName}`
          : `Blood Pact Sealed: ${target.shortName}`,
      subtitle: 'Commission Coalition Treaty',
      detail: `Joint trade corridor and mutual defense pact enacted with ${target.name}.`,
      partnerHouse: target.shortName,
      renownDelta: 15,
      statsNote: '+6 Influence',
    });
  } else if (action === 'extort') {
    if (player.dread < 35) return prev;
    const take = hegemon ? 3800 : 2800;
    player.treasuryClean += take;
    target.relationToPlayer = clamp(target.relationToPlayer - 22, -100, 100);
    target.tradePact = false;
    player.dread = clamp(player.dread + 4, 0, 100);
    state.notoriety = clamp(state.notoriety + 4, 0, 100);
    detail = `Extorted $${take.toLocaleString()} clean street tribute from ${target.shortName} (+4 Dread).`;
  } else if (action === 'peace_summit') {
    if (player.treasuryClean < 3500 || target.treatyStatus !== 'Vendetta') return prev;
    player.treasuryClean -= 3500;
    target.treatyStatus = 'Truce';
    target.relationToPlayer = clamp(target.relationToPlayer + 25, -100, 100);
    state.globalHeat = clamp(state.globalHeat - 6, 0, 100);
    state.economicStability = clamp(state.economicStability + 6, 0, 100);
    tone = 'gain';
  } else if (action === 'annex_turf') {
    const targetNodes = state.territories
      .filter((t) => t.controllerFactionId === target.id)
      .sort((a, b) => a.defense - b.defense);
    if (targetNodes.length === 0) return prev;

    const targetBoss = state.characters.find(
      (c) => c.factionId === target.id && c.alive && c.role === 'Boss',
    );
    const peacefulMerger =
      target.treatyStatus === 'Blood Pact' &&
      target.relationToPlayer >= 55 &&
      player.treasuryClean >= 6000;
    const coerciveAnnex =
      player.treasuryClean >= 5000 &&
      (target.treasuryClean + target.treasuryDirty < 28000 ||
        !!targetBoss?.playerHasHook ||
        player.dread >= 65);

    if (!peacefulMerger && !coerciveAnnex) return prev;

    const seized = targetNodes[0];
    seized.controllerFactionId = player.id;
    seized.assignedCapoId = null;

    if (peacefulMerger) {
      player.treasuryClean -= 6000;
      target.treasuryClean += 3500;
      seized.defense = clamp(seized.defense + 6, 20, 100);
      target.relationToPlayer = clamp(target.relationToPlayer - 10, -100, 100);
      headline = `Negotiated District Annexation: ${seized.name}`;
      detail = `Paid $6,000 merger settlement to transfer ${seized.name} from allied ${target.shortName} peacefully (+6% Defense).`;
      quote = `"${target.shortName} handed over the ${seized.name} keys cleanly at the dinner table."`;
      tone = 'gain';
    } else {
      player.treasuryClean -= 5000;
      seized.defense = clamp(seized.defense - 8, 20, 100);
      target.relationToPlayer = clamp(target.relationToPlayer - 28, -100, 100);
      player.dread = clamp(player.dread + 8, 0, 100);
      state.notoriety = clamp((state.notoriety ?? 20) + 6, 0, 100);
      headline = `District Annexed: ${seized.name} Absorbed from ${target.shortName}`;
      detail = `Forced ${target.shortName} to cede ${seized.name} via leverage and intimidation (+8 Dread, +6 Notoriety).`;
      quote = `"Our collectors walked into ${seized.name} at dawn; ${target.shortName}'s signs came down by noon."`;
      tone = 'warning';
    }
    state.underworldInfluence = clamp(state.underworldInfluence + 6, 0, 100);
    state.dynasty.renown += 14;
    appendDynastyHistory(state, {
      category: 'milestone',
      title: `District Annexed: ${seized.name}`,
      subtitle: `Claimed from ${target.shortName}`,
      detail: peacefulMerger
        ? `Transferred via peaceful merger settlement.`
        : `Seized through coercive syndicate leverage.`,
      partnerHouse: target.shortName,
      renownDelta: 14,
      statsNote: '+6 Influence',
    });
  } else if (action === 'hostile_takeover') {
    const targetNodes = state.territories.filter((t) => t.controllerFactionId === target.id);
    const targetBoss = state.characters.find(
      (c) => c.factionId === target.id && c.alive && c.role === 'Boss',
    );
    const rivalReserves = target.treasuryClean + target.treasuryDirty;
    const canTakeOver =
      targetNodes.length <= 2 &&
      player.treasuryClean >= 7500 &&
      (!!targetBoss?.playerHasHook || rivalReserves < 25000 || player.dread >= 70);

    if (!canTakeOver) return prev;

    player.treasuryClean -= 7500;
    const seizedClean = Math.round(target.treasuryClean * 0.65);
    const seizedDirty = Math.round(target.treasuryDirty * 0.65);
    player.treasuryClean += seizedClean;
    player.treasuryDirty += seizedDirty;

    for (const t of targetNodes) {
      t.controllerFactionId = player.id;
      t.assignedCapoId = null;
      t.defense = clamp(t.defense - 4, 20, 100);
    }

    const playerBoss = getPlayerBoss(state);
    const ironOmerta = hasDynastyPerk(state, 'iron_omerta');
    let absorbedCount = 0;
    for (const c of state.characters) {
      if (c.factionId === target.id && c.alive) {
        if (c.role === 'Boss') {
          if (c.playerHasHook) {
            c.factionId = player.id;
            c.role = 'Capo';
            c.isHeir = false;
            c.loyaltyModifiers.push({label: 'Bent Knee in Takeover', delta: 12});
            c.opinionOfPlayer = computeCharacterOpinionBreakdown(
              c,
              player,
              playerBoss,
              0,
              ironOmerta,
            ).total;
            absorbedCount += 1;
          } else {
            c.alive = false;
          }
        } else {
          c.factionId = player.id;
          c.role =
            c.role === 'Underboss' || c.role === 'Consigliere' ? 'Capo' : c.role;
          c.isHeir = false;
          c.loyaltyModifiers.push({label: 'Assimilated in Syndicate Takeover', delta: 16});
          c.opinionOfPlayer = computeCharacterOpinionBreakdown(
            c,
            player,
            playerBoss,
            0,
            ironOmerta,
          ).total;
          absorbedCount += 1;
        }
      }
    }

    target.annexed = true;
    target.tradePact = false;
    target.treatyStatus = 'Truce';
    target.treasuryClean = 0;
    target.treasuryDirty = 0;
    target.relationToPlayer = 0;

    player.dread = clamp(player.dread + 12, 0, 100);
    state.underworldInfluence = clamp(state.underworldInfluence + 12, 0, 100);
    state.notoriety = clamp((state.notoriety ?? 20) + 9, 0, 100);
    state.dynasty.renown += 30;
    appendDynastyHistory(state, {
      category: 'milestone',
      title: `Hostile Takeover: ${target.name} Absorbed`,
      subtitle: 'Rival House Subsumed',
      detail: `Seized ${targetNodes.length} district(s), +$${seizedClean.toLocaleString()} clean reserves, and absorbed ${absorbedCount} crew members.`,
      partnerHouse: target.shortName,
      renownDelta: 30,
      statsNote: `${targetNodes.length} Turf · +12 Dread`,
    });
    tone = 'gain';
    headline = `SYNDICATE TAKEOVER: ${target.name} Absorbed!`;
    detail = `Seized ${targetNodes.length} district(s), +$${seizedClean.toLocaleString()} clean / +$${seizedDirty.toLocaleString()} dirty reserves, and absorbed ${absorbedCount} veteran operative(s).`;
    quote = `"${target.shortName}'s flag is folded in the drawer. Every racket they held now answers to ${player.shortName}."`;
  } else if (action === 'vendetta') {
    target.treatyStatus = 'Vendetta';
    target.tradePact = false;
    target.relationToPlayer = clamp(target.relationToPlayer - 40, -100, 100);
    player.dread = clamp(player.dread + 6, 0, 100);
    state.economicStability = clamp(state.economicStability - 5, 0, 100);
    quote = `"Keep your heads down—war is declared against ${target.shortName}."`;
  }

  state.chronicle = appendChronicle(state, headline, detail, tone);
  state.socialFeed = appendSocialFeed(state, {
    speakerName: player.shortName,
    targetName: target.shortName,
    kind: 'diplomacy',
    quote,
    summary: `Diplomacy with ${target.name}: ${headline}.`,
  });
  return state;
}

export function conveneRoutePlanningMeeting(
  prev: CampaignState,
  payload: {
    targetFactionId: string;
    routeId: string;
    agenda: RouteMeetingAgenda;
  },
): CampaignState {
  const state: CampaignState = structuredClone(prev);
  const player = getPlayerFaction(state);
  const target = state.factions.find(
    (f) => f.id === payload.targetFactionId && f.id !== player.id && !f.annexed,
  );
  const route = state.routes.find((r) => r.id === payload.routeId);
  if (!target || !route) return prev;
  if (player.treasuryClean < 1800) return prev;
  if (target.treatyStatus === 'Vendetta' && payload.agenda !== 'border_peace') {
    return prev;
  }

  player.treasuryClean -= 1800;

  const boss = getPlayerBoss(state);
  const consigliere = state.characters.find(
    (c) => c.factionId === state.playerFactionId && c.alive && c.role === 'Consigliere',
  );
  const bossDip = boss ? getEffectiveCharacterStats(boss).diplomacy : 11;
  const consDip = consigliere ? getEffectiveCharacterStats(consigliere).diplomacy : 10;

  state.localGroups = ensureLocalGroups(state);
  const alignedRouteLocalCount = state.localGroups.filter(
    (g) =>
      g.standing !== 'Independent' &&
      (g.territoryId === route.originNodeId ||
        g.territoryId === route.transitNodeId ||
        g.territoryId === route.marketNodeId),
  ).length;

  const successChance = clamp(
    54 +
      (bossDip - 10) * 2 +
      (consDip - 10) * 1.5 +
      Math.round(target.relationToPlayer * 0.25) +
      (target.treatyStatus === 'Blood Pact' ? 14 : target.tradePact ? 8 : 0) +
      alignedRouteLocalCount * 6,
    28,
    96,
  );

  const roll =
    ((state.turnCount * 31 +
      (state.day ?? 1) * 17 +
      route.name.length * 11 +
      target.shortName.length * 7) %
      100) +
    1;
  const succeeded = roll <= successChance;

  let headline = '';
  let detail = '';
  let quote = '';

  if (succeeded) {
    if (payload.agenda === 'cut_tolls') {
      route.interceptionRisk = clamp(route.interceptionRisk - 4, 4, 85);
      if (!target.tradePact && target.relationToPlayer >= -10) {
        target.tradePact = true;
      }
      target.relationToPlayer = clamp(target.relationToPlayer + 10, -100, 100);
      player.treasuryClean += 1400;
      state.dynasty.renown += 8;
      headline = `Route Summit Settled Tolls on ${route.name}`;
      detail = `Joint shipping delegates from ${target.shortName} cut corridor friction (-4% route risk, +$1,400 clean rebate, +10 Relations).`;
      quote = `"Truck manifests for ${route.name} clear at half-tariff starting tonight."`;
    } else if (payload.agenda === 'joint_patrols') {
      route.interceptionRisk = clamp(route.interceptionRisk - 6, 4, 85);
      if (route.bribeShieldLevel < 3) {
        route.bribeShieldLevel += 1;
      } else {
        player.treasuryDirty += 1500;
      }
      target.relationToPlayer = clamp(target.relationToPlayer + 8, -100, 100);
      state.globalHeat = clamp(state.globalHeat - 3, 0, 100);
      state.dynasty.renown += 8;
      headline = `Joint Route Security Pact on ${route.name}`;
      detail = `${player.shortName} and ${target.shortName} stationed shared highway spotters (-6% route risk, upgraded shield cover, -3% Global Heat).`;
      quote = `"Their riders patrol the east approach; ours lock down the pier shed."`;
    } else if (payload.agenda === 'border_peace') {
      target.treatyStatus = 'Truce';
      target.relationToPlayer = clamp(target.relationToPlayer + 20, -100, 100);
      route.interceptionRisk = clamp(route.interceptionRisk - 5, 4, 85);
      state.globalHeat = clamp(state.globalHeat - 5, 0, 100);
      state.notoriety = clamp((state.notoriety ?? 20) - 4, 0, 100);
      state.economicStability = clamp(state.economicStability + 6, 10, 100);
      state.dynasty.renown += 10;
      headline = `Border Corridor Truce Signed for ${route.name}`;
      detail = `Resolved active road hostilities with ${target.shortName}: status shifted to Truce (+20 Relations, +6% Market Stability, -4 Notoriety).`;
      quote = `"We divided the timetable by hour—no more ambushes along ${route.name}."`;
    } else {
      // price_pact
      const prof = getEraCommodityProfile(state.eraId, route.commodity);
      state.commodityPrices[route.commodity] = clamp(
        Math.round(state.commodityPrices[route.commodity] * 1.1),
        prof.minPrice,
        prof.maxPrice,
      );
      target.relationToPlayer = clamp(target.relationToPlayer + 10, -100, 100);
      state.economicStability = clamp(state.economicStability + 5, 10, 100);
      state.dynasty.renown += 10;
      headline = `${route.commodity} Wholesale Price Pact Sealed`;
      detail = `Aligned street floors with ${target.shortName} (+10% ${route.commodity} street price, +5% Market Stability, +10 Relations).`;
      quote = `"Nobody undercuts wholesale rates on ${route.commodity} across either port this quarter."`;
    }
  } else {
    target.relationToPlayer = clamp(target.relationToPlayer - 6, -100, 100);
    state.globalHeat = clamp(state.globalHeat + 3, 0, 100);
    headline = `Route Planning Summit Deadlocked (${route.name})`;
    detail = `${target.shortName} delegates walked out over route jurisdiction (-6 Relations, +3% Global Heat).`;
    quote = `"They wanted double docking fees before sunrise—we left the table."`;
  }

  state.chronicle = appendChronicle(
    state,
    headline,
    detail,
    succeeded ? 'gain' : 'warning',
  );
  state.socialFeed = appendSocialFeed(state, {
    speakerName: consigliere?.name ?? boss?.name ?? player.shortName,
    targetName: target.shortName,
    kind: 'diplomacy',
    quote,
    summary: headline,
  });

  return state;
}

export function interactWithLocalGroup(
  prev: CampaignState,
  groupId: string,
  action: 'hire_muscle' | 'consult_opportunity' | 'align_group' | 'assimilate_group',
): CampaignState {
  const state: CampaignState = structuredClone(prev);
  state.localGroups = ensureLocalGroups(state);
  const group = state.localGroups.find((g) => g.id === groupId);
  if (!group) return prev;

  const player = getPlayerFaction(state);
  const node =
    state.territories.find((t) => t.id === group.territoryId) ?? state.territories[0];
  const boss = getPlayerBoss(state);
  if (!node) return prev;

  if (action === 'consult_opportunity') {
    if (group.cooldownDays > 0 || state.activeEncounter || state.activeEvent || state.pendingSuccession) {
      return prev;
    }
    group.cooldownDays = 5;
    group.relation = clamp(group.relation + 6, -100, 100);

    if (boss) {
      const venues = getTerritoryVenues(node, state.eraId);
      const venueName =
        group.kind === 'Local NPC'
          ? venues[1]?.name ?? `${node.name} Back Office`
          : venues[2]?.name ?? `${node.name} Alley`;
      const enc = buildStreetEncounter(
        state,
        boss,
        node,
        venueName,
        (state.day ?? 1) * 19 + group.name.length * 13 + (state.chronicle?.length ?? 0),
      );
      enc.category = 'Street Opportunity';
      enc.triggerLabel = `Local Contact Opportunity · ${group.name}`;
      enc.narrative = `${group.name} (${group.roleLabel}) slipped word into ${node.name}: "${group.description}" Choose how to capitalize on the opening at ${venueName}.`;
      state.activeEncounter = enc;
    }
    state.chronicle = appendChronicle(
      state,
      `Street Opening via ${group.name}`,
      `${group.name} brought live street intelligence out of ${node.name}.`,
      'neutral',
    );
    return state;
  }

  if (action === 'hire_muscle') {
    if (group.cooldownDays > 0 || player.treasuryClean < group.hireCostClean) return prev;
    player.treasuryClean -= group.hireCostClean;
    group.cooldownDays = 7;
    group.relation = clamp(group.relation + 10, -100, 100);

    let benefitNote = '';
    if (group.specialty === 'Muscle') {
      node.defense = clamp(node.defense + 8, 15, 100);
      player.dread = clamp(player.dread + 4, 0, 100);
      player.treasuryDirty += 1800;
      benefitNote = `+8% ${node.name} Defense, +4 Dread, +$1,800 street shakedown cut`;
    } else if (group.specialty === 'Smuggling') {
      player.treasuryDirty += 2400;
      for (const r of state.routes) {
        if (r.active) {
          r.interceptionRisk = clamp(r.interceptionRisk - 4, 4, 85);
        }
      }
      benefitNote = `-4% active route seizure risk and +$2,400 contraband cut`;
    } else if (group.specialty === 'Legal Cover') {
      node.localHeat = clamp(node.localHeat - 9, 4, 95);
      state.globalHeat = clamp(state.globalHeat - 5, 0, 100);
      state.notoriety = clamp((state.notoriety ?? 20) - 6, 0, 100);
      benefitNote = `-9% ${node.name} Heat, -5% Global Heat, -6 Notoriety`;
    } else {
      const hookTarget = state.characters.find(
        (c) => c.factionId !== state.playerFactionId && c.alive && !c.playerHasHook,
      );
      if (hookTarget) {
        hookTarget.playerHasHook = true;
        player.treasuryClean += 1100;
        benefitNote = `Uncovered Blackmail Hook on ${hookTarget.name} + $1,100 insider arbitrage`;
      } else {
        player.treasuryClean += 1600;
        state.dynasty.renown += 8;
        benefitNote = `+$1,600 insider clearing arbitrage and +8 Dynasty Renown`;
      }
    }

    state.chronicle = appendChronicle(
      state,
      `Retained ${group.name} (${group.specialty})`,
      `${node.name}: ${benefitNote}.`,
      'gain',
    );
    state.socialFeed = appendSocialFeed(state, {
      speakerName: group.name,
      kind: 'diplomacy',
      quote: `"Wire cleared, Boss. ${node.name} corners stay covered for our friends all week."`,
      summary: `${group.name} contracted in ${node.name}: ${benefitNote}.`,
    });
    if (state.career) {
      state.career.achievements.favorsBrokered += 1;
    }
    checkAndAttachCrewOffer(state);
    return state;
  }

  if (action === 'align_group') {
    const cost = Math.round(group.hireCostClean * 1.4);
    if (group.standing !== 'Independent' || player.treasuryClean < cost) return prev;
    player.treasuryClean -= cost;
    group.standing = 'Aligned';
    group.relation = clamp(group.relation + 22, -100, 100);
    state.underworldInfluence = clamp(state.underworldInfluence + 4, 0, 100);
    state.dynasty.renown += 8;
    if (state.career) {
      state.career.achievements.favorsBrokered += 1;
      state.career.achievements.tributePaidClean += cost;
    }

    state.chronicle = appendChronicle(
      state,
      `Local Alliance: ${group.name} Backed ${player.shortName}`,
      `${group.name} (${node.name}) now boosts field assignment odds (+6%) and route diplomacy in their sector.`,
      'gain',
    );
    state.socialFeed = appendSocialFeed(state, {
      speakerName: group.name,
      kind: 'diplomacy',
      quote: `"From tonight on, ${player.shortName} callers get first chair and clear alleyways in ${node.name}."`,
      summary: `${group.name} aligned with ${player.shortName}.`,
    });
    checkAndAttachCrewOffer(state);
    return state;
  }

  // assimilate_group
  if (!evaluateCapabilityAccess(prev, 'recruit_crew').allowed) return prev;
  const assimilateCost = Math.round(group.hireCostClean * 1.8);
  if (
    group.standing !== 'Aligned' ||
    group.relation < 35 ||
    player.treasuryClean < assimilateCost
  ) {
    return prev;
  }
  player.treasuryClean -= assimilateCost;
  group.standing = 'Assimilated';
  group.relation = clamp(group.relation + 25, -100, 100);
  node.defense = clamp(node.defense + 10, 15, 100);
  state.underworldInfluence = clamp(state.underworldInfluence + 5, 0, 100);
  state.dynasty.renown += 14;

  const currentRosterCount = state.characters.filter(
    (c) => c.factionId === state.playerFactionId && c.alive,
  ).length;
  let recruitedNote = '';
  if (currentRosterCount < 16) {
    const isNpc = group.kind === 'Local NPC';
    const newId = `char_lg_${group.id}_${Date.now().toString(36).slice(-4)}`;
    const newRole: CharacterRole = isNpc ? 'Associate' : 'Enforcer';
    const newMember: CharacterEntity = {
      id: newId,
      name: isNpc ? group.name : `${group.name.split(' ')[0]} "Anchor" Ruiz`,
      alias: group.kind === 'Local NPC' ? group.roleLabel.split(' ')[0] : 'Street Captain',
      role: newRole,
      factionId: player.id,
      age: 34,
      traits: [
        isNpc ? 'Connected Insider' : 'Street-Hardened',
        group.specialty === 'Legal Cover' ? 'Silver-Tongued' : 'Quiet',
      ],
      ambition: `Expand ${player.shortName} influence across ${node.name}`,
      stats: {
        cunning: group.specialty === 'Street Intel' ? 16 : 13,
        ruthlessness: group.specialty === 'Muscle' ? 16 : 11,
        diplomacy: group.specialty === 'Legal Cover' ? 16 : 11,
        logistics: group.specialty === 'Smuggling' ? 16 : 12,
        paranoia: 12,
      },
      opinionOfPlayer: 45,
      loyaltyModifiers: [{label: `Assimilated via ${group.name}`, delta: 22}],
      bloodOath: false,
      playerHasHook: false,
      holdsHookOnPlayer: false,
      alive: true,
      injuredMonths: 0,
      injuredDays: 0,
      isHeir: false,
      partnerId: null,
      madeStatus: isNpc ? 'Unmade' : 'Made',
      kills: group.specialty === 'Muscle' ? 1 : 0,
      scars: 0,
      secretSocietyId: null,
      inventory: [],
      bio: `Brought directly into ${player.shortName} ranks from ${group.name} (${node.name}).`,
    };
    state.characters.push(newMember);
    recruitedNote = ` Added ${newMember.name} (${newRole}) directly to your Family Roster.`;
  }

  state.chronicle = appendChronicle(
    state,
    `Assimilated ${group.name} into ${player.shortName}`,
    `${node.name} +10% Defense and +14 Renown.${recruitedNote}`,
    'gain',
  );
  state.socialFeed = appendSocialFeed(state, {
    speakerName: group.name,
    kind: 'promotion',
    quote: `"Proud to fold our books under ${player.shortName}, Boss. Nobody steps onto ${node.name} uninvited."`,
    summary: `${group.name} formally assimilated into ${player.shortName}.${recruitedNote}`,
  });

  return state;
}

export function resolveDilemmaChoice(
  prev: CampaignState,
  choice: DilemmaChoice,
): CampaignState {
  if (!prev.activeEvent || prev.activeEvent.resolvedOutcome) return prev;
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const eff = choice.effects;

  if (choice.minCleanCash && faction.treasuryClean < choice.minCleanCash) {
    return prev;
  }

  const impacts: string[] = [];

  if (eff.cleanCash) {
    faction.treasuryClean = Math.max(0, faction.treasuryClean + eff.cleanCash);
    impacts.push(
      `Clean ${eff.cleanCash > 0 ? '+' : '-'}$${Math.abs(eff.cleanCash).toLocaleString()}`,
    );
  }
  if (eff.dirtyCash) {
    faction.treasuryDirty = Math.max(0, faction.treasuryDirty + eff.dirtyCash);
    impacts.push(
      `Dirty ${eff.dirtyCash > 0 ? '+' : '-'}$${Math.abs(eff.dirtyCash).toLocaleString()}`,
    );
  }
  if (eff.dread) {
    faction.dread = clamp(faction.dread + eff.dread, 0, 100);
    impacts.push(`Dread ${eff.dread > 0 ? `+${eff.dread}` : eff.dread}`);
  }
  if (eff.respect) {
    faction.respect = clamp(faction.respect + eff.respect, 0, 100);
    impacts.push(`Respect ${eff.respect > 0 ? `+${eff.respect}` : eff.respect}`);
  }
  if (eff.heat) {
    state.globalHeat = clamp(state.globalHeat + eff.heat, 0, 100);
    faction.heat = clamp(faction.heat + eff.heat, 0, 100);
    impacts.push(`Heat ${eff.heat > 0 ? `+${eff.heat}` : eff.heat}%`);
  }
  if (eff.notoriety) {
    state.notoriety = clamp((state.notoriety ?? 20) + eff.notoriety, 0, 100);
    impacts.push(`Notoriety ${eff.notoriety > 0 ? `+${eff.notoriety}` : eff.notoriety}%`);
  }
  if (eff.economicStability) {
    state.economicStability = clamp(state.economicStability + eff.economicStability, 0, 100);
    impacts.push(
      `Stability ${eff.economicStability > 0 ? `+${eff.economicStability}` : eff.economicStability}%`,
    );
  }
  if (eff.underworldInfluence) {
    state.underworldInfluence = clamp(
      state.underworldInfluence + eff.underworldInfluence,
      0,
      100,
    );
    impacts.push(
      `Influence ${eff.underworldInfluence > 0 ? `+${eff.underworldInfluence}` : eff.underworldInfluence}%`,
    );
  }
  if (eff.renown) {
    state.dynasty.renown = Math.max(0, state.dynasty.renown + eff.renown);
    impacts.push(`Renown +${eff.renown}`);
  }

  const boss = getPlayerBoss(state);
  if (eff.bossInjuryDays && boss) {
    boss.injuredDays = (boss.injuredDays ?? 0) + eff.bossInjuryDays;
    boss.injuredMonths = Math.ceil(boss.injuredDays / 30);
    boss.scars = (boss.scars ?? 0) + 1;
    impacts.push(`Boss Wounded (${eff.bossInjuryDays}d)`);
  }
  if (eff.grantTraitToBoss && boss) {
    const tr = grantTraitToList(boss.traits ?? [], eff.grantTraitToBoss);
    if (tr.added) {
      boss.traits = tr.nextTraits;
      impacts.push(`Boss Trait: ${eff.grantTraitToBoss}`);
    }
  }
  if (eff.allCapoOpinion) {
    for (const c of state.characters) {
      if (c.factionId === state.playerFactionId && c.alive && c.role !== 'Boss') {
        c.loyaltyModifiers.push({label: 'Recent Decree', delta: eff.allCapoOpinion});
      }
    }
    impacts.push(
      `Crew Opinion ${eff.allCapoOpinion > 0 ? `+${eff.allCapoOpinion}` : eff.allCapoOpinion}`,
    );
  }
  if (eff.targetCharacterId) {
    const t = state.characters.find((c) => c.id === eff.targetCharacterId);
    if (t) {
      if (eff.targetOpinion) {
        t.loyaltyModifiers.push({label: 'Direct Ruling', delta: eff.targetOpinion});
        impacts.push(
          `${t.name} Loyalty ${eff.targetOpinion > 0 ? `+${eff.targetOpinion}` : eff.targetOpinion}`,
        );
      }
      if (eff.grantHookOnTarget) {
        t.playerHasHook = true;
        impacts.push(`Hook on ${t.name}`);
      }
      if (eff.grantTraitToTarget) {
        const tr = grantTraitToList(t.traits ?? [], eff.grantTraitToTarget);
        if (tr.added) {
          t.traits = tr.nextTraits;
          impacts.push(`${t.name}: ${eff.grantTraitToTarget}`);
        }
      }
    }
  }
  if (eff.territoryId) {
    const tNode = state.territories.find((n) => n.id === eff.territoryId);
    if (tNode) {
      if (eff.territoryDefenseDelta) {
        tNode.defense = clamp(tNode.defense + eff.territoryDefenseDelta, 12, 100);
        impacts.push(
          `${tNode.name} Def ${eff.territoryDefenseDelta > 0 ? `+${eff.territoryDefenseDelta}` : eff.territoryDefenseDelta}%`,
        );
      }
      if (eff.territoryHeatDelta) {
        tNode.localHeat = clamp(tNode.localHeat + eff.territoryHeatDelta, 4, 95);
        impacts.push(
          `${tNode.name} Heat ${eff.territoryHeatDelta > 0 ? `+${eff.territoryHeatDelta}` : eff.territoryHeatDelta}%`,
        );
      }
    }
  }
  if (eff.rivalFactionId) {
    const rf = state.factions.find((f) => f.id === eff.rivalFactionId);
    if (rf && rf.id !== state.playerFactionId) {
      if (eff.rivalRelationDelta) {
        rf.relationToPlayer = clamp(rf.relationToPlayer + eff.rivalRelationDelta, -100, 100);
        impacts.push(
          `${rf.shortName} Rel ${eff.rivalRelationDelta > 0 ? `+${eff.rivalRelationDelta}` : eff.rivalRelationDelta}`,
        );
      }
      if (eff.setTreatyStatus) {
        rf.treatyStatus = eff.setTreatyStatus;
        impacts.push(`${rf.shortName} Treaty: ${eff.setTreatyStatus}`);
      }
    }
  }
  if (eff.upgradeRouteShield) {
    const targetRoute = state.routes.find((r) => r.active) ?? state.routes[0];
    if (targetRoute) {
      targetRoute.bribeShieldLevel = Math.min(5, targetRoute.bribeShieldLevel + 1);
      impacts.push(`${targetRoute.name} Shield +1`);
    }
  }
  state.worldFlags = [...(state.worldFlags ?? [])];
  if (eff.launderingBonus) {
    if (!state.worldFlags.includes('Reformed Double-Entry Audit')) {
      state.worldFlags.push('Reformed Double-Entry Audit');
    }
    impacts.push(`Laundering Cap +$${eff.launderingBonus.toLocaleString()}`);
  }
  if (eff.addWorldFlag && !state.worldFlags.includes(eff.addWorldFlag)) {
    state.worldFlags.push(eff.addWorldFlag);
    impacts.push(`Permanent Effect: ${eff.addWorldFlag}`);
  }
  if (eff.removeWorldFlag) {
    state.worldFlags = state.worldFlags.filter((fl) => fl !== eff.removeWorldFlag);
  }

  state.launderingCapacity = computeLaunderingCapacity(state);

  const prevEvt = state.activeEvent!;
  state.chronicle = appendChronicle(state, prevEvt.title, choice.outcomeSummary, 'neutral');

  // Check if Boss succumbed to event injury
  if (boss && eff.bossInjuryDays && boss.injuredDays >= 18 && !hasDynastyPerk(state, 'bulletproof_escort')) {
    const bossLoadout = getCharacterLoadoutSummary(boss);
    if (bossLoadout.protection < 3) {
      state.activeEvent = null;
      triggerBossDeathAndSuccession(state, boss, `Killed During ${prevEvt.title}`);
      return state;
    }
  }

  // Branch directly into the Interactive Sub-Event if present!
  if (choice.subEvent) {
    state.activeEvent = {
      id: choice.subEvent.id,
      title: choice.subEvent.title,
      category: prevEvt.category,
      sceneKey: choice.subEvent.sceneKey,
      featuredCharacterId: choice.subEvent.featuredCharacterId ?? prevEvt.featuredCharacterId,
      triggerContext: choice.subEvent.contextTag ?? prevEvt.triggerContext,
      stage: 2,
      parentChoiceLabel: choice.label,
      description: choice.subEvent.description,
      choices: choice.subEvent.choices,
      resolvedOutcome: null,
    };
    return state;
  }

  // Otherwise show clean Resolution & Future Impact summary in the pop-up before closing
  state.activeEvent = {
    ...prevEvt,
    resolvedOutcome: {
      headline: choice.label,
      summary: choice.outcomeSummary,
      impacts,
    },
  };
  return state;
}

export function dismissDilemma(prev: CampaignState): CampaignState {
  if (!prev.activeEvent) return prev;
  return {
    ...prev,
    activeEvent: null,
  };
}

export function triggerSyndicateDispatch(prev: CampaignState): CampaignState | null {
  if (
    prev.gameOverReason ||
    prev.activeEvent ||
    prev.activeEncounter ||
    prev.pendingSuccession
  ) {
    return null;
  }
  if ((prev.bossActionsRemaining ?? 0) <= 0) return null;

  const state: CampaignState = structuredClone(prev);
  const evt = buildContextualDilemma(state, (state.chronicle?.length ?? 0) + state.bossActionsRemaining * 7);
  if (!evt) return null;

  state.bossActionsRemaining = Math.max(0, (state.bossActionsRemaining ?? 2) - 1);
  state.activeEvent = evt;
  return state;
}

export function applyHeistOutcome(prev: CampaignState, outcome: HeistOutcome): CampaignState {
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const contract = state.heistContracts.find((h) => h.id === outcome.contractId);
  const operative = state.characters.find((c) => c.id === outcome.operativeId);
  if (!contract) return prev;

  if (outcome.success) {
    if (state.career) {
      state.career.achievements.heistsCleared += 1;
      state.career.achievements.jobsCompleted += 1;
    }
    faction.treasuryClean += contract.rewardCleanCash + outcome.lootSecured;
    faction.treasuryDirty += contract.rewardDirtyCash;
    faction.dread = clamp(faction.dread + (outcome.alarmTriggered ? 7 : 3), 0, 100);
    faction.respect = clamp(faction.respect + 6, 0, 100);
    state.underworldInfluence = clamp(state.underworldInfluence + 4, 0, 100);

    const targetNode = state.territories.find((t) => t.id === contract.targetNodeId);
    if (targetNode) {
      targetNode.defense = clamp(targetNode.defense - contract.weakensDefense, 15, 100);
    }

    if (contract.grantsHook) {
      const targetBoss = state.characters.find(
        (c) => c.factionId === contract.targetFactionId && c.alive,
      );
      if (targetBoss) targetBoss.playerHasHook = true;
    }

    const notorietyGain =
      4 +
      (outcome.alarmTriggered ? 12 : 0) +
      (outcome.loudBreaches ?? 0) * 6 +
      (!outcome.alarmTriggered && (outcome.maxSuspicion ?? 0) >= 60 ? 4 : 0);

    state.notoriety = clamp((state.notoriety ?? 20) + notorietyGain, 0, 100);

    if (outcome.alarmTriggered) {
      state.globalHeat = clamp(state.globalHeat + 7, 0, 100);
    } else {
      state.globalHeat = clamp(state.globalHeat + 2, 0, 100);
    }

    state.chronicle = appendChronicle(
      state,
      `Stealth Success: ${contract.title}`,
      `${operative?.name ?? 'Operative'} extracted $${(contract.rewardCleanCash + outcome.lootSecured).toLocaleString()} clean, weakened ${targetNode?.name ?? 'target'} defenses, and drew +${notorietyGain} Notoriety.`,
      notorietyGain >= 14 ? 'warning' : 'gain',
    );
    appendDynastyHistory(state, {
      category: 'milestone',
      title: `Heist Triumph: ${contract.title}`,
      subtitle: operative?.name ?? 'Syndicate Crew',
      detail: `Extracted $${(contract.rewardCleanCash + outcome.lootSecured).toLocaleString()} clean from ${targetNode?.name ?? 'rival vault'}.`,
      statsNote: outcome.alarmTriggered ? 'Loud Extraction' : 'Ghost Clear',
    });

    // Refresh completed contract with a dynamic follow-up contract
    const idx = state.heistContracts.findIndex((h) => h.id === contract.id);
    if (idx !== -1) {
      const rivals = state.factions.filter((f) => f.id !== state.playerFactionId && !f.annexed);
      const nextRival =
        rivals.length > 0 ? rivals[(state.turnCount + idx) % rivals.length] : undefined;
      const nextNode =
        state.territories.find((t) => t.controllerFactionId === nextRival?.id) ??
        state.territories[0];
      state.heistContracts[idx] = {
        id: `heist_dyn_${Date.now()}`,
        title: `${nextNode.name} Night Vault Sweep`,
        missionType: outcome.contractId.includes('1') ? 'Vault Heist' : 'Ledger Wiretap',
        targetFactionId: nextRival?.id ?? contract.targetFactionId,
        targetNodeId: nextNode.id,
        difficulty: ((contract.difficulty % 3) + 1) as 1 | 2 | 3,
        rewardCleanCash: 9000 + state.turnCount * 600,
        rewardDirtyCash: 12000 + state.turnCount * 800,
        grantsHook: true,
        weakensDefense: 14,
        briefing: `Follow-up reconnaissance opened a quiet window inside ${nextNode.name}'s holding house.`,
      };
    }
  } else {
    const failNotoriety = outcome.aborted
      ? outcome.alarmTriggered
        ? 9
        : 2
      : 18 + (outcome.loudBreaches ?? 0) * 4;
    state.notoriety = clamp((state.notoriety ?? 20) + failNotoriety, 0, 100);
    state.globalHeat = clamp(state.globalHeat + (outcome.aborted ? 3 : 11), 0, 100);
    if (!outcome.aborted && operative) {
      operative.injuredDays = 18;
      operative.injuredMonths = 1;
      faction.respect = clamp(faction.respect - 5, 0, 100);
      state.courtCases = state.courtCases ?? [];
      if (
        outcome.alarmTriggered &&
        operative.alive &&
        (operative.imprisonedDays ?? 0) === 0 &&
        !operative.indictedCaseId &&
        state.courtCases.length < 3
      ) {
        const heistCase = createIndictmentCase(
          state,
          operative,
          `Arrest Outside ${contract.title}`,
          state.courtCases.length + 17,
        );
        operative.indictedCaseId = heistCase.id;
        state.courtCases.push(heistCase);
      }
    }
    state.chronicle = appendChronicle(
      state,
      outcome.aborted
        ? `Operation Aborted: ${contract.title}`
        : `Heist Compromised: ${contract.title}`,
      outcome.aborted
        ? `Operative slipped back into the fog (+${failNotoriety} Notoriety).`
        : `${operative?.name ?? 'Operative'} suffered injuries (18d recovery); task-force heat and Notoriety (+${failNotoriety}) surged.`,
      'warning',
    );
  }

  return state;
}

export function buyInventoryItemForCharacter(
  prev: CampaignState,
  characterId: string,
  catalogId: string,
): CampaignState {
  const entry = ARMORY_CATALOG.find((e) => e.catalogId === catalogId);
  if (!entry) return prev;
  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const target = state.characters.find(
    (c) => c.id === characterId && c.factionId === state.playerFactionId && c.alive,
  );
  if (!target || faction.treasuryClean < entry.costClean) return prev;

  faction.treasuryClean -= entry.costClean;
  target.inventory = (target.inventory ?? []).map((it) =>
    it.category === entry.category ? {...it, equipped: false} : it,
  );
  const newItem: InventoryItem = createInventoryItemFromCatalog(catalogId, true);
  target.inventory.push(newItem);
  state.chronicle = appendChronicle(
    state,
    `Armory Issued: ${entry.name}`,
    `${target.name} equipped ${entry.name} ($${entry.costClean.toLocaleString()} Clean).`,
    'gain',
  );
  return state;
}

export function toggleCharacterItemEquip(
  prev: CampaignState,
  characterId: string,
  itemId: string,
): CampaignState {
  const state: CampaignState = structuredClone(prev);
  const target = state.characters.find(
    (c) => c.id === characterId && c.factionId === state.playerFactionId && c.alive,
  );
  if (!target) return prev;
  const item = (target.inventory ?? []).find((i) => i.id === itemId);
  if (!item) return prev;

  const nextEquip = !item.equipped;
  if (nextEquip) {
    for (const other of target.inventory) {
      if (other.category === item.category) {
        other.equipped = false;
      }
    }
  }
  item.equipped = nextEquip;
  return state;
}

export function transferInventoryItem(
  prev: CampaignState,
  fromCharId: string,
  toCharId: string,
  itemId: string,
): CampaignState {
  if (fromCharId === toCharId) return prev;
  const state: CampaignState = structuredClone(prev);
  const fromChar = state.characters.find(
    (c) => c.id === fromCharId && c.factionId === state.playerFactionId && c.alive,
  );
  const toChar = state.characters.find(
    (c) => c.id === toCharId && c.factionId === state.playerFactionId && c.alive,
  );
  if (!fromChar || !toChar) return prev;

  const idx = (fromChar.inventory ?? []).findIndex((i) => i.id === itemId);
  if (idx === -1) return prev;
  const [moved] = fromChar.inventory.splice(idx, 1);
  const hasEquippedInSlot = (toChar.inventory ?? []).some(
    (i) => i.category === moved.category && i.equipped,
  );
  moved.equipped = !hasEquippedInSlot;
  toChar.inventory = [...(toChar.inventory ?? []), moved];
  state.chronicle = appendChronicle(
    state,
    `Gear Transferred: ${moved.name}`,
    `Moved from ${fromChar.name} to ${toChar.name}.`,
    'neutral',
  );
  return state;
}

export interface BossOperationDefinition {
  type: BossOperationType;
  label: string;
  costClean: number;
  targetKind: 'character' | 'territory' | 'either';
  summary: string;
}

export const BOSS_OPERATION_DEFS: BossOperationDefinition[] = [
  {
    type: 'hit',
    label: 'Ordered Hit',
    costClean: 2200,
    targetKind: 'character',
    summary: 'Strike a rival Boss or traitorous insider today using equipped weapons and cunning.',
  },
  {
    type: 'kidnapping',
    label: 'Kidnapping & Ransom',
    costClean: 1400,
    targetKind: 'character',
    summary: 'Abduct a target for immediate ransom cash and a permanent blackmail hook.',
  },
  {
    type: 'bribe',
    label: 'Direct Bribe',
    costClean: 1800,
    targetKind: 'either',
    summary: 'Slip clean envelopes to cool district heat & Notoriety, or buy an insider’s loyalty.',
  },
  {
    type: 'bombing',
    label: 'Racket Bombing',
    costClean: 1600,
    targetKind: 'territory',
    summary: 'Blast a rival district’s defenses and fronts wide open, at steep Notoriety cost.',
  },
  {
    type: 'shootout',
    label: 'Street Shootout',
    costClean: 800,
    targetKind: 'territory',
    summary: 'Lead an armed ambush on rival turf to seize street cash and shatter local defense.',
  },
  {
    type: 'fight',
    label: 'Back-Alley Fight',
    costClean: 0,
    targetKind: 'either',
    summary: 'Settle scores up close with minimal police noise—earns Dread, Respect, and street tribute.',
  },
  {
    type: 'shakedown',
    label: 'Protection Shakedown',
    costClean: 0,
    targetKind: 'territory',
    summary: 'Run a fast daily extortion sweep for immediate dirty cash at low Notoriety.',
  },
];

export function previewBossOperationOdds(
  state: CampaignState,
  type: BossOperationType,
  targetCharacterId?: string,
  targetTerritoryId?: string,
): number {
  const boss = getPlayerBoss(state);
  if (!boss) return 40;
  const eff = getEffectiveCharacterStats(boss);
  const loadout = getCharacterLoadoutSummary(boss);
  const injuryPenalty = (boss.injuredDays ?? 0) > 0 ? 18 : 0;

  const targetChar = targetCharacterId
    ? state.characters.find((c) => c.id === targetCharacterId)
    : undefined;
  const targetNode = targetTerritoryId
    ? state.territories.find((t) => t.id === targetTerritoryId)
    : undefined;
  const targetCharLoadout = targetChar ? getCharacterLoadoutSummary(targetChar) : null;

  const legendOddsBonus = hasDynastyPerk(state, 'street_legend') ? 12 : 0;
  const legendCombatBonus = hasDynastyPerk(state, 'street_legend') ? 2 : 0;
  const effCombat = loadout.combatPower + legendCombatBonus;

  let raw = 55;
  if (type === 'hit') {
    const targetParanoia = targetChar ? getEffectiveCharacterStats(targetChar).paranoia : 12;
    const targetProt = targetCharLoadout?.protection ?? 0;
    raw =
      46 +
      eff.ruthlessness * 1.6 +
      eff.cunning * 1.1 +
      effCombat * 1.8 -
      targetParanoia * 1.2 -
      targetProt * 1.4;
  } else if (type === 'kidnapping') {
    const targetParanoia = targetChar ? getEffectiveCharacterStats(targetChar).paranoia : 12;
    raw =
      50 +
      eff.cunning * 1.8 +
      eff.ruthlessness * 0.9 +
      effCombat * 1.2 +
      Math.max(0, loadout.concealment) * 1.2 -
      targetParanoia * 1.1;
  } else if (type === 'bribe') {
    raw = 64 + eff.diplomacy * 1.7 + Math.max(0, loadout.concealment) * 1.4;
  } else if (type === 'bombing') {
    const def = targetNode?.defense ?? 50;
    raw = 52 + eff.cunning * 1.4 + eff.ruthlessness * 1.3 + effCombat * 1.5 - def * 0.35;
  } else if (type === 'shootout') {
    const def = targetNode?.defense ?? 50;
    raw = 48 + eff.ruthlessness * 1.7 + effCombat * 2.1 - def * 0.35;
  } else if (type === 'fight') {
    raw = 58 + eff.ruthlessness * 1.6 + eff.cunning * 0.8 + effCombat * 1.4;
  } else if (type === 'shakedown') {
    raw = 64 + eff.ruthlessness * 1.2 + eff.logistics * 1.2 + effCombat * 0.8;
  }

  return clamp(raw + legendOddsBonus - injuryPenalty, 20, 95);
}

export function executeBossOperation(
  prev: CampaignState,
  payload: {
    type: BossOperationType;
    targetCharacterId?: string;
    targetTerritoryId?: string;
    allowOffBook?: boolean;
  },
): {state: CampaignState; result: BossOperationResult} | null {
  if (prev.gameOverReason || prev.activeEvent) return null;
  if ((prev.bossActionsRemaining ?? 0) <= 0) return null;

  const opCapMap: Record<BossOperationType, Parameters<typeof evaluateCapabilityAccess>[1]> = {
    fight: 'op_fight',
    shakedown: 'op_shakedown',
    shootout: 'op_shootout',
    bribe: 'op_bribe',
    kidnapping: 'op_kidnapping',
    bombing: 'op_bombing',
    hit: 'op_hit',
  };
  const auth = evaluateHierarchyAuthorization(prev, opCapMap[payload.type]);
  const authorized =
    auth.status === 'sanctioned' ||
    auth.status === 'writ_held' ||
    (Boolean(payload.allowOffBook) && auth.canOffBookBypass);
  if (!authorized) return null;

  const def = BOSS_OPERATION_DEFS.find((d) => d.type === payload.type);
  if (!def) return null;

  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  if (faction.treasuryClean < def.costClean) return null;

  const boss = getPlayerBoss(state);
  if (!boss) return null;

  const targetChar = payload.targetCharacterId
    ? state.characters.find((c) => c.id === payload.targetCharacterId)
    : undefined;
  const targetNode = payload.targetTerritoryId
    ? state.territories.find((t) => t.id === payload.targetTerritoryId)
    : undefined;

  // Contested physical altercations, fights, shakedowns, shootouts, kidnappings & hits enter the Sequential Micro-Event Encounter Engine!
  const isContestedMicroEncounter =
    payload.type === 'fight' ||
    payload.type === 'shakedown' ||
    payload.type === 'shootout' ||
    payload.type === 'kidnapping' ||
    payload.type === 'hit';

  if (isContestedMicroEncounter && !state.activeEncounter) {
    faction.treasuryClean -= def.costClean;
    state.bossActionsRemaining = Math.max(0, (state.bossActionsRemaining ?? 2) - 1);
    if (auth.status === 'writ_held' && auth.activeWritId) {
      state.activeWrits = (state.activeWrits ?? []).filter(
        (w) => w.id !== auth.activeWritId,
      );
    }

    const opNode =
      targetNode ??
      (targetChar
        ? state.territories.find((t) => t.controllerFactionId === targetChar.factionId)
        : undefined) ??
      state.territories.find((t) => t.controllerFactionId === state.playerFactionId) ??
      state.territories[0];
    const venues = getTerritoryVenues(opNode, state.eraId);
    const venueName = venues[state.day % venues.length]?.name ?? `${opNode.name} Back Alley`;
    const forcedTemplate =
      payload.type === 'hit'
        ? 'hit_blowback'
        : payload.type === 'kidnapping'
          ? 'kidnap_handoff'
          : payload.type === 'shootout'
            ? 'rival_ambush'
            : payload.type === 'shakedown'
              ? 'customs_shakedown'
              : 'desperate_brawlers';

    const offBookPrefix = auth.status === 'bypass_available' ? '[OFF-BOOK] ' : '';
    const enc = buildStreetEncounter(
      state,
      boss,
      opNode,
      venueName,
      state.turnCount + state.day + payload.type.length,
      {
        forcedTemplateId: forcedTemplate,
        triggerSource: 'decision',
        triggerLabel: `${offBookPrefix}${def.label}`,
        forcedTitle: `${offBookPrefix}${def.label}: ${targetChar?.name ?? opNode.name}`,
        forcedNarrative: `${boss.name} steps into ${venueName} (${opNode.name}) to execute ${def.label.toLowerCase()}${targetChar ? ` targeting ${targetChar.name}` : ''}. ${auth.status === 'bypass_available' ? 'You have zero faction writ—stay undetected or answer to higher ranks.' : 'Lookouts signal the doorway is live.'}`,
        offBookContext: {
          isOffBook: auth.status === 'bypass_available',
          capabilityId: opCapMap[payload.type],
          writUsedId: auth.activeWritId,
          operationType: payload.type,
          targetCharacterId: targetChar?.id,
          targetTerritoryId: opNode.id,
        },
      },
    );
    if (targetChar) {
      enc.counterpartCharacterId = targetChar.id;
      enc.counterpartFactionId = targetChar.factionId;
    }
    state.activeEncounter = enc;
    return {
      state,
      result: {
        id: `op_${Date.now()}`,
        type: payload.type,
        success: true,
        headline: `${def.label} Launched`,
        detail: `Entered live sequential tactical encounter at ${venueName}.`,
        cashDeltaClean: -def.costClean,
        cashDeltaDirty: 0,
        notorietyDelta: 0,
        heatDelta: 0,
        bossInjuredDays: 0,
      },
    };
  }

  const loadout = getCharacterLoadoutSummary(boss);
  const odds = previewBossOperationOdds(
    state,
    payload.type,
    payload.targetCharacterId,
    payload.targetTerritoryId,
  );

  faction.treasuryClean -= def.costClean;
  state.bossActionsRemaining = Math.max(0, (state.bossActionsRemaining ?? 2) - 1);

  if (auth.status === 'bypass_available') {
    const cunning = getEffectiveCharacterStats(boss).cunning;
    state.offBookDeeds = [
      {
        id: `offbook_op_${Date.now()}`,
        actionLabel: def.label,
        capabilityId: opCapMap[payload.type],
        territoryId: targetNode?.id ?? state.territories[0]?.id ?? '',
        targetName: targetChar?.name ?? targetNode?.name ?? def.label,
        stealthRating: clamp(45 + cunning * 2 + loadout.concealment * 3, 20, 92),
        witnessRisk: auth.stealthExposurePct,
        dayCreated: state.turnCount,
        exposed: false,
      },
      ...(state.offBookDeeds ?? []),
    ].slice(0, 10);
  }

  const seed =
    (state.turnCount * 31 +
      (state.day ?? 1) * 17 +
      (state.chronicle?.length ?? 0) * 23 +
      payload.type.length * 13 +
      (payload.targetCharacterId?.length ?? 0) * 7 +
      (payload.targetTerritoryId?.length ?? 0) * 11) %
    100;
  const roll = seed + 1;
  const success = roll <= odds;

  const concealReduction = Math.max(0, Math.floor(loadout.concealment / 3));
  let headline = '';
  let detail = '';
  let notorietyDelta = 0;
  let heatDelta = 0;
  let cashDeltaClean = -def.costClean;
  let cashDeltaDirty = 0;
  let bossInjuredDays = 0;

  if (payload.type === 'hit') {
    const targetName = targetChar?.name ?? 'Rival Lieutenant';
    if (success && targetChar) {
      if (targetChar.role === 'Boss' && loadout.combatPower < 9) {
        targetChar.injuredDays = 21;
        targetChar.injuredMonths = 1;
        faction.dread = clamp(faction.dread + 8, 0, 100);
        notorietyDelta = Math.max(4, 10 - concealReduction);
        headline = `Ambush Wounded ${targetName}`;
        detail = `Gunfire pinned ${targetName}'s escort (wounded 21 days). Heavy weaponry needed for a fatal strike.`;
      } else {
        targetChar.alive = false;
        boss.kills = (boss.kills ?? 0) + 1;
        state.dynasty.renown += 12;
        faction.dread = clamp(faction.dread + 12, 0, 100);
        notorietyDelta = Math.max(5, 11 - concealReduction);
        headline = `Street Hit Eliminated ${targetName}`;
        detail = `Boss-sanctioned ambush ended ${targetName} in broad view (+${notorietyDelta} Notoriety).`;
        const rf = state.factions.find((f) => f.id === targetChar.factionId);
        if (rf && rf.id !== state.playerFactionId) {
          rf.relationToPlayer = clamp(rf.relationToPlayer - 30, -100, 100);
          rf.dread = clamp(rf.dread - 10, 0, 100);
        }
      }
      heatDelta = 6;
    } else {
      notorietyDelta = 7;
      heatDelta = 7;
      const escort = hasDynastyPerk(state, 'bulletproof_escort');
      if (loadout.protection < 5) {
        bossInjuredDays = escort ? 3 : 5;
        boss.injuredDays = (boss.injuredDays ?? 0) + bossInjuredDays;
        boss.injuredMonths = Math.ceil(boss.injuredDays / 30);
        boss.scars = (boss.scars ?? 0) + 1;
      }
      headline = `Hit Botched Against ${targetName}`;
      detail = bossInjuredDays > 0
        ? `Return fire grazed ${boss.name} (${bossInjuredDays}d recovery). Task-force attention spiked.`
        : `Armor absorbed return fire as the ambush scattered under sirens.`;
    }
  } else if (payload.type === 'kidnapping') {
    const targetName = targetChar?.name ?? 'Syndicate Broker';
    if (success) {
      const ransom = 4600 + loadout.combatPower * 250;
      cashDeltaDirty = ransom;
      faction.treasuryDirty += ransom;
      faction.dread = clamp(faction.dread + 6, 0, 100);
      state.dynasty.renown += 7;
      notorietyDelta = Math.max(3, 7 - concealReduction);
      heatDelta = 4;
      if (targetChar) {
        targetChar.playerHasHook = true;
        targetChar.injuredDays = Math.max(targetChar.injuredDays ?? 0, 6);
        targetChar.injuredMonths = Math.ceil(targetChar.injuredDays / 30);
        const rf = state.factions.find((f) => f.id === targetChar.factionId);
        if (rf && rf.id !== state.playerFactionId) {
          rf.relationToPlayer = clamp(rf.relationToPlayer - 18, -100, 100);
        }
      }
      headline = `Kidnapping Secured Ransom & Leverage`;
      detail = `Extracted $${ransom.toLocaleString()} dirty ransom and coerced a blackmail hook from ${targetName}.`;
    } else {
      notorietyDelta = 5;
      heatDelta = 5;
      headline = `Abduction Foiled Near ${targetName}`;
      detail = `Bodyguards spotted the van early; your crew peeled away into side alleys.`;
    }
  } else if (payload.type === 'bribe') {
    if (success) {
      if (targetChar && targetChar.factionId === state.playerFactionId) {
        targetChar.loyaltyModifiers.push({label: 'Boss Back-Room Envelope', delta: 18});
        targetChar.opinionOfPlayer = computeCharacterOpinionBreakdown(
          targetChar,
          faction,
          boss,
          0,
          hasDynastyPerk(state, 'iron_omerta'),
        ).total;
        notorietyDelta = -4;
        heatDelta = -3;
        headline = `Personal Bribe Secured ${targetChar.name}`;
        detail = `Clean cash bought fierce discretion (+18 Opinion, -4 Notoriety).`;
      } else {
        notorietyDelta = -7;
        heatDelta = -7;
        if (targetNode) {
          targetNode.localHeat = clamp(targetNode.localHeat - 16, 4, 95);
        }
        headline = `Detectives & Inspectors Paid Off`;
        detail = `Clean envelopes cleared heat${targetNode ? ` in ${targetNode.name}` : ''} and dropped Notoriety (-7).`;
      }
    } else {
      notorietyDelta = 2;
      heatDelta = 2;
      headline = 'Envelope Refused by Honest Captain';
      detail = 'An incorruptible lieutenant returned the cash and tipped off internal affairs.';
    }
  } else if (payload.type === 'bombing') {
    const place = targetNode?.name ?? 'Rival Warehouse';
    if (success && targetNode) {
      targetNode.defense = clamp(targetNode.defense - 22, 12, 100);
      targetNode.frontBusinessLevel = Math.max(1, targetNode.frontBusinessLevel - 1);
      targetNode.localHeat = clamp(targetNode.localHeat + 16, 4, 95);
      faction.dread = clamp(faction.dread + 10, 0, 100);
      state.dynasty.renown += 8;
      notorietyDelta = 12;
      heatDelta = 9;
      state.economicStability = clamp(state.economicStability - 3, 10, 100);
      const rf = state.factions.find((f) => f.id === targetNode.controllerFactionId);
      if (rf && rf.id !== state.playerFactionId) {
        rf.relationToPlayer = clamp(rf.relationToPlayer - 24, -100, 100);
      }
      headline = `Bombing Shattered ${place}`;
      detail = `Explosives gutted ${place}'s fronts (-22% Defense, +10 Dread, +12 Notoriety).`;
    } else {
      notorietyDelta = 8;
      heatDelta = 7;
      headline = `Bomb Squad Disarmed Charges at ${place}`;
      detail = `Federal demolition units recovered unexploded casings, escalating scrutiny.`;
    }
  } else if (payload.type === 'shootout') {
    const place = targetNode?.name ?? 'Contested Street';
    if (success && targetNode) {
      const loot = 2900 + loadout.combatPower * 280;
      cashDeltaDirty = loot;
      faction.treasuryDirty += loot;
      targetNode.defense = clamp(targetNode.defense - 13, 12, 100);
      targetNode.localHeat = clamp(targetNode.localHeat + 12, 4, 95);
      faction.dread = clamp(faction.dread + 7, 0, 100);
      state.dynasty.renown += 7;
      notorietyDelta = Math.max(5, 10 - Math.floor(concealReduction / 2));
      heatDelta = 7;
      headline = `Street Shootout Won in ${place}`;
      detail = `Heavy firepower routed rival pickets for $${loot.toLocaleString()} dirty cash and -13% Defense.`;
    } else {
      notorietyDelta = 8;
      heatDelta = 7;
      const escort = hasDynastyPerk(state, 'bulletproof_escort');
      if (loadout.protection < 5) {
        bossInjuredDays = escort ? 4 : 7;
        boss.injuredDays = (boss.injuredDays ?? 0) + bossInjuredDays;
        boss.injuredMonths = Math.ceil(boss.injuredDays / 30);
        boss.scars = (boss.scars ?? 0) + 1;
      }
      headline = `Pinned Down in ${place} Shootout`;
      detail =
        bossInjuredDays > 0
          ? `Rival gunmen caught ${boss.name} exposed (${bossInjuredDays}d injury). Upgrade Protection gear.`
          : `Reinforced armor saved ${boss.name} as crews disengaged under heavy fire.`;
    }
  } else if (payload.type === 'fight') {
    const targetName = targetChar?.name ?? targetNode?.name ?? 'Rival Crew';
    const isCamorra = getEffectiveArchetype(state) === 'camorra';
    if (success) {
      const baseTribute = 1400 + loadout.combatPower * 140;
      const tribute = isCamorra ? Math.round(baseTribute * 1.18) : baseTribute;
      cashDeltaDirty = tribute;
      faction.treasuryDirty += tribute;
      faction.dread = clamp(faction.dread + 4, 0, 100);
      faction.respect = clamp(faction.respect + 5, 0, 100);
      state.dynasty.renown += 4;
      notorietyDelta = 3;
      heatDelta = 2;
      if (state.career) {
        state.career.achievements.streetWins += 1;
        state.career.achievements.jobsCompleted += 1;
      }
      if (targetChar && targetChar.factionId !== state.playerFactionId) {
        targetChar.injuredDays = Math.max(targetChar.injuredDays ?? 0, 10);
        targetChar.injuredMonths = Math.ceil(targetChar.injuredDays / 30);
      }
      headline = `Alley Fight Won Against ${targetName}`;
      detail = `Settled the score by hand—collected $${tribute.toLocaleString()} tribute and boosted Respect (+5).`;
    } else {
      notorietyDelta = 2;
      heatDelta = 2;
      bossInjuredDays = loadout.protection >= 4 ? 2 : 4;
      boss.injuredDays = (boss.injuredDays ?? 0) + bossInjuredDays;
      boss.injuredMonths = Math.ceil(boss.injuredDays / 30);
      faction.respect = clamp(faction.respect - 3, 0, 100);
      headline = `Bruising Alley Brawl With ${targetName}`;
      detail = `${boss.name} took heavy blows (${bossInjuredDays}d recovery) before lieutenants broke it up.`;
    }
  } else {
    // shakedown
    const place = targetNode?.name ?? 'Local Rackets';
    const isCamorra = getEffectiveArchetype(state) === 'camorra';
    if (success) {
      const baseHaul = 1900 + (targetNode?.frontBusinessLevel ?? 1) * 450 + loadout.combatPower * 90;
      const haul = isCamorra ? Math.round(baseHaul * 1.18) : baseHaul;
      cashDeltaDirty = haul;
      faction.treasuryDirty += haul;
      state.dynasty.renown += 3;
      if (state.career) {
        state.career.achievements.streetWins += 1;
        state.career.achievements.jobsCompleted += 1;
      }
      if (targetNode) {
        targetNode.localHeat = clamp(targetNode.localHeat + 4, 4, 95);
      }
      notorietyDelta = 2;
      heatDelta = 2;
      headline = `Protection Shakedown Cleared ${place}`;
      detail = `Merchants and speakeasy owners paid $${haul.toLocaleString()} unwashed street tribute.`;
    } else {
      notorietyDelta = 3;
      heatDelta = 3;
      headline = `Merchants Defied Shakedown at ${place}`;
      detail = 'Storefronts locked shutters and called precinct patrols before cash changed hands.';
    }
  }

  if (success && state.career && payload.type !== 'fight' && payload.type !== 'shakedown') {
    state.career.achievements.jobsCompleted += 1;
    if (payload.type === 'hit') state.career.achievements.rivalsNeutralized += 1;
  }

  if (hasDynastyPerk(state, 'bribed_precincts')) {
    if (notorietyDelta > 0) notorietyDelta = Math.max(1, Math.round(notorietyDelta * 0.7));
    if (heatDelta > 0) heatDelta = Math.max(1, Math.round(heatDelta * 0.7));
  }

  state.notoriety = clamp((state.notoriety ?? 20) + notorietyDelta, 0, 100);
  state.globalHeat = clamp(state.globalHeat + heatDelta, 0, 100);
  faction.heat = clamp(faction.heat + Math.round(heatDelta * 0.7), 0, 100);
  if (state.career && !state.activeEncounter && !state.activeEvent) {
    checkAndAttachCrewOffer(state);
  }

  state.chronicle = appendChronicle(
    state,
    headline,
    detail,
    success ? (notorietyDelta >= 10 ? 'warning' : 'gain') : 'crisis',
  );

  // Fatal Boss encounter check if injured while severely wounded & unprotected
  if (
    !success &&
    bossInjuredDays > 0 &&
    (payload.type === 'hit' || payload.type === 'shootout') &&
    (boss.injuredDays ?? 0) >= 16 &&
    loadout.protection < 3 &&
    !hasDynastyPerk(state, 'bulletproof_escort')
  ) {
    triggerBossDeathAndSuccession(
      state,
      boss,
      `Killed in Fatal Gunbattle (${headline})`,
    );
  }

  if (state.globalHeat >= 96 || state.notoriety >= 98) {
    state.gameOverReason =
      'RICO and international task forces froze all accounts and indicted the entire Inner Council.';
  }

  // Botched loud Boss ops under high Notoriety can trigger immediate grand-jury indictments
  if (
    !success &&
    (payload.type === 'hit' || payload.type === 'bombing' || payload.type === 'shootout') &&
    state.notoriety >= 48
  ) {
    state.courtCases = state.courtCases ?? [];
    if (state.courtCases.length < 3) {
      const targetIndicted =
        state.characters.find(
          (c) =>
            c.factionId === state.playerFactionId &&
            c.alive &&
            (c.imprisonedDays ?? 0) === 0 &&
            !c.indictedCaseId &&
            c.role !== 'Boss' &&
            c.role !== 'Corrupt Official',
        ) ?? (boss.alive && !boss.indictedCaseId && (boss.imprisonedDays ?? 0) === 0 ? boss : undefined);
      if (targetIndicted) {
        const opCase = createIndictmentCase(
          state,
          targetIndicted,
          `Criminal Subpoena (${headline})`,
          state.courtCases.length + 23,
        );
        targetIndicted.indictedCaseId = opCase.id;
        state.courtCases.push(opCase);
      }
    }
  }

  // Boss decisions schedule realistic timed Car Thief 5 confrontations (1-2d acute vs 7-10d bribes)
  const fallbackNode =
    targetNode ??
    (targetChar
      ? state.territories.find((t) => t.controllerFactionId === targetChar.factionId)
      : undefined) ??
    state.territories.find((t) => t.controllerFactionId === state.playerFactionId) ??
    state.territories[0];

  if (boss.alive && fallbackNode) {
    const venues = getTerritoryVenues(fallbackNode, state.eraId);
    const createdLabel = formatCampaignDate(state.year, state.month, state.day);
    if (payload.type === 'kidnapping') {
      state.scheduledConfrontations = [
        ...(state.scheduledConfrontations ?? []),
        {
          id: `sc_boss_kidnap_${Date.now()}`,
          sourceLabel: `Boss Kidnapping Ransom Drop (${targetChar?.name ?? 'Broker'})`,
          templateId: 'kidnap_handoff',
          daysRemaining: state.notoriety >= 50 || fallbackNode.localHeat >= 50 ? 1 : 2,
          characterId: boss.id,
          territoryId: fallbackNode.id,
          venueName: venues[3]?.name ?? `${fallbackNode.name} Hideout`,
          createdDateLabel: createdLabel,
        },
      ];
    } else if (payload.type === 'hit' || payload.type === 'bombing') {
      state.scheduledConfrontations = [
        ...(state.scheduledConfrontations ?? []),
        {
          id: `sc_boss_blowback_${Date.now()}`,
          sourceLabel:
            payload.type === 'hit'
              ? `Ordered Hit Retaliation (${targetChar?.name ?? 'Target'})`
              : `Bombing Dragnet (${fallbackNode.name})`,
          templateId: payload.type === 'hit' ? 'hit_blowback' : 'patrol_stop',
          daysRemaining: payload.type === 'bombing' || state.notoriety >= 55 ? 1 : 2,
          characterId: boss.id,
          territoryId: fallbackNode.id,
          venueName: venues[0]?.name ?? `${fallbackNode.name} Avenue`,
          createdDateLabel: createdLabel,
        },
      ];
    } else if (payload.type === 'bribe') {
      state.scheduledConfrontations = [
        ...(state.scheduledConfrontations ?? []),
        {
          id: `sc_boss_bribe_${Date.now()}`,
          sourceLabel: 'Direct Bribe Internal Affairs Review (1 Week)',
          templateId: 'bribe_sting',
          daysRemaining: 7,
          characterId: boss.id,
          territoryId: fallbackNode.id,
          venueName: venues[1]?.name ?? `${fallbackNode.name} Front Office`,
          createdDateLabel: createdLabel,
        },
      ];
    }
  }

  // Risky Boss Street Ops can spark an immediate street follow-up encounter
  const streetFollowupTypes: BossOperationType[] = [
    'shootout',
    'shakedown',
    'fight',
  ];
  if (
    streetFollowupTypes.includes(payload.type) &&
    !state.activeEncounter &&
    !state.activeEvent &&
    !state.pendingSuccession &&
    !state.gameOverReason &&
    boss.alive
  ) {
    const followupRoll = ((state.turnCount * 23 + (state.day ?? 1) * 31 + payload.type.length * 13) % 100) + 1;
    if (followupRoll <= 40 && fallbackNode) {
      const venue = getTerritoryVenues(fallbackNode, state.eraId)[0];
      state.activeEncounter = buildStreetEncounter(
        state,
        boss,
        fallbackNode,
        venue?.name ?? `${fallbackNode.name} Avenue`,
        roll + 7,
        {
          forcedTemplateId: payload.type === 'shootout' ? 'hit_blowback' : undefined,
          triggerSource: 'decision',
          triggerLabel: `Boss ${def.label} Fallout`,
        },
      );
    }
  }

  return {
    state,
    result: {
      id: `op_${Date.now()}`,
      type: payload.type,
      success,
      headline,
      detail,
      notorietyDelta,
      heatDelta,
      cashDeltaClean,
      cashDeltaDirty,
      bossInjuredDays,
    },
  };
}

export function dispatchCharacterAssignment(
  prev: CampaignState,
  payload: {
    characterId: string;
    territoryId: string;
    venueId: string;
    actionId: AssignmentActionId;
    partnerFactionId?: string;
  },
): CampaignState {
  if (prev.gameOverReason || prev.pendingSuccession) return prev;

  const def = ASSIGNMENT_DEFS.find((d) => d.actionId === payload.actionId);
  const operative = prev.characters.find(
    (c) =>
      c.id === payload.characterId &&
      c.factionId === prev.playerFactionId &&
      c.alive &&
      (c.imprisonedDays ?? 0) === 0 &&
      (c.injuredDays ?? 0) === 0 &&
      c.injuredMonths === 0,
  );
  const territory = prev.territories.find((t) => t.id === payload.territoryId);
  if (!def || !operative || !territory) return prev;

  if ((prev.assignments ?? []).some((a) => a.characterId === operative.id)) {
    return prev;
  }

  if (
    def.actionId === 'turf_blitz' ||
    def.actionId === 'siege_hq' ||
    def.actionId === 'commission_coalition_warfare'
  ) {
    if (!evaluateCapabilityAccess(prev, 'turf_claim').allowed) return prev;
  } else if (def.actionId === 'kidnap_broker') {
    if (!evaluateCapabilityAccess(prev, 'op_kidnapping').allowed) return prev;
  } else if (def.multiFactional) {
    if (!evaluateCapabilityAccess(prev, 'forge_partnership').allowed) return prev;
  }

  const isOwnTurf = territory.controllerFactionId === prev.playerFactionId;
  if (def.targetOwnership === 'own' && !isOwnTurf) return prev;
  if (def.targetOwnership === 'rival' && isOwnTurf) return prev;

  const partnerFaction = def.multiFactional
    ? prev.factions.find(
        (f) =>
          f.id === payload.partnerFactionId &&
          f.id !== prev.playerFactionId &&
          !f.annexed &&
          f.treatyStatus !== 'Vendetta',
      ) ??
      prev.factions.find(
        (f) => f.id !== prev.playerFactionId && !f.annexed && f.treatyStatus !== 'Vendetta',
      )
    : undefined;
  if (def.multiFactional && !partnerFaction) return prev;

  const venues = getTerritoryVenues(territory, prev.eraId);
  const venue = venues.find((v) => v.id === payload.venueId) ?? venues[0];
  const faction = getPlayerFaction(prev);
  if (faction.treasuryClean < def.costClean) return prev;

  const preview = evaluateAssignmentPreview(
    prev,
    operative,
    territory,
    venue,
    def.actionId,
    partnerFaction?.id,
  );

  const state: CampaignState = structuredClone(prev);
  const nextFaction = getPlayerFaction(state);
  nextFaction.treasuryClean -= def.costClean;

  const assignment: CharacterAssignment = {
    id: `asg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    characterId: operative.id,
    territoryId: territory.id,
    venueId: venue.id,
    venueName: venue.name,
    venueType: venue.type,
    category: def.category,
    actionId: def.actionId,
    title: def.title,
    daysTotal: preview.daysTotal,
    daysRemaining: preview.daysTotal,
    successChance: preview.successChance,
    riskLevel: preview.riskLevel,
    environmentNotes: preview.factors.map((f) => `${f.label}: ${f.impact}`),
    encounterLog: [],
    startedDateLabel: formatCampaignDate(state.year, state.month, state.day),
    partnerFactionId: partnerFaction?.id,
    isMultiFactional: !!def.multiFactional,
  };

  state.assignments = [...(state.assignments ?? []), assignment];

  // Schedule realistic timed confrontation pop-ups based on assigned operation type
  const opEff = getEffectiveCharacterStats(operative);
  const createdDateLabel = formatCampaignDate(state.year, state.month, state.day);
  if (def.actionId === 'kidnap_broker') {
    const triggerIn = state.notoriety >= 50 || opEff.cunning < 13 ? 1 : 2;
    state.scheduledConfrontations = [
      ...(state.scheduledConfrontations ?? []),
      {
        id: `sc_asg_kidnap_${Date.now()}`,
        sourceLabel: `Assigned Kidnapping Handoff (${operative.name})`,
        templateId: 'kidnap_handoff',
        daysRemaining: Math.min(preview.daysTotal, triggerIn),
        characterId: operative.id,
        territoryId: territory.id,
        venueName: venue.name,
        createdDateLabel,
      },
    ];
  } else if (def.actionId === 'cool_precinct') {
    state.scheduledConfrontations = [
      ...(state.scheduledConfrontations ?? []),
      {
        id: `sc_asg_bribe_${Date.now()}`,
        sourceLabel: `Precinct Payoff Verification (${territory.name})`,
        templateId: 'bribe_sting',
        daysRemaining: Math.max(4, Math.min(9, preview.daysTotal - 1)),
        characterId: operative.id,
        territoryId: territory.id,
        venueName: venue.name,
        createdDateLabel,
      },
    ];
  } else if (def.actionId === 'backchannel_envoy') {
    state.scheduledConfrontations = [
      ...(state.scheduledConfrontations ?? []),
      {
        id: `sc_asg_envoy_${Date.now()}`,
        sourceLabel: `Backchannel Defector Meet (${territory.name})`,
        templateId: 'turf_defector',
        daysRemaining: Math.max(4, preview.daysTotal - 2),
        characterId: operative.id,
        territoryId: territory.id,
        venueName: venue.name,
        createdDateLabel,
      },
    ];
  } else if (
    (def.actionId === 'sabotage_depot' || def.actionId === 'turf_blitz' || def.actionId === 'siege_hq') &&
    (state.notoriety >= 45 || state.factions.some((f) => f.treatyStatus === 'Vendetta'))
  ) {
    state.scheduledConfrontations = [
      ...(state.scheduledConfrontations ?? []),
      {
        id: `sc_asg_war_${Date.now()}`,
        sourceLabel: `Field Ambush During ${def.title}`,
        templateId: 'hit_blowback',
        daysRemaining: 2,
        characterId: operative.id,
        territoryId: territory.id,
        venueName: venue.name,
        createdDateLabel,
      },
    ];
  }

  state.chronicle = appendChronicle(
    state,
    `Dispatched ${operative.name}: ${def.title}`,
    `Stationed at ${venue.name} (${territory.name}) · ${preview.daysTotal}d · ${preview.successChance}% odds (${preview.riskLevel} risk).`,
    def.category === 'Warfare' ? 'warning' : 'neutral',
  );
  state.socialFeed = appendSocialFeed(state, {
    speakerName: operative.name,
    kind: def.category === 'Warfare' ? 'scheme' : 'banter',
    quote:
      def.category === 'Warfare'
        ? `"Heading to ${venue.name} with the boys. Nobody holds ${territory.name} against us."`
        : `"Moving into ${venue.name} in ${territory.name}. I’ll send word once the ground settles."`,
    summary: `${operative.name} dispatched to ${venue.name} (${def.category}).`,
  });

  return state;
}

export function recallCharacterAssignment(
  prev: CampaignState,
  assignmentId: string,
): CampaignState {
  const existing = (prev.assignments ?? []).find((a) => a.id === assignmentId);
  if (!existing) return prev;

  const state: CampaignState = structuredClone(prev);
  const operative = state.characters.find((c) => c.id === existing.characterId);
  const node = state.territories.find((t) => t.id === existing.territoryId);
  state.assignments = (state.assignments ?? []).filter((a) => a.id !== assignmentId);
  state.chronicle = appendChronicle(
    state,
    `Recalled ${operative?.name ?? 'Operative'} from ${existing.venueName}`,
    `Called off "${existing.title}" in ${node?.name ?? 'district'} early.`,
    'neutral',
  );
  return state;
}

export function triggerStreetPatrol(
  prev: CampaignState,
  territoryId?: string,
): CampaignState | null {
  if (
    prev.gameOverReason ||
    prev.activeEvent ||
    prev.activeEncounter ||
    prev.pendingSuccession
  ) {
    return null;
  }
  if ((prev.bossActionsRemaining ?? 0) <= 0) return null;

  const state: CampaignState = structuredClone(prev);
  const boss = getPlayerBoss(state);
  if (!boss) return null;

  const node =
    (territoryId ? state.territories.find((t) => t.id === territoryId) : undefined) ??
    state.territories.find((t) => t.controllerFactionId === state.playerFactionId) ??
    state.territories[0];
  if (!node) return null;

  state.bossActionsRemaining = Math.max(0, (state.bossActionsRemaining ?? 2) - 1);
  const venues = getTerritoryVenues(node, state.eraId);
  const venue =
    venues[(state.day + state.turnCount + state.bossActionsRemaining) % venues.length] ??
    venues[0];

  state.activeEncounter = buildStreetEncounter(
    state,
    boss,
    node,
    venue?.name ?? `${node.name} Corner`,
    state.bossActionsRemaining * 13 + (state.chronicle?.length ?? 0),
  );
  return state;
}

export function resolveStreetEncounterOption(
  prev: CampaignState,
  optionId: string,
): CampaignState {
  const enc = prev.activeEncounter;
  if (!enc || enc.resolvedOutcome) return prev;

  const option = enc.options.find((o) => o.id === optionId);
  if (!option) return prev;

  const state: CampaignState = structuredClone(prev);
  const nextEnc = state.activeEncounter!;
  const faction = getPlayerFaction(state);
  const char =
    state.characters.find((c) => c.id === nextEnc.characterId && c.alive) ??
    getPlayerBoss(state);
  const node =
    state.territories.find((t) => t.id === nextEnc.territoryId) ?? state.territories[0];
  if (!char || !node) {
    state.activeEncounter = null;
    return state;
  }

  if ((option.costClean ?? 0) > faction.treasuryClean) {
    return prev;
  }
  if ((option.costClean ?? 0) > 0) {
    faction.treasuryClean -= option.costClean!;
  }

  const traitFx = getCharacterTraitEffects(char.traits ?? []);
  const loadout = getCharacterLoadoutSummary(char);
  const charEff = getEffectiveCharacterStats(char);
  const seedRoll =
    ((state.turnCount * 41 +
      (state.day ?? 1) * 29 +
      nextEnc.stage * 17 +
      option.id.length * 19 +
      char.name.length * 11 +
      (state.chronicle?.length ?? 0) * 7) %
      100) +
    1;
  const effectiveOdds = clamp(option.odds - Math.max(0, traitFx.escalationPenalty), 12, 96);
  const succeeded = seedRoll <= effectiveOdds;

  // Stage 1 Failure -> Car Thief 5 Escalation to Stage 2 Flashpoint!
  if (!succeeded && nextEnc.stage === 1 && option.approach !== 'bribe') {
    const escalated = buildEscalatedStage2(
      nextEnc,
      char,
      node,
      state,
      option.label,
    );
    state.activeEncounter = escalated;
    return state;
  }

  let headline = '';
  let detail = '';
  let cleanCashDelta = -(option.costClean ?? 0);
  let dirtyCashDelta = 0;
  let heatDelta = 0;
  let notorietyDelta = 0;
  let renownDelta = 0;
  let dreadDelta = 0;
  let respectDelta = 0;
  let injuredDays = 0;
  let traitGained: string | undefined;
  let traitLost: string | undefined;
  const factorSummary: string[] = [];

  if (traitFx.escalationPenalty > 0) {
    factorSummary.push(`Negative trait drag penalized roll (-${traitFx.escalationPenalty}% composure).`);
  }
  if (charEff.paranoia >= 15) {
    factorSummary.push(`High Paranoia (${charEff.paranoia}) spotted ambush angles early.`);
  }
  if (loadout.protection >= 3) {
    factorSummary.push(`Equipped armor (+${loadout.protection} Protection) buffered street trauma.`);
  }

  if (succeeded) {
    if (option.approach === 'inventory_special') {
      const isSilenced = option.requiredItemCatalogId === 'wpn_silenced_beretta';
      const isBlaster = option.requiredItemCatalogId === 'tool_blasting_kit';
      cleanCashDelta += nextEnc.templateId === 'bribe_sting' ? 1200 : 600;
      dirtyCashDelta += isBlaster ? 3400 : 1800;
      heatDelta = isBlaster ? 4 : -6;
      notorietyDelta = isBlaster ? 3 : isSilenced ? 1 : -4;
      renownDelta = 11;
      dreadDelta = isBlaster || isSilenced ? 6 : 2;
      respectDelta = 5;
      headline = `Gear Edge: ${option.requiredItemName ?? 'Equipped Asset'}`;
      detail = `${char.name} deployed ${option.requiredItemName ?? 'specialized gear'} at ${nextEnc.venueName} to control the confrontation cleanly.`;
      factorSummary.unshift(`Equipped ${option.requiredItemName ?? 'gear'} unlocked decisive tactical edge.`);
    } else if (option.approach === 'trait_special') {
      cleanCashDelta += nextEnc.category === 'Street Opportunity' ? 2400 : 800;
      dirtyCashDelta += nextEnc.category === 'Street Opportunity' ? 2200 : 1200;
      heatDelta = -4;
      notorietyDelta = -2;
      renownDelta = 10;
      respectDelta = 5;
      headline = `Masterstroke via ${option.requiredTrait ?? 'Street Instinct'}`;
      detail = `${char.name} turned a tight corner at ${nextEnc.venueName} into pure syndicate leverage.`;
      factorSummary.unshift(`Trait "${option.requiredTrait ?? 'Edge'}" dictated the terms.`);
      const shed = removeTraitFromList(char.traits, 'Marked by Precinct');
      if (shed.removed) {
        char.traits = shed.nextTraits;
        traitLost = 'Marked by Precinct';
      }
    } else if (option.approach === 'bribe') {
      heatDelta = -5;
      notorietyDelta = -4;
      renownDelta = 4;
      respectDelta = 2;
      headline = 'Envelope Settled the Street';
      detail = `Clean bills changed hands quietly outside ${nextEnc.venueName}, cooling heat across ${node.name}.`;
      factorSummary.unshift(`Diplomacy (${charEff.diplomacy}) & Logistics (${charEff.logistics}) shaped payoff terms.`);
      const addRes = grantTraitToList(char.traits, 'Connected Insider');
      if (addRes.added && ((state.day + state.turnCount) % 3 === 0 || nextEnc.stage === 2)) {
        char.traits = addRes.nextTraits;
        traitGained = 'Connected Insider';
      }
    } else if (option.approach === 'bluff') {
      dirtyCashDelta = nextEnc.category === 'Street Opportunity' ? 3200 : 1100;
      heatDelta = -2;
      notorietyDelta = -1;
      renownDelta = 7;
      respectDelta = 4;
      headline = 'Stone-Cold Bluff Held';
      detail = `${char.name} talked them clean out of ${nextEnc.venueName} without raising a single baton.`;
      factorSummary.unshift(`Diplomacy (${charEff.diplomacy}) & Concealment (${loadout.concealment >= 0 ? `+${loadout.concealment}` : loadout.concealment}) sold the cover.`);
      const shed = removeTraitFromList(char.traits, 'Rattled Nerves');
      if (shed.removed) {
        char.traits = shed.nextTraits;
        traitLost = 'Rattled Nerves';
      } else if ((state.day + char.stats.diplomacy) % 3 === 0) {
        const addRes = grantTraitToList(char.traits, 'Silver-Tongued');
        if (addRes.added) {
          char.traits = addRes.nextTraits;
          traitGained = 'Silver-Tongued';
        }
      }
    } else if (option.approach === 'evade') {
      dirtyCashDelta = nextEnc.category === 'Street Opportunity' ? 2800 : 900;
      heatDelta = -1;
      renownDelta = 7;
      headline = nextEnc.stage === 2 ? 'Clean Break Under Sirens' : 'Ghosted Out the Back';
      detail = `${char.name} slipped through service corridors at ${nextEnc.venueName} leaving watchers empty-handed.`;
      factorSummary.unshift(`Cunning (${charEff.cunning}) & Concealment (${loadout.concealment >= 0 ? `+${loadout.concealment}` : loadout.concealment}) beat the cordon.`);
      const addRes = grantTraitToList(char.traits, 'Ice in the Veins');
      if (addRes.added && (nextEnc.stage === 2 || (state.day + char.stats.cunning) % 3 === 0)) {
        char.traits = addRes.nextTraits;
        traitGained = 'Ice in the Veins';
      }
    } else {
      // strike / intimidate
      dirtyCashDelta = 2600 + loadout.combatPower * 180;
      dreadDelta = 7;
      heatDelta = nextEnc.stage === 2 ? 7 : 5;
      notorietyDelta = nextEnc.stage === 2 ? 6 : 4;
      renownDelta = 9;
      char.kills = (char.kills ?? 0) + 1;
      headline = nextEnc.stage === 2 ? 'Shot Clear of the Trap' : 'Brutal Street Showdown Won';
      detail = `${char.name} put opposition down hard outside ${nextEnc.venueName} and scooped $${dirtyCashDelta.toLocaleString()} dirty cash.`;
      factorSummary.unshift(`Ruthlessness (${charEff.ruthlessness}) & Weaponry (+${loadout.combatPower} Combat) overwhelmed rivals.`);
      const addRes = grantTraitToList(char.traits, 'Street-Hardened');
      if (addRes.added && (nextEnc.stage === 2 || (state.day + char.kills) % 2 === 0)) {
        char.traits = addRes.nextTraits;
        traitGained = 'Street-Hardened';
      }
    }

    // Decision-template bonus resolution payoffs
    if (nextEnc.templateId === 'kidnap_handoff') {
      dirtyCashDelta += 2200;
      renownDelta += 6;
      factorSummary.push('Abduction ransom briefcase secured (+$2,200 dirty cash).');
    } else if (nextEnc.templateId === 'bribe_sting') {
      heatDelta -= 5;
      notorietyDelta -= 5;
      factorSummary.push('Internal Affairs audit buried (-5% extra Heat, -5 extra Notoriety).');
    } else if (nextEnc.templateId === 'turf_defector') {
      node.defense = clamp(node.defense - 7, 15, 100);
      respectDelta += 4;
      factorSummary.push(`Turncoat handed over ${node.name} blueprints (-7% Defense).`);
    }
  } else {
    // Encounter failed (either failed bribe on Stage 1, or failed Stage 2 Flashpoint)
    const escort = hasDynastyPerk(state, 'bulletproof_escort');
    if (option.approach === 'bribe') {
      heatDelta = 6;
      notorietyDelta = 5;
      respectDelta = -3;
      headline = 'Payoff Pockets & Warrant Issued';
      detail = `They took the envelope at ${nextEnc.venueName} and still filed reports (+6% Heat, +5 Notoriety).`;
      factorSummary.unshift(`High Notoriety (${state.notoriety}%) & local scrutiny stiffened officials.`);
      const flawRes = grantTraitToList(char.traits, 'Marked by Precinct');
      if (flawRes.added) {
        char.traits = flawRes.nextTraits;
        traitGained = 'Marked by Precinct';
      }
    } else if (option.approach === 'evade') {
      injuredDays = Math.max(2, (escort ? 3 : 6) - Math.floor(loadout.protection / 2));
      heatDelta = 7;
      notorietyDelta = 6;
      headline = 'Cornered in the Escape Alley';
      detail = `${char.name} took a beating vaulting the back fence (${injuredDays}d recovery, +7% Heat).`;
      factorSummary.unshift(`District Heat (${node.localHeat}%) & pursuit boxed the exit.`);
      const flawRes = grantTraitToList(char.traits, 'Rattled Nerves');
      if (flawRes.added && nextEnc.stage === 2) {
        char.traits = flawRes.nextTraits;
        traitGained = 'Rattled Nerves';
      }
    } else {
      // Stage 2 strike failure -> heavy shootout wounds
      injuredDays = Math.max(4, (escort ? 6 : 11) - loadout.protection);
      char.scars = (char.scars ?? 0) + 1;
      heatDelta = 9;
      notorietyDelta = 8;
      dreadDelta = -2;
      headline = 'Crossfire at Flashpoint Range';
      detail = `${char.name} caught gunfire breaking out of ${nextEnc.venueName} (${injuredDays}d wounds, +8 Notoriety).`;
      factorSummary.unshift(`Defense (${node.defense}%) & return fire pierced cover (${injuredDays}d injury).`);
      const addScar = grantTraitToList(char.traits, 'Scarred Survivor');
      if (addScar.added && char.scars >= 2) {
        char.traits = addScar.nextTraits;
        traitGained = 'Scarred Survivor';
      } else {
        const hotRes = grantTraitToList(char.traits, 'Hotheaded');
        if (hotRes.added) {
          char.traits = hotRes.nextTraits;
          traitGained = 'Hotheaded';
        }
      }
    }
  }

  let characterOpinionDelta = 0;
  let counterpartOpinionDelta = 0;
  let rivalRelationDelta = 0;
  let grantedHookOnCounterpart = false;

  const counterpartChar = nextEnc.counterpartCharacterId
    ? state.characters.find((c) => c.id === nextEnc.counterpartCharacterId && c.alive)
    : undefined;
  const counterpartFaction = nextEnc.counterpartFactionId
    ? state.factions.find((f) => f.id === nextEnc.counterpartFactionId)
    : undefined;

  if (nextEnc.category === 'Crew Friction' && counterpartChar) {
    if (succeeded) {
      if (option.approach === 'strike') {
        counterpartOpinionDelta = -10;
        dreadDelta += 3;
        factorSummary.push(`${counterpartChar.name} backed down under steel (-10 Opinion).`);
      } else {
        counterpartOpinionDelta = 12;
        characterOpinionDelta = char.role !== 'Boss' ? 6 : 0;
        respectDelta += 3;
        factorSummary.push(`Cleared block dispute with ${counterpartChar.name} (+12 Opinion).`);
      }
    } else {
      counterpartOpinionDelta = -8;
      factorSummary.push(`Clumsy handling deepened friction with ${counterpartChar.name} (-8 Opinion).`);
    }
  } else if (nextEnc.category === 'Cross-Faction' && counterpartFaction) {
    if (succeeded) {
      if (option.approach === 'strike') {
        rivalRelationDelta = -16;
        dreadDelta += 4;
        factorSummary.push(`Pushed ${counterpartFaction.shortName} off the curb (-16 Relations).`);
      } else if (
        nextEnc.templateId === 'cross_faction_kin_crossing' &&
        (option.approach === 'bluff' || option.approach === 'inventory_special') &&
        counterpartChar
      ) {
        grantedHookOnCounterpart = true;
        rivalRelationDelta = -6;
        factorSummary.push(
          `Secured silent blackmail leverage over ${counterpartChar.name} (${counterpartFaction.shortName}).`,
        );
      } else {
        rivalRelationDelta = 12;
        respectDelta += 3;
        factorSummary.push(`Side arrangement warmed ties with ${counterpartFaction.shortName} (+12 Rel).`);
      }
    } else {
      rivalRelationDelta = -12;
      factorSummary.push(`Botched meeting soured ties with ${counterpartFaction.shortName} (-12 Rel).`);
    }
  } else if (nextEnc.category === 'Family & Kin') {
    if (succeeded) {
      respectDelta += 4;
      renownDelta += 5;
      characterOpinionDelta = char.role !== 'Boss' ? 8 : 0;
      factorSummary.push(
        `Protected ${nextEnc.relativeNpcLabel ?? 'family kin'}, strengthening neighborhood silence (+4 Respect).`,
      );
    } else {
      respectDelta -= 4;
      characterOpinionDelta = char.role !== 'Boss' ? -6 : 0;
      factorSummary.push(
        `Street fallout reached ${nextEnc.relativeNpcLabel ?? 'relatives'} (-4 Respect).`,
      );
    }
  }

  if (characterOpinionDelta !== 0 && char.role !== 'Boss') {
    char.loyaltyModifiers.push({label: `Street Confrontation (${nextEnc.category})`, delta: characterOpinionDelta});
    char.opinionOfPlayer = computeCharacterOpinionBreakdown(
      char,
      faction,
      getPlayerBoss(state),
      0,
      hasDynastyPerk(state, 'iron_omerta'),
    ).total;
  }
  if (counterpartChar && counterpartOpinionDelta !== 0 && counterpartChar.factionId === state.playerFactionId) {
    counterpartChar.loyaltyModifiers.push({label: `Block Settlement w/ ${char.name}`, delta: counterpartOpinionDelta});
    counterpartChar.opinionOfPlayer = computeCharacterOpinionBreakdown(
      counterpartChar,
      faction,
      getPlayerBoss(state),
      0,
      hasDynastyPerk(state, 'iron_omerta'),
    ).total;
  }
  if (counterpartChar && grantedHookOnCounterpart) {
    counterpartChar.playerHasHook = true;
  }
  if (counterpartFaction && rivalRelationDelta !== 0) {
    counterpartFaction.relationToPlayer = clamp(
      counterpartFaction.relationToPlayer + rivalRelationDelta,
      -100,
      100,
    );
  }

  if (cleanCashDelta !== -(option.costClean ?? 0)) {
    faction.treasuryClean = Math.max(
      0,
      faction.treasuryClean + (cleanCashDelta + (option.costClean ?? 0)),
    );
  }
  faction.treasuryDirty = Math.max(0, faction.treasuryDirty + dirtyCashDelta);
  faction.dread = clamp(faction.dread + dreadDelta, 0, 100);
  faction.respect = clamp(faction.respect + respectDelta, 0, 100);
  node.localHeat = clamp(node.localHeat + heatDelta, 4, 95);
  state.globalHeat = clamp(state.globalHeat + Math.round(heatDelta * 0.7), 0, 100);
  state.notoriety = clamp((state.notoriety ?? 20) + notorietyDelta, 0, 100);
  state.dynasty.renown = Math.max(0, state.dynasty.renown + renownDelta);

  if (injuredDays > 0) {
    char.injuredDays = (char.injuredDays ?? 0) + injuredDays;
    char.injuredMonths = Math.ceil(char.injuredDays / 30);
    if (
      char.role === 'Boss' &&
      char.injuredDays >= 18 &&
      loadout.protection < 3 &&
      !hasDynastyPerk(state, 'bulletproof_escort')
    ) {
      triggerBossDeathAndSuccession(
        state,
        char,
        `Killed in Street Flashpoint at ${nextEnc.venueName}`,
      );
    }
  }

  nextEnc.resolvedOutcome = {
    success: succeeded,
    headline,
    detail,
    cleanCashDelta,
    dirtyCashDelta,
    heatDelta,
    notorietyDelta,
    renownDelta,
    dreadDelta,
    respectDelta,
    injuredDays,
    traitGained,
    traitLost,
    characterOpinionDelta: characterOpinionDelta || undefined,
    counterpartOpinionDelta: counterpartOpinionDelta || undefined,
    rivalRelationDelta: rivalRelationDelta || undefined,
    grantedHookOnCounterpart: grantedHookOnCounterpart || undefined,
    factorSummary,
  };

  state.chronicle = appendChronicle(
    state,
    `${nextEnc.category}: ${headline}`,
    `${char.name} @ ${nextEnc.venueName} (${node.name}) — ${detail}${traitGained ? ` · Trait: ${traitGained}` : ''}`,
    succeeded ? 'gain' : 'warning',
  );
  state.socialFeed = appendSocialFeed(state, {
    speakerName: char.name,
    targetName: counterpartChar?.name ?? nextEnc.relativeNpcLabel,
    kind:
      nextEnc.category === 'Cross-Faction'
        ? 'diplomacy'
        : nextEnc.category === 'Crew Friction'
          ? 'rivalry'
          : succeeded
            ? 'banter'
            : 'rivalry',
    quote:
      nextEnc.category === 'Family & Kin'
        ? succeeded
          ? `"Kept ${nextEnc.relativeNpcLabel?.split(' (')[0] ?? 'our kin'} clear of handcuffs outside ${nextEnc.venueName}."`
          : `"Too many eyes saw ${nextEnc.relativeNpcLabel?.split(' (')[0] ?? 'family'} near ${nextEnc.venueName}—cool the block down."`
        : nextEnc.category === 'Cross-Faction' && counterpartFaction
          ? succeeded
            ? `"Met ${counterpartFaction.shortName} nose-to-nose at ${nextEnc.venueName} and walked out on top."`
            : `"${counterpartFaction.shortName} tried to box us in at ${nextEnc.venueName}."`
          : succeeded
            ? `"Walked right out of ${nextEnc.venueName} with our pockets intact."`
            : `"That block around ${nextEnc.venueName} was crawling—watch the corners tomorrow."`,
    summary: `${headline}${traitGained ? ` (${traitGained})` : ''}`,
  });

  if (succeeded && state.career) {
    state.career.achievements.streetWins += 1;
    state.career.achievements.jobsCompleted += 1;
  }

  if (state.globalHeat >= 96 || state.notoriety >= 98) {
    state.gameOverReason =
      'RICO and international task forces froze all accounts and indicted the entire Inner Council.';
  }

  return state;
}

export function dismissStreetEncounter(prev: CampaignState): CampaignState {
  if (!prev.activeEncounter) return prev;
  return {
    ...prev,
    activeEncounter: null,
  };
}

export type CourtActionType =
  | 'post_bail'
  | 'hire_defense'
  | 'bribe_judge'
  | 'intimidate_witnesses'
  | 'pin_fall_guy'
  | 'push_mistrial';

export function handleCourtAction(
  prev: CampaignState,
  caseId: string,
  action: CourtActionType,
): CampaignState {
  const existing = (prev.courtCases ?? []).find((c) => c.id === caseId);
  if (!existing) return prev;

  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const courtCase = (state.courtCases ?? []).find((c) => c.id === caseId)!;
  const defendant = state.characters.find((c) => c.id === courtCase.defendantId);
  const boss = getPlayerBoss(state);
  const bossEff = boss ? getEffectiveCharacterStats(boss) : null;
  const consigliere = state.characters.find(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      (c.imprisonedDays ?? 0) === 0 &&
      (c.role === 'Consigliere' || c.role === 'Corrupt Official'),
  );
  const consEff = consigliere ? getEffectiveCharacterStats(consigliere) : null;

  if (action === 'post_bail') {
    if (courtCase.bailPosted || faction.treasuryClean < courtCase.bailAmount) return prev;
    faction.treasuryClean -= courtCase.bailAmount;
    courtCase.bailPosted = true;
    courtCase.daysUntilHearing += 2;
    state.chronicle = appendChronicle(
      state,
      `Bail Posted for ${courtCase.defendantName}`,
      `$${courtCase.bailAmount.toLocaleString()} clean bond bought +2 days defense time and +7% acquittal odds.`,
      'gain',
    );
    return state;
  }

  if (action === 'hire_defense') {
    const fee = consEff && consEff.diplomacy >= 15 ? 1800 : 2400;
    if (courtCase.defenseCounselHired || faction.treasuryClean < fee) return prev;
    faction.treasuryClean -= fee;
    courtCase.defenseCounselHired = true;
    courtCase.evidenceStrength = clamp(courtCase.evidenceStrength - 10, 10, 95);
    state.chronicle = appendChronicle(
      state,
      `Lead Defense Counsel Retained (${courtCase.defendantName})`,
      `Paid $${fee.toLocaleString()} clean retainer—suppressed chain-of-custody evidence (-10% prosecution strength).`,
      'gain',
    );
    return state;
  }

  if (action === 'bribe_judge') {
    const cost = hasDynastyPerk(state, 'bribed_precincts') ? 3600 : 4800;
    if (courtCase.judgeBribed || faction.treasuryClean < cost) return prev;
    faction.treasuryClean -= cost;
    const dip = Math.max(bossEff?.diplomacy ?? 10, consEff?.diplomacy ?? 10);
    const odds = clamp(
      52 + dip * 1.8 + (hasDynastyPerk(state, 'bribed_precincts') ? 14 : 0) - state.notoriety * 0.2,
      25,
      92,
    );
    const roll = ((state.turnCount * 37 + state.day * 19 + courtCase.judgeName.length * 7) % 100) + 1;
    if (roll <= odds) {
      courtCase.judgeBribed = true;
      courtCase.evidenceStrength = clamp(courtCase.evidenceStrength - 22, 8, 95);
      state.chronicle = appendChronicle(
        state,
        `Chambers Fixed: ${courtCase.judgeName}`,
        `$${cost.toLocaleString()} clean envelope persuaded ${courtCase.judgeName} to exclude key prosecution tapes (-22% evidence).`,
        'gain',
      );
    } else {
      state.notoriety = clamp(state.notoriety + 7, 0, 100);
      state.globalHeat = clamp(state.globalHeat + 5, 0, 100);
      courtCase.evidenceStrength = clamp(courtCase.evidenceStrength + 8, 10, 98);
      state.chronicle = appendChronicle(
        state,
        `Judicial Bribe Rebuffed by ${courtCase.judgeName}`,
        `The magistrate reported the approach to federal marshals (+7 Notoriety, +5 Heat).`,
        'crisis',
      );
    }
    return state;
  }

  if (action === 'intimidate_witnesses') {
    if (courtCase.witnessesSilenced || faction.treasuryClean < 1200) return prev;
    faction.treasuryClean -= 1200;
    const ruth = bossEff?.ruthlessness ?? 12;
    const odds = clamp(48 + ruth * 2 + faction.dread * 0.25, 25, 92);
    const roll = ((state.turnCount * 29 + state.day * 31 + courtCase.defendantName.length * 11) % 100) + 1;
    if (roll <= odds) {
      courtCase.witnessesSilenced = true;
      courtCase.witnessStrength = clamp(courtCase.witnessStrength - 32, 5, 95);
      faction.dread = clamp(faction.dread + 5, 0, 100);
      state.notoriety = clamp(state.notoriety + 4, 0, 100);
      state.chronicle = appendChronicle(
        state,
        `Witnesses Recanted in U.S. v. ${courtCase.defendantName}`,
        `Late-night visits convinced prosecution witnesses to suffer sudden memory loss (-32% witness strength).`,
        'warning',
      );
    } else {
      courtCase.witnessStrength = clamp(courtCase.witnessStrength + 10, 10, 98);
      state.notoriety = clamp(state.notoriety + 8, 0, 100);
      state.globalHeat = clamp(state.globalHeat + 6, 0, 100);
      state.chronicle = appendChronicle(
        state,
        `Witness Intimidation Backfired (${courtCase.defendantName})`,
        `U.S. Marshals moved witnesses into protective custody (+10% witness weight, +8 Notoriety).`,
        'crisis',
      );
    }
    return state;
  }

  if (action === 'pin_fall_guy') {
    const fallGuy = state.characters
      .filter(
        (c) =>
          c.factionId === state.playerFactionId &&
          c.alive &&
          c.id !== courtCase.defendantId &&
          c.role !== 'Boss' &&
          (c.imprisonedDays ?? 0) === 0 &&
          c.role !== 'Corrupt Official',
      )
      .sort((a, b) => {
        if ((a.madeStatus === 'Unmade') !== (b.madeStatus === 'Unmade')) {
          return a.madeStatus === 'Unmade' ? -1 : 1;
        }
        return a.opinionOfPlayer - b.opinionOfPlayer;
      })[0];
    if (!fallGuy) return prev;

    const facility = pickFacilityForCharacter(state.eraId, state.turnCount + fallGuy.name.length);
    fallGuy.imprisonedDays = 150;
    fallGuy.prisonFacility = facility.name;
    fallGuy.convictionCharge = `${courtCase.chargeTitle} (Fall-Guy Plea)`;
    fallGuy.loyaltyModifiers.push({label: 'Forced Fall-Guy Plea', delta: -24});
    fallGuy.opinionOfPlayer = computeCharacterOpinionBreakdown(
      fallGuy,
      faction,
      boss,
      0,
      hasDynastyPerk(state, 'iron_omerta'),
    ).total;
    state.assignments = (state.assignments ?? []).filter((a) => a.characterId !== fallGuy.id);
    for (const node of state.territories) {
      if (node.assignedCapoId === fallGuy.id) node.assignedCapoId = null;
    }

    if (defendant) defendant.indictedCaseId = null;
    state.courtCases = (state.courtCases ?? []).filter((c) => c.id !== courtCase.id);
    faction.respect = clamp(faction.respect - 4, 0, 100);
    state.notoriety = clamp(state.notoriety - 4, 0, 100);
    state.chronicle = appendChronicle(
      state,
      `Fall Guy Plea Closed U.S. v. ${courtCase.defendantName}`,
      `${fallGuy.name} took the 150-day plea at ${facility.name}, clearing charges against ${courtCase.defendantName}.`,
      'warning',
    );
    return state;
  }

  if (action === 'push_mistrial') {
    const canPush =
      courtCase.judgeBribed ||
      courtCase.witnessesSilenced ||
      courtCase.defenseCounselHired ||
      (consEff && consEff.diplomacy >= 14);
    if (!canPush) return prev;
    const {odds} = evaluateCourtAcquittalOdds(state, courtCase);
    const pushOdds = clamp(odds - 6, 15, 92);
    const roll = ((state.turnCount * 41 + state.day * 17 + courtCase.id.length * 13) % 100) + 1;
    if (roll <= pushOdds) {
      if (defendant) defendant.indictedCaseId = null;
      state.courtCases = (state.courtCases ?? []).filter((c) => c.id !== courtCase.id);
      faction.respect = clamp(faction.respect + 5, 0, 100);
      state.notoriety = clamp(state.notoriety - 6, 0, 100);
      state.dynasty.renown += 10;
      state.chronicle = appendChronicle(
        state,
        `Motion Granted: Mistrial in U.S. v. ${courtCase.defendantName}`,
        `${courtCase.judgeName} threw out the indictment on procedural grounds (${pushOdds}% motion odds).`,
        'gain',
      );
    } else {
      courtCase.daysUntilHearing = Math.max(1, courtCase.daysUntilHearing - 2);
      state.notoriety = clamp(state.notoriety + 3, 0, 100);
      state.chronicle = appendChronicle(
        state,
        `Mistrial Motion Denied (${courtCase.defendantName})`,
        `${courtCase.prosecutorName} blocked dismissal and accelerated the docket (-2d to next hearing).`,
        'warning',
      );
    }
    return state;
  }

  return state;
}

export type PrisonActionType =
  | 'file_appeal'
  | 'bribe_parole'
  | 'smuggle_comforts'
  | 'plan_breakout';

export function handlePrisonAction(
  prev: CampaignState,
  prisonerId: string,
  action: PrisonActionType,
  breakoutMethod: BreakoutMethod = 'guard_bribe',
): CampaignState {
  const targetOrig = prev.characters.find(
    (c) => c.id === prisonerId && c.alive && (c.imprisonedDays ?? 0) > 0,
  );
  if (!targetOrig) return prev;

  const state: CampaignState = structuredClone(prev);
  const faction = getPlayerFaction(state);
  const prisoner = state.characters.find((c) => c.id === prisonerId)!;
  const boss = getPlayerBoss(state);

  if (action === 'smuggle_comforts') {
    if (faction.treasuryClean < 950) return prev;
    faction.treasuryClean -= 950;
    prisoner.injuredDays = 0;
    prisoner.injuredMonths = 0;
    if (prisoner.factionId === state.playerFactionId && prisoner.role !== 'Boss') {
      prisoner.loyaltyModifiers.push({label: 'Smuggled Cellblock Comforts', delta: 18});
      prisoner.opinionOfPlayer = computeCharacterOpinionBreakdown(
        prisoner,
        faction,
        boss,
        0,
        hasDynastyPerk(state, 'iron_omerta'),
      ).total;
    }
    state.chronicle = appendChronicle(
      state,
      `Commissary & Protection Smuggled to ${prisoner.name}`,
      `$950 clean greased guards inside ${prisoner.prisonFacility ?? 'prison'}, securing private meals and zero snitching risk.`,
      'gain',
    );
    return state;
  }

  if (action === 'file_appeal') {
    if (faction.treasuryClean < 2200) return prev;
    faction.treasuryClean -= 2200;
    const rem = prisoner.imprisonedDays ?? 0;
    if (rem <= 65) {
      const facName = prisoner.prisonFacility ?? 'Federal Penitentiary';
      prisoner.imprisonedDays = 0;
      prisoner.prisonFacility = undefined;
      prisoner.convictionCharge = undefined;
      state.dynasty.renown += 8;
      state.chronicle = appendChronicle(
        state,
        `Appellate Release Won for ${prisoner.name}`,
        `Circuit judges vacated the remaining ${rem} days at ${facName}.`,
        'gain',
      );
    } else {
      const cut = Math.max(45, Math.round(rem * 0.4));
      prisoner.imprisonedDays = Math.max(15, rem - cut);
      state.chronicle = appendChronicle(
        state,
        `Appellate Reduction: ${prisoner.name} (-${cut}d)`,
        `Sentence trimmed to ${prisoner.imprisonedDays} days on evidentiary technicalities.`,
        'gain',
      );
    }
    return state;
  }

  if (action === 'bribe_parole') {
    const cost = hasDynastyPerk(state, 'bribed_precincts') ? 4200 : 5500;
    if (faction.treasuryClean < cost) return prev;
    faction.treasuryClean -= cost;
    const paroleOdds = clamp(
      58 + (hasDynastyPerk(state, 'bribed_precincts') ? 16 : 0) - state.notoriety * 0.25,
      25,
      92,
    );
    const roll = ((state.turnCount * 53 + state.day * 13 + prisoner.name.length * 17) % 100) + 1;
    if (roll <= paroleOdds) {
      const facName = prisoner.prisonFacility ?? 'Federal Penitentiary';
      prisoner.imprisonedDays = 0;
      prisoner.prisonFacility = undefined;
      prisoner.convictionCharge = undefined;
      state.dynasty.renown += 10;
      state.notoriety = clamp(state.notoriety + 2, 0, 100);
      state.chronicle = appendChronicle(
        state,
        `Parole Fix Freed ${prisoner.name}`,
        `Quiet committee payoffs walked ${prisoner.name} out of ${facName} immediately.`,
        'gain',
      );
    } else {
      state.notoriety = clamp(state.notoriety + 5, 0, 100);
      state.chronicle = appendChronicle(
        state,
        `Parole Board Rejected Bribe (${prisoner.name})`,
        `Justice Department observers sat in on the hearing (+5 Notoriety).`,
        'warning',
      );
    }
    return state;
  }

  // plan_breakout
  const plan = BREAKOUT_PLANS.find((p) => p.method === breakoutMethod) ?? BREAKOUT_PLANS[0];
  if (faction.treasuryClean < plan.costClean) return prev;
  faction.treasuryClean -= plan.costClean;

  const {odds} = evaluateBreakoutOdds(state, prisoner, plan.method);
  const roll =
    ((state.turnCount * 61 +
      state.day * 29 +
      prisoner.name.length * 19 +
      plan.method.length * 11) %
      100) +
    1;
  const succeeded = roll <= odds;
  const formerFacility = prisoner.prisonFacility ?? 'State Penitentiary';

  if (succeeded) {
    prisoner.imprisonedDays = 0;
    prisoner.prisonFacility = undefined;
    prisoner.convictionCharge = undefined;
    prisoner.indictedCaseId = null;
    const traitGrant = grantTraitToList(prisoner.traits, 'Street-Hardened');
    if (traitGrant.added) {
      prisoner.traits = traitGrant.nextTraits;
    }
    faction.dread = clamp(faction.dread + 8, 0, 100);
    faction.respect = clamp(faction.respect + 6, 0, 100);
    state.notoriety = clamp(state.notoriety + plan.notorietyGain, 0, 100);
    state.globalHeat = clamp(state.globalHeat + plan.heatGain, 0, 100);
    state.dynasty.renown += 18;

    state.chronicle = appendChronicle(
      state,
      `PRISON BREAKOUT: ${prisoner.name} Extracted from ${formerFacility}!`,
      `${plan.label} succeeded (${odds}% odds): +18 Dynasty Renown, +8 Dread, +${plan.notorietyGain} Notoriety.`,
      'warning',
    );
    appendDynastyHistory(state, {
      category: 'milestone',
      title: `Prison Breakout: ${prisoner.name} Freed`,
      subtitle: `${formerFacility} · ${plan.label}`,
      detail: `Extracted ${prisoner.name} from federal custody against ${odds}% odds.`,
      bossName: prisoner.name,
      renownDelta: 18,
      statsNote: '+8 Dread',
    });
    state.socialFeed = appendSocialFeed(state, {
      speakerName: prisoner.name,
      kind: 'promotion',
      quote: `"Left my uniform in the washhouse outside ${formerFacility}. Let them try holding us in concrete."`,
      summary: `${prisoner.name} broke out via ${plan.label}.`,
    });

    if (!state.activeEvent) {
      state.activeEvent = {
        id: `evt_breakout_${prisoner.id}_${Date.now()}`,
        title: `Midnight Breakout: ${prisoner.name} Out of ${formerFacility}`,
        category: 'Law Enforcement',
        sceneKey: 'breakout',
        featuredCharacterId: prisoner.id,
        triggerContext: `${plan.label} · Police APB Active`,
        stage: 1,
        description: `${prisoner.name} vanished out of ${formerFacility} under ${plan.label}. Federal task forces have roadblocks spinning up across town—choose how the syndicate covers the escape.`,
        visualDirective: buildDefaultVisualDirective(
          'breakout',
          state.turnCount + state.day + prisoner.name.length,
          `PRISON BREAK · APB`,
          `${formerFacility.toUpperCase()} · EXTRACTION COMPLETE`,
          `METHOD: ${plan.method.toUpperCase()}`,
        ),
        choices: [
          {
            id: 'brk_safehouse_deep',
            label: 'Seal Inside Underground Safehouse (-$900 Clean)',
            minCleanCash: 900,
            requirementText: 'Costs $900 Clean',
            futureImpactLabel: '-6 Global Heat · -5 Notoriety',
            outcomeSummary: 'False papers and cellar quarters keep detectives chasing ghosts.',
            effects: {
              cleanCash: -900,
              heat: -6,
              notoriety: -5,
            },
          },
          {
            id: 'brk_flaunt_street',
            label: 'Walk Openly on Your Flagship Block to Mock Prosecutors',
            futureImpactLabel: '+8 Dread · +10 Renown · +4 Notoriety',
            outcomeSummary:
              'Every rival faction realizes federal bars cannot hold your inner circle.',
            effects: {
              dread: 8,
              renown: 10,
              notoriety: 4,
            },
          },
        ],
      };
    }
  } else {
    prisoner.imprisonedDays = (prisoner.imprisonedDays ?? 90) + 75;
    prisoner.injuredDays = (prisoner.injuredDays ?? 0) + 10;
    prisoner.injuredMonths = 1;
    state.notoriety = clamp(state.notoriety + plan.notorietyGain, 0, 100);
    state.globalHeat = clamp(state.globalHeat + plan.heatGain, 0, 100);
    faction.respect = clamp(faction.respect - 5, 0, 100);

    state.chronicle = appendChronicle(
      state,
      `Breakout Foiled at ${formerFacility}: ${prisoner.name}`,
      `Spotlights pinned the escape attempt (${odds}% odds): +75d solitary extension, 10d bruises, +${plan.notorietyGain} Notoriety.`,
      'crisis',
    );
  }

  return state;
}

export function applyAiEnrichmentToState(
  prev: CampaignState,
  payload: {
    targetType: 'court_case' | 'encounter' | 'dilemma' | 'prison_brief';
    targetId: string;
    headline: string;
    narrative: string;
    secondaryNote: string;
    visualDirective: AiSceneVisualDirective;
  },
): CampaignState {
  if (payload.targetType === 'court_case') {
    const idx = (prev.courtCases ?? []).findIndex((c) => c.id === payload.targetId);
    if (idx === -1) return prev;
    const nextCases = [...(prev.courtCases ?? [])];
    nextCases[idx] = {
      ...nextCases[idx],
      prosecutionBrief: payload.narrative,
      witnessNote: payload.secondaryNote || nextCases[idx].witnessNote,
      aiEnriched: true,
      visualDirective: payload.visualDirective,
    };
    return {...prev, courtCases: nextCases};
  }

  if (payload.targetType === 'encounter' && prev.activeEncounter?.id === payload.targetId) {
    return {
      ...prev,
      activeEncounter: {
        ...prev.activeEncounter,
        title: payload.headline || prev.activeEncounter.title,
        narrative: payload.narrative,
        environmentTag: payload.secondaryNote
          ? `${prev.activeEncounter.environmentTag} · ${payload.secondaryNote}`
          : prev.activeEncounter.environmentTag,
        aiEnriched: true,
        visualDirective: payload.visualDirective,
      },
    };
  }

  if (payload.targetType === 'dilemma' && prev.activeEvent?.id === payload.targetId) {
    return {
      ...prev,
      activeEvent: {
        ...prev.activeEvent,
        title: payload.headline || prev.activeEvent.title,
        description: payload.narrative,
        aiEnriched: true,
        visualDirective: payload.visualDirective,
      },
    };
  }

  return prev;
}

export function buildDynastyTimelineEntries(
  state: CampaignState,
): DynastyHistoryEvent[] {
  const existing = [...(state.dynasty?.history ?? [])];
  const seenTitles = new Set(existing.map((e) => e.title.toLowerCase()));

  // Synthesize missing records from ancestors, perks, alliances, or sworn partners for older saves
  for (const anc of state.dynasty?.ancestors ?? []) {
    const title = `${anc.name} (“${anc.alias}”) Laid to Rest`;
    if (!seenTitles.has(title.toLowerCase())) {
      existing.push({
        id: `syn_anc_${anc.id}`,
        year: state.year,
        month: state.month,
        day: state.day,
        dateLabel: anc.yearsLabel,
        generation: anc.generation,
        category: 'deceased_boss',
        title,
        subtitle: `Generation ${anc.generation} Boss`,
        detail: anc.causeOfEnd,
        bossName: anc.name,
        statsNote: `Peak ${anc.peakTurf} Turf · ${anc.kills} Hits`,
      });
      seenTitles.add(title.toLowerCase());
    }
  }

  for (const mar of state.dynasty?.marriageAlliances ?? []) {
    const title = `${
      mar.kind === 'Sworn Union' ? 'Sworn Union' : 'Marriage Alliance'
    }: ${mar.familyMemberName} & ${mar.spouseName}`;
    if (!seenTitles.has(title.toLowerCase())) {
      existing.push({
        id: `syn_mar_${mar.id}`,
        year: state.year,
        month: state.month,
        day: state.day,
        dateLabel: mar.dateLabel,
        generation: mar.generation,
        category: 'marriage_alliance',
        title,
        subtitle: mar.houseName,
        detail: `Bound ${mar.familyMemberName} and ${mar.spouseName} in bloodline alliance.`,
        partnerHouse: mar.houseName,
        statsNote: mar.dowryClean > 0 ? `$${mar.dowryClean.toLocaleString()} Dowry` : 'Lineage Pact',
      });
      seenTitles.add(title.toLowerCase());
    }
  }

  for (const fac of state.factions) {
    if (fac.id !== state.playerFactionId && fac.annexed) {
      const title = `Hostile Takeover: ${fac.name} Absorbed`;
      if (!seenTitles.has(title.toLowerCase())) {
        existing.push({
          id: `syn_annex_${fac.id}`,
          year: state.year,
          month: state.month,
          day: state.day,
          dateLabel: `${state.year}`,
          generation: state.dynasty.generation,
          category: 'milestone',
          title,
          subtitle: 'Rival House Subsumed',
          detail: `${fac.name} folded into your syndicate ledger.`,
          partnerHouse: fac.shortName,
        });
        seenTitles.add(title.toLowerCase());
      }
    }
  }

  return existing;
}

export interface TerritoryHeatOverlayInfo {
  score: number; // 0..100 composite law enforcement & heat danger
  tier: 'Low Heat' | 'Active Patrols' | 'High Heat' | 'Raid Danger';
  recommendedMaxVol: number;
  interceptionPenaltyPct: number;
  tooHotForHighVolume: boolean;
  advisory: string;
}

export function evaluateTerritoryHeatOverlay(
  node: TerritoryNode,
  state: CampaignState,
): TerritoryHeatOverlayInfo {
  const notoriety = state.notoriety ?? 20;
  const localWeight = node.localHeat * 0.55;
  const globalWeight = state.globalHeat * 0.25;
  const notorietyWeight = notoriety * 0.25;
  const hubExposure = node.isHub ? 6 : 0;
  const garrisonBuffer = Math.round(node.defense * 0.12);
  const rawScore = clamp(
    localWeight + globalWeight + notorietyWeight + hubExposure - garrisonBuffer,
    4,
    100,
  );

  if (rawScore >= 76) {
    return {
      score: rawScore,
      tier: 'Raid Danger',
      recommendedMaxVol: 1,
      interceptionPenaltyPct: 24,
      tooHotForHighVolume: true,
      advisory:
        'Task-force checkpoints saturated. High-volume smuggling convoys risk immediate seizure and indictments.',
    };
  }
  if (rawScore >= 55) {
    return {
      score: rawScore,
      tier: 'High Heat',
      recommendedMaxVol: 2,
      interceptionPenaltyPct: 14,
      tooHotForHighVolume: true,
      advisory:
        'Heavy uniformed patrols and customs scrutiny. Limit volume or bribe local precincts before scaling.',
    };
  }
  if (rawScore >= 32) {
    return {
      score: rawScore,
      tier: 'Active Patrols',
      recommendedMaxVol: 4,
      interceptionPenaltyPct: 6,
      tooHotForHighVolume: false,
      advisory:
        'Routine beat enforcement. Standard shipments pass safely with Tier 1–2 customs shields.',
    };
  }
  return {
    score: rawScore,
    tier: 'Low Heat',
    recommendedMaxVol: 5,
    interceptionPenaltyPct: 0,
    tooHotForHighVolume: false,
    advisory:
      'Quiet back-channel corridor. Ideal staging hub for high-volume contraband and vault transfers.',
  };
}

export function executeBlackMarketBarter(
  prev: CampaignState,
  payload: {
    targetFactionId: string;
    requestedLotId: string;
    recipientCharacterId?: string;
    offeredGoodCounts: Record<string, number>;
    offeredGearIds: {characterId: string; itemId: string}[];
    offeredDirtyCash: number;
    offeredCleanCash: number;
  },
): CampaignState {
  const playerOrig = getPlayerFaction(prev);
  const targetOrig = prev.factions.find(
    (f) => f.id === payload.targetFactionId && f.id !== playerOrig.id && !f.annexed,
  );
  if (!targetOrig || targetOrig.treatyStatus === 'Vendetta') return prev;

  const quotes = getSyndicateBlackMarketQuotes(prev, targetOrig);
  const quote = quotes.find((q) => q.lot.id === payload.requestedLotId);
  if (!quote) return prev;

  const cleanCash = Math.max(0, Math.round(payload.offeredCleanCash));
  const dirtyCash = Math.max(0, Math.round(payload.offeredDirtyCash));
  if (cleanCash > playerOrig.treasuryClean || dirtyCash > playerOrig.treasuryDirty) {
    return prev;
  }

  const state: CampaignState = structuredClone(prev);
  const player = getPlayerFaction(state);
  const target = state.factions.find((f) => f.id === targetOrig.id)!;
  const vault = {...(state.blackMarketVault ?? {})};

  let offerValue = cleanCash + Math.round(dirtyCash * 0.72);
  const tradedLabels: string[] = [];

  for (const [goodId, qtyRaw] of Object.entries(payload.offeredGoodCounts)) {
    const qty = Math.max(0, Math.floor(qtyRaw));
    if (qty === 0 || goodId === quote.lot.id) continue;
    const held = vault[goodId] ?? 0;
    if (qty > held) return prev;
    const lotDef = BLACK_MARKET_CATALOG.find((l) => l.id === goodId);
    if (!lotDef) continue;
    const goodQuote = quotes.find((q) => q.lot.id === goodId);
    const unitWorth = goodQuote ? goodQuote.sellValue : Math.round(lotDef.baseValue * 0.85);
    offerValue += unitWorth * qty;
    vault[goodId] = held - qty;
    if (vault[goodId] <= 0) delete vault[goodId];
    tradedLabels.push(`${qty}× ${lotDef.name}`);
  }

  for (const ref of payload.offeredGearIds) {
    const owner = state.characters.find(
      (c) => c.id === ref.characterId && c.factionId === state.playerFactionId && c.alive,
    );
    if (!owner) return prev;
    const idx = owner.inventory.findIndex((it) => it.id === ref.itemId);
    if (idx === -1) return prev;
    const [removed] = owner.inventory.splice(idx, 1);
    offerValue += Math.round(removed.costClean * 0.8);
    tradedLabels.push(removed.name);
  }

  if (offerValue < quote.effectiveUnitCost) {
    return prev;
  }

  player.treasuryClean -= cleanCash;
  player.treasuryDirty -= dirtyCash;
  target.treasuryClean += cleanCash + Math.round(dirtyCash * 0.72);

  if (cleanCash > 0) tradedLabels.push(`$${cleanCash.toLocaleString()} Clean`);
  if (dirtyCash > 0) tradedLabels.push(`$${dirtyCash.toLocaleString()} Dirty`);

  if (quote.lot.kind === 'specialty_gear') {
    const recipient =
      state.characters.find(
        (c) =>
          c.id === payload.recipientCharacterId &&
          c.factionId === state.playerFactionId &&
          c.alive,
      ) ?? getPlayerBoss(state);
    if (!recipient) return prev;
    const spawned = buildInventoryItemFromBlackMarketLot(
      quote.lot,
      `${Date.now()}_${recipient.id}`,
    );
    if (!spawned) return prev;
    recipient.inventory.push(spawned);
  } else {
    vault[quote.lot.id] = (vault[quote.lot.id] ?? 0) + 1;
  }

  state.blackMarketVault = vault;
  target.relationToPlayer = clamp(target.relationToPlayer + 5, -100, 100);
  state.globalHeat = clamp(state.globalHeat + quote.lot.heatImpact, 0, 100);
  state.notoriety = clamp(
    (state.notoriety ?? 20) + quote.lot.notorietyImpact,
    0,
    100,
  );
  state.dynasty.renown += 4;

  state.chronicle = appendChronicle(
    state,
    `Black Market Barter with ${target.shortName}: ${quote.lot.name}`,
    `Exchanged ${tradedLabels.join(' + ') || 'barter assets'} for ${quote.lot.name} (Value parity $${offerValue.toLocaleString()} vs $${quote.effectiveUnitCost.toLocaleString()}).`,
    'gain',
  );
  state.socialFeed = appendSocialFeed(state, {
    speakerName: getPlayerBoss(state)?.name ?? player.shortName,
    targetName: target.shortName,
    kind: 'diplomacy',
    quote: `"The crates cleared customs quietly. Keep the ${target.shortName} dock channel open."`,
    summary: `Bartered with ${target.shortName} for ${quote.lot.name}.`,
  });

  return state;
}

export function liquidateBlackMarketLot(
  prev: CampaignState,
  payload: {targetFactionId: string; lotId: string},
): CampaignState {
  const vault = {...(prev.blackMarketVault ?? {})};
  const held = vault[payload.lotId] ?? 0;
  if (held <= 0) return prev;

  const targetOrig = prev.factions.find(
    (f) => f.id === payload.targetFactionId && f.id !== prev.playerFactionId && !f.annexed,
  );
  if (!targetOrig || targetOrig.treatyStatus === 'Vendetta') return prev;

  const quotes = getSyndicateBlackMarketQuotes(prev, targetOrig);
  const quote = quotes.find((q) => q.lot.id === payload.lotId);
  if (!quote) return prev;

  const state: CampaignState = structuredClone(prev);
  const player = getPlayerFaction(state);
  const target = state.factions.find((f) => f.id === targetOrig.id)!;
  const nextVault = {...(state.blackMarketVault ?? {})};
  nextVault[payload.lotId] = held - 1;
  if (nextVault[payload.lotId] <= 0) delete nextVault[payload.lotId];

  state.blackMarketVault = nextVault;
  player.treasuryClean += quote.sellValue;
  target.relationToPlayer = clamp(target.relationToPlayer + 3, -100, 100);
  state.dynasty.renown += 2;

  state.chronicle = appendChronicle(
    state,
    `Contraband Sold to ${target.shortName}: ${quote.lot.name}`,
    `Liquidated rare lot for +$${quote.sellValue.toLocaleString()} Clean Cash (${quote.volatilityLabel}).`,
    'gain',
  );
  return state;
}

export function storeCrimeGazetteIssue(
  prev: CampaignState,
  issue: CrimeGazetteIssue,
): CampaignState {
  const existing = prev.gazetteArchive ?? [];
  const filtered = existing.filter((g) => g.issueKey !== issue.issueKey);
  return {
    ...prev,
    gazetteArchive: [issue, ...filtered].slice(0, 14),
  };
}

function checkAndAttachCrewOffer(state: CampaignState): void {
  if (!state.career) return;
  if (state.career.pendingCrewOffer) return;
  const offer = evaluateCrewOfferEligibility(state);
  if (offer) {
    state.career.pendingCrewOffer = offer;
  }
}

export function respondToCrewOffer(
  prev: CampaignState,
  accept: boolean,
): CampaignState {
  const offer = prev.career?.pendingCrewOffer;
  if (!offer) return prev;

  const state: CampaignState = structuredClone(prev);
  const career = state.career!;
  const playerFac = getPlayerFaction(state);
  const prot = getProtagonistCharacter(state);

  career.pendingCrewOffer = null;

  if (!accept) {
    career.offerCooldownDays = 5;
    state.chronicle = appendChronicle(
      state,
      `Declined ${offer.crewName} Offer`,
      `Remained an independent street outsider rather than taking ${offer.sponsorName}'s Associate seat.`,
      'neutral',
    );
    return state;
  }

  const targetFac = state.factions.find((f) => f.id === offer.factionId);
  const sponsor = state.characters.find((c) => c.id === offer.sponsorCharacterId);

  career.rankTier = 1;
  career.affiliatedFactionId = offer.factionId;
  career.crewName = offer.crewName;
  career.sponsorCharacterId = offer.sponsorCharacterId;
  career.patronStatus = 'crew_associate';
  playerFac.archetype = offer.archetype;
  playerFac.treasuryClean += offer.signingBonusClean;
  playerFac.respect = clamp(playerFac.respect + 6, 0, 100);
  state.dynasty.renown += 12;

  if (prot) {
    prot.rankTier = 1;
    prot.role = 'Associate';
    prot.madeStatus = 'Unmade';
    prot.crewName = offer.crewName;
  }
  if (sponsor) {
    sponsor.opinionOfPlayer = clamp(sponsor.opinionOfPlayer + 10, -100, 100);
    sponsor.loyaltyModifiers.push({label: 'Took Under Wing', delta: 10});
  }
  if (targetFac) {
    targetFac.relationToPlayer = clamp(targetFac.relationToPlayer + 10, -100, 100);
  }

  const hierarchy = getArchetypeHierarchy(offer.archetype);
  const rank1Title = getCareerRankLabel(offer.archetype, 1);
  state.chronicle = appendChronicle(
    state,
    `Recruited into ${offer.crewName} (${rank1Title})`,
    `${offer.sponsorRoleLabel} ${offer.sponsorName} brought you into ${offer.factionName}'s ${hierarchy.crewTerm} with $${offer.signingBonusClean.toLocaleString()} clean backing (+12 Renown).`,
    'gain',
  );
  appendDynastyHistory(state, {
    category: 'milestone',
    title: `Sworn ${rank1Title}: ${offer.crewName}`,
    subtitle: `${offer.factionName} · Sponsor: ${offer.sponsorName}`,
    detail: offer.reasonSummary,
    bossName: prot?.name,
    renownDelta: 12,
    statsNote: hierarchy.traditionName,
  });
  state.socialFeed = appendSocialFeed(state, {
    speakerName: offer.sponsorName,
    kind: 'promotion',
    quote: `"Keep your envelopes heavy and your mouth shut—work well in ${offer.crewName} and I’ll put your name before ${hierarchy.councilName}."`,
    summary: `Joined ${offer.crewName} as ${rank1Title}.`,
  });

  return state;
}

export function paySponsorTribute(prev: CampaignState): CampaignState {
  const career = getPlayerCareer(prev);
  const sponsor = getSponsorCharacter(prev);
  const playerFac = getPlayerFaction(prev);
  const cost = 600;
  if (!sponsor || playerFac.treasuryClean < cost) return prev;

  const state: CampaignState = structuredClone(prev);
  const nextFac = getPlayerFaction(state);
  const nextSponsor = state.characters.find((c) => c.id === sponsor.id)!;
  const affFac = state.factions.find((f) => f.id === career.affiliatedFactionId);

  nextFac.treasuryClean -= cost;
  if (affFac) {
    affFac.treasuryClean += cost;
    affFac.relationToPlayer = clamp(affFac.relationToPlayer + 6, -100, 100);
  }
  nextSponsor.opinionOfPlayer = clamp(nextSponsor.opinionOfPlayer + 12, -100, 100);
  nextSponsor.loyaltyModifiers.push({label: 'Clean Envelope Tribute', delta: 12});
  nextFac.respect = clamp(nextFac.respect + 3, 0, 100);
  state.dynasty.renown += 4;
  if (state.career) {
    state.career.achievements.tributePaidClean += cost;
    state.career.achievements.favorsBrokered += 1;
  }

  state.chronicle = appendChronicle(
    state,
    `Tribute Delivered to ${nextSponsor.name}`,
    `Passed $${cost} clean up the chain (+12 ${nextSponsor.name} Opinion, +4 Renown, +3 Respect).`,
    'gain',
  );
  return state;
}

export function requestRankAdvance(prev: CampaignState): CampaignState {
  const nextStep = getNextRankRequirements(prev);
  if (!nextStep || !nextStep.canAdvanceDirect) return prev;

  const state: CampaignState = structuredClone(prev);
  const career = state.career!;
  const archetype = getEffectiveArchetype(state);
  const prot = getProtagonistCharacter(state);
  const fac = getPlayerFaction(state);
  const newTier = nextStep.targetRankTier;

  career.rankTier = newTier;
  if (newTier >= 5) {
    career.patronStatus = 'crew_leader';
  }
  if (prot) {
    prot.rankTier = newTier;
    prot.role = rankTierToCharacterRole(newTier);
    prot.stats.cunning = clamp(prot.stats.cunning + 1, 1, 25);
    prot.stats.diplomacy = clamp(prot.stats.diplomacy + 1, 1, 25);
  }
  fac.respect = clamp(fac.respect + 8, 0, 100);
  state.dynasty.renown += 15;

  const newTitle = getCareerRankLabel(archetype, newTier);
  state.chronicle = appendChronicle(
    state,
    `Promoted to ${newTitle}`,
    `${prot?.name ?? fac.shortName} advanced to Rank ${newTier} (${newTitle}) (+15 Renown, +8 Respect).`,
    'gain',
  );
  appendDynastyHistory(state, {
    category: 'milestone',
    title: `Elevated to ${newTitle}`,
    subtitle: `${getGroupingNames(archetype).traditionName} · Tier ${newTier}`,
    detail: getCareerRankStep(archetype, newTier).summary,
    bossName: prot?.name,
    renownDelta: 15,
    statsNote: '+8 Respect',
  });
  return state;
}

export function conveneInductionCouncil(
  prev: CampaignState,
  kind: 'made_induction' | 'crew_charter' | 'family_command',
): CampaignState {
  const step = getNextRankRequirements(prev);
  if (!step || !step.canConveneCouncil || step.councilKind !== kind) return prev;
  if (prev.career?.activeInductionVote) return prev;

  const fee = kind === 'made_induction' ? 1500 : kind === 'crew_charter' ? 2500 : 4000;
  const fac = getPlayerFaction(prev);
  if (fac.treasuryClean < fee) return prev;

  const state: CampaignState = structuredClone(prev);
  getPlayerFaction(state).treasuryClean -= fee;
  const vote = buildCouncilInductionVote(state, kind);
  if (!state.career) {
    state.career = getPlayerCareer(state);
  }
  state.career.activeInductionVote = vote;
  state.chronicle = appendChronicle(
    state,
    `${vote.councilName} Convened: ${vote.ritualTitle}`,
    `Petition opened (${vote.yesVotes} For / ${vote.noVotes} Against, requires ${vote.requiredMajorityPct}% quorum). Lobby voters or seal the ballot.`,
    'neutral',
  );
  return state;
}

export function lobbyCouncilVoter(
  prev: CampaignState,
  characterId: string,
  method: 'bribe' | 'hook' | 'yubitsume',
): CampaignState {
  const vote = prev.career?.activeInductionVote;
  if (!vote || vote.passed !== null) return prev;
  const member = vote.voters.find((v) => v.characterId === characterId);
  if (!member || member.vote === 'For') return prev;

  const fac = getPlayerFaction(prev);
  const prot = getProtagonistCharacter(prev);
  const char = prev.characters.find((c) => c.id === characterId);
  if (!char) return prev;

  if (method === 'bribe' && fac.treasuryClean < 900) return prev;
  if (method === 'hook' && !char.playerHasHook) return prev;
  if (method === 'yubitsume' && getEffectiveArchetype(prev) !== 'yakuza') return prev;

  const state: CampaignState = structuredClone(prev);
  const nextVote = state.career!.activeInductionVote!;
  const nextMember = nextVote.voters.find((v) => v.characterId === characterId)!;
  const nextChar = state.characters.find((c) => c.id === characterId)!;
  const nextFac = getPlayerFaction(state);
  const nextProt = getProtagonistCharacter(state);

  if (method === 'bribe') {
    nextFac.treasuryClean -= 900;
    nextChar.opinionOfPlayer = clamp(nextChar.opinionOfPlayer + 14, -100, 100);
    nextMember.reason = `${nextMember.reason} · Clean Gift`;
  } else if (method === 'hook') {
    nextChar.playerHasHook = false;
    nextMember.reason = `${nextMember.reason} · Hook Cashed`;
  } else {
    // Yubitsume ritual atonement
    if (nextProt) {
      nextProt.scars = (nextProt.scars ?? 0) + 1;
      nextProt.injuredDays = (nextProt.injuredDays ?? 0) + 4;
      nextProt.injuredMonths = Math.ceil(nextProt.injuredDays / 30);
    }
    state.career!.yubitsumeCount = (state.career!.yubitsumeCount ?? 0) + 1;
    nextFac.respect = clamp(nextFac.respect + 6, 0, 100);
    nextMember.reason = `${nextMember.reason} · Yubitsume Atonement`;
  }

  nextMember.vote = 'For';
  nextMember.lobbied = true;
  state.career!.activeInductionVote = recalcCouncilVoteTotals(nextVote);
  return state;
}

export function finalizeCouncilVote(prev: CampaignState): CampaignState {
  const vote = prev.career?.activeInductionVote;
  if (!vote || vote.passed !== null) return prev;

  const state: CampaignState = structuredClone(prev);
  const career = state.career!;
  const activeVote = career.activeInductionVote!;
  const totalWeight = Math.max(1, activeVote.yesVotes + activeVote.noVotes);
  const pct = Math.round((activeVote.yesVotes / totalWeight) * 100);
  const passed = pct >= activeVote.requiredMajorityPct;
  activeVote.passed = passed;

  const prot = getProtagonistCharacter(state);
  const fac = getPlayerFaction(state);
  const archetype = getEffectiveArchetype(state);
  const grouping = getGroupingNames(archetype);

  if (!passed) {
    fac.respect = clamp(fac.respect - 4, 0, 100);
    state.chronicle = appendChronicle(
      state,
      `${activeVote.councilName} Rejected Petition (${pct}%)`,
      `Fell short of the ${activeVote.requiredMajorityPct}% ${grouping.traditionName} threshold. Strengthen Made contact opinions or lobby voters before petitioning again.`,
      'warning',
    );
    return state;
  }

  career.rankTier = activeVote.targetRankTier;
  const newRole = rankTierToCharacterRole(activeVote.targetRankTier);
  const newTitle = getCareerRankLabel(archetype, activeVote.targetRankTier);

  if (prot) {
    prot.rankTier = activeVote.targetRankTier;
    prot.role = newRole;
    prot.madeStatus = 'Made';
    prot.bloodOath = true;
    prot.stats.cunning = clamp(prot.stats.cunning + 2, 1, 25);
    prot.stats.ruthlessness = clamp(prot.stats.ruthlessness + 1, 1, 25);
  }

  if (activeVote.kind === 'made_induction') {
    career.patronStatus = 'made_member';
    fac.respect = clamp(fac.respect + 12, 0, 100);
    state.dynasty.renown += 25;
  } else if (activeVote.kind === 'crew_charter') {
    career.patronStatus = 'crew_leader';
    fac.respect = clamp(fac.respect + 14, 0, 100);
    state.dynasty.renown += 30;
    state.dynasty.empireTier = Math.max(state.dynasty.empireTier, 2) as 1 | 2 | 3 | 4 | 5;
  } else {
    career.patronStatus = 'family_boss';
    career.affiliatedFactionId = state.playerFactionId;
    fac.groupType =
      archetype === 'camorra'
        ? 'Camorra Clan'
        : archetype === 'cartel'
          ? 'Cartel'
          : archetype === 'yakuza'
            ? 'Yakuza Clan'
            : 'Mafia Family';
    const surname = prot?.name.split(' ').slice(-1)[0] ?? fac.shortName;
    fac.name =
      archetype === 'yakuza'
        ? `${surname}-gumi`
        : archetype === 'cartel'
          ? `Cártel ${surname}`
          : archetype === 'camorra'
            ? `Clan ${surname}`
            : `Famiglia ${surname}`;
    fac.shortName =
      archetype === 'yakuza' ? `${surname}-gumi` : `${surname} ${grouping.familyTerm.split(' ')[0]}`;
    state.dynasty.name = `House ${surname}`;
    state.dynasty.empireTier = Math.max(state.dynasty.empireTier, 3) as 1 | 2 | 3 | 4 | 5;
    fac.respect = clamp(fac.respect + 20, 0, 100);
    state.dynasty.renown += 45;
    if (prot) prot.role = 'Boss';
  }

  state.chronicle = appendChronicle(
    state,
    `${activeVote.councilName} Passed (${pct}%): ${newTitle}`,
    `${activeVote.ritualTitle} ratified ${prot?.name ?? fac.shortName} to ${newTitle}.`,
    'gain',
  );
  appendDynastyHistory(state, {
    category: 'milestone',
    title: `${activeVote.ritualTitle}: ${newTitle}`,
    subtitle: `${activeVote.councilName} (${pct}% Yes)`,
    detail: activeVote.summary,
    bossName: prot?.name,
    renownDelta: activeVote.kind === 'family_command' ? 45 : activeVote.kind === 'crew_charter' ? 30 : 25,
    statsNote: grouping.traditionName,
  });
  state.socialFeed = appendSocialFeed(state, {
    speakerName: activeVote.sponsorName,
    kind: 'promotion',
    quote: `"The ${activeVote.councilName} spoke—${prot?.name ?? 'you'} stand recognized as ${newTitle} across every street."`,
    summary: `${prot?.name ?? 'Protagonist'} became ${newTitle} by council ballot.`,
  });

  return state;
}

export function dismissCouncilVote(prev: CampaignState): CampaignState {
  if (!prev.career?.activeInductionVote) return prev;
  const state: CampaignState = structuredClone(prev);
  state.career!.activeInductionVote = null;
  return state;
}

export function requestPatronWritAction(
  prev: CampaignState,
  capabilityId: CapabilityId,
  actionLabel: string,
): CampaignState {
  const auth = evaluateHierarchyAuthorization(prev, capabilityId);
  if (!auth.canRequestWrit || !auth.issuerCharacterId || !auth.issuerName) return prev;

  const state: CampaignState = structuredClone(prev);
  const fac = getPlayerFaction(state);
  if (fac.treasuryClean < auth.writFeeClean) return prev;

  fac.treasuryClean -= auth.writFeeClean;
  const writ: ActiveWrit = {
    id: `writ_${capabilityId}_${Date.now()}`,
    capabilityId,
    actionLabel,
    issuerCharacterId: auth.issuerCharacterId,
    issuerName: auth.issuerName,
    issuerRoleLabel: auth.issuerRoleLabel ?? 'Superior',
    feeClean: auth.writFeeClean,
    cutPct: auth.writCutPct,
    expiresInDays: 6,
    reason: `Signed permission for ${actionLabel}`,
  };
  state.activeWrits = [writ, ...(state.activeWrits ?? [])];
  if (state.career) {
    state.career.achievements.tributePaidClean += auth.writFeeClean;
  }

  const issuer = state.characters.find((c) => c.id === auth.issuerCharacterId);
  if (issuer) {
    issuer.opinionOfPlayer = clamp(issuer.opinionOfPlayer + 6, -100, 100);
  }
  state.chronicle = appendChronicle(
    state,
    `Hierarchy Writ Granted: ${actionLabel}`,
    `${auth.issuerRoleLabel} ${auth.issuerName} signed a 6-day operational permit ($${auth.writFeeClean} clean envelope).`,
    'gain',
  );
  return state;
}

export function resolveHierarchySanctionAction(
  prev: CampaignState,
  sanctionId: string,
  method: 'pay_fine' | 'penance' | 'defy',
): CampaignState {
  const existing = (prev.hierarchySanctions ?? []).find(
    (s) => s.id === sanctionId && !s.resolved,
  );
  if (!existing) return prev;

  const state: CampaignState = structuredClone(prev);
  const fac = getPlayerFaction(state);
  const prot = getProtagonistCharacter(state);
  const target = (state.hierarchySanctions ?? []).find((s) => s.id === sanctionId)!;

  if (method === 'pay_fine') {
    if (fac.treasuryClean < target.fineClean) return prev;
    fac.treasuryClean -= target.fineClean;
    target.resolved = true;
    state.chronicle = appendChronicle(
      state,
      `Sitdown Fine Settled (${target.issuerName})`,
      `Paid $${target.fineClean.toLocaleString()} clean cash to close ${target.title}.`,
      'neutral',
    );
    return state;
  }

  if (method === 'penance') {
    target.resolved = true;
    fac.respect = clamp(fac.respect - 6, 0, 100);
    if (prot) {
      prot.composure = clamp((prot.composure ?? 75) - 10, 0, 100);
      prot.scars = (prot.scars ?? 0) + 1;
    }
    state.chronicle = appendChronicle(
      state,
      `Public Penance Endured`,
      `${prot?.name ?? 'Protagonist'} accepted humiliation before ${target.issuerName} (-6 Respect, +1 Scar).`,
      'warning',
    );
    return state;
  }

  // Defy -> immediate violent Sitdown / Ambush encounter!
  target.resolved = true;
  fac.dread = clamp(fac.dread + 5, 0, 100);
  if (state.career?.sponsorCharacterId) {
    const sp = state.characters.find((c) => c.id === state.career!.sponsorCharacterId);
    if (sp) sp.opinionOfPlayer = clamp(sp.opinionOfPlayer - 24, -100, 100);
  }
  if (prot && !state.activeEncounter) {
    const node =
      state.territories.find((t) => t.controllerFactionId === state.playerFactionId) ??
      state.territories[0];
    const enc = buildStreetEncounter(
      state,
      prot,
      node,
      `${node.name} Backroom Sitdown`,
      state.turnCount + state.day,
      {
        forcedTemplateId: 'capo_turf_clash',
        triggerSource: 'decision',
        triggerLabel: 'Defied Syndicate Sitdown',
        forcedTitle: `Sitdown Erupts Over ${target.issuerName}'s Sanction`,
        forcedNarrative: `${prot.name} refused to pay the sitdown tribute to ${target.issuerName}. Doors lock behind two armed enforcers as steel slides across the table.`,
      },
    );
    state.activeEncounter = enc;
  }
  return state;
}

export function performPersonalActionInCampaign(
  prev: CampaignState,
  contactId: string,
  action: PersonalActionType,
): {state: CampaignState; message: string} {
  const state: CampaignState = structuredClone(prev);
  const fac = getPlayerFaction(state);
  const prot = getProtagonistCharacter(state);
  if (!prot) return {state: prev, message: 'No active protagonist.'};

  const res = performPersonalLifeAction(state, contactId, action, prot, {
    get: () => fac.treasuryClean,
    add: (d: number) => {
      fac.treasuryClean = Math.max(0, fac.treasuryClean + d);
    },
  });
  if (!res.ok) return {state: prev, message: res.message};

  state.chronicle = appendChronicle(
    state,
    `Personal Ledger: ${action.replace('_', ' ')}`,
    res.message,
    'neutral',
  );
  return {state, message: res.message};
}

export function commitEncounterStepAction(
  prev: CampaignState,
  chosenOption: MicroEncounterOption,
  stepRes: EncounterStepAiResponse,
  engineUsed: 'gemini' | 'local',
  aiErrorNotice?: string | null,
): CampaignState {
  const next = applyEncounterStepToCampaign(
    prev,
    chosenOption,
    stepRes,
    engineUsed,
    aiErrorNotice,
  );
  if (next.career && !next.activeEncounter && !next.activeEvent) {
    checkAndAttachCrewOffer(next);
  }
  if (next.globalHeat >= 96 || next.notoriety >= 98) {
    next.gameOverReason =
      'RICO and international task forces froze all accounts and indicted the entire Inner Council.';
  }
  return next;
}





