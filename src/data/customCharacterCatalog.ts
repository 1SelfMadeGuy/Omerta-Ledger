import type {
  CharacterEntity,
  CharacterStats,
  CustomBackgroundId,
  CustomCriminalReasonId,
  CustomNationalityId,
  EraId,
  LocalCrewNpc,
  SyndicateArchetype,
  SyndicateFaction,
} from '../types/game';

export interface CustomBackgroundDef {
  id: CustomBackgroundId;
  label: string;
  shortDesc: string;
  statDeltas: Partial<CharacterStats>;
  grantTraits: string[];
  cashDeltaClean: number;
  cashDeltaDirty: number;
  heatDelta: number;
  roleOpinionDeltas: Partial<Record<CharacterEntity['role'], number>>;
  npcSpecialtyDeltas: Partial<Record<LocalCrewNpc['specialty'], number>>;
  defaultAlias: string;
}

export interface CustomNationalityDef {
  id: CustomNationalityId;
  label: string;
  shortDesc: string;
  sampleFirstNames: string[];
  sampleLastNames: string[];
  statDeltas: Partial<CharacterStats>;
  grantTrait?: string;
  archetypeOpinionDeltas: Partial<Record<SyndicateArchetype, number>>;
  archetypeFactionRelDeltas: Partial<Record<SyndicateArchetype, number>>;
  npcAllDelta: number;
}

export interface CustomCriminalReasonDef {
  id: CustomCriminalReasonId;
  label: string;
  shortDesc: string;
  ambitionLabel: string;
  statDeltas: Partial<CharacterStats>;
  grantTraits: string[];
  cashDeltaClean: number;
  heatDelta: number;
  notorietyDelta: number;
  factionRelAllDelta: number;
  npcSpecialtyDeltas: Partial<Record<LocalCrewNpc['specialty'], number>>;
}

export const CUSTOM_BACKGROUNDS: CustomBackgroundDef[] = [
  {
    id: 'dockside_muscle',
    label: 'Dockside Stevedore & Bouncer',
    shortDesc: 'Hard-knuckled pier labor who broke strikes and guarded unlisted crates.',
    statDeltas: {ruthlessness: 3, paranoia: 1, diplomacy: -1},
    grantTraits: ['Street-Hardened'],
    cashDeltaClean: -100,
    cashDeltaDirty: 250,
    heatDelta: 2,
    roleOpinionDeltas: {Enforcer: 6, Capo: 4, 'Corrupt Official': -4},
    npcSpecialtyDeltas: {Muscle: 10, Smuggling: 4},
    defaultAlias: 'Iron Hook',
  },
  {
    id: 'numbers_runner',
    label: 'Corner Numbers Runner',
    shortDesc: 'Memorized betting slips, street odds, and neighborhood storefronts before dawn.',
    statDeltas: {cunning: 2, logistics: 3, ruthlessness: -1},
    grantTraits: ['Streetwise'],
    cashDeltaClean: 250,
    cashDeltaDirty: 150,
    heatDelta: 0,
    roleOpinionDeltas: {Consigliere: 6, Capo: 4, Associate: 5},
    npcSpecialtyDeltas: {'Street Intel': 8, 'Legal Cover': 4},
    defaultAlias: 'Penny Ledger',
  },
  {
    id: 'customs_clerk',
    label: 'Harbor Customs Clerk',
    shortDesc: 'Former manifest typist who learned which stamps vanish for cash.',
    statDeltas: {logistics: 3, diplomacy: 2, ruthlessness: -1},
    grantTraits: ['Ledger Savant'],
    cashDeltaClean: 350,
    cashDeltaDirty: 0,
    heatDelta: -1,
    roleOpinionDeltas: {'Corrupt Official': 10, Consigliere: 6, Enforcer: -4},
    npcSpecialtyDeltas: {'Legal Cover': 10, Smuggling: 6},
    defaultAlias: 'Stamp Clerk',
  },
  {
    id: 'war_veteran',
    label: 'Discharged Combat Veteran',
    shortDesc: 'Returned from the front with steady trigger discipline and no civilian future.',
    statDeltas: {ruthlessness: 2, paranoia: 2, cunning: 1, diplomacy: -1},
    grantTraits: ['Cold Executioner'],
    cashDeltaClean: 0,
    cashDeltaDirty: 150,
    heatDelta: 2,
    roleOpinionDeltas: {Enforcer: 8, Soldier: 6, 'Corrupt Official': -2},
    npcSpecialtyDeltas: {Muscle: 8},
    defaultAlias: 'Sarge',
  },
  {
    id: 'smuggler_courier',
    label: 'Night-Road Contraband Courier',
    shortDesc: 'Drove dark-road sedans and fast skiffs past border checkpoints alone.',
    statDeltas: {cunning: 2, logistics: 2, paranoia: 1},
    grantTraits: ['Quiet Operator'],
    cashDeltaClean: 100,
    cashDeltaDirty: 300,
    heatDelta: 1,
    roleOpinionDeltas: {Capo: 5, Underboss: 4},
    npcSpecialtyDeltas: {Smuggling: 12, 'Street Intel': 4},
    defaultAlias: 'Night Wheel',
  },
  {
    id: 'disgraced_fixer',
    label: 'Disbarred Ward Fixer',
    shortDesc: 'Cut out of city hall backrooms after a precinct scandal, carrying old favors.',
    statDeltas: {diplomacy: 3, cunning: 2, ruthlessness: -1},
    grantTraits: ['Connected Insider'],
    cashDeltaClean: 200,
    cashDeltaDirty: 50,
    heatDelta: 1,
    roleOpinionDeltas: {'Corrupt Official': 8, Consigliere: 6, Boss: 3, Enforcer: -4},
    npcSpecialtyDeltas: {'Legal Cover': 10, 'Street Intel': 6},
    defaultAlias: 'Silk Vest',
  },
];

