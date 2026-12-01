import {buildInitialEncounterSimState} from '../engine/encounterEngine';
import {getCharacterTraitEffects, TRAIT_CATALOG} from './traitCatalog';
import type {
  ActiveStreetEncounter,
  CampaignState,
  CharacterEntity,
  CharacterStats,
  ConfrontationFactor,
  EncounterOption,
  EncounterSimState,
  InventoryItem,
  TerritoryNode,
} from '../types/game';

function clampPct(n: number): number {
  return Math.max(15, Math.min(95, Math.round(n)));
}

function getLocalEffStatsAndGear(char: CharacterEntity): {
  stats: CharacterStats;
  combatPower: number;
  concealment: number;
  protection: number;
  equippedItems: InventoryItem[];
} {
  const traitFx = getCharacterTraitEffects(char.traits ?? []);
  const base = {
    cunning: char.stats.cunning + traitFx.statBonuses.cunning,
    ruthlessness: char.stats.ruthlessness + traitFx.statBonuses.ruthlessness,
    diplomacy: char.stats.diplomacy + traitFx.statBonuses.diplomacy,
    logistics: char.stats.logistics + traitFx.statBonuses.logistics,
    paranoia: char.stats.paranoia + traitFx.statBonuses.paranoia,
  };
  let combatPower = 0;
  let concealment = 0;
  let protection = 0;
  const equippedItems: InventoryItem[] = [];
  for (const item of char.inventory ?? []) {
    if (!item.equipped) continue;
    equippedItems.push(item);
    combatPower += item.combatPower;
    concealment += item.concealment;
    if (item.category === 'Protection') protection += item.combatPower;
    if (item.statBonuses.cunning) base.cunning += item.statBonuses.cunning;
    if (item.statBonuses.ruthlessness) base.ruthlessness += item.statBonuses.ruthlessness;
    if (item.statBonuses.diplomacy) base.diplomacy += item.statBonuses.diplomacy;
    if (item.statBonuses.logistics) base.logistics += item.statBonuses.logistics;
    if (item.statBonuses.paranoia) base.paranoia += item.statBonuses.paranoia;
  }
  return {
    stats: {
      cunning: Math.max(1, Math.min(25, base.cunning)),
      ruthlessness: Math.max(1, Math.min(25, base.ruthlessness)),
      diplomacy: Math.max(1, Math.min(25, base.diplomacy)),
      logistics: Math.max(1, Math.min(25, base.logistics)),
      paranoia: Math.max(1, Math.min(25, base.paranoia)),
    },
    combatPower,
    concealment,
    protection,
    equippedItems,
  };
}

interface EncounterBlueprintContext {
  char: CharacterEntity;
  node: TerritoryNode;
  venueName: string;
  counterpart?: CharacterEntity;
  counterpartFactionName?: string;
  relativeNpcLabel?: string;
}

interface EncounterBlueprint {
  templateId: string;
  title: string;
  category: ActiveStreetEncounter['category'];
  narrative: (ctx: EncounterBlueprintContext) => string;
}

function getRelativeNpcForCharacter(
  archetype: 'mafia' | 'camorra' | 'cartel' | 'yakuza',
  seed: number,
): string {
  const byArchetype: Record<'mafia' | 'camorra' | 'cartel' | 'yakuza', string[]> = {
    mafia: [
      'Brother-in-Law Sal (Trucking Union)',
      'Cousin Carmine (Neighborhood Bakery)',
      'Aunt Concetta (Parish Matriarch)',
      'Nephew Frankie (Billiard Parlor)',
    ],
    camorra: [
      'Cousin Gennaro (Harbor Butcher)',
      'Brother-in-Law Ciro (Espresso Bar)',
      'Zia Rosaria (Tenement Elder)',
      'Nephew Enzo (Dockside Mechanic)',
    ],
    cartel: [
      'Primo Mateo (Ranchero & Fleet)',
      'Cuñado Diego (Freight Depot)',
      'Tía Elena (Neighborhood Clinic)',
      'Sobrino Lucas (Border Messenger)',
    ],
    yakuza: [
      'Cousin Kenji (Izakaya Proprietor)',
      'Brother-in-Law Takeshi (Fish Market)',
      'Aunt Fumiko (Bathhouse Elder)',
      'Junior Protégé Haruto (Arcade Hall)',
    ],
  };
  const list = byArchetype[archetype] ?? byArchetype.mafia;
  return list[Math.abs(seed) % list.length];
}

