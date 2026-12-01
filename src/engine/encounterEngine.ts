import {getCharacterTraitEffects, grantTraitToList, removeTraitFromList} from '../data/traitCatalog';
import type {EncounterStepAiResponse} from '../services/backgroundAi';
import type {
  ActiveStreetEncounter,
  BossOperationType,
  CampaignState,
  CapabilityId,
  CharacterEntity,
  ChronicleEntry,
  EncounterBeatLog,
  EncounterMode,
  EncounterOutcome,
  EncounterOutcomeTier,
  EncounterParticipant,
  EncounterSimState,
  HierarchySanction,
  MicroEncounterOption,
  TerritoryNode,
} from '../types/game';
import {evaluateHierarchyAuthorization, getPlayerCareer} from './progression';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function deriveEncounterMode(
  enc: ActiveStreetEncounter,
  opType?: BossOperationType,
): EncounterMode {
  if (opType === 'shootout') return 'Shootout';
  if (opType === 'fight') return 'Altercation';
  if (opType === 'shakedown') return 'Shakedown';
  if (opType === 'kidnapping') return 'Ambush';
  if (opType === 'hit') return 'Ambush';
  if (enc.category === 'Patrol Stop' || enc.category === 'Task-Force Sting') {
    return 'Chase & Escape';
  }
  if (enc.category === 'Rival Ambush') return 'Ambush';
  if (enc.category === 'Insider Crisis') return 'Interrogation';
  if (enc.category === 'Crew Friction' || enc.category === 'Cross-Faction') {
    return 'Standoff';
  }
  return 'Standoff';
}

function buildInitialParticipants(
  enc: ActiveStreetEncounter,
  counterpart?: CharacterEntity,
  opType?: BossOperationType,
): EncounterParticipant[] {
  if (opType === 'hit' && counterpart) {
    return [
      {
        id: 'p_target',
        name: counterpart.name,
        role: counterpart.role,
        status: 'Ready',
        weapon: counterpart.role === 'Boss' ? 'Concealed .38 Special' : 'Pocket Pistol',
        distance: 'Mid',
        alertness: 'Alert',
        intent: 'Reaching inside coat while scanning exits',
      },
      {
        id: 'p_escort',
        name: 'Bodyguard Escort',
        role: 'Escort Gunman',
        status: 'Pressing',
        weapon: 'Submachine / Heavy Pistol',
        distance: 'Mid',
        alertness: 'Focused',
        intent: 'Stepping between you and the target',
      },
    ];
  }
  if (enc.category === 'Patrol Stop') {
    return [
      {
        id: 'p_det_lead',
        name: 'Sgt. Callahan',
        role: 'Plainclothes Detective',
        status: 'Pressing',
        weapon: 'Service Revolver & Flashlight',
        distance: 'Close',
        alertness: 'Focused',
        intent: 'Demanding papers and opening satchel',
      },
      {
        id: 'p_det_wing',
        name: 'Officer Morales',
        role: 'Beat Partner',
        status: 'Ready',
        weapon: 'Nightstick & Service Pistol',
        distance: 'Mid',
        alertness: 'Alert',
        intent: 'Cutting off the rear curb toward patrol sedan',
      },
    ];
  }
  if (enc.category === 'Task-Force Sting') {
    return [
      {
        id: 'p_fed_lead',
        name: 'Agent Vance',
        role: 'Federal Task-Force',
        status: 'Ready',
        weapon: 'Concealed Automatic & Wiretap Badge',
        distance: 'Mid',
        alertness: 'Focused',
        intent: 'Recording audio and holding exit sightlines',
      },
      {
        id: 'p_clerk_wire',
        name: 'Nervous Informant',
        role: 'Cooperating Witness',
        status: 'Staggered',
        weapon: 'Unarmed (Wired)',
        distance: 'Close',
        alertness: 'Flustered',
        intent: 'Trying to elicit an incriminating confession',
      },
    ];
  }
  if (enc.category === 'Insider Crisis') {
    return [
      {
        id: 'p_insider',
        name: counterpart?.name ?? 'Panicked Courier',
        role: counterpart?.role ?? 'Bookkeeper',
        status: 'Ready',
        weapon: 'Concealed Switchblade',
        distance: 'Close',
        alertness: 'Flustered',
        intent: 'Clutching duplicate ledger near the back door',
      },
    ];
  }
  if (enc.category === 'Crew Friction' || enc.category === 'Cross-Faction') {
    return [
      {
        id: 'p_captain',
        name: counterpart?.name ?? 'Rival Lieutenant',
        role: counterpart?.role ?? 'Capo',
        status: 'Pressing',
        weapon: 'Holstered Sidearm & Brass Knuckles',
        distance: 'Close',
        alertness: 'Focused',
        intent: 'Testing nerve in front of street witnesses',
      },
      {
        id: 'p_heavy',
        name: 'Street Enforcer',
        role: 'Enforcer',
        status: 'Ready',
        weapon: 'Tire Iron / Switchblade',
        distance: 'Close',
        alertness: 'Alert',
        intent: 'Blocking the door frame behind his boss',
      },
    ];
  }
  return [
    {
      id: 'p_gun_1',
      name: counterpart?.name ?? 'Lead Gunman',
      role: counterpart?.role ?? 'Ambusher',
      status: 'Pressing',
      weapon: opType === 'fight' ? 'Wrapped Knuckles & Razor' : 'Short-Barrel Revolver',
      distance: 'Close',
      alertness: 'Focused',
      intent: 'Closing distance to pin you against brick',
    },
    {
      id: 'p_gun_2',
      name: 'Corner Lookout',
      role: 'Street Runner',
      status: 'Ready',
      weapon: 'Switchblade',
      distance: 'Mid',
      alertness: 'Alert',
      intent: 'Watching the avenue and shouting blocks',
    },
  ];
}

