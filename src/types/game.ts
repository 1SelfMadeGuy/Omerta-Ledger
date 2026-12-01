export type EraId = '1920s' | '1970s' | '1990s';

export type SyndicateArchetype = 'mafia' | 'camorra' | 'cartel' | 'yakuza';

export type OriginMode = 'solo_outsider' | 'street_rise' | 'established';

export type RankTier = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type GameScreenMode = 'TITLE_MENU' | 'PLAYING' | 'STEALTH_HEIST' | 'GAME_OVER';

export type NavTab = 'map' | 'family' | 'routes' | 'intrigue' | 'world';

export type CommodityType =
  | 'Bootleg Spirits'
  | 'Heroin & Opium'
  | 'Cocaine'
  | 'Illicit Firearms'
  | 'Offshore Assets';

export type CharacterRole =
  | 'Boss'
  | 'Underboss'
  | 'Consigliere'
  | 'Capo'
  | 'Enforcer'
  | 'Soldier'
  | 'Associate'
  | 'Corrupt Official';

export type MadeStatus = 'Unmade' | 'Made' | 'Sworn Partner';

export type TreatyStatus = 'Neutral' | 'Truce' | 'Blood Pact' | 'Vendetta';

export type GroupType =
  | 'Mafia Family'
  | 'Camorra Clan'
  | 'Cartel'
  | 'Yakuza Clan'
  | 'Street Gang';

export interface CharacterStats {
  cunning: number;
  ruthlessness: number;
  diplomacy: number;
  logistics: number;
  paranoia: number;
}

export interface LoyaltyModifier {
  label: string;
  delta: number;
}

export type InventoryCategory = 'Weapon' | 'Protection' | 'Tool' | 'Document';

export interface InventoryItem {
  id: string;
  catalogId: string;
  name: string;
  category: InventoryCategory;
  combatPower: number;
  concealment: number;
  statBonuses: Partial<CharacterStats>;
  costClean: number;
  description: string;
  equipped: boolean;
}

export interface CharacterEntity {
  id: string;
  name: string;
  alias: string;
  factionId: string;
  role: CharacterRole;
  madeStatus: MadeStatus;
  age: number;
  alive: boolean;
  injuredMonths: number;
  injuredDays: number;
  traits: string[];
  ambition: string;
  stats: CharacterStats;
  inventory: InventoryItem[];
  opinionOfPlayer: number;
  loyaltyModifiers: LoyaltyModifier[];
  playerHasHook: boolean;
  holdsHookOnPlayer: boolean;
  bloodOath: boolean;
  isHeir: boolean;
  partnerId: string | null;
  kills: number;
  scars: number;
  secretSocietyId: string | null;
  bio: string;
  crewName?: string;
  rankTier?: RankTier;
  imprisonedDays?: number;
  prisonFacility?: string;
  convictionCharge?: string;
  indictedCaseId?: string | null;
  woundSeverity?: 'Healthy' | 'Bruised' | 'Lacerated' | 'Gunshot Trauma' | 'Critical';
  fatigue?: number;
  composure?: number;
  viceStress?: number;
  activeTraumas?: string[];
}

export interface SyndicateFaction {
  id: string;
  name: string;
  shortName: string;
  archetype: SyndicateArchetype;
  groupType: GroupType;
  motto: string;
  historicalNote: string;
  crestImage: string;
  treasuryDirty: number;
  treasuryClean: number;
  dread: number;
  respect: number;
  heat: number;
  relationToPlayer: number;
  treatyStatus: TreatyStatus;
  tradePact: boolean;
  annexed?: boolean;
  difficulty: 'Measured' | 'Volatile' | 'Cutthroat';
}

export interface TerritoryNode {
  id: string;
  name: string;
  region: 'Americas' | 'Mediterranean' | 'Europe' | 'Asia';
  xPercent: number;
  yPercent: number;
  controllerFactionId: string;
  racketType: string;
  baseYield: number;
  defense: number;
  localHeat: number;
  frontBusinessLevel: number;
  assignedCapoId: string | null;
  isHub: boolean;
  historicalFlavor: string;
}

