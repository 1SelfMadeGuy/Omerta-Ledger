import type {CharacterStats} from '../types/game';

export interface TraitDefinition {
  name: string;
  polarity: 'positive' | 'mixed' | 'flaw';
  statBonuses: Partial<CharacterStats>;
  bluffBonus: number;
  evadeBonus: number;
  combatBonus: number;
  bribeDiscountPct: number;
  escalationPenalty: number;
  summary: string;
}

export const TRAIT_CATALOG: Record<string, TraitDefinition> = {
  'Street-Hardened': {
    name: 'Street-Hardened',
    polarity: 'positive',
    statBonuses: {ruthlessness: 2, paranoia: 1},
    bluffBonus: 0,
    evadeBonus: 6,
    combatBonus: 12,
    bribeDiscountPct: 0,
    escalationPenalty: -5,
    summary: '+2 Ruthless, +1 Paranoia · +12% Brawl & Ambush checks',
  },
  'Ice in the Veins': {
    name: 'Ice in the Veins',
    polarity: 'positive',
    statBonuses: {cunning: 2, paranoia: 1},
    bluffBonus: 10,
    evadeBonus: 10,
    combatBonus: 4,
    bribeDiscountPct: 0,
    escalationPenalty: -10,
    summary: '+2 Cunning, +1 Paranoia · +10% Bluff/Evade under pressure',
  },
  'Scarred Survivor': {
    name: 'Scarred Survivor',
    polarity: 'positive',
    statBonuses: {ruthlessness: 1, paranoia: 2},
    bluffBonus: 0,
    evadeBonus: 5,
    combatBonus: 8,
    bribeDiscountPct: 0,
    escalationPenalty: -4,
    summary: '+1 Ruthless, +2 Paranoia · +8% Survival in gunfights',
  },
  'Connected Insider': {
    name: 'Connected Insider',
    polarity: 'positive',
    statBonuses: {diplomacy: 2, logistics: 1},
    bluffBonus: 10,
    evadeBonus: 4,
    combatBonus: 0,
    bribeDiscountPct: 25,
    escalationPenalty: -6,
    summary: '+2 Diplomacy, +1 Logistics · -25% Street Bribe cost',
  },
  'Silver-Tongued': {
    name: 'Silver-Tongued',
    polarity: 'positive',
    statBonuses: {diplomacy: 2},
    bluffBonus: 14,
    evadeBonus: 0,
    combatBonus: 0,
    bribeDiscountPct: 10,
    escalationPenalty: -4,
    summary: '+2 Diplomacy · +14% Smooth-Talk & Bluff checks',
  },
  'Silver-Tongued Fixer': {
    name: 'Silver-Tongued Fixer',
    polarity: 'positive',
    statBonuses: {diplomacy: 2, cunning: 1},
    bluffBonus: 15,
    evadeBonus: 0,
    combatBonus: 0,
    bribeDiscountPct: 15,
    escalationPenalty: -6,
    summary: '+2 Diplomacy, +1 Cunning · +15% Bluff & -15% Bribe cost',
  },
  'Calculating Architect': {
    name: 'Calculating Architect',
    polarity: 'positive',
    statBonuses: {cunning: 2, logistics: 1},
    bluffBonus: 8,
    evadeBonus: 10,
    combatBonus: 0,
    bribeDiscountPct: 0,
    escalationPenalty: -6,
    summary: '+2 Cunning, +1 Logistics · +10% Covert & Evasion checks',
  },
  'Ledger Savant': {
    name: 'Ledger Savant',
    polarity: 'positive',
    statBonuses: {logistics: 2, cunning: 1},
    bluffBonus: 8,
    evadeBonus: 4,
    combatBonus: 0,
    bribeDiscountPct: 15,
    escalationPenalty: 0,
    summary: '+2 Logistics, +1 Cunning · Unlocks audit bluffing',
  },
  'Code of Silence': {
    name: 'Code of Silence',
    polarity: 'positive',
    statBonuses: {paranoia: 1, diplomacy: 1},
    bluffBonus: 6,
    evadeBonus: 8,
    combatBonus: 0,
    bribeDiscountPct: 0,
    escalationPenalty: -5,
    summary: '+1 Paranoia, +1 Diplomacy · Resists police questioning',
  },
  'Ruthless Enforcer': {
    name: 'Ruthless Enforcer',
    polarity: 'positive',
    statBonuses: {ruthlessness: 2},
    bluffBonus: -4,
    evadeBonus: 0,
    combatBonus: 14,
    bribeDiscountPct: 0,
    escalationPenalty: 6,
    summary: '+2 Ruthless · +14% Strike & Intimidation checks',
  },
  'Cold Executioner': {
    name: 'Cold Executioner',
    polarity: 'positive',
    statBonuses: {ruthlessness: 2, cunning: 1},
    bluffBonus: 0,
    evadeBonus: 6,
    combatBonus: 14,
    bribeDiscountPct: 0,
    escalationPenalty: 4,
    summary: '+2 Ruthless, +1 Cunning · +14% Lethal Ambush checks',
  },
  Streetwise: {
    name: 'Streetwise',
    polarity: 'positive',
    statBonuses: {cunning: 1, logistics: 1},
    bluffBonus: 8,
    evadeBonus: 12,
    combatBonus: 4,
    bribeDiscountPct: 10,
    escalationPenalty: -5,
    summary: '+1 Cunning, +1 Logistics · +12% Alley Evasion checks',
  },
  'Quiet Operator': {
    name: 'Quiet Operator',
    polarity: 'positive',
    statBonuses: {cunning: 2},
    bluffBonus: 6,
    evadeBonus: 14,
    combatBonus: 0,
    bribeDiscountPct: 0,
    escalationPenalty: -8,
    summary: '+2 Cunning · +14% Slip-Away stealth checks',
  },
  'Politically Connected': {
    name: 'Politically Connected',
    polarity: 'positive',
    statBonuses: {diplomacy: 2},
    bluffBonus: 10,
    evadeBonus: 0,
    combatBonus: 0,
    bribeDiscountPct: 20,
    escalationPenalty: -5,
    summary: '+2 Diplomacy · -20% Bribe costs & +10% Patrol Bluff',
  },
  'Trigger-Happy': {
    name: 'Trigger-Happy',
    polarity: 'mixed',
    statBonuses: {ruthlessness: 2, paranoia: -1},
    bluffBonus: -8,
    evadeBonus: -4,
    combatBonus: 12,
    bribeDiscountPct: 0,
    escalationPenalty: 12,
    summary: '+2 Ruthless, -1 Paranoia · +12% Shootout, higher escalation',
  },
  Suspicious: {
    name: 'Suspicious',
    polarity: 'mixed',
    statBonuses: {paranoia: 2, diplomacy: -1},
    bluffBonus: -4,
    evadeBonus: 8,
    combatBonus: 4,
    bribeDiscountPct: 0,
    escalationPenalty: 4,
    summary: '+2 Paranoia, -1 Diplomacy · Spots informant traps early',
  },
  'Rattled Nerves': {
    name: 'Rattled Nerves',
    polarity: 'flaw',
    statBonuses: {cunning: -2, diplomacy: -1},
    bluffBonus: -12,
    evadeBonus: -8,
    combatBonus: -6,
    bribeDiscountPct: 0,
    escalationPenalty: 12,
    summary: '-2 Cunning, -1 Diplomacy · -12% Bluff & Escalates easily',
  },
  'Marked by Precinct': {
    name: 'Marked by Precinct',
    polarity: 'flaw',
    statBonuses: {diplomacy: -1, paranoia: 1},
    bluffBonus: -10,
    evadeBonus: -6,
    combatBonus: 0,
    bribeDiscountPct: -20,
    escalationPenalty: 10,
    summary: '-1 Diplomacy · Patrols recognize face (+20% bribe price)',
  },
  'Hotheaded': {
    name: 'Hotheaded',
    polarity: 'flaw',
    statBonuses: {ruthlessness: 1, diplomacy: -2, paranoia: -1},
    bluffBonus: -10,
    evadeBonus: -5,
    combatBonus: 6,
    bribeDiscountPct: 0,
    escalationPenalty: 14,
    summary: '+1 Ruthless, -2 Diplomacy · Words escalate into fights',
  },
};

