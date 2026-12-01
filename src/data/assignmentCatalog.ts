import {
  getCharacterLoadoutSummary,
  getEffectiveCharacterStats,
  getLawEnforcementImpact,
  hasDynastyPerk,
} from '../engine/simulation';
import type {
  AssignmentActionId,
  AssignmentCategory,
  CampaignState,
  CharacterEntity,
  CharacterStats,
  EraId,
  TerritoryNode,
  TerritoryVenue,
  VenueType,
} from '../types/game';

export interface AssignmentDefinition {
  actionId: AssignmentActionId;
  category: AssignmentCategory;
  title: string;
  targetOwnership: 'own' | 'rival' | 'any';
  multiFactional?: boolean;
  preferredVenues: VenueType[];
  baseDays: number;
  costClean: number;
  primaryStat: keyof CharacterStats;
  secondaryStat: keyof CharacterStats;
  summary: string;
}

export const ASSIGNMENT_DEFS: AssignmentDefinition[] = [
  {
    actionId: 'front_audit',
    category: 'Task',
    title: 'Run Front Office & Ledger Audit',
    targetOwnership: 'own',
    preferredVenues: ['office', 'headquarters'],
    baseDays: 7,
    costClean: 600,
    primaryStat: 'logistics',
    secondaryStat: 'diplomacy',
    summary:
      'Week-long front bookkeeping sweep to clear dirty cash, raise local yield, and reduce district heat.',
  },
  {
    actionId: 'stockpile_guard',
    category: 'Task',
    title: 'Guard Contraband & Supply Depot',
    targetOwnership: 'own',
    preferredVenues: ['warehouse', 'racket_venue'],
    baseDays: 5,
    costClean: 500,
    primaryStat: 'logistics',
    secondaryStat: 'paranoia',
    summary:
      'Fortify warehouse perimeter, secure smuggling cargo, and recover skimmed street inventory.',
  },
  {
    actionId: 'cool_precinct',
    category: 'Task',
    title: 'Work Precinct Contacts & Cool Heat',
    targetOwnership: 'own',
    preferredVenues: ['office', 'hideout', 'racket_venue'],
    baseDays: 7,
    costClean: 1100,
    primaryStat: 'diplomacy',
    secondaryStat: 'cunning',
    summary:
      'Week-long payoff campaign through intermediaries to pull down local heat and Notoriety.',
  },
  {
    actionId: 'racket_extort',
    category: 'Task',
    title: 'Collect Street Tribute & Shakedowns',
    targetOwnership: 'own',
    preferredVenues: ['racket_venue', 'warehouse'],
    baseDays: 2,
    costClean: 0,
    primaryStat: 'ruthlessness',
    secondaryStat: 'logistics',
    summary:
      'Fast 1–2 day shakedown across clubs, piers, and bookmakers for an immediate dirty-cash sweep.',
  },
  {
    actionId: 'counter_intel',
    category: 'Task',
    title: 'Counter-Surveillance & Bolthole Sweep',
    targetOwnership: 'any',
    preferredVenues: ['hideout', 'headquarters'],
    baseDays: 3,
    costClean: 700,
    primaryStat: 'paranoia',
    secondaryStat: 'cunning',
    summary:
      'Sweep safe houses for informants and wiretaps; may uncover blackmail hooks or defuse ambushes.',
  },
  {
    actionId: 'infiltrate_ledger',
    category: 'Mission',
    title: 'Infiltrate Venue & Copy Ledgers',
    targetOwnership: 'rival',
    preferredVenues: ['office', 'headquarters', 'hideout'],
    baseDays: 4,
    costClean: 1200,
    primaryStat: 'cunning',
    secondaryStat: 'logistics',
    summary:
      'Slip inside a rival office or HQ to lift cash reserves, erode defense, and capture blackmail leverage.',
  },
  {
    actionId: 'sabotage_depot',
    category: 'Mission',
    title: 'Sabotage Smuggling Warehouse',
    targetOwnership: 'rival',
    preferredVenues: ['warehouse', 'racket_venue'],
    baseDays: 3,
    costClean: 1400,
    primaryStat: 'cunning',
    secondaryStat: 'ruthlessness',
    summary:
      'Torch rival contraband stockpiles and disable logistics hubs, dropping their defense and fronts.',
  },
  {
    actionId: 'backchannel_envoy',
    category: 'Mission',
    title: 'Clandestine Backchannel Parley',
    targetOwnership: 'rival',
    preferredVenues: ['headquarters', 'office', 'racket_venue'],
    baseDays: 8,
    costClean: 1500,
    primaryStat: 'diplomacy',
    secondaryStat: 'cunning',
    summary:
      'Multi-day brokered summit (1+ week) behind closed doors to mend relations, cool vendetta tension, or cut deals.',
  },
  {
    actionId: 'kidnap_broker',
    category: 'Mission',
    title: 'Snatch Rival Paymaster from Hideout',
    targetOwnership: 'rival',
    preferredVenues: ['hideout', 'racket_venue', 'office'],
    baseDays: 2,
    costClean: 1600,
    primaryStat: 'ruthlessness',
    secondaryStat: 'cunning',
    summary:
      'Fast 1–2 day abduction operation targeting rival cashiers—frequently sparks a high-stakes standoff pop-up.',
  },
  {
    actionId: 'turf_blitz',
    category: 'Warfare',
    title: 'Head Street Warfare & Turf Seizure',
    targetOwnership: 'rival',
    preferredVenues: ['racket_venue', 'warehouse', 'headquarters'],
    baseDays: 6,
    costClean: 3200,
    primaryStat: 'ruthlessness',
    secondaryStat: 'cunning',
    summary:
      'Lead armed crews in multi-day street warfare to shatter rival hold and seize the territory outright.',
  },
  {
    actionId: 'siege_hq',
    category: 'Warfare',
    title: 'Strike & Siege Enemy Headquarters',
    targetOwnership: 'rival',
    preferredVenues: ['headquarters', 'hideout'],
    baseDays: 6,
    costClean: 3500,
    primaryStat: 'ruthlessness',
    secondaryStat: 'paranoia',
    summary:
      'Assault rival command quarters directly—can wound or eliminate enemy leaders and break their Dread.',
  },
  {
    actionId: 'garrison_defense',
    category: 'Warfare',
    title: 'Command Turf Garrison & War Footing',
    targetOwnership: 'own',
    preferredVenues: ['headquarters', 'warehouse', 'hideout'],
    baseDays: 5,
    costClean: 1200,
    primaryStat: 'paranoia',
    secondaryStat: 'ruthlessness',
    summary:
      'Place armed patrols at key venues to fortify turf defense and ambush incoming vendetta hit squads.',
  },
  {
    actionId: 'joint_corridor_escort',
    category: 'Task',
    title: 'Multi-Faction Joint Corridor Patrol',
    targetOwnership: 'any',
    multiFactional: true,
    preferredVenues: ['warehouse', 'office'],
    baseDays: 5,
    costClean: 1100,
    primaryStat: 'logistics',
    secondaryStat: 'diplomacy',
    summary:
      'Coordinate your crew alongside a partner syndicate to clear customs lanes, cut route interception risk, and share protection fees.',
  },
  {
    actionId: 'coalition_ledger_audit',
    category: 'Task',
    title: 'Inter-Syndicate Ledger & Tariff Clearing',
    targetOwnership: 'own',
    multiFactional: true,
    preferredVenues: ['office', 'headquarters'],
    baseDays: 6,
    costClean: 1350,
    primaryStat: 'diplomacy',
    secondaryStat: 'logistics',
    summary:
      'Convene joint accountants across both syndicates to wash street proceeds, stabilize markets, and cement trade relations.',
  },
  {
    actionId: 'joint_cartel_strike',
    category: 'Mission',
    title: 'Multi-Faction Joint Strike Mission',
    targetOwnership: 'rival',
    multiFactional: true,
    preferredVenues: ['warehouse', 'racket_venue', 'hideout'],
    baseDays: 4,
    costClean: 1800,
    primaryStat: 'cunning',
    secondaryStat: 'ruthlessness',
    summary:
      'Pair your operative with a partner syndicate hit-team to raid a rival territory—splitting booty while shattering target defenses.',
  },
  {
    actionId: 'commission_coalition_warfare',
    category: 'Warfare',
    title: 'Coalition Multi-Faction Turf Offensive',
    targetOwnership: 'rival',
    multiFactional: true,
    preferredVenues: ['headquarters', 'racket_venue', 'warehouse'],
    baseDays: 6,
    costClean: 3400,
    primaryStat: 'ruthlessness',
    secondaryStat: 'diplomacy',
    summary:
      'Lead combined multi-faction gunmen against a hostile stronghold to seize the district with coalition firepower.',
  },
];