export interface SupplyRoute {
  id: string;
  name: string;
  commodity: CommodityType;
  originNodeId: string;
  transitNodeId: string;
  marketNodeId: string;
  volume: number;
  bribeShieldLevel: number;
  interceptionRisk: number;
  active: boolean;
}

export interface SecretSociety {
  id: string;
  name: string;
  doctrine: string;
  description: string;
  rank: number; // 0 outsider, 1 initiate, 2 operative, 3 inner circle, 4 grand master
  exposureRisk: number;
  influenceBonus: number;
  missionCooldown: number;
}

export type PlotType =
  | 'Assassinate'
  | 'Fabricate Hook'
  | 'Bribe Judge'
  | 'Subvert Turf'
  | 'Launder Surge';

export interface ActivePlot {
  id: string;
  type: PlotType;
  targetId: string;
  targetLabel: string;
  power: number;
  monthsRemaining: number;
  daysRemaining: number;
  successChance: number;
}

export interface CouncilMotion {
  id: string;
  title: string;
  summary: string;
  effectLabel: string;
  status: 'Open' | 'Passed' | 'Rejected';
  playerVote: 'For' | 'Against' | null;
  supportCount: number;
  opposeCount: number;
}

export type EventSceneKey =
  | 'raid'
  | 'parley'
  | 'ambush'
  | 'courtroom'
  | 'prison'
  | 'breakout';

export type AiFilmTone =
  | 'noir_sepia'
  | 'sodium_night'
  | 'cold_fluorescent'
  | 'high_contrast_bw'
  | 'crimson_tint';

export type AiCropFocus = 'center' | 'top' | 'bottom' | 'left' | 'right';

export interface AiSceneVisualDirective {
  filmTone: AiFilmTone;
  cropFocus: AiCropFocus;
  zoomScale: number;
  exhibitStamp: string;
  captionLine: string;
  evidenceTag?: string;
}

export type CourtStage = 'Grand Jury' | 'Pre-Trial' | 'Trial' | 'Sentencing';

export type BreakoutMethod =
  | 'guard_bribe'
  | 'perimeter_cut'
  | 'transit_ambush'
  | 'medical_switch';

export interface CourtCase {
  id: string;
  defendantId: string;
  defendantName: string;
  defendantRole: CharacterRole;
  chargeTitle: string;
  statuteCode: string;
  courthouse: string;
  stage: CourtStage;
  prosecutorName: string;
  judgeName: string;
  evidenceStrength: number;
  witnessStrength: number;
  bailAmount: number;
  bailPosted: boolean;
  daysUntilHearing: number;
  potentialSentenceDays: number;
  prosecutionBrief: string;
  witnessNote: string;
  judgeBribed: boolean;
  witnessesSilenced: boolean;
  defenseCounselHired: boolean;
  filedDateLabel: string;
  aiEnriched?: boolean;
  visualDirective?: AiSceneVisualDirective;
}

export interface DilemmaEffects {
  cleanCash?: number;
  dirtyCash?: number;
  dread?: number;
  respect?: number;
  heat?: number;
  notoriety?: number;
  economicStability?: number;
  underworldInfluence?: number;
  allCapoOpinion?: number;
  targetCharacterId?: string;
  targetOpinion?: number;
  grantHookOnTarget?: boolean;
  renown?: number;
  bossInjuryDays?: number;
  territoryId?: string;
  territoryDefenseDelta?: number;
  territoryHeatDelta?: number;
  rivalFactionId?: string;
  rivalRelationDelta?: number;
  setTreatyStatus?: TreatyStatus;
  grantTraitToBoss?: string;
  grantTraitToTarget?: string;
  launderingBonus?: number;
  upgradeRouteShield?: boolean;
  addWorldFlag?: string;
  removeWorldFlag?: string;
}

export interface DilemmaSubEvent {
  id: string;
  title: string;
  sceneKey: EventSceneKey;
  featuredCharacterId?: string;
  contextTag?: string;
  description: string;
  choices: DilemmaChoice[];
}

