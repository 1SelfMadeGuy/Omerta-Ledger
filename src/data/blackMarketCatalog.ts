import type {
  BlackMarketLot,
  CampaignState,
  InventoryItem,
  SyndicateFaction,
} from '../types/game';

export const BLACK_MARKET_CATALOG: BlackMarketLot[] = [
  // Rare Illicit Goods (era-grounded contraband lots)
  {
    id: 'bm_canadian_rye',
    name: 'Bonded 18-Year Canadian Rye Crates',
    kind: 'rare_good',
    eraIds: ['1920s'],
    linkedCommodity: 'Bootleg Spirits',
    baseValue: 1850,
    rarityLabel: 'Scarce',
    heatImpact: 2,
    notorietyImpact: 1,
    description:
      'Uncut bonded whiskey stamped for Montreal diplomatic houses, prized by speakeasy syndicates.',
  },
  {
    id: 'bm_customs_plates',
    name: 'Treasury Bond Engraving Plates',
    kind: 'rare_good',
    eraIds: ['1920s', '1970s'],
    linkedCommodity: 'Offshore Assets',
    baseValue: 3400,
    rarityLabel: 'Embargoed',
    heatImpact: 4,
    notorietyImpact: 3,
    description:
      'Intaglio steel printing dies stolen from port vaults for counterfeit municipal bonds.',
  },
  {
    id: 'bm_turkish_morphine',
    name: 'Marseille Refined Base Bricks',
    kind: 'rare_good',
    eraIds: ['1970s'],
    linkedCommodity: 'Heroin & Opium',
    baseValue: 3100,
    rarityLabel: 'Controlled',
    heatImpact: 4,
    notorietyImpact: 3,
    description:
      'High-grade laboratory alkaloid bricks routed off Mediterranean freighters before street cutting.',
  },
  {
    id: 'bm_andean_kilogram',
    name: 'Colombian Stamp Export Lot',
    kind: 'rare_good',
    eraIds: ['1970s', '1990s'],
    linkedCommodity: 'Cocaine',
    baseValue: 3600,
    rarityLabel: 'Controlled',
    heatImpact: 4,
    notorietyImpact: 3,
    description:
      'Unadulterated wholesale bricks wrapped in oilskin ready for coastal fast-boat transfer.',
  },
  {
    id: 'bm_antwerp_stones',
    name: 'Uncut Antwerp Diamond Parcel',
    kind: 'rare_good',
    eraIds: ['1920s', '1970s', '1990s'],
    linkedCommodity: 'Offshore Assets',
    baseValue: 2950,
    rarityLabel: 'Scarce',
    heatImpact: 1,
    notorietyImpact: 1,
    description:
      'Portable, untraceable hard-asset stones favored for cross-border cartel settlements.',
  },
  {
    id: 'bm_surplus_ordnance',
    name: 'Military Armory Surplus Crate',
    kind: 'rare_good',
    eraIds: ['1920s', '1970s', '1990s'],
    linkedCommodity: 'Illicit Firearms',
    baseValue: 2450,
    rarityLabel: 'Controlled',
    heatImpact: 3,
    notorietyImpact: 3,
    description:
      'Grease-packed automatic rifles and explosive detonators scrubbed of serial stamps.',
  },
  {
    id: 'bm_bearer_crypto',
    name: 'Zurich Numbered Bearer Certs',
    kind: 'rare_good',
    eraIds: ['1990s'],
    linkedCommodity: 'Offshore Assets',
    baseValue: 4100,
    rarityLabel: 'Embargoed',
    heatImpact: 2,
    notorietyImpact: 2,
    description:
      'Anonymous offshore settlement certificates bypassing wiretap currency controls.',
  },

  // Specialty Black-Market Items (deliver InventoryItem straight to a syndicate operative)
  {
    id: 'bm_gear_gold_pistol',
    name: 'Engraved Nickel .38 Presentation Piece',
    kind: 'specialty_gear',
    eraIds: ['1920s', '1970s', '1990s'],
    linkedCommodity: 'Illicit Firearms',
    baseValue: 2200,
    rarityLabel: 'Scarce',
    heatImpact: 1,
    notorietyImpact: 2,
    description:
      'Balanced compact sidearm favored in high-stakes parleys (+6 Combat, +5 Concealment, +2 Ruthlessness, +1 Diplomacy).',
    gearSpec: {
      catalogId: 'bm_gear_gold_pistol',
      category: 'Weapon',
      combatPower: 6,
      concealment: 5,
      statBonuses: {ruthlessness: 2, diplomacy: 1},
    },
  },
  {
    id: 'bm_gear_diplomatic_seal',
    name: 'Stolen Consular Courier Seal',
    kind: 'specialty_gear',
    eraIds: ['1920s', '1970s', '1990s'],
    linkedCommodity: 'Offshore Assets',
    baseValue: 2900,
    rarityLabel: 'Embargoed',
    heatImpact: 2,
    notorietyImpact: 1,
    description:
      'Diplomatic bag credentials bypassing port inspection (+3 Diplomacy, +3 Logistics, +1 Cunning).',
    gearSpec: {
      catalogId: 'bm_gear_diplomatic_seal',
      category: 'Document',
      combatPower: 0,
      concealment: 6,
      statBonuses: {diplomacy: 3, logistics: 3, cunning: 1},
    },
  },
  {
    id: 'bm_gear_armored_case',
    name: 'Ballistic Executive Attaché & Plate',
    kind: 'specialty_gear',
    eraIds: ['1970s', '1990s'],
    linkedCommodity: 'Illicit Firearms',
    baseValue: 3250,
    rarityLabel: 'Controlled',
    heatImpact: 1,
    notorietyImpact: 1,
    description:
      'Custom Kevlar shield case built for sit-downs and ambushes (+6 Combat, +3 Paranoia, +2 Cunning).',
    gearSpec: {
      catalogId: 'bm_gear_armored_case',
      category: 'Protection',
      combatPower: 6,
      concealment: 3,
      statBonuses: {paranoia: 3, cunning: 2},
    },
  },
  {
    id: 'bm_gear_cipher_ledger',
    name: 'Federal Grand Jury Witness Roster',
    kind: 'specialty_gear',
    eraIds: ['1920s', '1970s', '1990s'],
    linkedCommodity: 'Offshore Assets',
    baseValue: 3750,
    rarityLabel: 'Embargoed',
    heatImpact: 3,
    notorietyImpact: 2,
    description:
      'Leaked federal informant directory (+4 Cunning, +2 Diplomacy, +2 Paranoia).',
    gearSpec: {
      catalogId: 'bm_gear_cipher_ledger',
      category: 'Document',
      combatPower: 0,
      concealment: 5,
      statBonuses: {cunning: 4, diplomacy: 2, paranoia: 2},
    },
  },
  {
    id: 'bm_gear_heavy_thompson',
    name: 'Custom Cut-Down Sweeper SMG',
    kind: 'specialty_gear',
    eraIds: ['1920s', '1970s', '1990s'],
    linkedCommodity: 'Illicit Firearms',
    baseValue: 3350,
    rarityLabel: 'Controlled',
    heatImpact: 3,
    notorietyImpact: 3,
    description:
      'High-capacity ambush automatic scrubbed by syndicate armorers (+11 Combat, +3 Ruthlessness, +1 Cunning).',
    gearSpec: {
      catalogId: 'bm_gear_heavy_thompson',
      category: 'Weapon',
      combatPower: 11,
      concealment: -1,
      statBonuses: {ruthlessness: 3, cunning: 1},
    },
  },
];