const TERRITORY_CUSTOM_VENUES: Record<
  string,
  Partial<Record<VenueType, {name: string; description: string}>>
> = {
  node_ny: {
    headquarters: {
      name: 'Mulberry Social Club HQ',
      description: 'Backroom espresso table where capos settle street disputes.',
    },
    office: {
      name: 'Garment District Union Office',
      description: 'Trucking and dressmaker books masking weekly cash clearing.',
    },
    warehouse: {
      name: 'Red Hook Pier 14 Warehouse',
      description: 'Bonded brick transit shed handling maritime crates after midnight.',
    },
    hideout: {
      name: 'Canal St. Tenement Bolthole',
      description: 'Windowless basement with dual alley exits and hidden arms lockers.',
    },
  },
  node_ac: {
    headquarters: {
      name: 'Ritz Boardwalk Penthouse HQ',
      description: 'Top-floor suite overlooking the Atlantic rum horizon.',
    },
    office: {
      name: 'Shoreline Beverage Brokerage',
      description: 'Wholesale import front clearing casino markers and rum manifests.',
    },
    warehouse: {
      name: 'Absecon Inlet Rum Warehouse',
      description: 'Sand-berm depot receiving speedboats out of Montreal lines.',
    },
    hideout: {
      name: 'Back-Bay Boathouse Hideout',
      description: 'Fog-shrouded marsh dock for lying low during Coast Guard sweeps.',
    },
  },
  node_chicago: {
    headquarters: {
      name: 'Lexington Hotel Command Suite',
      description: 'Steel-doored Outfit headquarters watched around the clock.',
    },
    office: {
      name: 'Cicero Municipal Tax Office',
      description: 'Bought aldermen desks processing brewery protection permits.',
    },
    warehouse: {
      name: 'South Side Malt Warehouse',
      description: 'Loading bays stocked with vats and armored delivery trucks.',
    },
    hideout: {
      name: '22nd St. Alley Safe House',
      description: 'Brick garage sheltering Thompson gunners between turf runs.',
    },
  },
  node_naples: {
    headquarters: {
      name: 'Spanish Quarters Palazzo HQ',
      description: 'Fortified courtyard villa commanding narrow Neapolitan lanes.',
    },
    office: {
      name: 'Porto Mercantile Shipping Office',
      description: 'Harbor brokerage stamps clearing tobacco and Mediterranean freight.',
    },
    warehouse: {
      name: 'Mergellina Contraband Vaults',
      description: 'Sea-level stone depots built for fast speedboat unloading.',
    },
    hideout: {
      name: 'Ottaviano Hill Hideout',
      description: 'Remote rural stone compound with lookouts over every approach road.',
    },
  },
  node_medellin: {
    headquarters: {
      name: 'Antioquia Hacienda HQ',
      description: 'Walled estate coordinating jungle labs and municipal payoffs.',
    },
    office: {
      name: 'Medellín Remittance & Real Estate Office',
      description: 'Commercial front washing high-volume dollar remittances.',
    },
    warehouse: {
      name: 'Magdalena Jungle Warehouse',
      description: 'Tin-roofed stockpile near camouflaged twin-engine airstrips.',
    },
    hideout: {
      name: 'Envigado Safe Bunker',
      description: 'Armed hillside sanctuary wired to neighborhood spotter networks.',
    },
  },
  node_miami: {
    headquarters: {
      name: 'Biscayne Bay Penthouse HQ',
      description: 'Waterfront command room tracking radar blind spots and bank wires.',
    },
    office: {
      name: 'Brickell Cash-Clearing Office',
      description: 'Private courier desk converting cartel bills into offshore drafts.',
    },
    warehouse: {
      name: 'Miami River Freight Warehouse',
      description: 'Customs-adjacent shed unloading shrimp trawler cargo.',
    },
    hideout: {
      name: 'Coconut Grove Safe House',
      description: 'Lush canal-side villa kept off municipal registries.',
    },
  },
  node_cali: {
    headquarters: {
      name: 'Valle Directorate Suite HQ',
      description: 'Encrypted command floor monitoring rival cells and police switchboards.',
    },
    office: {
      name: 'Cali Sugar & Pharma Front Office',
      description: 'Corporate accounting headquarters running shell shipping lines.',
    },
    warehouse: {
      name: 'Buenaventura Container Warehouse',
      description: 'Port staging depot packing multi-ton Pacific loads.',
    },
    hideout: {
      name: 'Jamundí Safe Villa',
      description: 'Discreet suburban hideout built with acoustic sweep gear.',
    },
  },
  node_kobe: {
    headquarters: {
      name: 'Kobe Honbu Clan Headquarters',
      description: 'Traditional tatami conference hall flanked by elder wakashu guards.',
    },
    office: {
      name: 'Stevedore Dispatch & Talent Office',
      description: 'Legitimate maritime labor and entertainment agency front.',
    },
    warehouse: {
      name: 'Hyogo Wharf Bonded Warehouse',
      description: 'Crane-served dockside storage guarding Pacific freight.',
    },
    hideout: {
      name: 'Sannomiya Back-Alley Hideout',
      description: 'Quiet tea-house annex used for covert clan meetings.',
    },
  },
  node_tokyo: {
    headquarters: {
      name: 'Ginza Executive Clan HQ',
      description: 'Brass-plaqued corporate floor wielding vast real-estate leverage.',
    },
    office: {
      name: 'Kabukicho Sokaiya Brokerage Office',
      description: 'Debt-collection and shareholder desk inside Bubble-Era banks.',
    },
    warehouse: {
      name: 'Tokyo Bay Logistics Warehouse',
      description: 'Automated port facility routing Pacific contraband.',
    },
    hideout: {
      name: 'Shinjuku Penthouse Safe House',
      description: 'High-rise bolthole buffered by private security retainers.',
    },
  },
};