export interface DilemmaChoice {
  id: string;
  label: string;
  requirementText?: string;
  minStat?: {stat: keyof CharacterStats; value: number};
  minCleanCash?: number;
  futureImpactLabel?: string;
  outcomeSummary: string;
  effects: DilemmaEffects;
  subEvent?: DilemmaSubEvent;
}

export interface DilemmaEvent {
  id: string;
  title: string;
  category:
    | 'Dynasty'
    | 'Syndicate'
    | 'Law Enforcement'
    | 'Smuggling'
    | 'Secret Society'
    | 'Personal & Kin';
  sceneKey?: EventSceneKey;
  featuredCharacterId?: string;
  triggerContext?: string;
  stage?: 1 | 2;
  parentChoiceLabel?: string;
  description: string;
  choices: DilemmaChoice[];
  aiEnriched?: boolean;
  visualDirective?: AiSceneVisualDirective;
  resolvedOutcome?: {
    headline: string;
    summary: string;
    impacts: string[];
  } | null;
}

export interface ChronicleEntry {
  id: string;
  dateLabel: string;
  headline: string;
  detail: string;
  tone: 'neutral' | 'gain' | 'warning' | 'crisis';
}

export type HeistMissionType =
  | 'Vault Heist'
  | 'Ledger Wiretap'
  | 'Customs Sabotage'
  | 'Safehouse Infiltration';

export interface HeistContract {
  id: string;
  title: string;
  missionType: HeistMissionType;
  targetFactionId: string;
  targetNodeId: string;
  difficulty: 1 | 2 | 3;
  rewardCleanCash: number;
  rewardDirtyCash: number;
  grantsHook: boolean;
  weakensDefense: number;
  briefing: string;
}

export interface HeistOutcome {
  contractId: string;
  operativeId: string;
  success: boolean;
  aborted: boolean;
  lootSecured: number;
  objectivesCompleted: number;
  totalObjectives: number;
  alarmTriggered: boolean;
  loudBreaches: number;
  maxSuspicion: number;
}

export type BossOperationType =
  | 'hit'
  | 'kidnapping'
  | 'bribe'
  | 'bombing'
  | 'shootout'
  | 'fight'
  | 'shakedown';

export interface BossOperationResult {
  id: string;
  type: BossOperationType;
  success: boolean;
  headline: string;
  detail: string;
  notorietyDelta: number;
  heatDelta: number;
  cashDeltaClean: number;
  cashDeltaDirty: number;
  bossInjuredDays: number;
}

export type DynastyPerkId =
  | 'iron_omerta'
  | 'anointed_lineage'
  | 'made_brotherhood'
  | 'shell_holdings'
  | 'bribed_precincts'
  | 'grand_demesne'
  | 'street_legend'
  | 'bulletproof_escort'
  | 'commission_hegemon';

export interface LineageAncestor {
  id: string;
  name: string;
  alias: string;
  generation: number;
  yearsLabel: string;
  causeOfEnd: string;
  kills: number;
  peakTurf: number;
  spouseName?: string;
}

export type DynastyHistoryCategory =
  | 'deceased_boss'
  | 'marriage_alliance'
  | 'milestone';

export interface DynastyHistoryEvent {
  id: string;
  year: number;
  month: number;
  day: number;
  dateLabel: string;
  generation: number;
  category: DynastyHistoryCategory;
  title: string;
  subtitle?: string;
  detail: string;
  bossName?: string;
  partnerHouse?: string;
  renownDelta?: number;
  statsNote?: string;
}

export interface MarriageAllianceRecord {
  id: string;
  factionId: string;
  houseName: string;
  familyMemberName: string;
  spouseName: string;
  dateLabel: string;
  generation: number;
  dowryClean: number;
  kind: 'Dynastic Marriage' | 'Sworn Union';
}

export interface DynastyState {
  name: string;
  generation: number;
  renown: number;
  empireTier: 1 | 2 | 3 | 4 | 5;
  unlockedPerks: DynastyPerkId[];
  ancestors: LineageAncestor[];
  marriageAlliances?: MarriageAllianceRecord[];
  history?: DynastyHistoryEvent[];
}

