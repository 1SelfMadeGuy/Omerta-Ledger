import {getEmpireTierDef} from '../data/dynastyCatalog';
import {ERA_BOOKMARKS} from '../data/historicalEras';
import type {
  CampaignState,
  CharacterEntity,
  CharacterRole,
  CommodityType,
  EraId,
  SupplyRoute,
  SyndicateFaction,
  TerritoryNode,
} from '../types/game';
import {
  clamp,
  getEffectiveCharacterStats,
  getLawEnforcementImpact,
  getPlayerBoss,
  hasDynastyPerk,
} from './simulation';

export interface CommodityEraProfile {
  demandLabel: 'Peak Boom' | 'High Margin' | 'Steady' | 'Niche' | 'Tax-Evasion';
  demandMultiplier: number;
  wholesaleRatio: number; // fraction of street retail paid at origin
  heatFootprint: number;
  minPrice: number;
  maxPrice: number;
  historicalNote: string;
}

export const ERA_COMMODITY_PROFILES: Record<
  EraId,
  Record<CommodityType, CommodityEraProfile>
> = {
  '1920s': {
    'Bootleg Spirits': {
      demandLabel: 'Peak Boom',
      demandMultiplier: 1.24,
      wholesaleRatio: 0.34,
      heatFootprint: 2,
      minPrice: 750,
      maxPrice: 2400,
      historicalNote: 'Volstead Act prohibition creates unmatched urban speakeasy demand.',
    },
    'Heroin & Opium': {
      demandLabel: 'Steady',
      demandMultiplier: 1.0,
      wholesaleRatio: 0.4,
      heatFootprint: 3,
      minPrice: 950,
      maxPrice: 2700,
      historicalNote: 'Early port smuggling via Marseille and Far East steamships.',
    },
    Cocaine: {
      demandLabel: 'Niche',
      demandMultiplier: 0.78,
      wholesaleRatio: 0.46,
      heatFootprint: 2,
      minPrice: 650,
      maxPrice: 1850,
      historicalNote: 'Limited to private cabarets and diverted apothecary stock.',
    },
    'Illicit Firearms': {
      demandLabel: 'High Margin',
      demandMultiplier: 1.08,
      wholesaleRatio: 0.39,
      heatFootprint: 3,
      minPrice: 600,
      maxPrice: 2200,
      historicalNote: 'Thompson submachine guns and surplus Colt arms fuel beer wars.',
    },
    'Offshore Assets': {
      demandLabel: 'Niche',
      demandMultiplier: 0.76,
      wholesaleRatio: 0.48,
      heatFootprint: 1,
      minPrice: 550,
      maxPrice: 1750,
      historicalNote: 'Early Nassau and Swiss bearer certificates before wire clearing.',
    },
  },
  '1970s': {
    'Bootleg Spirits': {
      demandLabel: 'Tax-Evasion',
      demandMultiplier: 0.68,
      wholesaleRatio: 0.52,
      heatFootprint: 1,
      minPrice: 350,
      maxPrice: 1050,
      historicalNote: 'Post-Repeal trade limited to untaxed moonshine and tax-stamp cargo.',
    },
    'Heroin & Opium': {
      demandLabel: 'Peak Boom',
      demandMultiplier: 1.32,
      wholesaleRatio: 0.29,
      heatFootprint: 4,
      minPrice: 1600,
      maxPrice: 4400,
      historicalNote: 'French Connection & Pizza Connection labs command towering markups.',
    },
    Cocaine: {
      demandLabel: 'High Margin',
      demandMultiplier: 1.24,
      wholesaleRatio: 0.32,
      heatFootprint: 3,
      minPrice: 1700,
      maxPrice: 4600,
      historicalNote: 'Rise of Andean airstrips and Miami marina offloading.',
    },
    'Illicit Firearms': {
      demandLabel: 'Steady',
      demandMultiplier: 1.08,
      wholesaleRatio: 0.38,
      heatFootprint: 3,
      minPrice: 900,
      maxPrice: 2600,
      historicalNote: 'Cold War rifles and Camorra turf armories.',
    },
    'Offshore Assets': {
      demandLabel: 'Steady',
      demandMultiplier: 0.96,
      wholesaleRatio: 0.4,
      heatFootprint: 1,
      minPrice: 750,
      maxPrice: 2300,
      historicalNote: 'Numbered Zurich accounts and Panamanian maritime shells.',
    },
  },
  '1990s': {
    'Bootleg Spirits': {
      demandLabel: 'Tax-Evasion',
      demandMultiplier: 0.62,
      wholesaleRatio: 0.54,
      heatFootprint: 1,
      minPrice: 280,
      maxPrice: 900,
      historicalNote: 'Minor excise evasion on container ships.',
    },
    'Heroin & Opium': {
      demandLabel: 'High Margin',
      demandMultiplier: 1.15,
      wholesaleRatio: 0.33,
      heatFootprint: 3,
      minPrice: 1650,
      maxPrice: 4200,
      historicalNote: 'Balkan and Golden Crescent transit across deregulated borders.',
    },
    Cocaine: {
      demandLabel: 'Peak Boom',
      demandMultiplier: 1.36,
      wholesaleRatio: 0.27,
      heatFootprint: 4,
      minPrice: 1900,
      maxPrice: 5200,
      historicalNote: 'Industrialized container tonnage floods US and European ports.',
    },
    'Illicit Firearms': {
      demandLabel: 'High Margin',
      demandMultiplier: 1.2,
      wholesaleRatio: 0.34,
      heatFootprint: 4,
      minPrice: 1400,
      maxPrice: 3800,
      historicalNote: 'Post-Soviet arsenal liquidations arm global clan wars.',
    },
    'Offshore Assets': {
      demandLabel: 'Peak Boom',
      demandMultiplier: 1.26,
      wholesaleRatio: 0.28,
      heatFootprint: 1,
      minPrice: 1500,
      maxPrice: 4300,
      historicalNote: 'Instant electronic clearing through Cayman and Baltic shell banks.',
    },
  },
};