export const CUSTOM_NATIONALITIES: CustomNationalityDef[] = [
  {
    id: 'italian_sicilian',
    label: 'Sicilian / Southern Italian',
    shortDesc: 'Raised in Old-World village codes; Cosa Nostra elders recognize the heritage.',
    sampleFirstNames: ['Salvatore', 'Vincenzo', 'Gennaro', 'Lorenzo'],
    sampleLastNames: ['Bellomo', 'Caruso', 'Rinaldi', 'Marino'],
    statDeltas: {cunning: 1, diplomacy: 1},
    grantTrait: 'Code of Silence',
    archetypeOpinionDeltas: {mafia: 8, camorra: 2, cartel: -2, yakuza: -4},
    archetypeFactionRelDeltas: {mafia: 5, camorra: 1, cartel: -2, yakuza: -3},
    npcAllDelta: 2,
  },
  {
    id: 'neapolitan',
    label: 'Neapolitan / Campanian',
    shortDesc: 'Forged in dense alleyways and port smuggling rings; respected by Camorra clans.',
    sampleFirstNames: ['Ciro', 'Pasquale', 'Michele', 'Antonello'],
    sampleLastNames: ['Esposito', 'Di Maio', 'Amato', 'Ferraro'],
    statDeltas: {ruthlessness: 1, cunning: 1},
    grantTrait: 'Streetwise',
    archetypeOpinionDeltas: {camorra: 8, mafia: 2, cartel: 0, yakuza: -3},
    archetypeFactionRelDeltas: {camorra: 5, mafia: 1, cartel: 0, yakuza: -2},
    npcAllDelta: 2,
  },
  {
    id: 'mexican_fronterizo',
    label: 'Mexican Fronterizo',
    shortDesc: 'Borderlands native fluent in desert crossings, bribes, and plaza politics.',
    sampleFirstNames: ['Mateo', 'Rodrigo', 'Héctor', 'César'],
    sampleLastNames: ['Reyes', 'Mendoza', 'Cárdenas', 'Salazar'],
    statDeltas: {logistics: 1, paranoia: 1},
    grantTrait: 'Quiet Operator',
    archetypeOpinionDeltas: {cartel: 8, camorra: 1, mafia: -2, yakuza: -2},
    archetypeFactionRelDeltas: {cartel: 5, camorra: 0, mafia: -2, yakuza: -2},
    npcAllDelta: 2,
  },
  {
    id: 'colombian',
    label: 'Colombian (Antioqueño)',
    shortDesc: 'Mountain-valley trader steeped in highland airstrips and cartel solidarity.',
    sampleFirstNames: ['Andrés', 'Sebastián', 'Javier', 'Diego'],
    sampleLastNames: ['Quintero', 'Restrepo', 'Velásquez', 'Orozco'],
    statDeltas: {logistics: 1, diplomacy: 1},
    grantTrait: 'Calculating Architect',
    archetypeOpinionDeltas: {cartel: 9, mafia: 0, camorra: 0, yakuza: -3},
    archetypeFactionRelDeltas: {cartel: 5, mafia: 0, camorra: 0, yakuza: -2},
    npcAllDelta: 1,
  },
  {
    id: 'japanese',
    label: 'Japanese (Kansai / Port Ward)',
    shortDesc: 'Steeped in giri-ninjō duty and strict seniority respected by Yakuza branches.',
    sampleFirstNames: ['Kenji', 'Makoto', 'Takashi', 'Daichi'],
    sampleLastNames: ['Saito', 'Kobayashi', 'Ishida', 'Morita'],
    statDeltas: {diplomacy: 1, paranoia: 1},
    grantTrait: 'Ice in the Veins',
    archetypeOpinionDeltas: {yakuza: 9, mafia: -2, camorra: -3, cartel: -3},
    archetypeFactionRelDeltas: {yakuza: 6, mafia: -2, camorra: -2, cartel: -2},
    npcAllDelta: 1,
  },
  {
    id: 'irish_american',
    label: 'Irish-American / Dockside',
    shortDesc: 'No foreign blood ties to any syndicate—trusted by precinct beat cops & street gangs.',
    sampleFirstNames: ['Danny', 'Mickey', 'Brendan', 'Tommy'],
    sampleLastNames: ['Callahan', 'Doyle', 'Sullivan', 'Gallagher'],
    statDeltas: {ruthlessness: 1, diplomacy: 1},
    grantTrait: 'Silver-Tongued',
    archetypeOpinionDeltas: {mafia: 2, camorra: 2, cartel: 1, yakuza: -1},
    archetypeFactionRelDeltas: {mafia: 1, camorra: 1, cartel: 0, yakuza: -1},
    npcAllDelta: 6,
  },
  {
    id: 'local_street',
    label: 'Rootless City Street Kid',
    shortDesc: 'Belongs to no clan or homeland faction—known everywhere on the pavement.',
    sampleFirstNames: ['Frankie', 'Leo', 'Sammy', 'Ray'],
    sampleLastNames: ['Vega', 'Morelli', 'Kowalski', 'Mercer'],
    statDeltas: {cunning: 1, paranoia: 1},
    grantTrait: 'Scarred Survivor',
    archetypeOpinionDeltas: {mafia: 1, camorra: 2, cartel: 2, yakuza: 0},
    archetypeFactionRelDeltas: {mafia: 0, camorra: 1, cartel: 1, yakuza: 0},
    npcAllDelta: 8,
  },
];