function buildInitialOptions(
  char: CharacterEntity,
  enc: ActiveStreetEncounter,
  participants: EncounterParticipant[],
  env: EncounterSimState['environment'],
): MicroEncounterOption[] {
  const options: MicroEncounterOption[] = [];
  const equipped = (char.inventory ?? []).filter((i) => i.equipped);
  const firstWeapon = equipped.find((i) => i.category === 'Weapon');
  const firstTool = equipped.find(
    (i) => i.category === 'Tool' || i.category === 'Document',
  );
  const firstTrait = char.traits?.[0];

  if (firstWeapon) {
    options.push({
      id: `opt_wpn_${firstWeapon.id}`,
      label: `Draw ${firstWeapon.name} for Leverage`,
      detail: `Snap ${firstWeapon.name} into play (${firstWeapon.combatPower > 0 ? `+${firstWeapon.combatPower} Combat` : 'Quick Draw'}) against ${participants[0]?.name ?? 'lead threat'}.`,
      tacticType: 'inventory',
      linkedTraits: [],
      linkedItems: [firstWeapon.name],
      riskHint: 'High Escalation',
    });
  } else {
    options.push({
      id: 'opt_brawl_strike',
      label: 'Drive Elbow & Grab Immediate Cover',
      detail: `Close fast on ${participants[0]?.name ?? 'closest threat'} using Ruthlessness (${char.stats.ruthlessness}) to break their grip.`,
      tacticType: 'combat',
      linkedTraits: [],
      linkedItems: [],
      riskHint: 'Injury Risk',
    });
  }

  if (firstTrait) {
    options.push({
      id: 'opt_trait_edge',
      label: `Exploit "${firstTrait}" Instinct`,
      detail: `Lean into ${firstTrait} to read ${participants[0]?.name ?? 'opposition'} and turn the moment before steel clears.`,
      tacticType: 'trait',
      linkedTraits: [firstTrait],
      linkedItems: [],
      riskHint: 'Calculated Move',
    });
  }

  if (firstTool) {
    options.push({
      id: `opt_tool_${firstTool.id}`,
      label: `Deploy ${firstTool.name}`,
      detail: `Use ${firstTool.name} (${firstTool.category}) to alter positioning, flash false credentials, or obscure the alley.`,
      tacticType: 'inventory',
      linkedTraits: [],
      linkedItems: [firstTool.name],
      riskHint: 'Tactical Edge',
    });
  } else {
    options.push({
      id: 'opt_bluff_stall',
      label: 'Cold Bluff & Verbal Misdirection',
      detail: `Use Diplomacy (${char.stats.diplomacy}) to stall, split their focus, and lower tension without drawing attention.`,
      tacticType: 'bluff',
      linkedTraits: char.traits.includes('Silver-Tongued') ? ['Silver-Tongued'] : [],
      linkedItems: [],
      riskHint: 'Moderate Risk',
    });
  }

  options.push({
    id: 'opt_evade_break',
    label: `Slip Toward ${env.escapeRoutes[0] ?? 'Service Corridor'}`,
    detail: `Test Cunning (${char.stats.cunning}) and footing to peel into cover or create distance toward an exit.`,
    tacticType: 'escape',
    linkedTraits: [],
    linkedItems: [],
    riskHint: 'Exposes Back if Caught',
  });

  if (enc.category === 'Patrol Stop' || enc.category === 'Cross-Faction' || enc.category === 'Crew Friction') {
    options.push({
      id: 'opt_quiet_envelope',
      label: 'Pass $450 Clean Cash Under Jacket',
      detail: 'Offer quiet grease before voices draw passersby or backup cars.',
      tacticType: 'bribe',
      linkedTraits: [],
      linkedItems: [],
      riskHint: 'Costs Clean Cash',
      costClean: 450,
    });
  }

  return options.slice(0, 4);
}