export function getEraCommodityProfile(
  eraId: EraId,
  commodity: CommodityType,
): CommodityEraProfile {
  return ERA_COMMODITY_PROFILES[eraId][commodity];
}

export const ROLE_MONTHLY_SALARY: Record<CharacterRole, number> = {
  Boss: 0,
  Underboss: 1100,
  Consigliere: 950,
  Capo: 750,
  Enforcer: 500,
  Soldier: 350,
  Associate: 180,
  'Corrupt Official': 850,
};

export function getLaunderingFeeRate(state: CampaignState): number {
  const eraBase =
    state.eraId === '1920s' ? 0.18 : state.eraId === '1970s' ? 0.15 : 0.12;
  const consigliere = state.characters.find(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      (c.role === 'Consigliere' || c.role === 'Capo'),
  );
  const eff = consigliere ? getEffectiveCharacterStats(consigliere) : null;
  const logDiscount = eff ? Math.max(0, eff.logistics - 10) * 0.004 : 0;
  const perkDiscount = hasDynastyPerk(state, 'shell_holdings') ? 0.03 : 0;
  const flags = state.worldFlags ?? [];
  const flagDiscount =
    (flags.includes('Offshore Shadow Clearing') ? 0.02 : 0) +
    (flags.includes('Reformed Double-Entry Audit') ? 0.015 : 0);

  return Math.max(0.06, Number((eraBase - logDiscount - perkDiscount - flagDiscount).toFixed(3)));
}

export function computeCrewPayroll(state: CampaignState): {
  totalMonthly: number;
  totalDaily: number;
  memberCount: number;
  officialCount: number;
} {
  let totalMonthly = 0;
  let memberCount = 0;
  let officialCount = 0;

  for (const c of state.characters) {
    if (!c.alive || c.factionId !== state.playerFactionId) continue;
    if (c.id === state.career?.protagonistId || c.role === 'Boss') continue;
    totalMonthly += ROLE_MONTHLY_SALARY[c.role] ?? 300;
    if (c.role === 'Corrupt Official') {
      officialCount += 1;
    } else {
      memberCount += 1;
    }
  }
  return {
    totalMonthly,
    totalDaily: Math.round(totalMonthly / 30),
    memberCount,
    officialCount,
  };
}