const ENCOUNTER_BLUEPRINTS: EncounterBlueprint[] = [
  {
    templateId: 'patrol_stop',
    title: 'Plainclothes Patrol Box-In',
    category: 'Patrol Stop',
    narrative: ({char, node, venueName}) =>
      `Two plainclothes precinct detectives step out of an unmarked sedan as ${char.name} exits ${venueName} in ${node.name}, demanding to inspect the satchel and ledgers.`,
  },
  {
    templateId: 'rival_ambush',
    title: 'Rival Lookouts Close the Alley',
    category: 'Rival Ambush',
    narrative: ({char, node, venueName}) =>
      `Three armed spotters wearing rival colors seal the loading ramp behind ${venueName} in ${node.name}, blocking ${char.name}'s exit route.`,
  },
  {
    templateId: 'nervous_bookkeeper',
    title: 'Panicked Courier Threatens to Flip',
    category: 'Insider Crisis',
    narrative: ({char, node, venueName}) =>
      `Inside ${venueName} (${node.name}), a trembling sub-clerk holding duplicate payoff slips tells ${char.name} he plans to hand everything to federal prosecutors by morning.`,
  },
  {
    templateId: 'taskforce_sting',
    title: 'Unmarked Wiretap Van Outside',
    category: 'Task-Force Sting',
    narrative: ({char, node, venueName}) =>
      `Through the blinds of ${venueName} in ${node.name}, ${char.name} spots directional antennas trained straight onto the front door from a federal surveillance truck.`,
  },
  {
    templateId: 'customs_shakedown',
    title: 'Harbor & Union Inspector Extortion',
    category: 'Patrol Stop',
    narrative: ({char, node, venueName}) =>
      `A corrupt customs inspector blocks the gate at ${venueName} (${node.name}), threatening to impound tonight's manifest unless ${char.name} settles his "inspection fee" right now.`,
  },
  {
    templateId: 'street_cash_drop',
    title: 'Unguarded Rival Paymaster Satchel',
    category: 'Street Opportunity',
    narrative: ({char, node, venueName}) =>
      `Outside ${venueName} in ${node.name}, a rival collector ducks into a phone booth leaving a heavy leather cash satchel resting beside an open back door.`,
  },
  {
    templateId: 'turncoat_snitch',
    title: 'Turncoat Whispering at the Back Exit',
    category: 'Insider Crisis',
    narrative: ({char, node, venueName}) =>
      `${char.name} catches a low-level runner slipping coded notes under a brick near ${venueName} in ${node.name} while a precinct car idles across the avenue.`,
  },
  {
    templateId: 'desperate_brawlers',
    title: 'Hungry Street Toughs Demand Cut',
    category: 'Rival Ambush',
    narrative: ({char, node, venueName}) =>
      `With street markets squeezed tight around ${node.name}, four brass-knuckled local toughs corner ${char.name} outside ${venueName} demanding half the evening's envelope.`,
  },
  // Personal, Crew, Cross-Faction & Relative NPC Encounters
  {
    templateId: 'kin_precinct_squeeze',
    title: 'Blood Kin Detained Outside the Precinct',
    category: 'Family & Kin',
    narrative: ({char, node, venueName, relativeNpcLabel}) =>
      `Near ${venueName} in ${node.name}, plainclothes detectives haul ${relativeNpcLabel ?? 'a close family relative'} into a side alley—threatening to slap them with conspiracy charges unless ${char.name} intervenes before the paddy wagon arrives.`,
  },
  {
    templateId: 'capo_turf_clash',
    title: 'Own Crew Erupts Over Collection Blocks',
    category: 'Crew Friction',
    narrative: ({char, node, venueName, counterpart}) =>
      `Tempers boil over at ${venueName} in ${node.name}: ${counterpart ? `${counterpart.name} (${counterpart.role})` : 'a hotheaded lieutenant'} shoves past ${char.name} in front of street collectors, swearing somebody is skimming their avenue.`,
  },
  {
    templateId: 'rival_lieutenant_parley',
    title: 'Rival Captain Corners You for Backroom Terms',
    category: 'Cross-Faction',
    narrative: ({char, node, venueName, counterpart, counterpartFactionName}) =>
      `As rain slicks the curb outside ${venueName} in ${node.name}, ${counterpart ? `${counterpart.name} of ${counterpartFactionName ?? 'a rival house'}` : `a ${counterpartFactionName ?? 'rival'} captain`} steps out flanked by two gunmen—offering an off-book cargo split or demanding a sidewalk toll.`,
  },
  {
    templateId: 'neighborhood_elder_plea',
    title: 'Neighborhood Elder Pleads After Storefront Shakedown',
    category: 'Family & Kin',
    narrative: ({char, node, venueName, relativeNpcLabel, counterpartFactionName}) =>
      `${relativeNpcLabel ?? 'A lifelong neighborhood relative'} waits trembling inside ${venueName} (${node.name}) with a smashed storefront window—whispering that ${counterpartFactionName ?? 'rival'} collectors promised to burn the block unless someone stands up tonight.`,
  },
  {
    templateId: 'cross_faction_kin_crossing',
    title: 'Rival Boss’s Relative Spotted at Side Door',
    category: 'Cross-Faction',
    narrative: ({char, node, venueName, counterpartFactionName}) =>
      `Lookouts tip ${char.name} off behind ${venueName} in ${node.name}: a nephew married into ${counterpartFactionName ?? 'a rival syndicate'} is slipping out alone with unguarded gambling receipts.`,
  },
  {
    templateId: 'family_supper_wiretap',
    title: 'Sunday Table & Christening Surveillance',
    category: 'Family & Kin',
    narrative: ({char, node, venueName, relativeNpcLabel}) =>
      `Just blocks from ${venueName} in ${node.name}, ${relativeNpcLabel ?? 'family elders'} are hosting relatives for Sunday supper—when ${char.name} spots an unmarked coupe photographing guests on the front steps.`,
  },
  // Decision-Driven Confrontation Blueprints
  {
    templateId: 'kidnap_handoff',
    title: 'Abduction Ransom Drop & Counter-Trap',
    category: 'Rival Ambush',
    narrative: ({char, node, venueName}) =>
      `Following your kidnapping strike, the rival family's courier arrives near ${venueName} (${node.name}) with the ransom briefcase—but ${char.name} spots two tail cars lurking under the sodium lamps.`,
  },
  {
    templateId: 'bribe_sting',
    title: 'Internal Affairs & Bagman Cross-Check',
    category: 'Task-Force Sting',
    narrative: ({char, node, venueName}) =>
      `Days after your clean-cash bribe cleared channels in ${node.name}, an Internal Affairs auditor and nervous clerk summon ${char.name} near ${venueName} to verify the payoff trail—or snap a wiretap sting.`,
  },
  {
    templateId: 'hit_blowback',
    title: 'Escort Survivors Corner the Crew',
    category: 'Rival Ambush',
    narrative: ({char, node, venueName}) =>
      `Blowback from your street strike erupts outside ${venueName} in ${node.name}: surviving rival gunmen have blocked the street with a parked sedan and drawn iron on ${char.name}.`,
  },
  {
    templateId: 'turf_defector',
    title: 'Turncoat Demands Sanctuary & Guarantees',
    category: 'Insider Crisis',
    narrative: ({char, node, venueName}) =>
      `Your backchannel overtures in ${node.name} paid off—a rival lieutenant slips into ${venueName} ready to flip the district ledger, if ${char.name} can keep him alive and seal the deal before patrols sweep the block.`,
  },
];

