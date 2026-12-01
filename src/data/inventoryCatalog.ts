import type {
  CharacterRole,
  CharacterStats,
  EraId,
  InventoryCategory,
  InventoryItem,
  SyndicateArchetype,
} from '../types/game';

export interface ArmoryCatalogEntry {
  catalogId: string;
  name: string;
  category: InventoryCategory;
  combatPower: number;
  concealment: number;
  statBonuses: Partial<CharacterStats>;
  costClean: number;
  description: string;
}

export const ARMORY_CATALOG: ArmoryCatalogEntry[] = [
  {
    catalogId: 'wpn_snub_38',
    name: 'Snub-Nose .38 Special',
    category: 'Weapon',
    combatPower: 4,
    concealment: 4,
    statBonuses: {ruthlessness: 1, paranoia: 1},
    costClean: 900,
    description: 'Easily concealed coat-pocket revolver favored for close-range hits and quiet intimidation.',
  },
  {
    catalogId: 'wpn_stiletto',
    name: 'Sicilian Switchblade Stiletto',
    category: 'Weapon',
    combatPower: 3,
    concealment: 5,
    statBonuses: {cunning: 1, ruthlessness: 1},
    costClean: 650,
    description: 'Silent alley blade for back-room brawls and personal vendettas without drawing gunfire.',
  },
  {
    catalogId: 'wpn_brass_knuckles',
    name: 'Weighted Brass Knuckles',
    category: 'Weapon',
    combatPower: 2,
    concealment: 5,
    statBonuses: {ruthlessness: 1},
    costClean: 450,
    description: 'Street brawler staple for union shakedowns and non-lethal persuasion.',
  },
  {
    catalogId: 'wpn_thompson',
    name: 'Thompson M1928 Submachine Gun',
    category: 'Weapon',
    combatPower: 9,
    concealment: -3,
    statBonuses: {ruthlessness: 3},
    costClean: 2400,
    description: 'Drum-fed Tommy gun built for convoy ambushes and overwhelming street shootouts.',
  },
  {
    catalogId: 'wpn_lupara',
    name: 'Sawed-Off Lupara Shotgun',
    category: 'Weapon',
    combatPower: 7,
    concealment: 1,
    statBonuses: {ruthlessness: 2, paranoia: 1},
    costClean: 1650,
    description: 'Traditional Calabrian & Sicilian double-barrel ambush piece.',
  },
  {
    catalogId: 'wpn_wakizashi',
    name: 'Kansai Tanto Side-Blade',
    category: 'Weapon',
    combatPower: 5,
    concealment: 4,
    statBonuses: {ruthlessness: 2, diplomacy: 1},
    costClean: 1500,
    description: 'Ceremonial and practical close-quarters blade carried by senior Yakuza Oyabun.',
  },
  {
    catalogId: 'wpn_silenced_beretta',
    name: 'Suppressed Beretta 92FS',
    category: 'Weapon',
    combatPower: 7,
    concealment: 5,
    statBonuses: {cunning: 2, ruthlessness: 2},
    costClean: 2900,
    description: 'Baffled semi-automatic sidearm built for discreet eliminations and wiretap raids.',
  },
  {
    catalogId: 'wpn_micro_uzi',
    name: 'Micro-Uzi Submachine Gun',
    category: 'Weapon',
    combatPower: 10,
    concealment: -2,
    statBonuses: {ruthlessness: 3, cunning: 1},
    costClean: 3200,
    description: 'High-rate-of-fire cartel hit-squad weapon for armored car shootouts.',
  },
  {
    catalogId: 'prot_lined_coat',
    name: 'Reinforced Wool Overcoat',
    category: 'Protection',
    combatPower: 2,
    concealment: 3,
    statBonuses: {paranoia: 1},
    costClean: 1100,
    description: 'Heavy tailored trench coat lined with leather plates against knife and pistol ambushes.',
  },
  {
    catalogId: 'prot_kevlar_vest',
    name: 'Tailored Kevlar Vest',
    category: 'Protection',
    combatPower: 5,
    concealment: 2,
    statBonuses: {ruthlessness: 1, paranoia: 2},
    costClean: 2600,
    description: 'Concealable ballistic weave worn beneath double-breasted suits during turf wars.',
  },
  {
    catalogId: 'prot_armored_sedan',
    name: 'Armored Black Sedan',
    category: 'Protection',
    combatPower: 6,
    concealment: 0,
    statBonuses: {diplomacy: 1, paranoia: 3},
    costClean: 3800,
    description: 'Bulletproof-glass executive cruiser shielding the Boss from drive-by hits and bombings.',
  },
  {
    catalogId: 'tool_blasting_kit',
    name: 'Dynamite & Blasting Caps',
    category: 'Tool',
    combatPower: 6,
    concealment: -2,
    statBonuses: {ruthlessness: 2, cunning: 1},
    costClean: 2100,
    description: 'Industrial demolition charges for bombing rival warehouses and armored vaults.',
  },
  {
    catalogId: 'tool_lockpick_kit',
    name: 'Master Lockpick & Stethoscope',
    category: 'Tool',
    combatPower: 0,
    concealment: 5,
    statBonuses: {cunning: 3, logistics: 1},
    costClean: 1700,
    description: 'Precision tumbler picks and dial amplifiers that accelerate stealth safe-cracking.',
  },
  {
    catalogId: 'tool_wiretap_rig',
    name: 'Encrypted Pager & Bug Kit',
    category: 'Tool',
    combatPower: 1,
    concealment: 4,
    statBonuses: {cunning: 2, paranoia: 2, logistics: 1},
    costClean: 2300,
    description: 'Counter-surveillance scanner and tap kit for kidnapping recon and blackmail hooks.',
  },
  {
    catalogId: 'doc_bribe_ledger',
    name: 'Coded Precinct & Bench Ledger',
    category: 'Document',
    combatPower: 0,
    concealment: 4,
    statBonuses: {diplomacy: 3, logistics: 2},
    costClean: 2200,
    description: 'Cross-referenced payoff dossier unlocking cheaper and cleaner municipal bribes.',
  },
  {
    catalogId: 'doc_diplomatic_pass',
    name: 'Forged Diplomatic Passports',
    category: 'Document',
    combatPower: 0,
    concealment: 5,
    statBonuses: {diplomacy: 2, logistics: 2, cunning: 1},
    costClean: 2500,
    description: 'Clean border credentials easing kidnapping exfiltration and customs smuggling runs.',
  },
];