export function buildInitialEncounterSimState(
  state: CampaignState,
  enc: ActiveStreetEncounter,
  char: CharacterEntity,
  node: TerritoryNode,
  offBookContext?: EncounterSimState['offBookContext'],
): EncounterSimState {
  const counterpart = enc.counterpartCharacterId
    ? state.characters.find((c) => c.id === enc.counterpartCharacterId && c.alive)
    : undefined;
  const mode = deriveEncounterMode(enc, offBookContext?.operationType);
  const participants = buildInitialParticipants(
    enc,
    counterpart,
    offBookContext?.operationType,
  );

  const injuryDrag = Math.min(45, (char.injuredDays ?? 0) * 3);
  const baseHp = clamp(100 - injuryDrag, 40, 100);
  const baseStamina = clamp(100 - Math.round((char.fatigue ?? 12) * 0.6), 45, 100);
  const composure = char.composure ?? 78;
  const initialMental: EncounterSimState['playerVitals']['mentalState'] =
    composure < 40
      ? 'Shaken'
      : (char.traits ?? []).includes('Hotheaded')
        ? 'Adrenaline'
        : 'Calm';

  const environment: EncounterSimState['environment'] = {
    lighting: state.eraId === '1920s' ? 'Gaslamp & Wet Cobbles' : 'Sodium Streetlights & Neon',
    terrainAndCover: `${enc.venueName} threshold · parked sedans, brick pilings, narrow service entry`,
    bystanders:
      node.localHeat >= 50 || enc.category === 'Patrol Stop'
        ? 'Civilians Watching'
        : 'None',
    lawProximityPct: clamp(Math.round(node.localHeat * 0.6 + (enc.category === 'Patrol Stop' ? 28 : 8)), 10, 90),
    witnessRiskPct: clamp(
      Math.round(node.localHeat * 0.45 + (offBookContext?.isOffBook ? 22 : 12)),
      8,
      85,
    ),
    hazards: [
      node.localHeat >= 45 ? 'Frequent squad-car sweeps' : 'Echoing narrow alleyway',
      enc.relativeNpcLabel ? `Bystander kin risk: ${enc.relativeNpcLabel}` : 'Slick pavement footing',
    ],
    escapeRoutes: ['Side service corridor', 'Roof fire escape / loading dock'],
  };

  const activeItemsAvailable = (char.inventory ?? []).map((item) => ({
    itemId: item.id,
    name: item.name,
    category: item.category,
    stateNote: item.equipped ? 'Equipped & ready' : 'Stowed in coat/satchel',
  }));

  return {
    phase: 'active',
    stepNumber: 1,
    encounterMode: mode,
    tensionLabel:
      enc.tensionLabel === 'Flashpoint'
        ? 'Flashpoint'
        : enc.tensionLabel === 'Cornered'
          ? 'Desperate'
          : 'Escalating',
    playerVitals: {
      hpPct: baseHp,
      staminaPct: baseStamina,
      painPct: injuryDrag > 0 ? Math.min(40, injuryDrag) : 0,
      bleeding: char.woundSeverity === 'Lacerated' || char.woundSeverity === 'Gunshot Trauma',
      injuries: [...(char.activeTraumas ?? [])],
      mentalState: initialMental,
      position: `Outside ${enc.venueName} doorway`,
      coverQuality: 'Light',
    },
    participants,
    environment,
    activeTraitsUsed: [...(char.traits ?? [])],
    activeItemsAvailable,
    consumedOrLostItems: [],
    offBookContext,
    beatLog: [],
    currentSituation: enc.narrative,
    currentOptions: buildInitialOptions(char, enc, participants, environment),
    lastAiEngineUsed: 'local',
    aiErrorNotice: null,
  };
}