export interface TerritoryEconomicsBreakdown {
  grossMonthlyDirty: number;
  skimRatePct: number;
  skimMonthlyDirty: number;
  netMonthlyDirty: number;
  frontRevenueClean: number;
  frontUpkeepClean: number;
  garrisonUpkeepClean: number;
  netCleanContribution: number;
  capoName: string | null;
  isChokepointRouteHub: boolean;
}

export function computeCapoSkimRate(capo: CharacterEntity | undefined): number {
  if (!capo) return 0;
  let skim = 0;
  if (capo.opinionOfPlayer < 0) {
    skim += Math.min(0.22, Math.abs(capo.opinionOfPlayer) * 0.004);
  } else if (capo.opinionOfPlayer < 25) {
    skim += 0.06;
  }
  if (capo.traits.includes('Tax Skimmer')) skim += 0.08;
  if (capo.traits.includes('Ambitious') && capo.opinionOfPlayer < 45) skim += 0.05;
  if (capo.bloodOath || capo.madeStatus === 'Sworn Partner') skim *= 0.6;
  return Math.min(0.32, Math.max(0, Number(skim.toFixed(2))));
}

export function computeTerritoryEconomics(
  node: TerritoryNode,
  state: CampaignState,
): TerritoryEconomicsBreakdown {
  const boss = getPlayerBoss(state);
  const leImpact = getLawEnforcementImpact(state.notoriety ?? 20);
  const empireDef = getEmpireTierDef(state.dynasty?.empireTier ?? 1);
  const capo = state.characters.find(
    (c) =>
      c.id === node.assignedCapoId &&
      c.alive &&
      c.factionId === node.controllerFactionId,
  );
  const capoEff = capo ? getEffectiveCharacterStats(capo) : null;
  const capoMult = capoEff ? 1 + capoEff.logistics * 0.025 : 0.9;
  const heatPenalty = Math.max(0.45, 1 - node.localHeat / 140);
  const notorietyMult =
    node.controllerFactionId === state.playerFactionId
      ? 1 - leImpact.yieldPenaltyPct / 100
      : 1;
  const stabilityMult = 0.72 + (state.economicStability / 100) * 0.4;
  const empireIncomeMult =
    node.controllerFactionId === state.playerFactionId
      ? 1 + empireDef.incomeBonusPct / 100
      : 1;

  // Boss direct demesne penalty check
  let demesneMult = 1;
  if (
    node.controllerFactionId === state.playerFactionId &&
    boss &&
    (!capo || capo.id === boss.id)
  ) {
    const bossEff = getEffectiveCharacterStats(boss);
    const demesneLimit =
      2 +
      Math.floor(bossEff.logistics / 6) +
      empireDef.demesneBonus +
      (hasDynastyPerk(state, 'grand_demesne') ? 2 : 0);
    const bossDirectCount = state.territories.filter(
      (t) =>
        t.controllerFactionId === state.playerFactionId &&
        (!t.assignedCapoId || t.assignedCapoId === boss.id),
    ).length;
    const over = Math.max(0, bossDirectCount - demesneLimit);
    demesneMult = 1 - Math.min(45, over * 15) / 100;
  }

  const grossMonthlyDirty = Math.round(
    node.baseYield *
      capoMult *
      heatPenalty *
      notorietyMult *
      stabilityMult *
      demesneMult *
      empireIncomeMult,
  );

  const skimRate = capo && capo.role !== 'Boss' ? computeCapoSkimRate(capo) : 0;
  const skimMonthlyDirty = Math.round(grossMonthlyDirty * skimRate);
  const netMonthlyDirty = Math.max(0, grossMonthlyDirty - skimMonthlyDirty);

  const frontRevenueClean = node.frontBusinessLevel * 280;
  const frontUpkeepClean = node.frontBusinessLevel * 440;
  const garrisonUpkeepClean = Math.round(node.defense * 16);
  const netCleanContribution = frontRevenueClean - frontUpkeepClean - garrisonUpkeepClean;

  const isChokepointRouteHub = state.routes.some(
    (r) =>
      r.active &&
      (r.originNodeId === node.id ||
        r.transitNodeId === node.id ||
        r.marketNodeId === node.id),
  );

  return {
    grossMonthlyDirty,
    skimRatePct: Math.round(skimRate * 100),
    skimMonthlyDirty,
    netMonthlyDirty,
    frontRevenueClean,
    frontUpkeepClean,
    garrisonUpkeepClean,
    netCleanContribution,
    capoName: capo?.name ?? null,
    isChokepointRouteHub,
  };
}