export interface BuildEncounterOptions {
  forcedTemplateId?: string;
  triggerSource?: 'random' | 'decision';
  triggerLabel?: string;
  forcedTitle?: string;
  forcedNarrative?: string;
  offBookContext?: EncounterSimState['offBookContext'];
}

export function buildStreetEncounter(
  state: CampaignState,
  character: CharacterEntity,
  territory: TerritoryNode,
  venueName: string,
  seedOffset = 0,
  extra?: BuildEncounterOptions,
): ActiveStreetEncounter {
  const {stats, combatPower, concealment, protection, equippedItems} =
    getLocalEffStatsAndGear(character);
  const traitFx = getCharacterTraitEffects(character.traits ?? []);
  const ownerFac = state.factions.find((f) => f.id === territory.controllerFactionId);
  const isVendetta =
    (territory.controllerFactionId !== state.playerFactionId &&
      ownerFac?.treatyStatus === 'Vendetta') ||
    state.factions.some((f) => !f.annexed && f.treatyStatus === 'Vendetta');
  const worldFlags = state.worldFlags ?? [];
  const hasPerk = (id: string) =>
    (state.dynasty?.unlockedPerks ?? []).includes(id as never);

  const playerFac = state.factions.find((f) => f.id === state.playerFactionId);
  const crewPeers = state.characters.filter(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      c.id !== character.id &&
      c.role !== 'Corrupt Official',
  );
  const rivalFactions = state.factions.filter(
    (f) => f.id !== state.playerFactionId && !f.annexed,
  );
  const preferredRivalFac =
    (ownerFac && ownerFac.id !== state.playerFactionId ? ownerFac : undefined) ??
    rivalFactions[
      Math.abs(state.turnCount + state.day + seedOffset) % Math.max(1, rivalFactions.length)
    ];
  const rivalChars = preferredRivalFac
    ? state.characters.filter(
        (c) => c.factionId === preferredRivalFac.id && c.alive && c.role !== 'Corrupt Official',
      )
    : [];

  const byId = (id: string) => ENCOUNTER_BLUEPRINTS.find((b) => b.templateId === id)!;

  let bp: EncounterBlueprint | undefined = extra?.forcedTemplateId
    ? ENCOUNTER_BLUEPRINTS.find((b) => b.templateId === extra.forcedTemplateId)
    : undefined;

  if (!bp) {
    const candidates: EncounterBlueprint[] = [
      byId('kin_precinct_squeeze'),
      byId('neighborhood_elder_plea'),
      byId('family_supper_wiretap'),
    ];
    if (crewPeers.length > 0) {
      candidates.push(byId('capo_turf_clash'));
    }
    if (preferredRivalFac) {
      candidates.push(byId('rival_lieutenant_parley'), byId('cross_faction_kin_crossing'));
    }
    if (state.notoriety >= 45 || territory.localHeat >= 45) {
      candidates.push(byId('patrol_stop'), byId('taskforce_sting'), byId('customs_shakedown'));
    }
    if (isVendetta || territory.controllerFactionId !== state.playerFactionId) {
      candidates.push(byId('rival_ambush'), byId('street_cash_drop'));
    }
    if (state.economicStability < 58) {
      candidates.push(byId('desperate_brawlers'), byId('customs_shakedown'));
    }
    if (
      state.characters.some(
        (c) => c.factionId === state.playerFactionId && c.alive && c.opinionOfPlayer < 20,
      )
    ) {
      candidates.push(byId('nervous_bookkeeper'), byId('turncoat_snitch'));
    }

    const pickIdx =
      Math.abs(
        state.turnCount * 17 +
          state.day * 11 +
          character.name.length * 7 +
          territory.name.length * 5 +
          seedOffset,
      ) % candidates.length;
    bp = candidates[pickIdx];
  }

  let counterpartChar: CharacterEntity | undefined;
  let counterpartFaction: typeof preferredRivalFac | undefined;
  let relativeNpcLabel: string | undefined;

  if (bp.category === 'Crew Friction' && crewPeers.length > 0) {
    counterpartChar =
      [...crewPeers].sort((a, b) => a.opinionOfPlayer - b.opinionOfPlayer)[
        Math.abs(state.day + seedOffset) % crewPeers.length
      ] ?? crewPeers[0];
  } else if (bp.category === 'Cross-Faction' && preferredRivalFac) {
    counterpartFaction = preferredRivalFac;
    counterpartChar =
      rivalChars.find((c) => c.role !== 'Boss') ??
      rivalChars[0];
  } else if (bp.category === 'Family & Kin') {
    relativeNpcLabel = getRelativeNpcForCharacter(
      playerFac?.archetype ?? 'mafia',
      state.day + state.turnCount + character.name.length + seedOffset,
    );
    if (bp.templateId === 'neighborhood_elder_plea' && preferredRivalFac) {
      counterpartFaction = preferredRivalFac;
    }
  }

  // Compute all interacting factors across Traits, Characteristics, Inventory & Environment
  const injuredDays = character.injuredDays ?? 0;
  const woundPenalty = injuredDays > 0 ? Math.min(18, 8 + Math.floor(injuredDays / 2)) : 0;
  const paranoiaBonus = Math.max(0, Math.round((stats.paranoia - 10) * 1.1));
  const logisticsDiscount = Math.min(18, Math.max(0, (stats.logistics - 10) * 2));
  const killsIntimidation = Math.min(10, (character.kills ?? 0) * 2);
  const lowLoyaltyDrag =
    character.role !== 'Boss' && character.opinionOfPlayer < 0 ? 7 : 0;
  const madeGrit =
    character.madeStatus === 'Sworn Partner'
      ? 4
      : character.madeStatus === 'Made'
        ? 2
        : 0;

  const flagHeatRelief =
    (worldFlags.includes('Precinct Inside Source') ? 6 : 0) +
    (worldFlags.includes('Federal Wiretap Sealed') ? 6 : 0);
  const perkBribeBonus = hasPerk('bribed_precincts') ? 10 : 0;
  const perkLegendCombat = hasPerk('street_legend') ? 6 : 0;

  const heatDrag = Math.max(
    0,
    Math.round((territory.localHeat + state.notoriety * 0.45) * 0.22) - flagHeatRelief,
  );
  const stabilityMod =
    state.economicStability < 45 ? -5 : state.economicStability >= 70 ? 4 : 0;

  const totalBribeDiscount = Math.min(
    55,
    traitFx.bribeDiscountPct + logisticsDiscount + perkBribeBonus,
  );
  const bribeCost = Math.max(
    400,
    Math.round((1100 + territory.localHeat * 10) * (1 - totalBribeDiscount / 100)),
  );

  const bluffOdds = clampPct(
    42 +
      stats.diplomacy * 2.0 +
      stats.cunning * 0.9 +
      traitFx.bluffBonus +
      Math.min(6, concealment) -
      (concealment < 0 ? Math.abs(concealment) * 2 : 0) -
      heatDrag * 0.6 -
      lowLoyaltyDrag +
      madeGrit +
      stabilityMod,
  );
  const evadeOdds = clampPct(
    40 +
      stats.cunning * 1.9 +
      paranoiaBonus +
      Math.max(-5, concealment) * 2.3 +
      traitFx.evadeBonus -
      woundPenalty -
      heatDrag * 0.5 -
      lowLoyaltyDrag,
  );
  const bribeOdds = clampPct(
    66 +
      stats.diplomacy * 1.3 +
      logisticsDiscount * 0.5 +
      perkBribeBonus * 0.6 -
      (state.notoriety >= 75 ? 10 : 0) +
      (worldFlags.includes('Reformed Double-Entry Audit') ? 6 : 0),
  );
  const strikeOdds = clampPct(
    38 +
      stats.ruthlessness * 1.9 +
      combatPower * 2.3 +
      killsIntimidation +
      traitFx.combatBonus +
      perkLegendCombat +
      madeGrit -
      woundPenalty -
      territory.defense * 0.15,
  );

  // Build transparent Factor Breakdown for the UI
  const factorBreakdown: ConfrontationFactor[] = [];

  for (const tName of character.traits ?? []) {
    const tDef = TRAIT_CATALOG[tName];
    if (tDef) {
      factorBreakdown.push({
        category: 'Trait',
        label: tDef.name,
        impact: tDef.summary,
        tone:
          tDef.polarity === 'positive'
            ? 'positive'
            : tDef.polarity === 'flaw'
              ? 'negative'
              : 'neutral',
      });
    } else {
      factorBreakdown.push({
        category: 'Trait',
        label: tName,
        impact: 'Active personal trait',
        tone: 'neutral',
      });
    }
  }

  factorBreakdown.push({
    category: 'Characteristic',
    label: `Cun ${stats.cunning} · Ruth ${stats.ruthlessness} · Dip ${stats.diplomacy} · Log ${stats.logistics} · Par ${stats.paranoia}`,
    impact: `${paranoiaBonus > 0 ? `+${paranoiaBonus}% Spot ` : ''}${logisticsDiscount > 0 ? `-${logisticsDiscount}% Bribe ` : ''}${killsIntimidation > 0 ? `+${killsIntimidation}% Dread` : ''}`.trim() || 'Baseline dossier stats',
    tone: 'neutral',
  });

  if (injuredDays > 0) {
    factorBreakdown.push({
      category: 'Characteristic',
      label: `Active Wounds (${injuredDays}d)`,
      impact: `-${woundPenalty}% Evade & Combat`,
      tone: 'negative',
    });
  }
  if (lowLoyaltyDrag > 0) {
    factorBreakdown.push({
      category: 'Characteristic',
      label: `Disloyal Operative (${character.opinionOfPlayer} Opinion)`,
      impact: `-${lowLoyaltyDrag}% Composure`,
      tone: 'negative',
    });
  } else if (madeGrit > 0) {
    factorBreakdown.push({
      category: 'Characteristic',
      label: `${character.madeStatus} Standing`,
      impact: `+${madeGrit}% Grit`,
      tone: 'positive',
    });
  }

  if (equippedItems.length > 0) {
    for (const item of equippedItems) {
      const parts: string[] = [];
      if (item.combatPower > 0) parts.push(`+${item.combatPower} Combat`);
      if (item.category === 'Protection') parts.push(`-${Math.ceil(item.combatPower / 2)}d Wounds`);
      if (item.concealment !== 0) {
        parts.push(`${item.concealment > 0 ? `+${item.concealment}` : item.concealment} Conceal`);
      }
      factorBreakdown.push({
        category: 'Inventory',
        label: item.name,
        impact: parts.join(' · ') || item.category,
        tone: item.concealment < 0 && bp.category !== 'Rival Ambush' ? 'neutral' : 'positive',
      });
    }
  } else {
    factorBreakdown.push({
      category: 'Inventory',
      label: 'Unarmed / No Protection Equipped',
      impact: 'No weapon or armor edge',
      tone: 'negative',
    });
  }

  if (counterpartChar && bp.category === 'Crew Friction') {
    factorBreakdown.push({
      category: 'Environment',
      label: `Crew Counterpart: ${counterpartChar.name} (${counterpartChar.opinionOfPlayer} Opinion)`,
      impact: counterpartChar.opinionOfPlayer < 0 ? 'Tense internal ego' : 'Reachable brother-in-arms',
      tone: counterpartChar.opinionOfPlayer < 0 ? 'negative' : 'positive',
    });
  }
  if (counterpartFaction) {
    factorBreakdown.push({
      category: 'Environment',
      label: `${counterpartFaction.shortName} (${counterpartFaction.treatyStatus} · Rel ${counterpartFaction.relationToPlayer})`,
      impact: counterpartChar ? `Led on scene by ${counterpartChar.name}` : 'Rival territorial presence',
      tone: counterpartFaction.relationToPlayer < 0 ? 'negative' : 'neutral',
    });
  }
  if (relativeNpcLabel) {
    factorBreakdown.push({
      category: 'Environment',
      label: `Relative NPC: ${relativeNpcLabel}`,
      impact: 'Civilian blood tie raises personal stakes',
      tone: 'neutral',
    });
  }

  factorBreakdown.push({
    category: 'Environment',
    label: `${territory.name} (Heat ${territory.localHeat}% · Notoriety ${state.notoriety}%)`,
    impact: heatDrag > 0 ? `-${heatDrag} Street Drag` : 'Clean street cover',
    tone: heatDrag >= 12 ? 'negative' : 'neutral',
  });
  if (isVendetta) {
    factorBreakdown.push({
      category: 'Environment',
      label: 'Active Syndicate Vendetta',
      impact: 'High escalation & ambush tension',
      tone: 'negative',
    });
  }
  if (flagHeatRelief > 0) {
    factorBreakdown.push({
      category: 'Environment',
      label: 'Covert World Assets',
      impact: `-${flagHeatRelief} Scrutiny Drag`,
      tone: 'positive',
    });
  }

  const options: EncounterOption[] = [
    {
      id: 'opt_bluff',
      approach: 'bluff',
      label:
        bp.category === 'Street Opportunity'
          ? 'Distract Handler & Lift Satchel'
          : bp.category === 'Crew Friction'
            ? `Broker Fair Block Split With ${counterpartChar?.name ?? 'Crewmate'}`
            : bp.category === 'Cross-Faction'
              ? `Propose Quiet Off-Book Split With ${counterpartFaction?.shortName ?? 'Rivals'}`
              : bp.category === 'Family & Kin'
                ? 'Shield Relatives & Smooth Over With Family Alibi'
                : bp.templateId === 'bribe_sting'
                  ? 'Present Shell Invoices & Calm Auditor'
                  : 'Talk Your Way Out (Cover Story)',
      detail: `Diplomacy ${stats.diplomacy} · Cunning ${stats.cunning} · Conceal ${concealment >= 0 ? `+${concealment}` : concealment}`,
      odds: bluffOdds,
    },
    {
      id: 'opt_evade',
      approach: 'evade',
      label:
        bp.category === 'Street Opportunity'
          ? 'Shadow the Handler Back to His Vault'
          : bp.category === 'Family & Kin'
            ? `Slip ${relativeNpcLabel?.split(' (')[0] ?? 'Kin'} Out Through the Service Alley`
            : 'Slip Through Alley & Ditch Tail',
      detail: `Cunning ${stats.cunning} · Paranoia ${stats.paranoia} · Conceal ${concealment >= 0 ? `+${concealment}` : concealment}${woundPenalty > 0 ? ` · Wounded -${woundPenalty}%` : ''}`,
      odds: evadeOdds,
    },
    {
      id: 'opt_bribe',
      approach: 'bribe',
      label:
        bp.category === 'Family & Kin'
          ? `Settle Kin’s Burden & Buy Silence ($${bribeCost.toLocaleString()} Clean)`
          : bp.category === 'Crew Friction'
            ? `Slide Peace Envelope ($${bribeCost.toLocaleString()} Clean)`
            : `Palm Cash Payoff ($${bribeCost.toLocaleString()} Clean)`,
      detail: `Logistics/Trait Discount ${totalBribeDiscount}% · Cools Heat & Strengthens Bonds`,
      odds: bribeOdds,
      costClean: bribeCost,
    },
    {
      id: 'opt_strike',
      approach: 'strike',
      label:
        bp.category === 'Insider Crisis'
          ? 'Break Kneecaps & Silence Them Cold'
          : bp.category === 'Crew Friction'
            ? 'Put Gun on the Table & Enforce Pecking Order'
            : bp.category === 'Family & Kin'
              ? 'Send Armed Escort to Make an Example'
              : 'Draw Iron & Force Through',
      detail: `Ruthlessness ${stats.ruthlessness} · Gear Combat +${combatPower} · Armor +${protection}`,
      odds: strikeOdds,
    },
  ];

  // Car Thief 5 Inventory-Unlocked Tactical Option!
  const hasItem = (catalogIds: string[]) =>
    equippedItems.find((i) => catalogIds.includes(i.catalogId));

  const docPass = hasItem(['doc_diplomatic_pass', 'doc_forged_passport']);
  const docLedger = hasItem(['doc_bribe_ledger']);
  const toolWiretap = hasItem(['tool_wiretap_rig']);
  const toolLockpick = hasItem(['tool_lockpick_kit']);
  const toolBlast = hasItem(['tool_blasting_kit']);
  const wpnSilenced = hasItem(['wpn_silenced_beretta']);

  if (docPass && (bp.category === 'Patrol Stop' || bp.templateId === 'kidnap_handoff' || bp.templateId === 'bribe_sting')) {
    options.unshift({
      id: 'opt_gear_pass',
      approach: 'inventory_special',
      label: `[Gear] Flash ${docPass.name}`,
      detail: 'Inventory-unlocked diplomatic immunity bluff · Zero cash spent, drops Heat',
      odds: clampPct(bluffOdds + 18),
      requiredItemName: docPass.name,
      requiredItemCatalogId: docPass.catalogId,
    });
  } else if (docLedger && (bp.templateId === 'bribe_sting' || bp.category === 'Patrol Stop' || bp.category === 'Task-Force Sting')) {
    options.unshift({
      id: 'opt_gear_ledger',
      approach: 'inventory_special',
      label: `[Gear] Cite ${docLedger.name}`,
      detail: 'Inventory-unlocked precinct retainer proof · Forces brass to stand down',
      odds: clampPct(bribeOdds + 15),
      requiredItemName: docLedger.name,
      requiredItemCatalogId: docLedger.catalogId,
    });
  } else if (toolWiretap && (bp.category === 'Task-Force Sting' || bp.templateId === 'kidnap_handoff' || bp.category === 'Insider Crisis')) {
    options.unshift({
      id: 'opt_gear_wiretap',
      approach: 'inventory_special',
      label: `[Gear] Spoof Radios w/ ${toolWiretap.name}`,
      detail: 'Inventory-unlocked counter-surveillance trick · Scrambles tails cleanly',
      odds: clampPct(evadeOdds + 17),
      requiredItemName: toolWiretap.name,
      requiredItemCatalogId: toolWiretap.catalogId,
    });
  } else if (toolLockpick) {
    options.unshift({
      id: 'opt_gear_lockpick',
      approach: 'inventory_special',
      label: `[Gear] Pick Rear Door w/ ${toolLockpick.name}`,
      detail: 'Inventory-unlocked silent exit · Slips past cordons without noise',
      odds: clampPct(evadeOdds + 15),
      requiredItemName: toolLockpick.name,
      requiredItemCatalogId: toolLockpick.catalogId,
    });
  } else if (wpnSilenced) {
    options.unshift({
      id: 'opt_gear_silenced',
      approach: 'inventory_special',
      label: `[Gear] Silent Drop w/ ${wpnSilenced.name}`,
      detail: 'Inventory-unlocked suppressed takedown · Wins showdown with minimal Notoriety',
      odds: clampPct(strikeOdds + 14),
      requiredItemName: wpnSilenced.name,
      requiredItemCatalogId: wpnSilenced.catalogId,
    });
  } else if (toolBlast && bp.category === 'Rival Ambush') {
    options.unshift({
      id: 'opt_gear_blast',
      approach: 'inventory_special',
      label: `[Gear] Blow Exit Charge w/ ${toolBlast.name}`,
      detail: 'Inventory-unlocked shock breach · Shatters ambushers & spikes Dread',
      odds: clampPct(strikeOdds + 16),
      requiredItemName: toolBlast.name,
      requiredItemCatalogId: toolBlast.catalogId,
    });
  }

  // Car Thief 5 Signature: Trait-Unlocked Special Tactical Option!
  const charTraits = character.traits ?? [];
  if (
    charTraits.includes('Silver-Tongued') ||
    charTraits.includes('Silver-Tongued Fixer') ||
    charTraits.includes('Politically Connected')
  ) {
    options.unshift({
      id: 'opt_trait_silver',
      approach: 'trait_special',
      label: '[Trait] Drop Precinct Commissioner’s Name',
      detail: 'Trait-unlocked bluff using political connections · +Respect, -Heat',
      odds: clampPct(bluffOdds + 16),
      requiredTrait: charTraits.find((t) =>
        ['Silver-Tongued', 'Silver-Tongued Fixer', 'Politically Connected'].includes(t),
      ),
    });
  } else if (
    charTraits.includes('Ledger Savant') ||
    charTraits.includes('Calculating Architect')
  ) {
    options.unshift({
      id: 'opt_trait_ledger',
      approach: 'trait_special',
      label: '[Trait] Produce Counter-Signed Shell Receipts',
      detail: 'Trait-unlocked paper shield · Clears scrutiny and pockets skimmed cash',
      odds: clampPct(bluffOdds + 15),
      requiredTrait: charTraits.find((t) =>
        ['Ledger Savant', 'Calculating Architect'].includes(t),
      ),
    });
  } else if (
    charTraits.includes('Street-Hardened') ||
    charTraits.includes('Ruthless Enforcer') ||
    charTraits.includes('Cold Executioner')
  ) {
    options.unshift({
      id: 'opt_trait_hardened',
      approach: 'trait_special',
      label: '[Trait] Cold Stare & Dead-Drop Ultimatum',
      detail: 'Trait-unlocked intimidation · Forces targets to back down without gunfire',
      odds: clampPct(strikeOdds + 14),
      requiredTrait: charTraits.find((t) =>
        ['Street-Hardened', 'Ruthless Enforcer', 'Cold Executioner'].includes(t),
      ),
    });
  } else if (
    charTraits.includes('Ice in the Veins') ||
    charTraits.includes('Quiet Operator') ||
    charTraits.includes('Streetwise')
  ) {
    options.unshift({
      id: 'opt_trait_ghost',
      approach: 'trait_special',
      label: '[Trait] Vanish Through Boiler-Room Chute',
      detail: 'Trait-unlocked clean escape · Zero heat spike',
      odds: clampPct(evadeOdds + 16),
      requiredTrait: charTraits.find((t) =>
        ['Ice in the Veins', 'Quiet Operator', 'Streetwise'].includes(t),
      ),
    });
  }

  const baseEnc: ActiveStreetEncounter = {
    id: `enc_${Date.now()}_${seedOffset}`,
    templateId: bp.templateId,
    title: extra?.forcedTitle ?? bp.title,
    category: bp.category,
    triggerSource: extra?.triggerSource ?? 'random',
    triggerLabel:
      extra?.triggerLabel ??
      (bp.category === 'Family & Kin'
        ? 'Neighborhood & Kin Tie'
        : bp.category === 'Crew Friction'
          ? 'Crew Pecking Order'
          : bp.category === 'Cross-Faction'
            ? 'Cross-Faction Street Meeting'
            : bp.category === 'Insider Crisis'
              ? 'Internal Syndicate Friction'
              : 'Random Street Confrontation'),
    characterId: character.id,
    counterpartCharacterId: counterpartChar?.id,
    counterpartFactionId: counterpartFaction?.id,
    relativeNpcLabel,
    territoryId: territory.id,
    venueName,
    stage: 1,
    tensionLabel: isVendetta || state.notoriety >= 65 ? 'Cornered' : 'Tense',
    narrative:
      extra?.forcedNarrative ??
      bp.narrative({
        char: character,
        node: territory,
        venueName,
        counterpart: counterpartChar,
        counterpartFactionName: counterpartFaction?.shortName,
        relativeNpcLabel,
      }),
    environmentTag: `${territory.name} · Heat ${territory.localHeat}% · Notoriety ${state.notoriety}%${isVendetta ? ' · VENDETTA ACTIVE' : ''}`,
    factorBreakdown,
    options: options.slice(0, 5),
    resolvedOutcome: null,
  };

  baseEnc.simState = buildInitialEncounterSimState(
    state,
    baseEnc,
    character,
    territory,
    extra?.offBookContext,
  );
  return baseEnc;
}

