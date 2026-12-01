import type {
  DynastyPerkId,
  EraId,
  RankTier,
  RecruitmentCandidate,
  SyndicateArchetype,
} from '../types/game';

export interface EmpireTierDef {
  tier: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  minRankTier: RankTier;
  minTurf: number;
  minMadeMembers: number;
  minRenown: number;
  maxRoster: number;
  demesneBonus: number;
  dailyOpsBonus: number;
  incomeBonusPct: number;
}

export const EMPIRE_TIERS: EmpireTierDef[] = [
  {
    tier: 1,
    title: 'Corner Crew',
    subtitle: 'Unmade street hustlers earning a foothold block by block',
    minRankTier: 0,
    minTurf: 0,
    minMadeMembers: 0,
    minRenown: 0,
    maxRoster: 4,
    demesneBonus: 0,
    dailyOpsBonus: 0,
    incomeBonusPct: 0,
  },
  {
    tier: 2,
    title: 'Made Ring',
    subtitle: 'Sworn earners holding multiple neighborhood rackets',
    minRankTier: 4,
    minTurf: 1,
    minMadeMembers: 1,
    minRenown: 45,
    maxRoster: 6,
    demesneBonus: 1,
    dailyOpsBonus: 0,
    incomeBonusPct: 6,
  },
  {
    tier: 3,
    title: 'Crime Family',
    subtitle: 'Recognized syndicate with Captains, fronts, and bribed benches',
    minRankTier: 6,
    minTurf: 3,
    minMadeMembers: 3,
    minRenown: 120,
    maxRoster: 8,
    demesneBonus: 1,
    dailyOpsBonus: 0,
    incomeBonusPct: 12,
  },
  {
    tier: 4,
    title: 'Regional Commission',
    subtitle: 'Multi-city syndicate commanding port corridors and rival truces',
    minRankTier: 6,
    minTurf: 5,
    minMadeMembers: 5,
    minRenown: 230,
    maxRoster: 11,
    demesneBonus: 2,
    dailyOpsBonus: 1,
    incomeBonusPct: 20,
  },
  {
    tier: 5,
    title: 'Transnational Empire',
    subtitle: 'Untouchable shadow dynasty spanning continents and treasuries',
    minRankTier: 6,
    minTurf: 7,
    minMadeMembers: 6,
    minRenown: 380,
    maxRoster: 14,
    demesneBonus: 3,
    dailyOpsBonus: 1,
    incomeBonusPct: 30,
  },
];

export interface DynastyPerkDef {
  id: DynastyPerkId;
  branch: 'Omertà & Bloodline' | 'Shadow Finance' | 'Iron Fist & Rule';
  name: string;
  costRenown: number;
  minRankTier: RankTier;
  requiresMade: boolean;
  minRespect: number;
  requirementLabel: string;
  effectSummary: string;
}