export interface RouteTollLeg {
  factionId: string;
  factionShortName: string;
  leg: 'Origin' | 'Transit' | 'Market';
  amount: number;
  status: 'Toll' | 'Pact Cut' | 'Blockade';
}

export interface RouteEconomicsDetailed {
  grossRetail: number;
  wholesaleCost: number;
  totalRivalTolls: number;
  tollsByFaction: RouteTollLeg[];
  netDirty: number;
  grossDirty: number; // Alias kept for compatibility with UI & simulation
  bribeCost: number;
  effectiveRisk: number;
  blockadedLegs: number;
  monopolyBonusPct: number;
  demandLabel: CommodityEraProfile['demandLabel'];
}

export function computeRouteEconomicsDetailed(
  route: SupplyRoute,
  state: CampaignState,
): RouteEconomicsDetailed {
  const profile = getEraCommodityProfile(state.eraId, route.commodity);
  const unitPrice = state.commodityPrices[route.commodity] ?? 1000;
  const origin = state.territories.find((t) => t.id === route.originNodeId);
  const transit = state.territories.find((t) => t.id === route.transitNodeId);
  const market = state.territories.find((t) => t.id === route.marketNodeId);

  const playerOwnsOrigin = origin?.controllerFactionId === state.playerFactionId;
  const playerOwnsTransit = transit?.controllerFactionId === state.playerFactionId;
  const playerOwnsMarket = market?.controllerFactionId === state.playerFactionId;
  const isVerticalMonopoly = playerOwnsOrigin && playerOwnsTransit && playerOwnsMarket;
  const monopolyBonusPct = isVerticalMonopoly ? 18 : 0;

  const stabilityMult = 0.7 + (state.economicStability / 100) * 0.5;
  const baseGrossRetail =
    unitPrice *
    route.volume *
    profile.demandMultiplier *
    stabilityMult *
    (1 + monopolyBonusPct / 100);

  let blockadedLegs = 0;
  let pactLegs = 0;
  const tollsByFaction: RouteTollLeg[] = [];
  let throughputMult = 1;

  const legs: {
    leg: 'Origin' | 'Transit' | 'Market';
    node: TerritoryNode | undefined;
    tollRate: number;
  }[] = [
    {leg: 'Origin', node: origin, tollRate: 0.11},
    {leg: 'Transit', node: transit, tollRate: 0.12},
    {leg: 'Market', node: market, tollRate: 0.11},
  ];

  let totalRivalTolls = 0;
  for (const item of legs) {
    if (!item.node || item.node.controllerFactionId === state.playerFactionId) continue;
    const ownerFac = state.factions.find((f) => f.id === item.node!.controllerFactionId);
    if (!ownerFac) continue;

    if (ownerFac.treatyStatus === 'Vendetta') {
      blockadedLegs += 1;
      throughputMult *= 0.58;
      tollsByFaction.push({
        factionId: ownerFac.id,
        factionShortName: ownerFac.shortName,
        leg: item.leg,
        amount: 0,
        status: 'Blockade',
      });
    } else if (ownerFac.tradePact || ownerFac.treatyStatus === 'Blood Pact') {
      pactLegs += 1;
      const cut = Math.round(baseGrossRetail * 0.045);
      totalRivalTolls += cut;
      tollsByFaction.push({
        factionId: ownerFac.id,
        factionShortName: ownerFac.shortName,
        leg: item.leg,
        amount: cut,
        status: 'Pact Cut',
      });
    } else {
      const toll = Math.round(baseGrossRetail * item.tollRate);
      totalRivalTolls += toll;
      tollsByFaction.push({
        factionId: ownerFac.id,
        factionShortName: ownerFac.shortName,
        leg: item.leg,
        amount: toll,
        status: 'Toll',
      });
    }
  }

  const grossRetail = Math.round(baseGrossRetail * throughputMult);
  const originDiscount =
    playerOwnsOrigin ||
    (origin &&
      state.factions.find(
        (f) => f.id === origin.controllerFactionId && (f.tradePact || f.treatyStatus === 'Blood Pact'),
      ))
      ? 0.88
      : 1;
  const wholesaleCost = Math.round(grossRetail * profile.wholesaleRatio * originDiscount);

  const netDirty = Math.max(0, grossRetail - wholesaleCost - totalRivalTolls);

  const bribeCost =
    route.bribeShieldLevel * (650 + route.volume * 140) +
    (playerOwnsTransit ? 0 : 380);

  const localHeatAvg =
    ((origin?.localHeat ?? 20) + (transit?.localHeat ?? 20) + (market?.localHeat ?? 20)) / 3;
  const boss = getPlayerBoss(state);
  const bossEff = boss ? getEffectiveCharacterStats(boss) : null;
  const logisticsReduction = bossEff ? bossEff.logistics * 0.45 : 0;
  const societyBonus = state.societies.reduce(
    (acc, s) => (s.rank >= 2 ? acc + 3 : acc),
    0,
  );
  const leImpact = getLawEnforcementImpact(state.notoriety ?? 20);
  const customsBackchannelBonus = (state.worldFlags ?? []).includes('Harbor Customs Backchannel')
    ? 6
    : 0;

  const effectiveRisk = clamp(
    route.interceptionRisk +
      profile.heatFootprint * 1.5 +
      route.volume * 1.4 +
      localHeatAvg * 0.26 +
      state.globalHeat * 0.14 +
      leImpact.routeRiskPenalty +
      blockadedLegs * 18 -
      pactLegs * 4 -
      route.bribeShieldLevel * 7 -
      logisticsReduction -
      societyBonus -
      customsBackchannelBonus,
    3,
    92,
  );

  return {
    grossRetail,
    wholesaleCost,
    totalRivalTolls,
    tollsByFaction,
    netDirty,
    grossDirty: netDirty,
    bribeCost,
    effectiveRisk,
    blockadedLegs,
    monopolyBonusPct,
    demandLabel: profile.demandLabel,
  };
}