export interface RecruitmentCandidate {
  id: string;
  name: string;
  alias: string;
  role: 'Associate' | 'Soldier' | 'Enforcer' | 'Corrupt Official';
  age: number;
  traits: string[];
  ambition: string;
  stats: CharacterStats;
  hireCostClean: number;
  bio: string;
}

export interface SocialFeedEntry {
  id: string;
  dateLabel: string;
  speakerName: string;
  targetName?: string;
  kind: 'banter' | 'rivalry' | 'scheme' | 'betrayal' | 'promotion' | 'diplomacy';
  quote: string;
  summary: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  hint: string;
  costClean?: number;
  minStat?: {stat: keyof CharacterStats; value: number};
  requiresHook?: boolean;
  actionType:
    | 'toast_loyalty'
    | 'confront_rumor'
    | 'bribe_cut'
    | 'family_favor'
    | 'swear_partnership'
    | 'defect_recruit'
    | 'demand_tribute'
    | 'joint_smuggling'
    | 'mediate_feud'
    | 'purge_traitor'
    | 'pledge_errand'
    | 'gift_tribute_npc'
    | 'dismiss';
}

export interface ActiveDialogue {
  characterId: string;
  speakerName: string;
  speakerAlias: string;
  speakerRole: string;
  factionName: string;
  greetingLine: string;
  moodLabel: string;
  choices: DialogueChoice[];
  lastOutcomeText?: string;
}

export interface PendingSuccession {
  fallenBossName: string;
  fallenBossAlias: string;
  causeOfDeath: string;
  generation: number;
  candidateIds: string[];
}

export type DiplomacyAction =
  | 'tribute'
  | 'trade_pact'
  | 'truce'
  | 'peace_agreement'
  | 'marriage_alliance'
  | 'alliance'
  | 'blood_pact'
  | 'extort'
  | 'peace_summit'
  | 'annex_turf'
  | 'hostile_takeover'
  | 'vendetta';

export type RouteMeetingAgenda =
  | 'cut_tolls'
  | 'joint_patrols'
  | 'border_peace'
  | 'price_pact';

export interface LocalCrewNpc {
  id: string;
  name: string;
  kind: 'Street Gang' | 'Smuggling Crew' | 'Local NPC';
  roleLabel: string;
  territoryId: string;
  standing: 'Independent' | 'Aligned' | 'Assimilated';
  influence: number;
  strength: number;
  relation: number;
  specialty: 'Muscle' | 'Smuggling' | 'Legal Cover' | 'Street Intel';
  hireCostClean: number;
  description: string;
  cooldownDays: number;
}

export type VenueType =
  | 'headquarters'
  | 'office'
  | 'warehouse'
  | 'hideout'
  | 'racket_venue';

export interface TerritoryVenue {
  id: string;
  territoryId: string;
  type: VenueType;
  label: string;
  name: string;
  description: string;
  warfareBonus: number;
  stealthBonus: number;
  heatShield: number;
  incomeBonus: number;
}

export type AssignmentCategory = 'Task' | 'Mission' | 'Warfare';

export type AssignmentActionId =
  | 'front_audit'
  | 'stockpile_guard'
  | 'cool_precinct'
  | 'racket_extort'
  | 'counter_intel'
  | 'infiltrate_ledger'
  | 'sabotage_depot'
  | 'backchannel_envoy'
  | 'kidnap_broker'
  | 'turf_blitz'
  | 'siege_hq'
  | 'garrison_defense'
  | 'joint_corridor_escort'
  | 'coalition_ledger_audit'
  | 'joint_cartel_strike'
  | 'commission_coalition_warfare';

export interface CharacterAssignment {
  id: string;
  characterId: string;
  territoryId: string;
  venueId: string;
  venueName: string;
  venueType: VenueType;
  category: AssignmentCategory;
  actionId: AssignmentActionId;
  title: string;
  partnerFactionId?: string;
  isMultiFactional?: boolean;
  daysTotal: number;
  daysRemaining: number;
  successChance: number;
  riskLevel: 'Low' | 'Moderate' | 'High' | 'Extreme';
  environmentNotes: string[];
  encounterLog: string[];
  startedDateLabel: string;
}