export const CUSTOM_CRIMINAL_REASONS: CustomCriminalReasonDef[] = [
  {
    id: 'family_debt',
    label: 'Crushing Family Debt',
    shortDesc: 'Started paying off a loan shark’s compound interest on your kin’s shop.',
    ambitionLabel: 'Clear the Family Ledger',
    statDeltas: {logistics: 2, diplomacy: 1, paranoia: -1},
    grantTraits: ['Code of Silence'],
    cashDeltaClean: -250,
    heatDelta: 0,
    notorietyDelta: 0,
    factionRelAllDelta: 2,
    npcSpecialtyDeltas: {'Legal Cover': 6, 'Street Intel': 4},
  },
  {
    id: 'blood_vengeance',
    label: 'Unsettled Blood Debt',
    shortDesc: 'A crooked captain took everything you loved; survival means climbing high enough to strike back.',
    ambitionLabel: 'Earn Rank to Exact Vengeance',
    statDeltas: {ruthlessness: 2, paranoia: 2, diplomacy: -1},
    grantTraits: ['Hotheaded'],
    cashDeltaClean: 0,
    heatDelta: 2,
    notorietyDelta: 3,
    factionRelAllDelta: -2,
    npcSpecialtyDeltas: {Muscle: 6},
  },
  {
    id: 'ambition_respect',
    label: 'Hunger for Respect & Silk Suits',
    shortDesc: 'Refused a lifetime of factory shifts—you want your name whispered at corner tables.',
    ambitionLabel: 'Claim a Syndicate Chair',
    statDeltas: {diplomacy: 2, cunning: 1},
    grantTraits: ['Silver-Tongued'],
    cashDeltaClean: 100,
    heatDelta: 1,
    notorietyDelta: 2,
    factionRelAllDelta: 2,
    npcSpecialtyDeltas: {Smuggling: 4, 'Street Intel': 4},
  },
  {
    id: 'framed_outcast',
    label: 'Framed & Burned by Precinct',
    shortDesc: 'Pinned with a false collar by corrupt cops—legitimate doors slammed shut forever.',
    ambitionLabel: 'Outlast the Corrupt Brass',
    statDeltas: {cunning: 2, paranoia: 2, diplomacy: -1},
    grantTraits: ['Marked by Precinct'],
    cashDeltaClean: -100,
    heatDelta: 4,
    notorietyDelta: 4,
    factionRelAllDelta: 0,
    npcSpecialtyDeltas: {'Street Intel': 10, Smuggling: 4},
  },
  {
    id: 'hard_times_survival',
    label: 'Hard Times & Empty Pockets',
    shortDesc: 'No ideology, no vendetta—just cold winters, rent notices, and quick contraband runs.',
    ambitionLabel: 'Survive and Earn a Cut',
    statDeltas: {logistics: 1, cunning: 1, ruthlessness: 1},
    grantTraits: ['Scarred Survivor'],
    cashDeltaClean: 150,
    heatDelta: 0,
    notorietyDelta: 0,
    factionRelAllDelta: 1,
    npcSpecialtyDeltas: {Muscle: 4, Smuggling: 4, 'Street Intel': 4},
  },
];