export function resolveEncounterStepLocally(
  state: CampaignState,
  enc: ActiveStreetEncounter,
  char: CharacterEntity,
  chosenOption: MicroEncounterOption,
  customNote?: string,
): EncounterStepAiResponse {
  const sim = enc.simState!;
  const traitFx = getCharacterTraitEffects(char.traits ?? []);
  const equipBonus = (char.inventory ?? [])
    .filter((i) => i.equipped)
    .reduce((acc, i) => acc + i.combatPower + Math.max(0, i.concealment), 0);
  const woundPenalty =
    Math.round(sim.playerVitals.painPct * 0.35) +
    (sim.playerVitals.staminaPct < 30 ? 12 : 0) +
    (sim.playerVitals.bleeding ? 8 : 0);

  let statScore = char.stats.cunning;
  if (chosenOption.tacticType === 'combat' || chosenOption.tacticType === 'intimidate') {
    statScore = char.stats.ruthlessness + Math.round(equipBonus * 0.6);
  } else if (chosenOption.tacticType === 'bluff' || chosenOption.tacticType === 'bribe') {
    statScore = char.stats.diplomacy;
  } else if (chosenOption.tacticType === 'stealth' || chosenOption.tacticType === 'escape') {
    statScore = char.stats.cunning + Math.round(equipBonus * 0.4);
  } else {
    statScore = Math.max(char.stats.cunning, char.stats.ruthlessness, char.stats.diplomacy) + 3;
  }

  const traitBoost = chosenOption.linkedTraits.length > 0 ? 10 : 0;
  const itemBoost = chosenOption.linkedItems.length > 0 ? 12 : 0;
  const customBoost = customNote && customNote.trim().length >= 8 ? 5 : 0;
  const successTarget = clamp(
    46 + statScore * 2 + traitBoost + itemBoost + customBoost - woundPenalty - traitFx.escalationPenalty,
    18,
    92,
  );

  const roll =
    ((state.turnCount * 37 +
      state.day * 23 +
      sim.stepNumber * 43 +
      chosenOption.label.length * 13 +
      sim.playerVitals.hpPct) %
      100) +
    1;

  let outcomeTier: EncounterOutcomeTier;
  if (roll <= Math.round(successTarget * 0.3)) {
    outcomeTier = 'Critical Success';
  } else if (roll <= successTarget) {
    outcomeTier = sim.stepNumber === 1 && chosenOption.tacticType !== 'bribe' ? 'Partial Success' : 'Success';
  } else if (roll <= successTarget + 18) {
    outcomeTier = 'Complication';
  } else if (sim.environment.lawProximityPct >= 75 && roll % 3 === 0) {
    outcomeTier = 'Interruption';
  } else {
    outcomeTier = 'Failure';
  }

  const isCombat =
    chosenOption.tacticType === 'combat' ||
    chosenOption.tacticType === 'inventory' ||
    chosenOption.tacticType === 'intimidate';
  const isStealthOrEscape =
    chosenOption.tacticType === 'escape' || chosenOption.tacticType === 'stealth';
  const isBribe = chosenOption.tacticType === 'bribe';

  let hpDelta = sim.playerVitals.bleeding ? -6 : 0;
  let staminaDelta = isStealthOrEscape ? -18 : isCombat ? -14 : -6;
  let painDelta = sim.playerVitals.bleeding ? 5 : 0;
  let bleeding = sim.playerVitals.bleeding;
  const addedInjuries: string[] = [];
  let lawDelta = isCombat ? 12 : isStealthOrEscape ? 6 : -4;
  let witnessDelta = isCombat ? 14 : isStealthOrEscape ? -8 : 4;
  const consequenceNotes: string[] = [];
  let dirtyCashDelta = 0;
  let cleanCashDelta = -(chosenOption.costClean ?? 0);
  let heatDelta = 0;
  let notorietyDelta = 0;
  let renownDelta = 0;
  let dreadDelta = 0;
  let respectDelta = 0;

  const participantUpdates = sim.participants.map((p, idx) => {
    if (p.status === 'Dead' || p.status === 'Incapacitated' || p.status === 'Fleeing') {
      return {id: p.id, status: p.status, distance: p.distance, alertness: p.alertness, intent: p.intent};
    }
    if (outcomeTier === 'Critical Success' || outcomeTier === 'Success') {
      if (idx === 0 && isCombat) {
        return {
          id: p.id,
          status: (p.status === 'Wounded' || sim.stepNumber >= 2 ? 'Incapacitated' : 'Wounded') as EncounterParticipant['status'],
          distance: p.distance,
          alertness: 'Flustered' as const,
          intent: 'Sprawled back dropping guard',
        };
      }
      if (isStealthOrEscape) {
        return {
          id: p.id,
          status: p.status,
          distance: 'Far' as const,
          alertness: 'Flustered' as const,
          intent: 'Losing line of sight in the smoke',
        };
      }
      if (isBribe || chosenOption.tacticType === 'bluff') {
        return {
          id: p.id,
          status: 'Subdued' as const,
          distance: 'Mid' as const,
          alertness: 'Alert' as const,
          intent: 'Lowering weapon and gauging terms',
        };
      }
    }
    if (outcomeTier === 'Partial Success' || outcomeTier === 'Complication') {
      return {
        id: p.id,
        status: idx === 0 && isCombat ? ('Staggered' as const) : ('Pressing' as const),
        distance: 'Close' as const,
        alertness: 'Focused' as const,
        intent: idx === 0 ? 'Lunging to cut off your footing' : 'Flanking behind parked bumpers',
      };
    }
    return {
      id: p.id,
      status: 'Pressing' as const,
      distance: 'Close' as const,
      alertness: 'Focused' as const,
      intent: 'Driving hard into exposed ribs',
    };
  });

  if (outcomeTier === 'Failure' || outcomeTier === 'Complication') {
    const hurt = outcomeTier === 'Failure' ? -24 : -11;
    hpDelta += hurt;
    painDelta += outcomeTier === 'Failure' ? 22 : 11;
    if (outcomeTier === 'Failure' && isCombat) {
      bleeding = true;
      addedInjuries.push('Lacerated Forearm');
      consequenceNotes.push('Caught blade/ricochet across left arm (Bleeding)');
    } else {
      addedInjuries.push('Bruised Ribs');
      consequenceNotes.push(`Took heavy impact (${hurt} HP)`);
    }
  } else if (outcomeTier === 'Partial Success') {
    staminaDelta -= 8;
    consequenceNotes.push('Gained momentary edge, but second threat closed angle');
  } else if (outcomeTier === 'Interruption') {
    lawDelta += 22;
    witnessDelta += 14;
    consequenceNotes.push('Patrol flashlights swept the block mid-struggle');
  } else {
    consequenceNotes.push('Clean tactical execution shifted momentum');
  }

  const nextHp = clamp(sim.playerVitals.hpPct + hpDelta, 0, 100);
  const nextLaw = clamp(sim.environment.lawProximityPct + lawDelta, 0, 100);
  const nextWitness = clamp(sim.environment.witnessRiskPct + witnessDelta, 0, 100);
  const activeThreats = participantUpdates.filter(
    (p) => p.status !== 'Dead' && p.status !== 'Incapacitated' && p.status !== 'Fleeing' && p.status !== 'Subdued',
  );

  let shouldConclude = false;
  let endingType: EncounterStepAiResponse['endingType'] = undefined;
  let conclusionHeadline = '';
  let conclusionSummary = '';
  let stealthCleanEscape = false;
  let witnessExposed = nextWitness >= 55;

  if (nextHp <= 0) {
    shouldConclude = true;
    endingType = char.role === 'Boss' && (char.scars ?? 0) >= 3 ? 'Killed' : 'Hospitalized';
    conclusionHeadline = endingType === 'Killed' ? `${char.name} Cut Down on the Pavement` : `${char.name} Collapsed in Crossfire`;
    conclusionSummary = `${char.name} dropped from blood loss and trauma outside ${enc.venueName}.`;
  } else if (isBribe && (outcomeTier === 'Success' || outcomeTier === 'Critical Success')) {
    shouldConclude = true;
    endingType = 'Negotiated Settlement';
    heatDelta = -4;
    notorietyDelta = -3;
    renownDelta = 5;
    stealthCleanEscape = true;
    witnessExposed = false;
    conclusionHeadline = 'Quiet Payoff Settled the Alley';
    conclusionSummary = `Clean bills ended the standoff before squad cars turned the corner.`;
  } else if (isStealthOrEscape && (outcomeTier === 'Critical Success' || (outcomeTier === 'Success' && sim.stepNumber >= 2))) {
    shouldConclude = true;
    endingType = 'Escaped';
    renownDelta = 6;
    stealthCleanEscape = nextWitness < 45;
    conclusionHeadline = stealthCleanEscape ? 'Vanished Cleanly Without a Trace' : 'Broke Free Under Pursuit';
    conclusionSummary = `${char.name} vanished into the service grid around ${enc.venueName}.`;
  } else if (activeThreats.length === 0) {
    shouldConclude = true;
    endingType = 'Targets Neutralized';
    dirtyCashDelta = 1650 + (sim.offBookContext?.operationType === 'shakedown' ? 900 : 0);
    dreadDelta = 6;
    renownDelta = 9;
    respectDelta = 4;
    heatDelta = 5;
    notorietyDelta = 4;
    stealthCleanEscape = nextWitness < 42;
    conclusionHeadline = `Opposition Dropped at ${enc.venueName}`;
    conclusionSummary = `${char.name} disabled every threat on the curb and walked out with $${dirtyCashDelta.toLocaleString()} dirty cash.`;
  } else if (nextLaw >= 94 && outcomeTier === 'Failure') {
    shouldConclude = true;
    endingType = 'Arrested';
    heatDelta = 8;
    notorietyDelta = 7;
    witnessExposed = true;
    conclusionHeadline = 'Boxed In by Squad Cars';
    conclusionSummary = `Siren convergence left zero exits—${char.name} went down in cuffs.`;
  }

  const nextMental: EncounterStepAiResponse['mentalState'] =
    nextHp <= 35
      ? 'Panic'
      : outcomeTier === 'Failure'
        ? 'Shaken'
        : isCombat
          ? 'Adrenaline'
          : 'Tunnel Vision';

  const leadThreatName =
    sim.participants.find((sp) => sp.id === activeThreats[0]?.id)?.name ??
    'your opponent';
  const wingThreatName =
    sim.participants.find((sp) => sp.id === activeThreats[1]?.id)?.name ??
    'the wingman';

  const nextSituation = shouldConclude
    ? conclusionSummary
    : outcomeTier === 'Interruption'
      ? `Red beacons flicker across brick walls as ${leadThreatName} shouts orders over rising sirens (${nextLaw}% Law Proximity).`
      : outcomeTier === 'Complication' || outcomeTier === 'Failure'
        ? `Blood slicks your sleeve and footing slips on wet stone while ${leadThreatName} presses inside arm's reach!`
        : `${leadThreatName} reels back toward a parked fender, leaving a narrow split-second gap before ${wingThreatName} resets his aim.`;

  const nextOptions: EncounterStepAiResponse['nextOptions'] = shouldConclude
    ? []
    : [
        {
          id: `step_${sim.stepNumber + 1}_press`,
          label: 'Press Advantage Before They Recover',
          detail: `Exploit close footing to strike ${leadThreatName} cleanly.`,
          tacticType: 'combat',
          linkedTraits: char.traits.slice(0, 1),
          linkedItems: sim.activeItemsAvailable.slice(0, 1).map((i) => i.name),
          riskHint: sim.playerVitals.bleeding ? 'Pain Penalty Active' : 'Aggressive',
        },
        {
          id: `step_${sim.stepNumber + 1}_cover`,
          label: 'Roll Behind Brick Pillar & Bind Wound',
          detail: 'Trade initiative for solid cover and staunch bleeding before next volley.',
          tacticType: 'aid',
          linkedTraits: [],
          linkedItems: [],
          riskHint: 'Stabilizes Vitals',
        },
        {
          id: `step_${sim.stepNumber + 1}_escape`,
          label: `Bolt Through ${sim.environment.escapeRoutes[0] ?? 'Alley Exit'}`,
          detail: `Break contact while sirens/smoke screen your silhouette.`,
          tacticType: 'escape',
          linkedTraits: char.traits.includes('Quiet Operator') ? ['Quiet Operator'] : [],
          linkedItems: [],
          riskHint: 'Escape Attempt',
        },
      ];

  const resolutionSummary =
    outcomeTier === 'Critical Success'
      ? `${chosenOption.label} landed with brutal precision—knocking opposition off balance.`
      : outcomeTier === 'Success'
        ? `${chosenOption.label} worked cleanly, forcing threats back a pace.`
        : outcomeTier === 'Partial Success'
          ? `${chosenOption.label} partially cleared the lane, though commotion drew fresh eyes.`
          : outcomeTier === 'Complication'
            ? `${chosenOption.label} snagged mid-motion as loose gravel and crossfire turned ugly.`
            : outcomeTier === 'Interruption'
              ? `Patrol sirens and shouting bystanders blew the rhythm mid-move.`
              : `${chosenOption.label} misfired—leaving ${char.name} exposed to heavy retaliation.`;

  return {
    outcomeTier,
    resolutionSummary,
    consequenceNotes,
    hpDelta,
    staminaDelta,
    painDelta,
    bleeding,
    addedInjuries,
    mentalState: nextMental,
    newPosition: isStealthOrEscape
      ? `Mid-alley near ${sim.environment.escapeRoutes[0] ?? 'service door'}`
      : `Locked at close range by ${enc.venueName}`,
    coverQuality: outcomeTier === 'Failure' ? 'Exposed' : 'Light',
    lawProximityDelta: lawDelta,
    witnessRiskDelta: witnessDelta,
    bystanders: nextWitness >= 50 ? 'Witnesses Fleeing' : sim.environment.bystanders,
    participantUpdates,
    consumedItemIds: [],
    cleanCashDelta,
    dirtyCashDelta,
    heatDelta,
    notorietyDelta,
    renownDelta,
    dreadDelta,
    respectDelta,
    shouldConclude,
    endingType,
    conclusionHeadline,
    conclusionSummary,
    stealthCleanEscape,
    witnessExposed,
    nextSituation,
    nextTensionLabel: nextHp <= 40 || nextLaw >= 75 ? 'Flashpoint' : 'Desperate',
    activeTraitsUsed: chosenOption.linkedTraits,
    nextOptions,
  };
}