export interface AssignmentReport {
  id: string;
  dateLabel: string;
  characterId: string;
  characterName: string;
  territoryName: string;
  venueName: string;
  venueType: VenueType;
  category: AssignmentCategory;
  title: string;
  partnerFactionName?: string;
  success: boolean;
  summary: string;
  encounterNotes: string[];
}

export type EncounterApproach =
  | 'bluff'
  | 'bribe'
  | 'evade'
  | 'intimidate'
  | 'strike'
  | 'trait_special'
  | 'inventory_special';

export interface ConfrontationFactor {
  category: 'Trait' | 'Characteristic' | 'Inventory' | 'Environment';
  label: string;
  impact: string;
  tone: 'positive' | 'negative' | 'neutral';
}

export interface ScheduledConfrontation {
  id: string;
  sourceLabel: string;
  templateId: string;
  daysRemaining: number;
  characterId: string;
  territoryId: string;
  venueName: string;
  createdDateLabel: string;
}

export interface EncounterOption {
  id: string;
  approach: EncounterApproach;
  label: string;
  detail: string;
  odds: number;
  costClean?: number;
  costDirty?: number;
  requiredTrait?: string;
  requiredItemName?: string;
  requiredItemCatalogId?: string;
  requiredConcealment?: number;
  requiredCombat?: number;
}

export interface EncounterOutcome {
  success: boolean;
  headline: string;
  detail: string;
  cleanCashDelta: number;
  dirtyCashDelta: number;
  heatDelta: number;
  notorietyDelta: number;
  renownDelta: number;
  dreadDelta: number;
  respectDelta: number;
  injuredDays: number;
  traitGained?: string;
  traitLost?: string;
  characterOpinionDelta?: number;
  counterpartOpinionDelta?: number;
  rivalRelationDelta?: number;
  grantedHookOnCounterpart?: boolean;
  factorSummary?: string[];
}

export type EncounterMode =
  | 'Altercation'
  | 'Shootout'
  | 'Chase & Escape'
  | 'Interrogation'
  | 'Standoff'
  | 'Shakedown'
  | 'Ambush'
  | 'Sitdown';

export type EncounterMentalState =
  | 'Calm'
  | 'Adrenaline'
  | 'Shaken'
  | 'Enraged'
  | 'Tunnel Vision'
  | 'Panic';

export type EncounterOutcomeTier =
  | 'Critical Success'
  | 'Success'
  | 'Partial Success'
  | 'Complication'
  | 'Failure'
  | 'Interruption';

export interface EncounterVitalsState {
  hpPct: number;
  staminaPct: number;
  painPct: number;
  bleeding: boolean;
  injuries: string[];
  mentalState: EncounterMentalState;
  position: string;
  coverQuality: 'Exposed' | 'Light' | 'Solid';
}

export interface EncounterParticipant {
  id: string;
  name: string;
  role: string;
  status:
    | 'Ready'
    | 'Pressing'
    | 'Wounded'
    | 'Staggered'
    | 'Fleeing'
    | 'Subdued'
    | 'Incapacitated'
    | 'Dead';
  weapon: string;
  distance: 'Grappling' | 'Close' | 'Mid' | 'Far';
  alertness: 'Unaware' | 'Alert' | 'Flustered' | 'Focused';
  intent: string;
}

export interface EncounterEnvironmentState {
  lighting: string;
  terrainAndCover: string;
  bystanders:
    | 'None'
    | 'Civilians Watching'
    | 'Hostile Crowd'
    | 'Witnesses Fleeing';
  lawProximityPct: number;
  witnessRiskPct: number;
  hazards: string[];
  escapeRoutes: string[];
}

export interface EncounterBeatLog {
  stepNumber: number;
  situation: string;
  actionChosen: string;
  outcomeTier: EncounterOutcomeTier;
  resolutionSummary: string;
  consequences: string[];
}