export interface ResolvedCustomProfile {
  suggestedName: string;
  suggestedAlias: string;
  backgroundDef: CustomBackgroundDef;
  nationalityDef: CustomNationalityDef;
  reasonDef: CustomCriminalReasonDef;
  stats: CharacterStats;
  traits: string[];
  ambition: string;
  startingCleanCash: number;
  startingDirtyCash: number;
  startingHeat: number;
  startingNotoriety: number;
  bio: string;
  archetypeOpinionDeltas: Partial<Record<SyndicateArchetype, number>>;
  archetypeFactionRelDeltas: Partial<Record<SyndicateArchetype, number>>;
  roleOpinionDeltas: Partial<Record<CharacterEntity['role'], number>>;
  factionRelAllDelta: number;
  npcAllDelta: number;
  npcSpecialtyDeltas: Partial<Record<LocalCrewNpc['specialty'], number>>;
  previewFactionImpacts: {
    factionId: string;
    factionName: string;
    archetype: SyndicateArchetype;
    relationDelta: number;
    officerOpinionDelta: number;
  }[];
  previewNpcImpacts: {
    npcId: string;
    npcName: string;
    specialty: LocalCrewNpc['specialty'];
    opinionDelta: number;
  }[];
}

function clampStat(n: number): number {
  return Math.max(7, Math.min(14, Math.round(n)));
}