export interface SyndicateLedgerSummary {
  monthlyRacketGrossDirty: number;
  monthlySkimLossDirty: number;
  monthlyRacketNetDirty: number;
  monthlyRouteNetDirty: number;
  monthlyRouteTollsPaid: number;
  monthlyRouteBribeUpkeep: number;
  monthlyCrewPayroll: number;
  monthlyFrontRevenueClean: number;
  monthlyFrontAndGarrisonUpkeep: number;
  launderingCapacityMonthly: number;
  launderFeeRatePct: number;
  projectedLaunderedMonthly: number;
  projectedNetCleanMonthly: number;
  projectedNetDirtyMonthly: number;
  dirtyHoardRatio: number;
  irsAuditRisk: boolean;
  arrearsRisk: boolean;
}

export function computeSyndicateLedgerSummary(
  state: CampaignState,
  launderingCapacityMonthly: number,
): SyndicateLedgerSummary {
  const faction =
    state.factions.find((f) => f.id === state.playerFactionId) ?? state.factions[0];

  let monthlyRacketGrossDirty = 0;
  let monthlySkimLossDirty = 0;
  let monthlyRacketNetDirty = 0;
  let monthlyFrontRevenueClean = 0;
  let monthlyFrontAndGarrisonUpkeep = 0;

  for (const node of state.territories) {
    if (node.controllerFactionId !== state.playerFactionId) continue;
    const te = computeTerritoryEconomics(node, state);
    monthlyRacketGrossDirty += te.grossMonthlyDirty;
    monthlySkimLossDirty += te.skimMonthlyDirty;
    monthlyRacketNetDirty += te.netMonthlyDirty;
    monthlyFrontRevenueClean += te.frontRevenueClean;
    monthlyFrontAndGarrisonUpkeep += te.frontUpkeepClean + te.garrisonUpkeepClean;
  }

  let monthlyRouteNetDirty = 0;
  let monthlyRouteTollsPaid = 0;
  let monthlyRouteBribeUpkeep = 0;
  for (const route of state.routes) {
    if (!route.active) continue;
    const re = computeRouteEconomicsDetailed(route, state);
    monthlyRouteNetDirty += re.netDirty;
    monthlyRouteTollsPaid += re.totalRivalTolls;
    monthlyRouteBribeUpkeep += re.bribeCost;
  }

  const payroll = computeCrewPayroll(state);
  const feeRate = getLaunderingFeeRate(state);

  const totalDirtyInflow = monthlyRacketNetDirty + monthlyRouteNetDirty;
  const availableDirtyPool = faction.treasuryDirty + totalDirtyInflow;
  const projectedLaunderedMonthly = Math.min(availableDirtyPool, launderingCapacityMonthly);
  const launderFee = Math.round(projectedLaunderedMonthly * feeRate);

  const projectedNetCleanMonthly =
    projectedLaunderedMonthly -
    launderFee +
    monthlyFrontRevenueClean -
    monthlyFrontAndGarrisonUpkeep -
    monthlyRouteBribeUpkeep -
    payroll.totalMonthly;

  const projectedNetDirtyMonthly = totalDirtyInflow - projectedLaunderedMonthly;
  const dirtyHoardRatio =
    faction.treasuryDirty / Math.max(1000, launderingCapacityMonthly);

  return {
    monthlyRacketGrossDirty,
    monthlySkimLossDirty,
    monthlyRacketNetDirty,
    monthlyRouteNetDirty,
    monthlyRouteTollsPaid,
    monthlyRouteBribeUpkeep,
    monthlyCrewPayroll: payroll.totalMonthly,
    monthlyFrontRevenueClean,
    monthlyFrontAndGarrisonUpkeep,
    launderingCapacityMonthly,
    launderFeeRatePct: Math.round(feeRate * 100),
    projectedLaunderedMonthly,
    projectedNetCleanMonthly,
    projectedNetDirtyMonthly,
    dirtyHoardRatio: Number(dirtyHoardRatio.toFixed(2)),
    irsAuditRisk: dirtyHoardRatio >= 1.4,
    arrearsRisk: projectedNetCleanMonthly < 0 && faction.treasuryClean < Math.abs(projectedNetCleanMonthly),
  };
}

