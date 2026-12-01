import {getEffectiveCharacterStats, getPlayerBoss} from '../engine/simulation';
import {getEffectiveArchetype, getPlayerCareer} from '../engine/progression';
import {
  getCareerRankLabel,
  getGroupingNames,
  getHistoricalRoleLabel,
} from './historicalHierarchies';
import type {
  ActiveDialogue,
  CampaignState,
  CharacterEntity,
  DialogueChoice,
  SocialFeedEntry,
} from '../types/game';
import {formatCampaignDate} from '../utils/storage';

export function buildCharacterDialogue(
  char: CharacterEntity,
  state: CampaignState,
): ActiveDialogue {
  const boss = getPlayerBoss(state);
  const career = getPlayerCareer(state);
  const playerArch = getEffectiveArchetype(state);
  const charFaction = state.factions.find((f) => f.id === char.factionId);
  const charArch = charFaction?.archetype ?? playerArch;
  const isOwnFamily = char.factionId === state.playerFactionId;
  const isPatronFaction = career.affiliatedFactionId === char.factionId;
  const effStats = getEffectiveCharacterStats(char);
  const opinion = char.opinionOfPlayer;
  const grouping = getGroupingNames(charArch);
  const historicalRole = getHistoricalRoleLabel(charArch, char.role, char.rankTier);

  let moodLabel = 'Guarded';
  if (isOwnFamily || isPatronFaction) {
    if (char.partnerId && char.partnerId === boss?.id) {
      moodLabel = 'Sworn Partner';
    } else if (opinion >= 45) {
      moodLabel = 'Fiercely Loyal';
    } else if (opinion >= 20) {
      moodLabel = isPatronFaction ? 'Warming Patron' : 'Respectful';
    } else if (opinion >= 0) {
      moodLabel = isPatronFaction ? 'Observing Probation' : 'Restless';
    } else {
      moodLabel = isPatronFaction ? 'Skeptical' : 'On Edge of Betrayal';
    }
  } else {
    const rel = charFaction?.relationToPlayer ?? 0;
    if (charFaction?.treatyStatus === 'Vendetta') {
      moodLabel = 'Blood Vendetta';
    } else if (opinion >= 24 || rel >= 20) {
      moodLabel = 'Cordial Contact';
    } else if (rel <= -20) {
      moodLabel = 'Hostile';
    } else {
      moodLabel = 'Wary Counterpart';
    }
  }

  let greetingLine = '';
  if (isOwnFamily) {
    if ((char.injuredDays ?? 0) > 0) {
      greetingLine = `"Still nursing these stitches (${char.injuredDays} days left), but my ear stays to the pavement. Tell me who needs watching."`;
    } else if (opinion <= -25) {
      greetingLine = `"Word around the social club says the top chair forgets who bleeds for the envelopes. Speak plain—where do I actually stand?"`;
    } else if (char.madeStatus === 'Unmade') {
      greetingLine = `"I’ve been running errands and collecting street tax without standing. Give me real work and a chance to prove my bone."`;
    } else if (char.partnerId && char.partnerId === boss?.id) {
      greetingLine = `"You and I came up shoulder to shoulder. Nobody touches your back while I’m breathing—what’s our next move?"`;
    } else if (char.traits.includes('Ambitious')) {
      greetingLine = `"Our numbers look solid, though someone with my reach can’t stay bottled in one corner forever. Let’s talk expansion."`;
    } else {
      greetingLine = `"Door’s bolted and the ledger’s clear. Give the order—who gets paid, and who gets leaned on?"`;
    }
  } else if (career.rankTier === 0) {
    greetingLine = `"You walk these blocks without a ${grouping.crewTerm} behind you, ${boss?.name ?? 'kid'}. Prove you know how to keep your mouth shut and deliver clean envelopes—maybe our ${grouping.crewTerm} finds a seat for you."`;
  } else if (career.rankTier < 4) {
    if (isPatronFaction) {
      greetingLine = `"You wear the ${getCareerRankLabel(charArch, career.rankTier)} name inside ${charFaction?.shortName}. Keep your numbers clean—${grouping.councilName} remembers who carries weight."`;
    } else {
      greetingLine = `"${charFaction?.shortName} knows you run with ${career.crewName ?? 'another crew'}. Watch your step—you don't carry ${grouping.familyTerm} weight yet."`;
    }
  } else {
    if (charFaction?.treatyStatus === 'Vendetta') {
      greetingLine = `"Bold of you to sit at the same table while our crews are spilling blood in the alley. Say your piece fast."`;
    } else if (char.role === 'Boss') {
      greetingLine = `"${boss?.name ?? 'Boss'}, ${charFaction?.shortName} respects strength and clean accounts. Let’s see if there’s business worth keeping the guns holstered."`;
    } else {
      greetingLine = `"My own boss watches every envelope I touch, so keep your voice down. What’s a rival ${getCareerRankLabel(playerArch, career.rankTier)} offering?"`;
    }
  }

  const choices: DialogueChoice[] = [];

  if (isOwnFamily) {
    choices.push({
      id: 'toast_loyalty',
      label: 'Pour a Glass & Affirm Trust',
      hint: '+8 Opinion · Free · Refreshes personal bond',
      actionType: 'toast_loyalty',
    });

    choices.push({
      id: 'bribe_cut',
      label: 'Slide Back-Room Cut ($1,200 Clean)',
      hint: '+16 Opinion · +1 Logistics boost',
      costClean: 1200,
      actionType: 'bribe_cut',
    });

    choices.push({
      id: 'family_favor',
      label: 'Settle Personal Favor for Kin ($600 Clean)',
      hint: '+11 Opinion · +3 Respect · Covers family bail, rent, or clinic tabs',
      costClean: 600,
      actionType: 'family_favor',
    });

    choices.push({
      id: 'confront_rumor',
      label:
        opinion < 0
          ? 'Confront Whispered Disloyalty'
          : 'Demand Brutal Honesty on Crew Rumors',
      hint: `Requires Boss Cunning ≥ 12 · Exposes schemes or forces compliance`,
      minStat: {stat: 'cunning', value: 12},
      actionType: 'confront_rumor',
    });

    if (
      char.partnerId !== boss?.id &&
      char.madeStatus !== 'Unmade' &&
      career.rankTier >= 2 &&
      boss?.madeStatus !== 'Unmade'
    ) {
      choices.push({
        id: 'swear_partnership',
        label: 'Swear Inner-Circle Partnership',
        hint: 'Designates Sworn Partner · +22 Opinion · Protects Dynasty Succession',
        minStat: {stat: 'diplomacy', value: 11},
        actionType: 'swear_partnership',
      });
    }

    if (opinion <= -10 && career.rankTier >= 4) {
      choices.push({
        id: 'purge_traitor',
        label: 'Order Silent Removal (Purge Traitor)',
        hint: 'Eliminates disloyal insider immediately · +8 Dread · +5 Notoriety',
        actionType: 'purge_traitor',
      });
    }
  } else {
    // Unranked or pre-Crew Captain can earn favor & patronage!
    if (career.rankTier < 4) {
      choices.push({
        id: 'pledge_errand',
        label:
          career.rankTier === 0
            ? `Run Street Errand for ${char.name}`
            : `Carry Sealed Dispatch for ${char.name}`,
        hint: `+12 Contact Opinion · +6 ${charFaction?.shortName} Rel · +$250 Dirty Pay · +1 Favor`,
        actionType: 'pledge_errand',
      });

      choices.push({
        id: 'gift_tribute_npc',
        label: `Pass Clean Tribute Envelope ($450 Clean)`,
        hint: `+18 Contact Opinion · +10 ${charFaction?.shortName} Rel · Builds Patronage`,
        costClean: 450,
        actionType: 'gift_tribute_npc',
      });
    }

    if (career.rankTier >= 2) {
      choices.push({
        id: 'joint_smuggling',
        label: 'Propose Backchannel Smuggling Split ($1,800)',
        hint: `+14 ${charFaction?.shortName} Relations · +$3,200 Dirty Cut`,
        costClean: 1800,
        actionType: 'joint_smuggling',
      });
    }

    if (career.rankTier >= 4 && boss?.madeStatus !== 'Unmade') {
      choices.push({
        id: 'demand_tribute',
        label: 'Press Territorial Tribute',
        hint: `Requires Boss Ruthlessness ≥ 14 · Extorts clean cash or sparks tension`,
        minStat: {stat: 'ruthlessness', value: 14},
        actionType: 'demand_tribute',
      });

      if (char.role !== 'Boss') {
        choices.push({
          id: 'defect_recruit',
          label: char.playerHasHook
            ? 'Cash In Hook — Force Defection to Your Crew'
            : 'Offer Made Seat & Bribe Defection ($4,200)',
          hint: char.playerHasHook
            ? 'Uses Blackmail Hook · Recruits rival lieutenant directly'
            : `Steals ${char.name} into your syndicate (Cunning ≥ ${Math.max(12, effStats.paranoia)})`,
          costClean: char.playerHasHook ? 0 : 4200,
          requiresHook: char.playerHasHook || undefined,
          minStat: char.playerHasHook ? undefined : {stat: 'cunning', value: Math.max(12, effStats.paranoia)},
          actionType: 'defect_recruit',
        });
      }
    }

    if (char.role === 'Boss' && career.rankTier >= 2) {
      choices.push({
        id: 'mediate_feud',
        label: 'Broker Personal Detente',
        hint: 'Requires Boss Diplomacy ≥ 13 · +12 Relations & -5 Heat',
        minStat: {stat: 'diplomacy', value: 13},
        actionType: 'mediate_feud',
      });
    }
  }

  choices.push({
    id: 'dismiss',
    label: 'Close Meeting & Step Out',
    hint: 'End conversation without further commitments',
    actionType: 'dismiss',
  });

  return {
    characterId: char.id,
    speakerName: char.name,
    speakerAlias: char.alias,
    speakerRole: `${historicalRole} · ${char.madeStatus}`,
    factionName: charFaction?.shortName ?? 'Underworld',
    greetingLine,
    moodLabel,
    choices,
  };
}