export interface MicroEncounterOption {
  id: string;
  label: string;
  detail: string;
  tacticType:
    | 'combat'
    | 'stealth'
    | 'bluff'
    | 'bribe'
    | 'escape'
    | 'trait'
    | 'inventory'
    | 'intimidate'
    | 'aid';
  linkedTraits: string[];
  linkedItems: string[];
  riskHint: string;
  costClean?: number;
  consumesItemId?: string;
}

export interface EncounterConclusion {
  endingType:
    | 'Escaped'
    | 'Targets Neutralized'
    | 'Negotiated Settlement'
    | 'Targets Fled'
    | 'Surrendered'
    | 'Arrested'
    | 'Hospitalized'
    | 'Killed';
  headline: string;
  summary: string;
  stealthCleanEscape: boolean;
  witnessExposed: boolean;
  rattedOutRisk: boolean;
}

export interface EncounterSimState {
  phase: 'active' | 'concluded';
  stepNumber: number;
  encounterMode: EncounterMode;
  tensionLabel: 'Tense' | 'Escalating' | 'Desperate' | 'Flashpoint';
  playerVitals: EncounterVitalsState;
  participants: EncounterParticipant[];
  environment: EncounterEnvironmentState;
  activeTraitsUsed: string[];
  activeItemsAvailable: {
    itemId: string;
    name: string;
    category: string;
    stateNote: string;
  }[];
  consumedOrLostItems: string[];
  offBookContext?: {
    isOffBook: boolean;
    capabilityId: CapabilityId;
    writUsedId?: string;
    operationType?: BossOperationType;
    targetCharacterId?: string;
    targetTerritoryId?: string;
  };
  beatLog: EncounterBeatLog[];
  currentSituation: string;
  currentOptions: MicroEncounterOption[];
  conclusion?: EncounterConclusion;
  lastAiEngineUsed: 'gemini' | 'local';
  aiErrorNotice?: string | null;
}

export interface ActiveStreetEncounter {
  id: string;
  templateId: string;
  title: string;
  category:
    | 'Patrol Stop'
    | 'Rival Ambush'
    | 'Street Opportunity'
    | 'Insider Crisis'
    | 'Task-Force Sting'
    | 'Family & Kin'
    | 'Crew Friction'
    | 'Cross-Faction';
  triggerSource: 'random' | 'decision';
  triggerLabel: string;
  characterId: string;
  counterpartCharacterId?: string;
  counterpartFactionId?: string;
  relativeNpcLabel?: string;
  territoryId: string;
  venueName: string;
  stage: 1 | 2;
  tensionLabel: 'Tense' | 'Cornered' | 'Flashpoint';
  narrative: string;
  environmentTag: string;
  factorBreakdown: ConfrontationFactor[];
  options: EncounterOption[];
  resolvedOutcome: EncounterOutcome | null;
  simState?: EncounterSimState;
  aiEnriched?: boolean;
  visualDirective?: AiSceneVisualDirective;
}

export interface CrimeGazetteIssue {
  id: string;
  issueKey: string;
  dateLabel: string;
  year: number;
  masthead: string;
  editionLine: string;
  leadHeadline: string;
  leadSubhead: string;
  leadBody: string;
  secondHeadline: string;
  secondBrief: string;
  thirdHeadline: string;
  thirdBrief: string;
  bulletinLine: string;
  aiGenerated: boolean;
}

export interface BlackMarketLot {
  id: string;
  name: string;
  kind: 'rare_good' | 'specialty_gear';
  eraIds: EraId[];
  linkedCommodity: CommodityType;
  baseValue: number;
  rarityLabel: 'Scarce' | 'Controlled' | 'Embargoed';
  heatImpact: number;
  notorietyImpact: number;
  description: string;
  /** Present when kind === 'specialty_gear' so it spawns an actual InventoryItem on a character */
  gearSpec?: {
    catalogId: string;
    category: InventoryCategory;
    combatPower: number;
    concealment: number;
    statBonuses: Partial<CharacterStats>;
  };
}

export interface PlayerAchievements {
  jobsCompleted: number;
  streetWins: number;
  heistsCleared: number;
  tributePaidClean: number;
  rivalsNeutralized: number;
  favorsBrokered: number;
}