export interface FactionEconomicStanding {
  tier: 'Cash-Rich' | 'Solvent' | 'Strained' | 'Cash-Starved';
  totalReserves: number;
  turfCount: number;
  monthlyProjectedNet: number;
  tollIncomeFromPlayer: number;
  leverageNote: string;
}

export function getFactionEconomicStanding(
  faction: SyndicateFaction,
  state: CampaignState,
): FactionEconomicStanding {
  const turfCount = state.territories.filter(
    (t) => t.controllerFactionId === faction.id,
  ).length;
  const baseTurfIncome = state.territories
    .filter((t) => t.controllerFactionId === faction.id)
    .reduce((sum, t) => sum + Math.round(t.baseYield * 0.72), 0);

  let tollIncomeFromPlayer = 0;
  for (const r of state.routes) {
    if (!r.active) continue;
    const det = computeRouteEconomicsDetailed(r, state);
    for (const leg of det.tollsByFaction) {
      if (leg.factionId === faction.id) tollIncomeFromPlayer += leg.amount;
    }
  }

  const totalReserves = faction.treasuryClean + faction.treasuryDirty;
  const tier: FactionEconomicStanding['tier'] =
    totalReserves >= 55000
      ? 'Cash-Rich'
      : totalReserves >= 22000
        ? 'Solvent'
        : totalReserves >= 9000
          ? 'Strained'
          : 'Cash-Starved';

  const leverageNote =
    tier === 'Cash-Rich'
      ? 'Can bankroll turf fortifications, capo poaching, and prolonged vendettas.'
      : tier === 'Solvent'
        ? 'Steady racket base; values corridor tolls and trade pacts.'
        : tier === 'Strained'
          ? 'Tight warchest; vulnerable to depot sabotage and cash extortion.'
          : 'Payroll breaking down—defenses decaying and desperate for truce.';

  return {
    tier,
    totalReserves,
    turfCount,
    monthlyProjectedNet: baseTurfIncome + tollIncomeFromPlayer,
    tollIncomeFromPlayer,
    leverageNote,
  };
}