export function getTerritoryVenues(
  territory: TerritoryNode,
  eraId: EraId,
): TerritoryVenue[] {
  const custom = TERRITORY_CUSTOM_VENUES[territory.id] ?? {};
  const regionTag =
    territory.region === 'Americas'
      ? eraId === '1920s'
        ? 'Brick District'
        : 'Metro Corridor'
      : territory.region === 'Mediterranean'
        ? 'Old Quarter'
        : territory.region === 'Asia'
          ? 'Harbor Ward'
          : 'Port Sector';

  return [
    {
      id: `${territory.id}_hq`,
      territoryId: territory.id,
      type: 'headquarters',
      label: 'Headquarters',
      name: custom.headquarters?.name ?? `${territory.name} Command HQ`,
      description:
        custom.headquarters?.description ??
        `Central command seat in ${territory.name} coordinating captains, enforcers, and turf diplomacy.`,
      warfareBonus: 8,
      stealthBonus: -4,
      heatShield: 2,
      incomeBonus: 6,
    },
    {
      id: `${territory.id}_office`,
      territoryId: territory.id,
      type: 'office',
      label: 'Front Office',
      name: custom.office?.name ?? `${territory.name} Front Office`,
      description:
        custom.office?.description ??
        `Legitimate-facing accounting and municipal brokerage desk in the ${regionTag}.`,
      warfareBonus: -4,
      stealthBonus: 6,
      heatShield: 8,
      incomeBonus: 14,
    },
    {
      id: `${territory.id}_warehouse`,
      territoryId: territory.id,
      type: 'warehouse',
      label: 'Warehouse',
      name: custom.warehouse?.name ?? `${territory.name} Freight Warehouse`,
      description:
        custom.warehouse?.description ??
        `Bulk contraband storage and smuggling marshalling yard defending ${territory.name} cargo.`,
      warfareBonus: 10,
      stealthBonus: 0,
      heatShield: 0,
      incomeBonus: 10,
    },
    {
      id: `${territory.id}_hideout`,
      territoryId: territory.id,
      type: 'hideout',
      label: 'Hideout',
      name: custom.hideout?.name ?? `${territory.name} Safe Hideout`,
      description:
        custom.hideout?.description ??
        `Unlisted bolthole and armory bunker built to evade task-force raids and stage covert ops.`,
      warfareBonus: 4,
      stealthBonus: 14,
      heatShield: 14,
      incomeBonus: 0,
    },
    {
      id: `${territory.id}_racket`,
      territoryId: territory.id,
      type: 'racket_venue',
      label: 'Territory Place',
      name: `${territory.racketType}`,
      description: `Primary street turf and signature revenue venue unique to ${territory.name}.`,
      warfareBonus: 12,
      stealthBonus: 4,
      heatShield: -4,
      incomeBonus: 12,
    },
  ];
}