export interface PatronageOffer {
  id: string;
  factionId: string;
  factionName: string;
  archetype: SyndicateArchetype;
  crewName: string;
  sponsorCharacterId: string;
  sponsorName: string;
  sponsorRoleLabel: string;
  offeredRankTier: RankTier;
  offeredRole: CharacterRole;
  reasonSummary: string;
  brokerNpcName?: string;
  signingBonusClean: number;
  createdDateLabel: string;
}

export interface CouncilVoteMember {
  characterId: string;
  name: string;
  roleLabel: string;
  vote: 'For' | 'Against' | 'Abstain';
  opinion: number;
  weight: number;
  reason: string;
  lobbied?: boolean;
}

export interface ActiveCouncilInductionVote {
  kind: 'made_induction' | 'crew_charter' | 'family_command';
  factionId: string;
  councilName: string;
  ritualTitle: string;
  targetRankTier: RankTier;
  sponsorCharacterId: string;
  sponsorName: string;
  voters: CouncilVoteMember[];
  yesVotes: number;
  noVotes: number;
  requiredMajorityPct: number;
  passed: boolean | null;
  summary: string;
}

export interface PlayerCareerState {
  protagonistId: string;
  rankTier: RankTier;
  affiliatedFactionId: string | null;
  crewName: string | null;
  sponsorCharacterId: string | null;
  brokerNpcId: string | null;
  patronStatus:
    | 'unaffiliated'
    | 'crew_associate'
    | 'made_member'
    | 'crew_leader'
    | 'family_boss';
  hasHeldTurf?: boolean;
  offerCooldownDays?: number;
  yubitsumeCount?: number;
  achievements: PlayerAchievements;
  pendingCrewOffer: PatronageOffer | null;
  activeInductionVote: ActiveCouncilInductionVote | null;
}

export type CapabilityId =
  | 'op_fight'
  | 'op_shakedown'
  | 'op_shootout'
  | 'op_bribe'
  | 'op_kidnapping'
  | 'op_bombing'
  | 'op_hit'
  | 'turf_claim'
  | 'turf_fortify'
  | 'turf_upgrade_front'
  | 'turf_assign_capo'
  | 'route_create'
  | 'route_upgrade'
  | 'diplomacy_tribute'
  | 'diplomacy_trade_pact'
  | 'diplomacy_peace'
  | 'diplomacy_marriage'
  | 'diplomacy_alliance'
  | 'diplomacy_annex'
  | 'diplomacy_takeover'
  | 'diplomacy_extort'
  | 'diplomacy_vendetta'
  | 'plot_fabricate_hook'
  | 'plot_bribe_judge'
  | 'plot_launder_surge'
  | 'plot_subvert_turf'
  | 'society_mission'
  | 'council_vote'
  | 'recruit_crew'
  | 'promote_members'
  | 'forge_partnership'
  | 'black_market_barter';

export type CustomBackgroundId =
  | 'dockside_muscle'
  | 'numbers_runner'
  | 'customs_clerk'
  | 'war_veteran'
  | 'smuggler_courier'
  | 'disgraced_fixer';

export type CustomNationalityId =
  | 'italian_sicilian'
  | 'neapolitan'
  | 'mexican_fronterizo'
  | 'colombian'
  | 'japanese'
  | 'irish_american'
  | 'local_street';

export type CustomCriminalReasonId =
  | 'family_debt'
  | 'blood_vengeance'
  | 'ambition_respect'
  | 'framed_outcast'
  | 'hard_times_survival';

export interface SoloCharacterOption {
  mode: 'roster_pick' | 'custom';
  sourceCharacterId?: string;
  customName?: string;
  customAlias?: string;
  background?: CustomBackgroundId;
  nationality?: CustomNationalityId;
  criminalReason?: CustomCriminalReasonId;
  startingOrbitFactionId?: string;
}

export interface ActiveWrit {
  id: string;
  capabilityId: CapabilityId;
  actionLabel: string;
  issuerCharacterId: string;
  issuerName: string;
  issuerRoleLabel: string;
  feeClean: number;
  cutPct: number;
  expiresInDays: number;
  reason: string;
}