export function buildEscalatedStage2(
  encounter: ActiveStreetEncounter,
  character: CharacterEntity,
  territory: TerritoryNode,
  state: CampaignState,
  failedApproachLabel: string,
): ActiveStreetEncounter {
  const {stats, combatPower, concealment, protection} = getLocalEffStatsAndGear(character);
  const traitFx = getCharacterTraitEffects(character.traits ?? []);
  const logisticsDiscount = Math.min(18, Math.max(0, (stats.logistics - 10) * 2));
  const totalDiscount = Math.min(55, traitFx.bribeDiscountPct + logisticsDiscount);
  const heavyBribe = Math.max(
    800,
    Math.round(1800 * (1 - totalDiscount / 100)),
  );
  const woundPenalty =
    (character.injuredDays ?? 0) > 0
      ? Math.min(16, 6 + Math.floor((character.injuredDays ?? 0) / 2))
      : 0;

  const options: EncounterOption[] = [
    {
      id: 'opt_s2_bribe',
      approach: 'bribe',
      label: `Throw Emergency Cash ($${heavyBribe.toLocaleString()} Clean)`,
      detail: `Last-chance payoff · Discount ${totalDiscount}%`,
      odds: clampPct(74 + stats.diplomacy + logisticsDiscount * 0.4),
      costClean: heavyBribe,
    },
    {
      id: 'opt_s2_evade',
      approach: 'evade',
      label: 'Bolt Through Fire Escape & Alleyways',
      detail: `Cunning ${stats.cunning} · Paranoia ${stats.paranoia} · Conceal ${concealment}`,
      odds: clampPct(
        38 + stats.cunning * 1.9 + concealment * 2.1 + traitFx.evadeBonus - woundPenalty,
      ),
    },
    {
      id: 'opt_s2_strike',
      approach: 'strike',
      label: 'Shoot Your Way Out',
      detail: `Flashpoint gunfight · Combat +${combatPower}, Armor +${protection}`,
      odds: clampPct(
        42 +
          stats.ruthlessness * 1.9 +
          combatPower * 2.5 +
          protection * 0.8 +
          traitFx.combatBonus -
          woundPenalty,
      ),
    },
  ];

  return {
    ...encounter,
    stage: 2,
    tensionLabel: 'Flashpoint',
    narrative: `${failedApproachLabel} — They aren't buying it! Weapons shift under coats and radios crackle outside ${encounter.venueName} in ${territory.name}. ${character.name} has three seconds to break clear before the trap snaps shut.`,
    environmentTag: `ESCALATED STAGE 2 · Heat ${territory.localHeat}% · Notoriety ${state.notoriety}%`,
    options,
  };
}