export interface AssignmentEnvironmentPreview {
  successChance: number;
  injuryRiskPct: number;
  daysTotal: number;
  costClean: number;
  riskLevel: 'Low' | 'Moderate' | 'High' | 'Extreme';
  factors: {label: string; impact: string; positive: boolean}[];
}

export function evaluateAssignmentPreview(
  state: CampaignState,
  character: CharacterEntity,
  territory: TerritoryNode,
  venue: TerritoryVenue,
  actionId: AssignmentActionId,
  partnerFactionId?: string,
): AssignmentEnvironmentPreview {
  const def = ASSIGNMENT_DEFS.find((d) => d.actionId === actionId)!;
  const effStats = getEffectiveCharacterStats(character);
  const loadout = getCharacterLoadoutSummary(character);
  const leImpact = getLawEnforcementImpact(state.notoriety ?? 20);
  const ownerFaction = state.factions.find((f) => f.id === territory.controllerFactionId);
  const isOwnTurf = territory.controllerFactionId === state.playerFactionId;
  const vendettaActive =
    (!isOwnTurf && ownerFaction?.treatyStatus === 'Vendetta') ||
    state.factions.some((f) => f.treatyStatus === 'Vendetta');

  const factors: {label: string; impact: string; positive: boolean}[] = [];

  // Base from character stats
  const primVal = effStats[def.primaryStat];
  const secVal = effStats[def.secondaryStat];
  let chance = 44 + primVal * 1.9 + secVal * 1.0;
  factors.push({
    label: `${character.name} (${def.primaryStat}/${def.secondaryStat})`,
    impact: `+${Math.round(primVal * 1.9 + secVal)}%`,
    positive: true,
  });

  // Venue Fit
  const isPreferred = def.preferredVenues.includes(venue.type);
  if (isPreferred) {
    chance += 8;
    factors.push({
      label: `Venue Fit: ${venue.label}`,
      impact: '+8%',
      positive: true,
    });
  } else {
    chance -= 6;
    factors.push({
      label: `Off-Role Venue (${venue.label})`,
      impact: '-6%',
      positive: false,
    });
  }

  // Category-specific venue & gear bonuses
  if (def.category === 'Warfare') {
    const gearBoost = Math.round(loadout.combatPower * 1.7 + loadout.protection * 0.8);
    chance += gearBoost + venue.warfareBonus;
    if (gearBoost > 0) {
      factors.push({
        label: 'Armed Loadout & Armor',
        impact: `+${gearBoost}%`,
        positive: true,
      });
    }
    if (venue.warfareBonus !== 0) {
      factors.push({
        label: `${venue.name} Tactical Ground`,
        impact: `${venue.warfareBonus >= 0 ? '+' : ''}${venue.warfareBonus}%`,
        positive: venue.warfareBonus >= 0,
      });
    }
    if (hasDynastyPerk(state, 'street_legend')) {
      chance += 10;
      factors.push({label: 'Perk: Street Legend', impact: '+10%', positive: true});
    }
  } else if (def.category === 'Mission') {
    const concealBoost = Math.round(loadout.concealment * 1.3 + venue.stealthBonus * 0.7);
    chance += concealBoost;
    if (concealBoost !== 0) {
      factors.push({
        label: 'Concealment & Venue Cover',
        impact: `${concealBoost >= 0 ? '+' : ''}${concealBoost}%`,
        positive: concealBoost >= 0,
      });
    }
  } else {
    if (venue.incomeBonus > 0 && (actionId === 'front_audit' || actionId === 'stockpile_guard')) {
      const incShift = Math.round(venue.incomeBonus * 0.5);
      chance += incShift;
      factors.push({
        label: `${venue.label} Infrastructure`,
        impact: `+${incShift}%`,
        positive: true,
      });
    }
  }

  // Environmental Conditions: Local Heat, Notoriety, Defense, Economic Stability, Treaties
  const netHeat = Math.max(0, territory.localHeat - venue.heatShield);
  if (netHeat >= 35) {
    const heatPen = Math.round((netHeat - 25) * 0.35);
    chance -= heatPen;
    factors.push({
      label: `District Heat (${territory.localHeat}% vs ${venue.label} shield)`,
      impact: `-${heatPen}%`,
      positive: false,
    });
  } else if (venue.heatShield >= 10) {
    factors.push({
      label: `${venue.label} Heat Shield`,
      impact: '+5% cover',
      positive: true,
    });
    chance += 5;
  }

  if (state.notoriety >= 50) {
    const notorPen = state.notoriety >= 75 ? 14 : 7;
    chance -= notorPen;
    factors.push({
      label: `Law Enforcement: ${leImpact.tier}`,
      impact: `-${notorPen}%`,
      positive: false,
    });
  }

  if (!isOwnTurf) {
    const defPen = Math.round(territory.defense * 0.32);
    chance -= defPen;
    factors.push({
      label: `Rival Defense (${territory.defense}%)`,
      impact: `-${defPen}%`,
      positive: false,
    });

    if (ownerFaction?.treatyStatus === 'Vendetta') {
      chance -= 8;
      factors.push({
        label: `Active Vendetta w/ ${ownerFaction.shortName}`,
        impact: '-8% · High Ambush Risk',
        positive: false,
      });
    } else if (ownerFaction?.tradePact && def.actionId === 'backchannel_envoy') {
      chance += 12;
      factors.push({
        label: `Trade Pact w/ ${ownerFaction.shortName}`,
        impact: '+12%',
        positive: true,
      });
    }
  }

  if (state.economicStability < 45 && def.category === 'Task') {
    chance -= 6;
    factors.push({
      label: `Unstable Markets (${state.economicStability}%)`,
      impact: '-6%',
      positive: false,
    });
  } else if (state.economicStability >= 70 && def.actionId === 'front_audit') {
    chance += 6;
    factors.push({
      label: `Strong Market Stability (${state.economicStability}%)`,
      impact: '+6%',
      positive: true,
    });
  }

  if (character.role !== 'Boss' && character.opinionOfPlayer < 0) {
    chance -= 10;
    factors.push({
      label: `Disloyal Operative (${character.opinionOfPlayer} Opinion)`,
      impact: '-10% · Skim Risk',
      positive: false,
    });
  }

  if (hasDynastyPerk(state, 'bribed_precincts') && actionId === 'cool_precinct') {
    chance += 10;
    factors.push({label: 'Perk: Bribed Precincts', impact: '+10%', positive: true});
  }

  if (def.multiFactional && partnerFactionId) {
    const partner = state.factions.find((f) => f.id === partnerFactionId);
    if (partner && !partner.annexed) {
      const pactBonus =
        partner.treatyStatus === 'Blood Pact'
          ? 16
          : partner.treatyStatus === 'Truce' || partner.tradePact
            ? 10
            : partner.relationToPlayer >= 10
              ? 6
              : -8;
      chance += pactBonus;
      factors.push({
        label: `Partner Syndicate: ${partner.shortName} (${partner.treatyStatus})`,
        impact: `${pactBonus >= 0 ? `+${pactBonus}` : pactBonus}%`,
        positive: pactBonus >= 0,
      });
    }
  }

  const alignedLocalCount = (state.localGroups ?? []).filter(
    (g) => g.territoryId === territory.id && g.standing !== 'Independent',
  ).length;
  if (alignedLocalCount > 0) {
    const localBoost = Math.min(12, alignedLocalCount * 6);
    chance += localBoost;
    factors.push({
      label: `Aligned Local Crews/NPCs (${alignedLocalCount})`,
      impact: `+${localBoost}%`,
      positive: true,
    });
  }

  // Injury risk calculation from environment + warfare
  let injuryRiskPct =
    def.category === 'Warfare'
      ? 36
      : def.actionId === 'kidnap_broker' || def.actionId === 'sabotage_depot'
        ? 24
        : def.category === 'Mission'
          ? 16
          : 6;

  if (vendettaActive) injuryRiskPct += 14;
  if (state.notoriety >= 65) injuryRiskPct += 10;
  if (territory.localHeat >= 50) injuryRiskPct += 8;
  injuryRiskPct -= loadout.protection * 2 + (venue.type === 'hideout' ? 8 : 0);
  if (hasDynastyPerk(state, 'bulletproof_escort')) injuryRiskPct -= 10;
  injuryRiskPct = Math.max(3, Math.min(75, Math.round(injuryRiskPct)));

  const clampedChance = Math.max(18, Math.min(95, Math.round(chance)));
  const riskLevel: AssignmentEnvironmentPreview['riskLevel'] =
    injuryRiskPct >= 45
      ? 'Extreme'
      : injuryRiskPct >= 28
        ? 'High'
        : injuryRiskPct >= 14
          ? 'Moderate'
          : 'Low';

  const speedMod =
    (effStats.logistics >= 15 || effStats.cunning >= 16 ? -1 : 0) +
    (state.notoriety >= 75 ? 1 : 0);
  const daysTotal = Math.max(
    def.baseDays <= 2 ? 1 : 2,
    def.baseDays + speedMod,
  );

  return {
    successChance: clampedChance,
    injuryRiskPct,
    daysTotal,
    costClean: def.costClean,
    riskLevel,
    factors,
  };
}