export interface MarketQuote {
  lot: BlackMarketLot;
  volatilityPct: number;
  volatilityLabel: string;
  diplomaticAdjPct: number;
  effectiveUnitCost: number;
  buyoutCleanEquivalent: number;
  sellValue: number;
  stockAvailable: number;
  embargoed: boolean;
}

export function getSyndicateBlackMarketQuotes(
  state: CampaignState,
  targetFaction: SyndicateFaction,
): MarketQuote[] {
  const baselineByCommodity: Record<string, number> = {
    'Bootleg Spirits': 850,
    'Heroin & Opium': 2300,
    Cocaine: 2650,
    'Illicit Firearms': 1600,
    'Offshore Assets': 1450,
  };

  const embargoed = targetFaction.treatyStatus === 'Vendetta';
  // Diplomatic exchange rate modifier: Blood Pact & Trade Pact give big discounts; hostile relations add markup
  let dipAdj = 0;
  if (targetFaction.treatyStatus === 'Blood Pact') dipAdj -= 18;
  else if (targetFaction.treatyStatus === 'Truce') dipAdj -= 6;
  if (targetFaction.tradePact) dipAdj -= 10;
  if (targetFaction.relationToPlayer >= 40) dipAdj -= 8;
  else if (targetFaction.relationToPlayer >= 15) dipAdj -= 4;
  else if (targetFaction.relationToPlayer < 0) {
    dipAdj += Math.min(38, Math.round(Math.abs(targetFaction.relationToPlayer) * 0.5));
  }
  if ((state.dynasty?.unlockedPerks ?? []).includes('commission_hegemon')) {
    dipAdj -= 6;
  }

  const hasMarriage = (state.dynasty?.marriageAlliances ?? []).some(
    (m) => m.factionId === targetFaction.id,
  );
  if (hasMarriage) dipAdj -= 8;

  dipAdj = Math.max(-32, Math.min(45, dipAdj));

  const lots = BLACK_MARKET_CATALOG.filter((l) => l.eraIds.includes(state.eraId));
  return lots.map((lot, idx) => {
    const liveCommodity = state.commodityPrices[lot.linkedCommodity] ?? 1500;
    const baseCom = baselineByCommodity[lot.linkedCommodity] ?? 1600;
    const commodityRatio = liveCommodity / Math.max(1, baseCom);
    const wave =
      (((state.turnCount * 17 +
        state.month * 13 +
        idx * 19 +
        targetFaction.name.length * 7) %
        25) -
        12) /
      100;
    const heatSurcharge = state.globalHeat >= 60 ? 0.1 : 0;
    const stabilityAdj = (55 - state.economicStability) * 0.002;
    const rawVol = commodityRatio - 1 + wave + heatSurcharge + stabilityAdj;
    const volatilityPct = Math.max(-24, Math.min(42, Math.round(rawVol * 100)));

    const volatilityLabel =
      volatilityPct >= 14
        ? 'Supply Squeeze'
        : volatilityPct <= -10
          ? 'Surplus Glut'
          : 'Steady Parity';

    const effectiveUnitCost = Math.max(
      600,
      Math.round(lot.baseValue * (1 + volatilityPct / 100) * (1 + dipAdj / 100)),
    );
    const sellValue = Math.max(
      450,
      Math.round(lot.baseValue * (1 + volatilityPct / 100) * (0.86 - Math.max(0, dipAdj) / 250)),
    );

    const stockRoll =
      (state.turnCount + state.month + idx + targetFaction.name.length) % 3;
    const stockAvailable =
      lot.kind === 'specialty_gear'
        ? 1
        : Math.max(1, (lot.rarityLabel === 'Embargoed' ? 1 : 2) + (stockRoll === 0 ? 1 : 0));

    return {
      lot,
      volatilityPct,
      volatilityLabel,
      diplomaticAdjPct: dipAdj,
      effectiveUnitCost,
      buyoutCleanEquivalent: Math.round(effectiveUnitCost * 1.15),
      sellValue,
      stockAvailable,
      embargoed,
    };
  });
}

export function buildInventoryItemFromBlackMarketLot(
  lot: BlackMarketLot,
  uniqueTag: string,
): InventoryItem | null {
  if (lot.kind !== 'specialty_gear' || !lot.gearSpec) return null;
  return {
    id: `inv_${lot.gearSpec.catalogId}_${uniqueTag}`,
    catalogId: lot.gearSpec.catalogId,
    name: lot.name,
    category: lot.gearSpec.category,
    combatPower: lot.gearSpec.combatPower,
    concealment: lot.gearSpec.concealment,
    statBonuses: {...lot.gearSpec.statBonuses},
    costClean: lot.baseValue,
    description: lot.description,
    equipped: false,
  };
}