export interface AggregatedTraitEffects {
  statBonuses: CharacterStats;
  bluffBonus: number;
  evadeBonus: number;
  combatBonus: number;
  bribeDiscountPct: number;
  escalationPenalty: number;
  knownDefs: TraitDefinition[];
}

export function getCharacterTraitEffects(traits: string[]): AggregatedTraitEffects {
  const statBonuses: CharacterStats = {
    cunning: 0,
    ruthlessness: 0,
    diplomacy: 0,
    logistics: 0,
    paranoia: 0,
  };
  let bluffBonus = 0;
  let evadeBonus = 0;
  let combatBonus = 0;
  let bribeDiscountPct = 0;
  let escalationPenalty = 0;
  const knownDefs: TraitDefinition[] = [];

  for (const tName of traits ?? []) {
    const def = TRAIT_CATALOG[tName];
    if (!def) continue;
    knownDefs.push(def);
    statBonuses.cunning += def.statBonuses.cunning ?? 0;
    statBonuses.ruthlessness += def.statBonuses.ruthlessness ?? 0;
    statBonuses.diplomacy += def.statBonuses.diplomacy ?? 0;
    statBonuses.logistics += def.statBonuses.logistics ?? 0;
    statBonuses.paranoia += def.statBonuses.paranoia ?? 0;
    bluffBonus += def.bluffBonus;
    evadeBonus += def.evadeBonus;
    combatBonus += def.combatBonus;
    bribeDiscountPct += def.bribeDiscountPct;
    escalationPenalty += def.escalationPenalty;
  }

  return {
    statBonuses,
    bluffBonus,
    evadeBonus,
    combatBonus,
    bribeDiscountPct: Math.max(-35, Math.min(45, bribeDiscountPct)),
    escalationPenalty,
    knownDefs,
  };
}

export function grantTraitToList(traits: string[], traitName: string): {
  nextTraits: string[];
  added: boolean;
} {
  if (traits.includes(traitName)) return {nextTraits: traits, added: false};
  return {nextTraits: [...traits, traitName].slice(0, 6), added: true};
}

export function removeTraitFromList(traits: string[], traitName: string): {
  nextTraits: string[];
  removed: boolean;
} {
  if (!traits.includes(traitName)) return {nextTraits: traits, removed: false};
  return {
    nextTraits: traits.filter((t) => t !== traitName),
    removed: true,
  };
}