export const DYNASTY_PERKS: DynastyPerkDef[] = [
  {
    id: 'iron_omerta',
    branch: 'Omertà & Bloodline',
    name: 'Iron Code of Silence',
    costRenown: 40,
    minRankTier: 2,
    requiresMade: true,
    minRespect: 25,
    requirementLabel: 'Made Standing (Rank 2+) · 25 Respect',
    effectSummary: '+12 Opinion across all crew members and sharply cuts informant betrayals.',
  },
  {
    id: 'made_brotherhood',
    branch: 'Omertà & Bloodline',
    name: 'Candle & Blade Ceremony',
    costRenown: 75,
    minRankTier: 4,
    requiresMade: true,
    minRespect: 40,
    requirementLabel: 'Crew Leader (Rank 4+) · 40 Respect',
    effectSummary: 'Making Associates grants +2 Combat/Cunning and halves induction fees.',
  },
  {
    id: 'anointed_lineage',
    branch: 'Omertà & Bloodline',
    name: 'Anointed Succession',
    costRenown: 110,
    minRankTier: 6,
    requiresMade: true,
    minRespect: 55,
    requirementLabel: 'Family Boss (Rank 6) · 55 Respect',
    effectSummary: 'Heirs and Sworn Partners inherit with zero Dread loss and +15 starting Opinion.',
  },
  {
    id: 'shell_holdings',
    branch: 'Shadow Finance',
    name: 'Offshore Shell Holdings',
    costRenown: 45,
    minRankTier: 2,
    requiresMade: true,
    minRespect: 25,
    requirementLabel: 'Made Standing (Rank 2+) · 25 Respect',
    effectSummary: '+22% monthly and daily cash laundering capacity across all fronts.',
  },
  {
    id: 'bribed_precincts',
    branch: 'Shadow Finance',
    name: 'Precinct Retainers',
    costRenown: 80,
    minRankTier: 4,
    requiresMade: true,
    minRespect: 40,
    requirementLabel: 'Crew Leader (Rank 4+) · 40 Respect',
    effectSummary: 'Reduces Notoriety and Heat gained from street operations by 30%.',
  },
  {
    id: 'grand_demesne',
    branch: 'Shadow Finance',
    name: 'Syndicate Bureaucracy',
    costRenown: 120,
    minRankTier: 6,
    requiresMade: true,
    minRespect: 55,
    requirementLabel: 'Family Boss (Rank 6) · 55 Respect',
    effectSummary: '+2 Direct Demesne Limit so you can manage more turf without penalty.',
  },
  {
    id: 'street_legend',
    branch: 'Iron Fist & Rule',
    name: 'Street Legend',
    costRenown: 50,
    minRankTier: 1,
    requiresMade: false,
    minRespect: 20,
    requirementLabel: 'Crew Associate (Rank 1+) · 20 Respect',
    effectSummary: '+12% Street Operation odds and +2 effective Protagonist Combat Power.',
  },
  {
    id: 'bulletproof_escort',
    branch: 'Iron Fist & Rule',
    name: 'Armored Escort Detail',
    costRenown: 85,
    minRankTier: 4,
    requiresMade: true,
    minRespect: 40,
    requirementLabel: 'Crew Leader (Rank 4+) · 40 Respect',
    effectSummary: 'Cuts fatal ambush risk in half and reduces recovery injuries by 40%.',
  },
  {
    id: 'commission_hegemon',
    branch: 'Iron Fist & Rule',
    name: 'Commission Hegemon',
    costRenown: 130,
    minRankTier: 6,
    requiresMade: true,
    minRespect: 60,
    requirementLabel: 'Family Boss (Rank 6) · 60 Respect',
    effectSummary: '+1 Daily Boss Op and +15% diplomatic tribute & extortion leverage.',
  },
];

const CANDIDATE_NAMES: Record<
  SyndicateArchetype,
  {first: string[]; last: string[]; aliases: string[]}
> = {
  mafia: {
    first: ['Sal', 'Johnny', 'Matteo', 'Nicky', 'Domenico', 'Rocco', 'Gino', 'Paulie'],
    last: ['Barone', 'Bellomo', 'Cascio', 'Ferrara', 'Lombardi', 'Rinaldi', 'Moretti', 'Conti'],
    aliases: ['Two-Step', 'Knuckles', 'The Tailor', 'Velvet', 'Big Nose', 'Quiet Pete', 'Black Hat'],
  },
  camorra: {
    first: ['Ciro', 'Pasquale', 'Antonio', 'Michele', 'Vincenzo', 'Raffaele', 'Luigi', 'Marco'],
    last: ['Di Maio', 'Ferraro', 'Amato', 'Marino', 'Simeone', 'Russo', 'Giuliano', 'Manna'],
    aliases: ['O’ Lione', 'Sparrow', 'Malaspina', 'Cobra', 'Il Ragioniere', 'Mezzanotte'],
  },
  cartel: {
    first: ['Diego', 'Javier', 'Rodrigo', 'Fernando', 'Luis', 'Héctor', 'César', 'Mauricio'],
    last: ['Mendoza', 'Cárdenas', 'Velásquez', 'Salazar', 'Quintero', 'Navarro', 'Orozco', 'Pardo'],
    aliases: ['El Halcón', 'La Sombra', 'El Ingeniero', 'Cuchillo', 'El Flaco', 'Centauro'],
  },
  yakuza: {
    first: ['Takashi', 'Hiroshi', 'Makoto', 'Daichi', 'Ryo', 'Shigeru', 'Tatsuya', 'Nobu'],
    last: ['Nakamura', 'Kobayashi', 'Ishida', 'Morita', 'Hayashi', 'Aoki', 'Tanaka', 'Fujita'],
    aliases: ['Kurogane', 'Razor', 'Ghost Pier', 'Red Ink', 'Tatsu', 'Quiet Blade'],
  },
};