export interface SyndicateIntelProfile {
  faction: SyndicateFaction;
  isPlayer: boolean;
  eraYearLabel: string;
  eraHeadline: string;
  economicPowerScore: number;
  economicTier: FactionEconomicStanding['tier'];
  treasuryClean: number;
  treasuryDirty: number;
  totalReserves: number;
  monthlyProjectedNet: number;
  tollIncomeFromPlayer: number;
  controlledRackets: string[];
  controlledRegions: string[];
  militaryPowerScore: number;
  militaryTier: 'Fortress' | 'Formidable' | 'Contested' | 'Exposed';
  operativeCount: number;
  corruptContactCount: number;
  armedCombatPower: number;
  avgTurfDefense: number;
  turfCount: number;
  hubCount: number;
  dread: number;
  heat: number;
  boss: CharacterEntity | null;
  bossStatusLabel: string;
  relationToPlayer: number;
  treatyStatus: SyndicateFaction['treatyStatus'];
  tradePact: boolean;
  playerHasHookOnBoss: boolean;
  bossOpinionOfPlayer: number | null;
  diplomaticPosture: string;
  overallPowerIndex: number;
}

export function getSyndicateIntelProfiles(
  state: CampaignState,
): SyndicateIntelProfile[] {
  const eraMeta = ERA_BOOKMARKS.find((b) => b.id === state.eraId);
  const eraYearLabel = eraMeta?.yearLabel ?? String(state.year);
  const eraHeadline = eraMeta?.title ?? state.eraTitle;

  const eraCapitalBenchmark =
    state.eraId === '1920s' ? 85000 : state.eraId === '1970s' ? 140000 : 195000;
  const eraMonthlyBenchmark =
    state.eraId === '1920s' ? 12000 : state.eraId === '1970s' ? 18500 : 25000;

  return state.factions
    .filter((f) => !f.annexed)
    .map((faction) => {
    const isPlayer = faction.id === state.playerFactionId;
    const econ = getFactionEconomicStanding(faction, state);
    const heldTurfs = state.territories.filter(
      (t) => t.controllerFactionId === faction.id,
    );
    const controlledRackets = Array.from(
      new Set(heldTurfs.map((t) => t.racketType)),
    );
    const controlledRegions = Array.from(
      new Set(heldTurfs.map((t) => t.region)),
    );
    const hubCount = heldTurfs.filter((t) => t.isHub).length;
    const avgTurfDefense =
      heldTurfs.length > 0
        ? Math.round(
            heldTurfs.reduce((sum, t) => sum + t.defense, 0) / heldTurfs.length,
          )
        : 0;

    const livingMembers = state.characters.filter(
      (c) => c.factionId === faction.id && c.alive,
    );
    const operatives = livingMembers.filter(
      (c) => c.role !== 'Corrupt Official',
    );
    const corruptContacts = livingMembers.filter(
      (c) => c.role === 'Corrupt Official',
    );

    const armedCombatPower = operatives.reduce((sum, char) => {
      const weaponBonus = (char.inventory ?? [])
        .filter((item) => item.equipped)
        .reduce((wSum, item) => wSum + item.combatPower, 0);
      const injuryPenalty = char.injuredDays > 0 || char.injuredMonths > 0 ? 15 : 0;
      const effectiveRuthlessness = Math.max(
        10,
        char.stats.ruthlessness + weaponBonus - injuryPenalty,
      );
      return sum + effectiveRuthlessness;
    }, 0);

    const cleanLiquidityRatioPct =
      econ.totalReserves > 0
        ? (faction.treasuryClean / econ.totalReserves) * 100
        : 0;

    const economicPowerScore = clamp(
      Math.min(100, (econ.totalReserves / eraCapitalBenchmark) * 100) * 0.52 +
        Math.min(100, (econ.monthlyProjectedNet / eraMonthlyBenchmark) * 100) * 0.33 +
        Math.min(100, cleanLiquidityRatioPct) * 0.15,
      8,
      100,
    );

    const militaryPowerScore = clamp(
      avgTurfDefense * 0.32 +
        Math.min(100, (armedCombatPower / 220) * 100) * 0.34 +
        Math.min(100, (heldTurfs.length / 4) * 100) * 0.16 +
        faction.dread * 0.18,
      8,
      100,
    );

    const militaryTier: SyndicateIntelProfile['militaryTier'] =
      militaryPowerScore >= 72
        ? 'Fortress'
        : militaryPowerScore >= 52
          ? 'Formidable'
          : militaryPowerScore >= 32
            ? 'Contested'
            : 'Exposed';

    const boss =
      livingMembers.find((c) => c.role === 'Boss') ??
      livingMembers.find((c) => c.role === 'Underboss') ??
      null;

    const bossStatusLabel = !boss
      ? 'Interregnum (Vacancy)'
      : boss.injuredDays > 0 || boss.injuredMonths > 0
        ? `${boss.name} (Wounded)`
        : boss.name;

    const playerHasHookOnBoss = Boolean(boss?.playerHasHook);
    const bossOpinionOfPlayer = boss ? boss.opinionOfPlayer : null;

    let diplomaticPosture = '';
    if (isPlayer) {
      diplomaticPosture = `Your governing ${faction.groupType.toLowerCase()} standing across ${heldTurfs.length} territories.`;
    } else if (faction.treatyStatus === 'Vendetta') {
      diplomaticPosture =
        'Open blood war — rival enforcers target exposed hubs, convoys, and capos.';
    } else if (faction.treatyStatus === 'Blood Pact') {
      diplomaticPosture =
        'Sworn Blood Pact — aligned corridors and mutual deterrence against rival coalitions.';
    } else if (playerHasHookOnBoss && boss) {
      diplomaticPosture = `Compromised leadership — your dossier holds active leverage over ${boss.name}.`;
    } else if (faction.tradePact && faction.relationToPlayer >= 20) {
      diplomaticPosture =
        'Active smuggling Trade Pact — shared port margins discourage sudden hostility.';
    } else if (faction.relationToPlayer <= -20) {
      diplomaticPosture = `Hostile friction (${faction.relationToPlayer}) — poised for route raids or extortion demands.`;
    } else if (faction.heat >= 60) {
      diplomaticPosture = `Cornered by ${eraYearLabel} enforcement crackdowns — receptive to cash truces.`;
    } else if (heldTurfs.length === 0) {
      diplomaticPosture =
        'Displaced turf presence — surviving on cash reserves and clandestine cells.';
    } else {
      diplomaticPosture = `${faction.difficulty} ${faction.groupType.toLowerCase()} posture protecting ${controlledRegions.join(' & ') || 'local'} rackets.`;
    }

    const overallPowerIndex = Math.round(
      economicPowerScore * 0.5 + militaryPowerScore * 0.5,
    );

    return {
      faction,
      isPlayer,
      eraYearLabel,
      eraHeadline,
      economicPowerScore,
      economicTier: econ.tier,
      treasuryClean: faction.treasuryClean,
      treasuryDirty: faction.treasuryDirty,
      totalReserves: econ.totalReserves,
      monthlyProjectedNet: econ.monthlyProjectedNet,
      tollIncomeFromPlayer: econ.tollIncomeFromPlayer,
      controlledRackets,
      controlledRegions,
      militaryPowerScore,
      militaryTier,
      operativeCount: operatives.length,
      corruptContactCount: corruptContacts.length,
      armedCombatPower,
      avgTurfDefense,
      turfCount: heldTurfs.length,
      hubCount,
      dread: faction.dread,
      heat: faction.heat,
      boss,
      bossStatusLabel,
      relationToPlayer: faction.relationToPlayer,
      treatyStatus: faction.treatyStatus,
      tradePact: faction.tradePact,
      playerHasHookOnBoss,
      bossOpinionOfPlayer,
      diplomaticPosture,
      overallPowerIndex,
    };
  });
}