export function resolveCustomCharacterProfile(
  params: {
    background?: CustomBackgroundId;
    nationality?: CustomNationalityId;
    criminalReason?: CustomCriminalReasonId;
  },
  eraId: EraId,
  factions: Pick<SyndicateFaction, 'id' | 'shortName' | 'archetype'>[],
  localGroups: LocalCrewNpc[],
): ResolvedCustomProfile {
  const bg =
    CUSTOM_BACKGROUNDS.find((b) => b.id === params.background) ??
    CUSTOM_BACKGROUNDS[1];
  const nat =
    CUSTOM_NATIONALITIES.find((n) => n.id === params.nationality) ??
    CUSTOM_NATIONALITIES[0];
  const reason =
    CUSTOM_CRIMINAL_REASONS.find((r) => r.id === params.criminalReason) ??
    CUSTOM_CRIMINAL_REASONS[4];

  const base: CharacterStats = {
    cunning: 9,
    ruthlessness: 9,
    diplomacy: 9,
    logistics: 9,
    paranoia: 9,
  };

  for (const src of [bg.statDeltas, nat.statDeltas, reason.statDeltas]) {
    if (src.cunning) base.cunning += src.cunning;
    if (src.ruthlessness) base.ruthlessness += src.ruthlessness;
    if (src.diplomacy) base.diplomacy += src.diplomacy;
    if (src.logistics) base.logistics += src.logistics;
    if (src.paranoia) base.paranoia += src.paranoia;
  }

  const stats: CharacterStats = {
    cunning: clampStat(base.cunning),
    ruthlessness: clampStat(base.ruthlessness),
    diplomacy: clampStat(base.diplomacy),
    logistics: clampStat(base.logistics),
    paranoia: clampStat(base.paranoia),
  };

  const traitSet = new Set<string>([
    ...bg.grantTraits,
    ...(nat.grantTrait ? [nat.grantTrait] : []),
    ...reason.grantTraits,
  ]);
  const traits = Array.from(traitSet).slice(0, 3);

  const npcSpecialtyDeltas: Partial<Record<LocalCrewNpc['specialty'], number>> = {
    Muscle: (bg.npcSpecialtyDeltas.Muscle ?? 0) + (reason.npcSpecialtyDeltas.Muscle ?? 0),
    Smuggling:
      (bg.npcSpecialtyDeltas.Smuggling ?? 0) + (reason.npcSpecialtyDeltas.Smuggling ?? 0),
    'Legal Cover':
      (bg.npcSpecialtyDeltas['Legal Cover'] ?? 0) +
      (reason.npcSpecialtyDeltas['Legal Cover'] ?? 0),
    'Street Intel':
      (bg.npcSpecialtyDeltas['Street Intel'] ?? 0) +
      (reason.npcSpecialtyDeltas['Street Intel'] ?? 0),
  };

  const startingCleanCash = Math.max(
    750,
    1200 + bg.cashDeltaClean + reason.cashDeltaClean,
  );
  const startingDirtyCash = Math.max(250, 600 + bg.cashDeltaDirty);
  const startingHeat = Math.max(3, 6 + bg.heatDelta + reason.heatDelta);
  const startingNotoriety = Math.max(3, 5 + reason.notorietyDelta);

  const eraSeed = eraId === '1920s' ? 0 : eraId === '1970s' ? 1 : 2;
  const suggestedName = `${
    nat.sampleFirstNames[eraSeed % nat.sampleFirstNames.length]
  } ${nat.sampleLastNames[(eraSeed + bg.label.length) % nat.sampleLastNames.length]}`;

  const previewFactionImpacts = factions.map((f) => {
    const relDelta =
      (nat.archetypeFactionRelDeltas[f.archetype] ?? 0) + reason.factionRelAllDelta;
    const opDelta = nat.archetypeOpinionDeltas[f.archetype] ?? 0;
    return {
      factionId: f.id,
      factionName: f.shortName,
      archetype: f.archetype,
      relationDelta: relDelta,
      officerOpinionDelta: opDelta,
    };
  });

  const previewNpcImpacts = localGroups.slice(0, 5).map((lg) => ({
    npcId: lg.id,
    npcName: lg.name,
    specialty: lg.specialty,
    opinionDelta: nat.npcAllDelta + (npcSpecialtyDeltas[lg.specialty] ?? 0),
  }));

  return {
    suggestedName,
    suggestedAlias: bg.defaultAlias,
    backgroundDef: bg,
    nationalityDef: nat,
    reasonDef: reason,
    stats,
    traits,
    ambition: reason.ambitionLabel,
    startingCleanCash,
    startingDirtyCash,
    startingHeat,
    startingNotoriety,
    bio: `${nat.label} ${bg.label.toLowerCase()} pulled into the ${eraId} underworld by ${reason.label.toLowerCase()}. Unaffiliated with any syndicate and carrying zero crew.`,
    archetypeOpinionDeltas: nat.archetypeOpinionDeltas,
    archetypeFactionRelDeltas: nat.archetypeFactionRelDeltas,
    roleOpinionDeltas: bg.roleOpinionDeltas,
    factionRelAllDelta: reason.factionRelAllDelta,
    npcAllDelta: nat.npcAllDelta,
    npcSpecialtyDeltas,
    previewFactionImpacts,
    previewNpcImpacts,
  };
}