export function applyEncounterStepToCampaign(
  prev: CampaignState,
  chosenOption: MicroEncounterOption,
  stepRes: EncounterStepAiResponse,
  engineUsed: 'gemini' | 'local',
  aiErrorNotice?: string | null,
): CampaignState {
  const enc = prev.activeEncounter;
  if (!enc || !enc.simState || enc.simState.phase === 'concluded') return prev;

  const state: CampaignState = structuredClone(prev);
  const nextEnc = state.activeEncounter!;
  const sim = nextEnc.simState!;
  const faction = state.factions.find((f) => f.id === state.playerFactionId) ?? state.factions[0];
  const char =
    state.characters.find((c) => c.id === nextEnc.characterId && c.alive) ??
    state.characters.find((c) => c.factionId === state.playerFactionId && c.alive);
  const node = state.territories.find((t) => t.id === nextEnc.territoryId) ?? state.territories[0];
  if (!char || !node) {
    state.activeEncounter = null;
    return state;
  }

  // Deduct immediate option clean cash if applicable (e.g. bribe)
  if ((chosenOption.costClean ?? 0) > 0) {
    faction.treasuryClean = Math.max(0, faction.treasuryClean - chosenOption.costClean!);
  }

  // Update player vitals in simState
  const nextHp = clamp(sim.playerVitals.hpPct + stepRes.hpDelta, 0, 100);
  const nextStamina = clamp(sim.playerVitals.staminaPct + stepRes.staminaDelta, 0, 100);
  const nextPain = clamp(sim.playerVitals.painPct + stepRes.painDelta, 0, 100);
  const traumaSet = new Set([...sim.playerVitals.injuries, ...(stepRes.addedInjuries ?? [])]);

  sim.playerVitals = {
    hpPct: nextHp,
    staminaPct: nextStamina,
    painPct: nextPain,
    bleeding: stepRes.bleeding,
    injuries: Array.from(traumaSet).slice(0, 6),
    mentalState: stepRes.mentalState,
    position: stepRes.newPosition || sim.playerVitals.position,
    coverQuality: stepRes.coverQuality,
  };

  // Update participants
  for (const upd of stepRes.participantUpdates ?? []) {
    const target = sim.participants.find((p) => p.id === upd.id);
    if (target) {
      target.status = upd.status;
      target.distance = upd.distance;
      target.alertness = upd.alertness;
      target.intent = upd.intent;
    }
  }

  // Remove consumed items from both simState and character inventory
  for (const cid of stepRes.consumedItemIds ?? []) {
    sim.activeItemsAvailable = sim.activeItemsAvailable.filter((i) => i.itemId !== cid);
    const invItem = char.inventory.find((i) => i.id === cid);
    if (invItem) {
      sim.consumedOrLostItems.push(invItem.name);
      char.inventory = char.inventory.filter((i) => i.id !== cid);
    }
  }

  // Update environment
  sim.environment.lawProximityPct = clamp(
    sim.environment.lawProximityPct + stepRes.lawProximityDelta,
    0,
    100,
  );
  sim.environment.witnessRiskPct = clamp(
    sim.environment.witnessRiskPct + stepRes.witnessRiskDelta,
    0,
    100,
  );
  sim.environment.bystanders = stepRes.bystanders;

  // Apply economic/heat/trait increments
  if (stepRes.cleanCashDelta > 0) faction.treasuryClean += stepRes.cleanCashDelta;
  if (stepRes.dirtyCashDelta > 0) faction.treasuryDirty += stepRes.dirtyCashDelta;
  faction.dread = clamp(faction.dread + stepRes.dreadDelta, 0, 100);
  faction.respect = clamp(faction.respect + stepRes.respectDelta, 0, 100);
  node.localHeat = clamp(node.localHeat + stepRes.heatDelta, 4, 95);
  state.globalHeat = clamp(state.globalHeat + Math.round(stepRes.heatDelta * 0.7), 0, 100);
  state.notoriety = clamp((state.notoriety ?? 20) + stepRes.notorietyDelta, 0, 100);
  state.dynasty.renown = Math.max(0, state.dynasty.renown + stepRes.renownDelta);

  if (stepRes.traitGained) {
    const res = grantTraitToList(char.traits, stepRes.traitGained);
    if (res.added) char.traits = res.nextTraits;
  }
  if (stepRes.traitLost) {
    const res = removeTraitFromList(char.traits, stepRes.traitLost);
    if (res.removed) char.traits = res.nextTraits;
  }

  // Sync character Rated-M condition persistently
  char.fatigue = clamp(100 - nextStamina, 0, 100);
  char.composure = clamp(
    stepRes.mentalState === 'Calm'
      ? (char.composure ?? 75) + 4
      : stepRes.mentalState === 'Panic' || stepRes.mentalState === 'Shaken'
        ? (char.composure ?? 75) - 14
        : (char.composure ?? 75) - 4,
    0,
    100,
  );
  char.activeTraumas = Array.from(traumaSet).slice(0, 5);
  char.woundSeverity =
    nextHp <= 25
      ? 'Critical'
      : stepRes.bleeding && nextHp <= 55
        ? 'Gunshot Trauma'
        : stepRes.bleeding
          ? 'Lacerated'
          : nextHp < 85
            ? 'Bruised'
            : 'Healthy';

  const beat: EncounterBeatLog = {
    stepNumber: sim.stepNumber,
    situation: sim.currentSituation,
    actionChosen: chosenOption.label,
    outcomeTier: stepRes.outcomeTier,
    resolutionSummary: stepRes.resolutionSummary,
    consequences: stepRes.consequenceNotes ?? [],
  };
  sim.beatLog = [...sim.beatLog, beat];
  sim.lastAiEngineUsed = engineUsed;
  sim.aiErrorNotice = aiErrorNotice ?? null;

  const deadEnemies = sim.participants.filter((p) => p.status === 'Dead').length;
  if (deadEnemies > 0) {
    char.kills = (char.kills ?? 0) + deadEnemies;
  }

  // Auto-conclude if HP hit 0 or AI flagged shouldConclude
  const fatalEnd = nextHp <= 0 || stepRes.endingType === 'Killed';
  if (stepRes.shouldConclude || fatalEnd) {
    sim.phase = 'concluded';
    sim.currentOptions = [];
    const endingType =
      stepRes.endingType ??
      (nextHp <= 0 ? 'Hospitalized' : 'Escaped');
    const isVictory =
      endingType === 'Escaped' ||
      endingType === 'Targets Neutralized' ||
      endingType === 'Negotiated Settlement' ||
      endingType === 'Targets Fled';

    const rattedOutRisk =
      !!sim.offBookContext?.isOffBook &&
      (stepRes.witnessExposed || sim.environment.witnessRiskPct >= 52);

    sim.conclusion = {
      endingType,
      headline: stepRes.conclusionHeadline || `${endingType} at ${nextEnc.venueName}`,
      summary: stepRes.conclusionSummary || stepRes.resolutionSummary,
      stealthCleanEscape: stepRes.stealthCleanEscape && !rattedOutRisk,
      witnessExposed: stepRes.witnessExposed || rattedOutRisk,
      rattedOutRisk,
    };

    // Persist lasting recovery days from encounter trauma
    const traumaDays =
      nextHp <= 35 ? 10 : nextHp <= 65 ? 5 : sim.playerVitals.bleeding ? 3 : 0;
    if (traumaDays > 0) {
      char.injuredDays = (char.injuredDays ?? 0) + traumaDays;
      char.injuredMonths = Math.ceil(char.injuredDays / 30);
      char.scars = (char.scars ?? 0) + (nextHp <= 45 ? 1 : 0);
    }

    // Track off-book stealth vs caught/ratted-out consequences!
    if (sim.offBookContext?.isOffBook) {
      const capAuth = evaluateHierarchyAuthorization(
        state,
        sim.offBookContext.capabilityId,
      );
      state.offBookDeeds = [
        {
          id: `offbook_${Date.now()}`,
          actionLabel: nextEnc.title,
          capabilityId: sim.offBookContext.capabilityId,
          territoryId: node.id,
          targetName: sim.participants[0]?.name ?? node.name,
          stealthRating: sim.conclusion.stealthCleanEscape ? 85 : 30,
          witnessRisk: sim.environment.witnessRiskPct,
          dayCreated: state.turnCount,
          exposed: rattedOutRisk,
          rattedBy: rattedOutRisk ? 'Street Lookouts' : undefined,
        },
        ...(state.offBookDeeds ?? []),
      ].slice(0, 12);

      if (rattedOutRisk && capAuth.issuerName) {
        const career = getPlayerCareer(state);
        const severity: HierarchySanction['severity'] =
          career.rankTier >= 2 ? 'Sitdown Fine' : 'Warning';
        state.hierarchySanctions = [
          {
            id: `sanction_${Date.now()}`,
            severity,
            title: `Unsanctioned Move Exposed (${capAuth.issuerRoleLabel} ${capAuth.issuerName})`,
            detail: `Witnesses linked you to ${nextEnc.title} without a writ. ${capAuth.issuerName} demands a sitdown tribute of $850 clean cash.`,
            fineClean: 850,
            issuerName: capAuth.issuerName,
            dayIssued: state.turnCount,
            resolved: false,
          },
          ...(state.hierarchySanctions ?? []),
        ].slice(0, 8);
      }
    }

    if (endingType === 'Arrested') {
      char.imprisonedDays = Math.max(char.imprisonedDays ?? 0, 12);
      char.prisonFacility = char.prisonFacility ?? 'County Remand Lockup';
      char.convictionCharge = `Field Arrest (${nextEnc.title})`;
    }

    if (isVictory && state.career) {
      state.career.achievements.streetWins += 1;
      state.career.achievements.jobsCompleted += 1;
      if (deadEnemies > 0) {
        state.career.achievements.rivalsNeutralized += deadEnemies;
      }
    }

    const totalCashNet = stepRes.cleanCashDelta + stepRes.dirtyCashDelta;
    const legacyOutcome: EncounterOutcome = {
      success: isVictory,
      headline: sim.conclusion.headline,
      detail: sim.conclusion.summary,
      cleanCashDelta: stepRes.cleanCashDelta,
      dirtyCashDelta: stepRes.dirtyCashDelta,
      heatDelta: stepRes.heatDelta,
      notorietyDelta: stepRes.notorietyDelta,
      renownDelta: stepRes.renownDelta,
      dreadDelta: stepRes.dreadDelta,
      respectDelta: stepRes.respectDelta,
      injuredDays: traumaDays,
      traitGained: stepRes.traitGained,
      traitLost: stepRes.traitLost,
      factorSummary: [
        `Completed in ${sim.beatLog.length} tactical step(s) · HP ${nextHp}%`,
        ...(rattedOutRisk
          ? ['Witness exposure flagged an off-book hierarchy sitdown!']
          : sim.offBookContext?.isOffBook
            ? ['Stealth held—zero witnesses tied you to the move.']
            : []),
        ...(totalCashNet > 0 ? [`Net Cash Gained: +$${totalCashNet.toLocaleString()}`] : []),
      ],
    };
    nextEnc.resolvedOutcome = legacyOutcome;

    const tone: ChronicleEntry['tone'] = isVictory ? 'gain' : 'crisis';
    state.chronicle = [
      {
        id: `chron_enc_${Date.now()}`,
        dateLabel: `${state.month}/${state.day}/${state.year}`,
        headline: `${nextEnc.category}: ${sim.conclusion.headline}`,
        detail: `${char.name} @ ${nextEnc.venueName} — ${sim.conclusion.summary}`,
        tone,
      },
      ...state.chronicle,
    ].slice(0, 45);
  } else {
    // Advance to next sequential micro-event!
    sim.stepNumber += 1;
    sim.tensionLabel = stepRes.nextTensionLabel;
    sim.currentSituation = stepRes.nextSituation;
    sim.activeTraitsUsed =
      stepRes.activeTraitsUsed.length > 0 ? stepRes.activeTraitsUsed : char.traits;
    sim.currentOptions =
      stepRes.nextOptions.length > 0
        ? stepRes.nextOptions.map((o, idx) => ({
            ...o,
            id: o.id || `opt_s${sim.stepNumber}_${idx}`,
          }))
        : [
            {
              id: `opt_fallback_${sim.stepNumber}`,
              label: 'Break Contact Toward Alley',
              detail: 'Sprint toward nearest exit corridor.',
              tacticType: 'escape',
              linkedTraits: [],
              linkedItems: [],
              riskHint: 'Escape Attempt',
            },
          ];
  }

  return state;
}