const TRAIT_POOL = [
  'Streetwise',
  'Loyal Earner',
  'Trigger-Happy',
  'Ledger Savant',
  'Ambitious',
  'Suspicious',
  'Silver-Tongued',
  'Cold Executioner',
  'Smuggler Captain',
];

const AMBITION_POOL = [
  'Earn a Made Button',
  'Run a District Racket',
  'Stack Clean Capital',
  'Serve the Bloodline',
  'Claim Top Chair',
];

export function getEmpireTierDef(tier: number): EmpireTierDef {
  return EMPIRE_TIERS.find((t) => t.tier === tier) ?? EMPIRE_TIERS[0];
}

export function generateRecruitPool(
  eraId: EraId,
  archetype: SyndicateArchetype,
  seed: number,
  count = 3,
): RecruitmentCandidate[] {
  const pool = CANDIDATE_NAMES[archetype] ?? CANDIDATE_NAMES.mafia;
  const roles: RecruitmentCandidate['role'][] = [
    'Associate',
    'Soldier',
    'Enforcer',
    'Corrupt Official',
  ];
  const results: RecruitmentCandidate[] = [];

  for (let i = 0; i < count; i++) {
    const idx = Math.abs(seed * 7 + i * 13 + eraId.length * 5);
    const role = roles[(idx + i) % roles.length];
    const first = pool.first[idx % pool.first.length];
    const last = pool.last[(idx * 3 + 2) % pool.last.length];
    const alias = pool.aliases[(idx + i * 2) % pool.aliases.length];
    const isOfficial = role === 'Corrupt Official';
    const name = isOfficial
      ? `${role === 'Corrupt Official' ? 'Inspector ' : ''}${first} ${last}`
      : `${first} ${last}`;
    const base = role === 'Associate' ? 9 : role === 'Soldier' ? 11 : 12;
    const t1 = TRAIT_POOL[(idx + i) % TRAIT_POOL.length];
    const t2 = TRAIT_POOL[(idx + i + 4) % TRAIT_POOL.length];
    const traits = t1 === t2 ? [t1] : [t1, t2];

    results.push({
      id: `cand_${Date.now()}_${seed}_${i}`,
      name,
      alias,
      role,
      age: 22 + ((idx + i * 5) % 24),
      traits,
      ambition: AMBITION_POOL[(idx + i) % AMBITION_POOL.length],
      stats: {
        cunning: base + ((idx + 1) % 5),
        ruthlessness: isOfficial ? 6 + (idx % 4) : base + ((idx + 2) % 6),
        diplomacy: isOfficial ? 13 + (idx % 4) : 8 + ((idx + 3) % 6),
        logistics: base + ((idx + 4) % 5),
        paranoia: 8 + ((idx + i) % 7),
      },
      hireCostClean:
        role === 'Associate'
          ? 1200
          : role === 'Soldier'
            ? 1800
            : role === 'Enforcer'
              ? 2400
              : 2800,
      bio:
        role === 'Corrupt Official'
          ? `Municipal insider looking for a steady ${eraId} envelope in exchange for tip-offs and buried files.`
          : role === 'Associate'
            ? `Hungry corner earner running numbers and looking for a shot at proving loyalty to get Made.`
            : `Seasoned ${eraId} street operator tested in dockyard extortion and convoy protection.`,
    });
  }
  return results;
}
