import type {
  CharacterRole,
  MadeStatus,
  RankTier,
  SyndicateArchetype,
} from '../types/game';

export interface HistoricalRankStep {
  tier: RankTier;
  title: string;
  shortLabel: string;
  requiresMade: boolean;
  summary: string;
}

export interface ArchetypeHierarchyProfile {
  archetype: SyndicateArchetype;
  traditionName: string;
  crewTerm: string;
  crewPlural: string;
  familyTerm: string;
  councilName: string;
  ritualTitle: string;
  ritualDescription: string;
  councilQuorumPct: number;
  signatureRuleTitle: string;
  signatureRuleSummary: string;
  ranks: HistoricalRankStep[];
  roleLabels: Record<CharacterRole, string>;
  defaultCrewNames: string[];
}

export const HISTORICAL_HIERARCHIES: Record<
  SyndicateArchetype,
  ArchetypeHierarchyProfile
> = {
  mafia: {
    archetype: 'mafia',
    traditionName: 'Cosa Nostra',
    crewTerm: 'Regime',
    crewPlural: 'Decine & Regimes',
    familyTerm: 'Borgata / Famiglia',
    councilName: 'The Family Commission',
    ritualTitle: 'Candle, Pricked Finger & Burnt Saint Card',
    ritualDescription:
      'Books open only by Commission vote; the candidate swears Omertà over a burning holy card.',
    councilQuorumPct: 60,
    signatureRuleTitle: 'Omertà & Commission Books',
    signatureRuleSummary:
      'Requires 60% Commission majority to become Made; Consigliere lowers laundering fees and blood oaths suppress informant leaks.',
    ranks: [
      {
        tier: 0,
        title: 'Outsider',
        shortLabel: 'Outsider',
        requiresMade: false,
        summary: 'Unranked street earner with no crew seat or Commission protection.',
      },
      {
        tier: 1,
        title: 'Associate',
        shortLabel: 'Associate',
        requiresMade: false,
        summary: 'Works under a Regime boss on probation; earns envelopes without a button.',
      },
      {
        tier: 2,
        title: 'Soldato',
        shortLabel: 'Soldato',
        requiresMade: true,
        summary: 'Made button man sworn into the Famiglia with Commission recognition.',
      },
      {
        tier: 3,
        title: 'Sgarrista',
        shortLabel: 'Sgarrista',
        requiresMade: true,
        summary: 'Veteran enforcer entrusted with collections, muscle, and witness discipline.',
      },
      {
        tier: 4,
        title: 'Caporegime',
        shortLabel: 'Caporegime',
        requiresMade: true,
        summary: 'Commands a Regime crew, recruits earners, and administers district rackets.',
      },
      {
        tier: 5,
        title: 'Sottocapo / Consigliere',
        shortLabel: 'Sottocapo',
        requiresMade: true,
        summary: 'High cabinet seat advising the Don and commanding street captains.',
      },
      {
        tier: 6,
        title: 'Capofamiglia (Don)',
        shortLabel: 'Don',
        requiresMade: true,
        summary: 'Recognized head of a Borgata with treaty, marriage, and Commission authority.',
      },
    ],
    roleLabels: {
      Boss: 'Capofamiglia (Don)',
      Underboss: 'Sottocapo',
      Consigliere: 'Consigliere',
      Capo: 'Caporegime',
      Enforcer: 'Sgarrista',
      Soldier: 'Soldato',
      Associate: 'Associate',
      'Corrupt Official': 'Municipal Fixer',
    },
    defaultCrewNames: [
      'South Pier Regime',
      'Mulberry Decina',
      'Harbor Trucking Regime',
      'West End Books Crew',
    ],
  },
  camorra: {
    archetype: 'camorra',
    traditionName: 'Neapolitan Camorra',
    crewTerm: 'Paranza',
    crewPlural: 'Paranze',
    familyTerm: 'Clan / Sistema',
    councilName: 'Assemblea del Sistema',
    ritualTitle: 'Tirata di Sangue (Blade & Oath of the Alley)',
    ritualDescription:
      'Horizontal clan elders test nerve in a ritual duel and seal the Paranza pact in blood.',
    councilQuorumPct: 50,
    signatureRuleTitle: 'Horizontal Paranza Autonomy',
    signatureRuleSummary:
      '50% Sistema assembly quorum, faster independent Paranza formation, and +18% shakedown/street fight tribute.',
    ranks: [
      {
        tier: 0,
        title: 'Guaglione',
        shortLabel: 'Guaglione',
        requiresMade: false,
        summary: 'Unranked street runner surviving on corner hustles and lookout tips.',
      },
      {
        tier: 1,
        title: 'Picciotto',
        shortLabel: 'Picciotto',
        requiresMade: false,
        summary: 'Probationary Paranza footman running contraband and protection slips.',
      },
      {
        tier: 2,
        title: 'Camorrista',
        shortLabel: 'Camorrista',
        requiresMade: true,
        summary: 'Sworn clan member sharing Sistema contraband lanes and protection.',
      },
      {
        tier: 3,
        title: 'Sgarrista di Paranza',
        shortLabel: 'Sgarrista',
        requiresMade: true,
        summary: 'Hardened alley enforcer leading street ambushes and dock raids.',
      },
      {
        tier: 4,
        title: 'Capozona',
        shortLabel: 'Capozona',
        requiresMade: true,
        summary: 'Commands an autonomous Paranza controlling a neighborhood quarter.',
      },
      {
        tier: 5,
        title: 'Caposocietà',
        shortLabel: 'Caposocietà',
        requiresMade: true,
        summary: 'Senior clan strategist coordinating rival Paranze and treasury splits.',
      },
      {
        tier: 6,
        title: 'Capintesta',
        shortLabel: 'Capintesta',
        requiresMade: true,
        summary: 'Supreme clan boss directing the entire Sistema and port cartels.',
      },
    ],
    roleLabels: {
      Boss: 'Capintesta',
      Underboss: 'Caposocietà',
      Consigliere: 'Contabile del Clan',
      Capo: 'Capozona',
      Enforcer: 'Sgarrista di Paranza',
      Soldier: 'Camorrista',
      Associate: 'Picciotto',
      'Corrupt Official': 'Port & Customs Patron',
    },
    defaultCrewNames: [
      'Forcella Paranza',
      'Sanità Alley Crew',
      'Molo Grande Paranza',
      'Quartieri Spagnoli Ring',
    ],
  },
  cartel: {
    archetype: 'cartel',
    traditionName: 'Federación & Cartel',
    crewTerm: 'Célula / Plaza',
    crewPlural: 'Plazas & Células',
    familyTerm: 'Cártel / Federación',
    councilName: 'Mesa Directiva',
    ritualTitle: 'Juramento de Plaza & Pacto de Plata',
    ritualDescription:
      'Plaza bosses ratify the candidate at the Mesa Directiva, sealing armed escort and border access.',
    councilQuorumPct: 55,
    signatureRuleTitle: 'Plaza Franchise & Corridor Split',
    signatureRuleSummary:
      '55% Mesa quorum; Jefe de Plaza rank cuts smuggling corridor interception risk and boosts wholesale contraband margins.',
    ranks: [
      {
        tier: 0,
        title: 'Mandadero',
        shortLabel: 'Mandadero',
        requiresMade: false,
        summary: 'Unranked street courier running odd jobs outside any cartel cell.',
      },
      {
        tier: 1,
        title: 'Halcón',
        shortLabel: 'Halcón',
        requiresMade: false,
        summary: 'Lookout and spotter attached to a border cell on trial pay.',
      },
      {
        tier: 2,
        title: 'Estaca / Sicario',
        shortLabel: 'Estaca',
        requiresMade: true,
        summary: 'Sworn armed operative cleared by the Mesa Directiva for convoy duty.',
      },
      {
        tier: 3,
        title: 'Comandante de Célula',
        shortLabel: 'Comandante',
        requiresMade: true,
        summary: 'Tactical squad leader executing ransom, protection, and border strikes.',
      },
      {
        tier: 4,
        title: 'Jefe de Plaza',
        shortLabel: 'Jefe de Plaza',
        requiresMade: true,
        summary: 'Commands a full Plaza crew, taxing smuggling transit and district rackets.',
      },
      {
        tier: 5,
        title: 'Subjefe / Operador',
        shortLabel: 'Subjefe',
        requiresMade: true,
        summary: 'Senior logistics and military deputy managing federation routes.',
      },
      {
        tier: 6,
        title: 'El Patrón',
        shortLabel: 'El Patrón',
        requiresMade: true,
        summary: 'Supreme cartel patron commanding multiple Plazas, officials, and fleets.',
      },
    ],
    roleLabels: {
      Boss: 'El Patrón',
      Underboss: 'Subjefe',
      Consigliere: 'Operador Financiero',
      Capo: 'Jefe de Plaza',
      Enforcer: 'Comandante de Célula',
      Soldier: 'Estaca / Sicario',
      Associate: 'Halcón',
      'Corrupt Official': 'Comprado Comandante',
    },
    defaultCrewNames: [
      'Plaza del Norte',
      'Célula Frontera',
      'Corredor Pacífico',
      'Sierra Escort Plaza',
    ],
  },
  yakuza: {
    archetype: 'yakuza',
    traditionName: 'Gokudō / Bōryokudan',
    crewTerm: 'Gumi',
    crewPlural: 'Gumi & Ikka Branches',
    familyTerm: 'Sōhonbu / Ikka',
    councilName: 'Sōhonbu Conclave',
    ritualTitle: 'Sakazuki Sake-Cup Brotherhood',
    ritualDescription:
      'Elder Oyabun and Shateigashira exchange ceremonial sake cups to bind lifelong Oyabun–Kobun kinship.',
    councilQuorumPct: 65,
    signatureRuleTitle: 'Sakazuki Kinship & Yubitsume',
    signatureRuleSummary:
      'Strict 65% Conclave seniority vote; corporate fronts yield +15% clean cash and Yubitsume atonement mends council disputes.',
    ranks: [
      {
        tier: 0,
        title: 'Kenkyūsei',
        shortLabel: 'Kenkyūsei',
        requiresMade: false,
        summary: 'Unranked street apprentice with no Oyabun–Kobun bond or clan crest.',
      },
      {
        tier: 1,
        title: 'Chinpirā / Jun-Kōsei’in',
        shortLabel: 'Jun-Kōsei’in',
        requiresMade: false,
        summary: 'Probationary youth attached to a Gumi branch before receiving a cup.',
      },
      {
        tier: 2,
        title: 'Shatei (Wakashū)',
        shortLabel: 'Shatei',
        requiresMade: true,
        summary: 'Sworn younger brother inducted through the Sakazuki cup ceremony.',
      },
      {
        tier: 3,
        title: 'Kyōdai',
        shortLabel: 'Kyōdai',
        requiresMade: true,
        summary: 'Senior sworn brother entrusted with enforcement and corporate fronts.',
      },
      {
        tier: 4,
        title: 'Shateigashira',
        shortLabel: 'Shateigashira',
        requiresMade: true,
        summary: 'Commands a branch Gumi, managing retainers, districts, and tribute.',
      },
      {
        tier: 5,
        title: 'Wakagashira / Saikō-Komon',
        shortLabel: 'Wakagashira',
        requiresMade: true,
        summary: 'First lieutenant or senior counselor running daily Sōhonbu affairs.',
      },
      {
        tier: 6,
        title: 'Oyabun (Kumichō)',
        shortLabel: 'Oyabun',
        requiresMade: true,
        summary: 'Patriarch of an Ikka/Sōhonbu holding authority over branch Gumi.',
      },
    ],
    roleLabels: {
      Boss: 'Oyabun (Kumichō)',
      Underboss: 'Wakagashira',
      Consigliere: 'Saikō-Komon',
      Capo: 'Shateigashira',
      Enforcer: 'Kyōdai',
      Soldier: 'Shatei',
      Associate: 'Jun-Kōsei’in',
      'Corrupt Official': 'Ministry Liaison',
    },
    defaultCrewNames: [
      'Minato-Gumi Branch',
      'Ginza Kōgyō Gumi',
      'Kōbe Harbor Ikka',
      'Shinjuku Enterprise Gumi',
    ],
  },
};