let itemCounter = 1;

export function createInventoryItemFromCatalog(
  catalogId: string,
  equipped = true,
  uniqueSuffix?: string,
): InventoryItem {
  const entry =
    ARMORY_CATALOG.find((e) => e.catalogId === catalogId) ?? ARMORY_CATALOG[0];
  itemCounter += 1;
  return {
    id: `inv_${entry.catalogId}_${uniqueSuffix ?? `${Date.now()}_${itemCounter}`}`,
    catalogId: entry.catalogId,
    name: entry.name,
    category: entry.category,
    combatPower: entry.combatPower,
    concealment: entry.concealment,
    statBonuses: {...entry.statBonuses},
    costClean: entry.costClean,
    description: entry.description,
    equipped,
  };
}

export function getDefaultInventoryForCharacter(params: {
  id: string;
  role: CharacterRole;
  eraId: EraId;
  archetype?: SyndicateArchetype;
}): InventoryItem[] {
  const {id, role, eraId, archetype} = params;
  const items: InventoryItem[] = [];

  if (role === 'Boss') {
    const wpn =
      archetype === 'yakuza'
        ? 'wpn_wakizashi'
        : eraId === '1920s'
          ? 'wpn_snub_38'
          : eraId === '1990s'
            ? 'wpn_silenced_beretta'
            : 'wpn_lupara';
    const prot = eraId === '1920s' ? 'prot_lined_coat' : 'prot_kevlar_vest';
    items.push(createInventoryItemFromCatalog(wpn, true, `${id}_w`));
    items.push(createInventoryItemFromCatalog(prot, true, `${id}_p`));
    items.push(createInventoryItemFromCatalog('doc_bribe_ledger', true, `${id}_d`));
  } else if (role === 'Underboss' || role === 'Enforcer') {
    const wpn =
      eraId === '1920s'
        ? 'wpn_thompson'
        : eraId === '1990s'
          ? 'wpn_micro_uzi'
          : 'wpn_lupara';
    items.push(createInventoryItemFromCatalog(wpn, true, `${id}_w`));
    items.push(createInventoryItemFromCatalog('wpn_brass_knuckles', false, `${id}_b`));
  } else if (role === 'Consigliere' || role === 'Corrupt Official') {
    items.push(createInventoryItemFromCatalog('doc_bribe_ledger', true, `${id}_d`));
    if (role === 'Consigliere') {
      items.push(createInventoryItemFromCatalog('wpn_snub_38', true, `${id}_w`));
    }
  } else {
    // Capo
    const wpn =
      archetype === 'yakuza'
        ? 'wpn_wakizashi'
        : eraId === '1920s'
          ? 'wpn_stiletto'
          : 'wpn_snub_38';
    items.push(createInventoryItemFromCatalog(wpn, true, `${id}_w`));
    items.push(createInventoryItemFromCatalog('tool_lockpick_kit', true, `${id}_t`));
  }

  return items;
}