export interface OffBookDeed {
  id: string;
  actionLabel: string;
  capabilityId: CapabilityId;
  territoryId: string;
  targetName: string;
  stealthRating: number;
  witnessRisk: number;
  dayCreated: number;
  exposed: boolean;
  rattedBy?: string;
}

export interface HierarchySanction {
  id: string;
  severity: 'Warning' | 'Sitdown Fine' | 'Rank Demotion' | 'Marked for Death';
  title: string;
  detail: string;
  fineClean: number;
  issuerName: string;
  dayIssued: number;
  resolved: boolean;
}

export type PersonalRelationKind =
  | 'Spouse'
  | 'Parent'
  | 'Sibling'
  | 'Child'
  | 'Childhood Friend'
  | 'Lover'
  | 'Legitimate Patron'
  | 'Civilian Rival';

export type PersonalActionType =
  | 'send_allowance'
  | 'visit_confide'
  | 'ask_alibi'
  | 'private_medical'
  | 'distance_protect'
  | 'cut_off';

export interface PersonalContact {
  id: string;
  name: string;
  age: number;
  relation: PersonalRelationKind;
  profession: string;
  opinion: number;
  closeness: number;
  health: 'Well' | 'Ailing' | 'Hospitalized' | 'Deceased';
  knowsCriminalLife: boolean;
  financialNeedClean: number;
  compromisedBySyndicate: boolean;
  statusNote: string;
  canGrantAlibi: boolean;
  canLeakToLaw: boolean;
  lastContactDay: number;
}

export interface PersonalLifeRecord {
  id: string;
  dateLabel: string;
  kind: 'milestone' | 'crisis' | 'opportunity' | 'death' | 'betrayal' | 'favor';
  title: string;
  detail: string;
  contactName?: string;
  impactSummary: string;
}

export interface CampaignState {
  id: string;
  eraId: EraId;
  eraTitle: string;
  originMode: OriginMode;
  year: number;
  month: number; // 1..12
  day: number; // 1..30
  turnCount: number;
  bossActionsRemaining: number;
  maxBossActionsPerDay: number;
  playerFactionId: string;
  factions: SyndicateFaction[];
  characters: CharacterEntity[];
  territories: TerritoryNode[];
  routes: SupplyRoute[];
  societies: SecretSociety[];
  plots: ActivePlot[];
  councilMotions: CouncilMotion[];
  heistContracts: HeistContract[];
  commodityPrices: Record<CommodityType, number>;
  globalHeat: number;
  notoriety: number;
  economicStability: number;
  underworldInfluence: number;
  launderingCapacity: number;
  dynasty: DynastyState;
  career?: PlayerCareerState;
  activeWrits?: ActiveWrit[];
  offBookDeeds?: OffBookDeed[];
  hierarchySanctions?: HierarchySanction[];
  personalContacts?: PersonalContact[];
  personalHistory?: PersonalLifeRecord[];
  recruitPool: RecruitmentCandidate[];
  socialFeed: SocialFeedEntry[];
  localGroups?: LocalCrewNpc[];
  assignments: CharacterAssignment[];
  assignmentReports: AssignmentReport[];
  scheduledConfrontations: ScheduledConfrontation[];
  activeEncounter: ActiveStreetEncounter | null;
  activeDialogue: ActiveDialogue | null;
  pendingSuccession: PendingSuccession | null;
  activeEvent: DilemmaEvent | null;
  courtCases?: CourtCase[];
  blackMarketVault?: Record<string, number>;
  gazetteArchive?: CrimeGazetteIssue[];
  aiDynamicSeed?: number;
  worldFlags: string[];
  chronicle: ChronicleEntry[];
  gameOverReason: string | null;
  lastSavedAt: number;
}

export interface SaveSlotSummary {
  id: string;
  eraId: EraId;
  factionName: string;
  bossName: string;
  dateLabel: string;
  cleanCash: number;
  territoriesOwned: number;
  lastSavedAt: number;
}