export function getArchetypeHierarchy(
  archetype: SyndicateArchetype,
): ArchetypeHierarchyProfile {
  return HISTORICAL_HIERARCHIES[archetype] ?? HISTORICAL_HIERARCHIES.mafia;
}

export function getCareerRankStep(
  archetype: SyndicateArchetype,
  rankTier: RankTier,
): HistoricalRankStep {
  const profile = getArchetypeHierarchy(archetype);
  return (
    profile.ranks.find((r) => r.tier === rankTier) ??
    profile.ranks[0]
  );
}

export function getCareerRankLabel(
  archetype: SyndicateArchetype,
  rankTier: RankTier,
): string {
  return getCareerRankStep(archetype, rankTier).title;
}

export function getHistoricalRoleLabel(
  archetype: SyndicateArchetype,
  role: CharacterRole,
  rankTier?: RankTier,
): string {
  if (typeof rankTier === 'number' && rankTier === 0) {
    return getCareerRankLabel(archetype, 0);
  }
  const profile = getArchetypeHierarchy(archetype);
  return profile.roleLabels[role] ?? role;
}

export function getGroupingNames(archetype: SyndicateArchetype) {
  const p = getArchetypeHierarchy(archetype);
  return {
    traditionName: p.traditionName,
    crewTerm: p.crewTerm,
    crewPlural: p.crewPlural,
    familyTerm: p.familyTerm,
    councilName: p.councilName,
    ritualTitle: p.ritualTitle,
    ritualDescription: p.ritualDescription,
    councilQuorumPct: p.councilQuorumPct,
    signatureRuleTitle: p.signatureRuleTitle,
    signatureRuleSummary: p.signatureRuleSummary,
  };
}

export function mapRoleToRankTier(
  role: CharacterRole,
  madeStatus: MadeStatus,
): RankTier {
  if (role === 'Boss') return madeStatus === 'Unmade' ? 1 : 6;
  if (role === 'Underboss' || role === 'Consigliere') return 5;
  if (role === 'Capo') return 4;
  if (role === 'Enforcer') return 3;
  if (role === 'Soldier') return madeStatus === 'Unmade' ? 1 : 2;
  return 1;
}

export function rankTierToCharacterRole(rankTier: RankTier): CharacterRole {
  if (rankTier >= 6) return 'Boss';
  if (rankTier === 5) return 'Underboss';
  if (rankTier === 4) return 'Capo';
  if (rankTier === 3) return 'Enforcer';
  if (rankTier === 2) return 'Soldier';
  return 'Associate';
}