export function generateDailySocialDrama(state: CampaignState): SocialFeedEntry | null {
  const career = getPlayerCareer(state);
  const crew = state.characters.filter(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      c.role !== 'Boss' &&
      c.id !== career.protagonistId,
  );
  const rivals = state.characters.filter(
    (c) => c.factionId !== state.playerFactionId && c.alive,
  );
  const dateLabel = formatCampaignDate(state.year, state.month, state.day);

  if (crew.length === 0) {
    if (rivals.length === 0) return null;
    const seed = state.day * 17 + state.turnCount * 31;
    const contact = rivals[seed % rivals.length];
    const contactFac = state.factions.find((f) => f.id === contact.factionId);
    const patron = state.characters.find((c) => c.id === career.sponsorCharacterId && c.alive);
    const speaker = patron ?? contact;
    const spFac = state.factions.find((f) => f.id === speaker.factionId) ?? contactFac;
    return {
      id: `soc_${Date.now()}_${seed}`,
      dateLabel,
      speakerName: speaker.name,
      kind: 'diplomacy',
      quote:
        career.rankTier === 0
          ? `"The solo kid from ${state.dynasty.name} showed up early and didn't ask dumb questions. Keep watching them."`
          : `"Tell our ${getCareerRankLabel(spFac?.archetype ?? 'mafia', career.rankTier)} to keep envelopes steady—${getGroupingNames(spFac?.archetype ?? 'mafia').councilName} hears everything."`,
      summary: `${speaker.name} (${spFac?.shortName ?? 'Underworld'}) murmured about your rising street standing.`,
    };
  }

  const seed = state.day * 17 + state.turnCount * 31 + crew.length * 7;
  const speaker = crew[seed % crew.length];
  const other =
    crew.length > 1 ? crew[(seed + 1) % crew.length] : rivals[seed % Math.max(1, rivals.length)];

  if (speaker.opinionOfPlayer <= -25) {
    return {
      id: `soc_${Date.now()}_${seed}`,
      dateLabel,
      speakerName: speaker.name,
      targetName: other?.name,
      kind: 'scheme',
      quote: `"Tell ${other?.name ?? 'the boys'} to watch the back door. If the Boss keeps squeezing us dry, someone’s gonna flip a ledger."`,
      summary: `${speaker.name} (${speaker.opinionOfPlayer} Opinion) was overheard murmuring mutiny. Parley or bribe soon.`,
    };
  }

  if (speaker.madeStatus === 'Unmade' && seed % 2 === 0) {
    return {
      id: `soc_${Date.now()}_${seed}`,
      dateLabel,
      speakerName: speaker.name,
      kind: 'banter',
      quote: `"I’m putting envelopes on the table every night. When do I get called into the back room to take the oath?"`,
      summary: `${speaker.name} is eager to be inducted as a Made member.`,
    };
  }

  if (other && seed % 3 === 0) {
    return {
      id: `soc_${Date.now()}_${seed}`,
      dateLabel,
      speakerName: speaker.name,
      targetName: other.name,
      kind: 'rivalry',
      quote: `"Keep ${other.name} off my collection blocks, or I’ll settle the boundary line with iron instead of ink."`,
      summary: `Friction simmered between ${speaker.name} and ${other.name} over street margins.`,
    };
  }

  const rivalBoss = rivals.find((r) => r.role === 'Boss') ?? rivals[0];
  const rivalLieut = rivals.find((r) => r.role !== 'Boss') ?? rivalBoss;
  const rivalFac = rivalLieut
    ? state.factions.find((f) => f.id === rivalLieut.factionId)
    : undefined;
  const playerFac = state.factions.find((f) => f.id === state.playerFactionId);

  if (rivalBoss && seed % 5 === 1) {
    return {
      id: `soc_${Date.now()}_${seed}`,
      dateLabel,
      speakerName: rivalBoss.name,
      targetName: speaker.name,
      kind: 'diplomacy',
      quote: `"Word is ${state.dynasty.name} is growing bold. Send feelers to ${speaker.name}—let’s test whether they want business or body bags."`,
      summary: `Rival chatter from ${rivalBoss.name} (${rivalFac?.shortName ?? 'Neighbor'}) indicates shifting diplomatic winds.`,
    };
  }

  if (rivalLieut && seed % 5 === 2) {
    return {
      id: `soc_${Date.now()}_${seed}`,
      dateLabel,
      speakerName: speaker.name,
      targetName: rivalLieut.name,
      kind: 'rivalry',
      quote: `"Ran straight into ${rivalLieut.name} from ${rivalFac?.shortName ?? 'across town'} at the barber’s. We kept hands on coat pockets and smiled like altar boys."`,
      summary: `${speaker.name} crossed paths with ${rivalLieut.name} (${rivalFac?.shortName ?? 'Rivals'}) in neutral streets.`,
    };
  }

  if (seed % 5 === 3) {
    const kinLine =
      playerFac?.archetype === 'yakuza'
        ? `"My cousin Kenji’s izakaya cleared all neighborhood protection tabs—he sent fresh bottles over for the boys after shift."`
        : playerFac?.archetype === 'cartel'
          ? `"Tía Elena sent word from the clinic: nobody on our block talks to federales while our envelopes keep the lights on."`
          : `"My brother-in-law’s bakery stayed untouched during last night’s sweep—Aunt Concetta still lights a candle for your seat at Sunday supper."`;
    return {
      id: `soc_${Date.now()}_${seed}`,
      dateLabel,
      speakerName: speaker.name,
      kind: 'banter',
      quote: kinLine,
      summary: `Family relatives and neighborhood ties rallied quietly behind ${speaker.name} and ${state.dynasty.name}.`,
    };
  }

  if (other && seed % 5 === 4) {
    return {
      id: `soc_${Date.now()}_${seed}`,
      dateLabel,
      speakerName: speaker.name,
      targetName: other.name,
      kind: 'banter',
      quote: `"${other.name} and I split midnight espresso outside the warehouse and compared license plates. Nobody slips past our block."`,
      summary: `${speaker.name} and ${other.name} tightened street watch together overnight.`,
    };
  }

  return {
    id: `soc_${Date.now()}_${seed}`,
    dateLabel,
    speakerName: speaker.name,
    targetName: other?.name,
    kind: 'banter',
    quote: `"Shipments cleared before dawn and the beat cop took his envelope without blinking. Quiet streets mean fat pockets."`,
    summary: `${speaker.name} reported smooth street discipline across the crew.`,
  };
}
