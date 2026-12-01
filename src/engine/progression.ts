import {
  getArchetypeHierarchy,
  getCareerRankLabel,
  getGroupingNames,
  getHistoricalRoleLabel,
} from '../data/historicalHierarchies';
import type {DynastyPerkDef} from '../data/dynastyCatalog';
import type {
  ActiveCouncilInductionVote,
  CampaignState,
  CapabilityId,
  CharacterEntity,
  CouncilVoteMember,
  PatronageOffer,
  PlayerCareerState,
  RankTier,
  SyndicateArchetype,
  SyndicateFaction,
} from '../types/game';
import {formatCampaignDate} from '../utils/storage';

export interface CapabilityGateResult {
  allowed: boolean;
  reason: string;
  unmet: string[];
}

export interface NextRankStepInfo {
  canAdvanceDirect: boolean;
  canConveneCouncil: boolean;
  councilKind: 'made_induction' | 'crew_charter' | 'family_command' | null;
  targetRankTier: RankTier;
  targetRankTitle: string;
  actionLabel: string;
  requirements: {label: string; met: boolean}[];
}

export function getEffectiveArchetype(state: CampaignState): SyndicateArchetype {
  const career = state.career;
  if (career?.affiliatedFactionId) {
    const aff = state.factions.find((f) => f.id === career.affiliatedFactionId);
    if (aff) return aff.archetype;
  }
  const pf =
    state.factions.find((f) => f.id === state.playerFactionId) ?? state.factions[0];
  return pf?.archetype ?? 'mafia';
}

export function getPlayerCareer(state: CampaignState): PlayerCareerState {
  if (state.career) return state.career;
  const boss = state.characters.find(
    (c) => c.factionId === state.playerFactionId && c.role === 'Boss' && c.alive,
  );
  const ownedCount = state.territories.filter(
    (t) => t.controllerFactionId === state.playerFactionId,
  ).length;
  if (state.originMode === 'established') {
    return {
      protagonistId: boss?.id ?? '',
      rankTier: 6,
      affiliatedFactionId: state.playerFactionId,
      crewName: null,
      sponsorCharacterId: null,
      brokerNpcId: null,
      patronStatus: 'family_boss',
      hasHeldTurf: ownedCount > 0,
      achievements: {
        jobsCompleted: 6,
        streetWins: 4,
        heistsCleared: 1,
        tributePaidClean: 5000,
        rivalsNeutralized: 1,
        favorsBrokered: 2,
      },
      pendingCrewOffer: null,
      activeInductionVote: null,
    };
  }
  if (state.originMode === 'solo_outsider') {
    return {
      protagonistId: boss?.id ?? '',
      rankTier: 0,
      affiliatedFactionId: null,
      crewName: null,
      sponsorCharacterId: null,
      brokerNpcId: null,
      patronStatus: 'unaffiliated',
      hasHeldTurf: ownedCount > 0,
      achievements: {
        jobsCompleted: 0,
        streetWins: 0,
        heistsCleared: 0,
        tributePaidClean: 0,
        rivalsNeutralized: 0,
        favorsBrokered: 0,
      },
      pendingCrewOffer: null,
      activeInductionVote: null,
    };
  }
  // Legacy street_rise fallback
  const isUnmade = boss?.madeStatus === 'Unmade';
  const tier: RankTier = isUnmade ? 1 : ownedCount >= 3 ? 6 : 4;
  return {
    protagonistId: boss?.id ?? '',
    rankTier: tier,
    affiliatedFactionId: state.playerFactionId,
    crewName: 'Corner Crew',
    sponsorCharacterId: null,
    brokerNpcId: null,
    patronStatus: isUnmade ? 'crew_associate' : tier >= 6 ? 'family_boss' : 'crew_leader',
    hasHeldTurf: ownedCount > 0,
    achievements: {
      jobsCompleted: 1,
      streetWins: 1,
      heistsCleared: 0,
      tributePaidClean: 0,
      rivalsNeutralized: 0,
      favorsBrokered: 0,
    },
    pendingCrewOffer: null,
    activeInductionVote: null,
  };
}

export function getProtagonistCharacter(
  state: CampaignState,
): CharacterEntity | undefined {
  const career = getPlayerCareer(state);
  return (
    state.characters.find((c) => c.id === career.protagonistId && c.alive) ??
    state.characters.find(
      (c) => c.factionId === state.playerFactionId && c.role === 'Boss' && c.alive,
    ) ??
    state.characters.find((c) => c.factionId === state.playerFactionId && c.alive)
  );
}

export function getSponsorCharacter(
  state: CampaignState,
): CharacterEntity | undefined {
  const career = getPlayerCareer(state);
  if (!career.sponsorCharacterId) return undefined;
  return state.characters.find(
    (c) => c.id === career.sponsorCharacterId && c.alive,
  );
}

export function evaluateCapabilityAccess(
  state: CampaignState,
  capabilityId: CapabilityId,
): CapabilityGateResult {
  const career = getPlayerCareer(state);
  const archetype = getEffectiveArchetype(state);
  const hierarchy = getArchetypeHierarchy(archetype);
  const protagonist = getProtagonistCharacter(state);
  const isMade = protagonist?.madeStatus !== 'Unmade';
  const rank = career.rankTier;
  const faction =
    state.factions.find((f) => f.id === state.playerFactionId) ?? state.factions[0];
  const ownedCount = state.territories.filter(
    (t) => t.controllerFactionId === state.playerFactionId,
  ).length;
  const renown = state.dynasty?.renown ?? 0;

  const rankLabel = (t: RankTier) => getCareerRankLabel(archetype, t);
  const unmet: string[] = [];

  const requireRank = (minRank: RankTier) => {
    if (rank < minRank) {
      unmet.push(`Rank: ${rankLabel(minRank)} (Tier ${minRank}+)`);
    }
  };
  const requireMade = () => {
    if (!isMade) {
      unmet.push(`Made Standing via ${hierarchy.councilName} Vote`);
    }
  };
  const requireAffiliated = () => {
    if (!career.affiliatedFactionId && rank < 6) {
      unmet.push('Join a Syndicate Crew first');
    }
  };

  switch (capabilityId) {
    case 'op_fight':
    case 'op_shakedown':
    case 'diplomacy_tribute':
    case 'black_market_barter':
      // Available even at Rank 0 bottom rung!
      break;

    case 'op_shootout':
      requireAffiliated();
      requireRank(1);
      break;

    case 'op_bribe':
    case 'plot_fabricate_hook':
    case 'plot_launder_surge':
    case 'council_vote':
    case 'forge_partnership':
      requireAffiliated();
      requireMade();
      requireRank(2);
      break;

    case 'society_mission':
      requireAffiliated();
      requireMade();
      requireRank(2);
      if (renown < 30 && state.originMode !== 'established') {
        unmet.push('30+ Dynasty Renown');
      }
      break;

    case 'op_kidnapping':
      requireAffiliated();
      requireMade();
      requireRank(3);
      break;

    case 'op_bombing':
    case 'op_hit':
    case 'plot_bribe_judge':
    case 'plot_subvert_turf':
    case 'recruit_crew':
    case 'promote_members':
    case 'turf_claim':
    case 'diplomacy_trade_pact':
    case 'diplomacy_peace':
    case 'diplomacy_extort':
      requireAffiliated();
      requireMade();
      requireRank(4);
      break;

    case 'route_create':
    case 'route_upgrade':
      requireAffiliated();
      if (archetype === 'cartel') {
        requireMade();
        requireRank(3);
      } else {
        requireMade();
        requireRank(4);
      }
      if (ownedCount < 1 && state.originMode === 'solo_outsider') {
        unmet.push('Hold at least 1 District');
      }
      break;

    case 'turf_fortify':
    case 'turf_upgrade_front':
      if (ownedCount < 1) {
        unmet.push('Control District');
      }
      if (state.originMode === 'solo_outsider') {
        requireMade();
        requireRank(4);
      }
      break;

    case 'turf_assign_capo':
      requireMade();
      requireRank(4);
      if (ownedCount < 1) unmet.push('Control District');
      break;

    case 'diplomacy_marriage':
    case 'diplomacy_alliance':
    case 'diplomacy_annex':
    case 'diplomacy_takeover':
    case 'diplomacy_vendetta':
      requireMade();
      requireRank(6);
      if ((faction?.respect ?? 0) < 25 && state.originMode === 'solo_outsider') {
        unmet.push('25+ Faction Respect');
      }
      break;
  }

  return {
    allowed: unmet.length === 0,
    unmet,
    reason:
      unmet.length === 0
        ? 'Unlocked'
        : `Locked — Requires ${unmet.join(' · ')}`,
  };
}

export function evaluateDynastyPerkAccess(
  state: CampaignState,
  perk: DynastyPerkDef,
): CapabilityGateResult {
  const career = getPlayerCareer(state);
  const archetype = getEffectiveArchetype(state);
  const protagonist = getProtagonistCharacter(state);
  const faction =
    state.factions.find((f) => f.id === state.playerFactionId) ?? state.factions[0];
  const isMade = protagonist?.madeStatus !== 'Unmade';
  const unmet: string[] = [];

  if (career.rankTier < perk.minRankTier) {
    unmet.push(`${getCareerRankLabel(archetype, perk.minRankTier)} (Tier ${perk.minRankTier}+)`);
  }
  if (perk.requiresMade && !isMade) {
    unmet.push('Made Standing');
  }
  if ((faction?.respect ?? 0) < perk.minRespect) {
    unmet.push(`${perk.minRespect} Respect`);
  }
  if ((state.dynasty?.renown ?? 0) < perk.costRenown) {
    unmet.push(`${perk.costRenown} Renown`);
  }

  return {
    allowed: unmet.length === 0,
    unmet,
    reason:
      unmet.length === 0 ? 'Available' : `Requires ${unmet.join(' · ')}`,
  };
}

export function getNextRankRequirements(state: CampaignState): NextRankStepInfo | null {
  const career = getPlayerCareer(state);
  const archetype = getEffectiveArchetype(state);
  const hierarchy = getArchetypeHierarchy(archetype);
  const grouping = getGroupingNames(archetype);
  const protagonist = getProtagonistCharacter(state);
  const sponsor = getSponsorCharacter(state);
  const faction =
    state.factions.find((f) => f.id === state.playerFactionId) ?? state.factions[0];
  const ownedCount = state.territories.filter(
    (t) => t.controllerFactionId === state.playerFactionId,
  ).length;
  const ach = career.achievements;
  const renown = state.dynasty?.renown ?? 0;
  const rank = career.rankTier;

  if (rank >= 6) return null;

  if (rank === 0) {
    const bestMade = state.characters
      .filter(
        (c) =>
          c.factionId !== state.playerFactionId &&
          c.alive &&
          c.madeStatus !== 'Unmade',
      )
      .sort((a, b) => b.opinionOfPlayer - a.opinionOfPlayer)[0];
    const bestRelFaction = state.factions
      .filter((f) => f.id !== state.playerFactionId && !f.annexed)
      .sort((a, b) => b.relationToPlayer - a.relationToPlayer)[0];
    const hasOfferReady = !!career.pendingCrewOffer;
    return {
      canAdvanceDirect: false,
      canConveneCouncil: false,
      councilKind: null,
      targetRankTier: 1,
      targetRankTitle: getCareerRankLabel(archetype, 1),
      actionLabel: hasOfferReady
        ? 'Review Crew Recruitment Offer'
        : 'Earn Crew Boss Offer',
      requirements: [
        {
          label: `Made Contact Opinion ≥ +28 (Best: ${bestMade ? `${bestMade.name} ${bestMade.opinionOfPlayer >= 0 ? `+${bestMade.opinionOfPlayer}` : bestMade.opinionOfPlayer}` : 'None'})`,
          met: (bestMade?.opinionOfPlayer ?? -100) >= 28 || !!bestMade?.playerHasHook,
        },
        {
          label: `OR Faction Relation ≥ +18 (${bestRelFaction?.shortName ?? 'Syndicate'} ${bestRelFaction?.relationToPlayer ?? 0}) & 1+ Street Job`,
          met:
            (bestRelFaction?.relationToPlayer ?? -100) >= 18 &&
            ach.jobsCompleted + ach.streetWins >= 1,
        },
      ],
    };
  }

  if (rank === 1) {
    const sponsorOp = sponsor?.opinionOfPlayer ?? 0;
    const minJobs = 2;
    const reqs = [
      {
        label: `Sponsor Backing: ${sponsor?.name ?? 'Patron'} Opinion ≥ +40 (${sponsorOp >= 0 ? `+${sponsorOp}` : sponsorOp})`,
        met: !sponsor || sponsorOp >= 40 || !!sponsor.playerHasHook,
      },
      {
        label: `Street Proof: ≥ ${minJobs} Completed Jobs/Fights/Heists (${ach.jobsCompleted + ach.streetWins + ach.heistsCleared}/${minJobs})`,
        met: ach.jobsCompleted + ach.streetWins + ach.heistsCleared >= minJobs,
      },
      {
        label: `Renown ≥ 20 (${renown}/20) & Clean Offering $1,500`,
        met: renown >= 20 && (faction?.treasuryClean ?? 0) >= 1500,
      },
    ];
    const allMet = reqs.every((r) => r.met);
    return {
      canAdvanceDirect: false,
      canConveneCouncil: allMet,
      councilKind: 'made_induction',
      targetRankTier: 2,
      targetRankTitle: getCareerRankLabel(archetype, 2),
      actionLabel: `Petition ${hierarchy.councilName} for Made Status`,
      requirements: reqs,
    };
  }

  if (rank === 2) {
    const sponsorOp = sponsor?.opinionOfPlayer ?? 50;
    const reqs = [
      {
        label: `Made Standing Achieved (${protagonist?.madeStatus ?? 'Unmade'})`,
        met: protagonist?.madeStatus !== 'Unmade',
      },
      {
        label: `Street & Heist Record ≥ 4 (${ach.jobsCompleted + ach.streetWins + ach.heistsCleared}/4)`,
        met: ach.jobsCompleted + ach.streetWins + ach.heistsCleared >= 4,
      },
      {
        label: `Sponsor / Patron Opinion ≥ +48 (${sponsorOp >= 0 ? `+${sponsorOp}` : sponsorOp})`,
        met: !sponsor || sponsorOp >= 48,
      },
    ];
    return {
      canAdvanceDirect: reqs.every((r) => r.met),
      canConveneCouncil: false,
      councilKind: null,
      targetRankTier: 3,
      targetRankTitle: getCareerRankLabel(archetype, 3),
      actionLabel: `Claim Promotion to ${getCareerRankLabel(archetype, 3)}`,
      requirements: reqs,
    };
  }

  if (rank === 3) {
    // Camorra forms Paranza 1 deed earlier
    const minDeeds = archetype === 'camorra' ? 4 : 5;
    const sponsorOp = sponsor?.opinionOfPlayer ?? 50;
    const reqs = [
      {
        label: `Renown ≥ 45 (${renown}/45) & Respect ≥ 28 (${faction?.respect ?? 0}/28)`,
        met: renown >= 45 && (faction?.respect ?? 0) >= 28,
      },
      {
        label: `Proven Deeds ≥ ${minDeeds} (${ach.jobsCompleted + ach.streetWins + ach.heistsCleared}/${minDeeds})`,
        met: ach.jobsCompleted + ach.streetWins + ach.heistsCleared >= minDeeds,
      },
      {
        label: `Sponsor Opinion ≥ +55 & $2,500 Charter Reserve`,
        met: (!sponsor || sponsorOp >= 55) && (faction?.treasuryClean ?? 0) >= 2500,
      },
    ];
    return {
      canAdvanceDirect: false,
      canConveneCouncil: reqs.every((r) => r.met),
      councilKind: 'crew_charter',
      targetRankTier: 4,
      targetRankTitle: getCareerRankLabel(archetype, 4),
      actionLabel: `Petition ${hierarchy.councilName} to Form ${grouping.crewTerm}`,
      requirements: reqs,
    };
  }

  if (rank === 4) {
    const reqs = [
      {
        label: `Hold ≥ 1 District (${ownedCount}/1)`,
        met: ownedCount >= 1,
      },
      {
        label: `Renown ≥ 75 (${renown}/75) & Respect ≥ 38 (${faction?.respect ?? 0}/38)`,
        met: renown >= 75 && (faction?.respect ?? 0) >= 38,
      },
      {
        label: `Sponsor / Council Standing ≥ +55`,
        met: !sponsor || (sponsor.opinionOfPlayer ?? 0) >= 55,
      },
    ];
    return {
      canAdvanceDirect: reqs.every((r) => r.met),
      canConveneCouncil: false,
      councilKind: null,
      targetRankTier: 5,
      targetRankTitle: getCareerRankLabel(archetype, 5),
      actionLabel: `Ascend to ${getCareerRankLabel(archetype, 5)}`,
      requirements: reqs,
    };
  }

  // rank === 5 -> 6 Family Boss
  const madeCrewCount = state.characters.filter(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      c.id !== protagonist?.id &&
      c.madeStatus !== 'Unmade',
  ).length;
  const reqs = [
    {
      label: `Hold ≥ 2 Districts (${ownedCount}/2)`,
      met: ownedCount >= 2,
    },
    {
      label: `Sworn Made Crew ≥ 2 (${madeCrewCount}/2)`,
      met: madeCrewCount >= 2,
    },
    {
      label: `Renown ≥ 100 (${renown}/100) & $4,000 Family Charter Fee`,
      met: renown >= 100 && (faction?.treasuryClean ?? 0) >= 4000,
    },
  ];
  return {
    canAdvanceDirect: false,
    canConveneCouncil: reqs.every((r) => r.met),
    councilKind: 'family_command',
    targetRankTier: 6,
    targetRankTitle: getCareerRankLabel(archetype, 6),
    actionLabel: `Petition ${hierarchy.councilName} for ${grouping.familyTerm} Chair`,
    requirements: reqs,
  };
}

export function evaluateCrewOfferEligibility(
  state: CampaignState,
): PatronageOffer | null {
  const career = getPlayerCareer(state);
  if (
    career.rankTier !== 0 ||
    career.patronStatus !== 'unaffiliated' ||
    career.pendingCrewOffer ||
    (career.offerCooldownDays ?? 0) > 0
  ) {
    return null;
  }

  const achCount =
    career.achievements.jobsCompleted +
    career.achievements.streetWins +
    career.achievements.heistsCleared;

  const candidateFactions = state.factions.filter(
    (f) =>
      f.id !== state.playerFactionId &&
      !f.annexed &&
      f.treatyStatus !== 'Vendetta',
  );

  let bestOffer: {score: number; offer: PatronageOffer} | null = null;

  for (const fac of candidateFactions) {
    const madeOfficers = state.characters.filter(
      (c) =>
        c.factionId === fac.id &&
        c.alive &&
        (c.imprisonedDays ?? 0) === 0 &&
        c.madeStatus !== 'Unmade',
    );
    if (madeOfficers.length === 0) continue;

    // Prefer a Capo/Boss who likes the player
    const topContact = [...madeOfficers].sort((a, b) => {
      const aBoost = (a.playerHasHook ? 25 : 0) + (a.role === 'Capo' ? 8 : a.role === 'Boss' ? 6 : 0);
      const bBoost = (b.playerHasHook ? 25 : 0) + (b.role === 'Capo' ? 8 : b.role === 'Boss' ? 6 : 0);
      return b.opinionOfPlayer + bBoost - (a.opinionOfPlayer + aBoost);
    })[0];

    // Check if an aligned local NPC in a territory owned by this faction vouches for the player
    const alignedBroker = (state.localGroups ?? []).find((lg) => {
      if (lg.standing === 'Independent' && lg.relation < 24) return false;
      const node = state.territories.find((t) => t.id === lg.territoryId);
      return node?.controllerFactionId === fac.id;
    });

    const contactOpinion = topContact.opinionOfPlayer;
    const qualifiedByMadeContact =
      contactOpinion >= 28 || topContact.playerHasHook;
    const qualifiedByFactionRel =
      fac.relationToPlayer >= 18 && achCount >= 1;
    const qualifiedByNpcBroker =
      !!alignedBroker &&
      (contactOpinion >= 16 || fac.relationToPlayer >= 8);

    if (!qualifiedByMadeContact && !qualifiedByFactionRel && !qualifiedByNpcBroker) {
      continue;
    }

    const hierarchy = getArchetypeHierarchy(fac.archetype);
    const crewName =
      hierarchy.defaultCrewNames[
        (state.turnCount + fac.name.length) % hierarchy.defaultCrewNames.length
      ];
    const sponsorRoleLabel = getHistoricalRoleLabel(fac.archetype, topContact.role);
    const reasonSummary = qualifiedByMadeContact
      ? `${sponsorRoleLabel} ${topContact.name} personally vouches for your reliability (Opinion ${contactOpinion >= 0 ? `+${contactOpinion}` : contactOpinion}).`
      : qualifiedByNpcBroker
        ? `Street contact ${alignedBroker?.name} brokered an introduction to ${fac.shortName}'s ${crewName}.`
        : `${fac.shortName} took notice of your street record and favorable reputation (+${fac.relationToPlayer} Rel).`;

    const score =
      contactOpinion +
      fac.relationToPlayer +
      (qualifiedByNpcBroker ? 15 : 0) +
      (topContact.playerHasHook ? 25 : 0);

    const offer: PatronageOffer = {
      id: `offer_${fac.id}_${state.turnCount}`,
      factionId: fac.id,
      factionName: fac.name,
      archetype: fac.archetype,
      crewName,
      sponsorCharacterId: topContact.id,
      sponsorName: topContact.name,
      sponsorRoleLabel,
      offeredRankTier: 1,
      offeredRole: 'Associate',
      reasonSummary,
      brokerNpcName: alignedBroker?.name,
      signingBonusClean: 850,
      createdDateLabel: formatCampaignDate(state.year, state.month, state.day),
    };

    if (!bestOffer || score > bestOffer.score) {
      bestOffer = {score, offer};
    }
  }

  return bestOffer?.offer ?? null;
}

export function buildCouncilInductionVote(
  state: CampaignState,
  kind: 'made_induction' | 'crew_charter' | 'family_command',
): ActiveCouncilInductionVote {
  const career = getPlayerCareer(state);
  const archetype = getEffectiveArchetype(state);
  const hierarchy = getArchetypeHierarchy(archetype);
  const affFaction: SyndicateFaction =
    state.factions.find((f) => f.id === career.affiliatedFactionId) ??
    state.factions.find((f) => f.id === state.playerFactionId)!;
  const playerFac =
    state.factions.find((f) => f.id === state.playerFactionId) ?? affFaction;
  const sponsor = getSponsorCharacter(state);
  const protagonist = getProtagonistCharacter(state);

  // Gather Made officers from the affiliated syndicate (and allied/neutral Commission Bosses for family_command)
  let voterPool = state.characters.filter(
    (c) =>
      c.factionId === affFaction.id &&
      c.alive &&
      c.id !== protagonist?.id &&
      c.madeStatus !== 'Unmade',
  );

  if (kind === 'family_command' || voterPool.length < 3) {
    const commissionBosses = state.characters.filter(
      (c) =>
        c.alive &&
        c.id !== protagonist?.id &&
        c.role === 'Boss' &&
        !voterPool.some((v) => v.id === c.id) &&
        state.factions.find((f) => f.id === c.factionId)?.treatyStatus !== 'Vendetta',
    );
    voterPool = [...voterPool, ...commissionBosses].slice(0, 6);
  }

  const achScore =
    career.achievements.jobsCompleted +
    career.achievements.streetWins +
    career.achievements.heistsCleared;
  const renownBonus = Math.floor((state.dynasty?.renown ?? 0) / 15);
  const respectBonus = Math.floor((playerFac.respect ?? 15) / 10);

  const voters: CouncilVoteMember[] = voterPool.map((char) => {
    const charFac = state.factions.find((f) => f.id === char.factionId);
    const isSponsor = char.id === sponsor?.id;
    const isOwnPatronFaction = char.factionId === affFaction.id;
    const baseOpinion = isOwnPatronFaction
      ? char.opinionOfPlayer
      : Math.round((charFac?.relationToPlayer ?? 0) * 0.65);

    const score =
      baseOpinion +
      (isSponsor ? 28 : 0) +
      (char.playerHasHook ? 40 : 0) +
      achScore * 3 +
      renownBonus +
      respectBonus -
      (kind === 'family_command' ? 18 : kind === 'crew_charter' ? 10 : 4) -
      (char.traits.includes('Suspicious') ? 10 : 0) -
      (char.traits.includes('Ambitious') && kind === 'family_command' ? 14 : 0);

    const vote: CouncilVoteMember['vote'] =
      score >= 22 ? 'For' : 'Against';

    const reasons: string[] = [];
    if (isSponsor) reasons.push('Patron Sponsor');
    if (char.playerHasHook) reasons.push('Blackmail Hook');
    reasons.push(
      `Opinion ${baseOpinion >= 0 ? `+${baseOpinion}` : baseOpinion}`,
    );
    if (char.traits.includes('Suspicious')) reasons.push('Suspicious');
    if (char.traits.includes('Ambitious') && kind === 'family_command') {
      reasons.push('Rival Ambition');
    }

    return {
      characterId: char.id,
      name: char.name,
      roleLabel: getHistoricalRoleLabel(charFac?.archetype ?? archetype, char.role),
      vote,
      opinion: baseOpinion,
      weight: char.role === 'Boss' ? 2 : 1,
      reason: reasons.join(' · '),
    };
  });

  const yesVotes = voters
    .filter((v) => v.vote === 'For')
    .reduce((sum, v) => sum + v.weight, 0);
  const noVotes = voters
    .filter((v) => v.vote === 'Against')
    .reduce((sum, v) => sum + v.weight, 0);

  const targetRankTier: RankTier =
    kind === 'made_induction' ? 2 : kind === 'crew_charter' ? 4 : 6;

  return {
    kind,
    factionId: affFaction.id,
    councilName: hierarchy.councilName,
    ritualTitle: hierarchy.ritualTitle,
    targetRankTier,
    sponsorCharacterId: sponsor?.id ?? voters[0]?.characterId ?? '',
    sponsorName: sponsor?.name ?? affFaction.shortName,
    voters,
    yesVotes,
    noVotes,
    requiredMajorityPct: hierarchy.councilQuorumPct,
    passed: null,
    summary:
      kind === 'made_induction'
        ? `Books vote on inducting ${protagonist?.name ?? 'candidate'} as ${getCareerRankLabel(archetype, 2)} under ${affFaction.shortName}.`
        : kind === 'crew_charter'
          ? `Charter ballot authorizing ${protagonist?.name ?? 'candidate'} to command an independent ${hierarchy.crewTerm}.`
          : `Grand Commission ballot recognizing ${protagonist?.name ?? 'candidate'} as head of a new ${hierarchy.familyTerm}.`,
  };
}

export function recalcCouncilVoteTotals(
  vote: ActiveCouncilInductionVote,
): ActiveCouncilInductionVote {
  const yesVotes = vote.voters
    .filter((v) => v.vote === 'For')
    .reduce((sum, v) => sum + v.weight, 0);
  const noVotes = vote.voters
    .filter((v) => v.vote === 'Against')
    .reduce((sum, v) => sum + v.weight, 0);
  return {...vote, yesVotes, noVotes};
}

export interface HierarchyAuthorizationInfo {
  status: 'sanctioned' | 'writ_held' | 'bypass_available' | 'hard_locked';
  reason: string;
  activeWritId?: string;
  canRequestWrit: boolean;
  writFeeClean: number;
  writCutPct: number;
  issuerCharacterId?: string;
  issuerName?: string;
  issuerRoleLabel?: string;
  canOffBookBypass: boolean;
  stealthExposurePct: number;
}

const OFF_BOOK_BYPASSABLE_CAPS = new Set<CapabilityId>([
  'op_shootout',
  'op_bribe',
  'op_kidnapping',
  'op_bombing',
  'op_hit',
  'turf_claim',
  'plot_subvert_turf',
  'diplomacy_extort',
]);

const WRIT_ELIGIBLE_CAPS = new Set<CapabilityId>([
  'op_shootout',
  'op_bribe',
  'op_kidnapping',
  'op_bombing',
  'op_hit',
  'turf_claim',
  'plot_subvert_turf',
  'plot_bribe_judge',
  'diplomacy_extort',
]);

export function evaluateHierarchyAuthorization(
  state: CampaignState,
  capabilityId: CapabilityId,
): HierarchyAuthorizationInfo {
  const gate = evaluateCapabilityAccess(state, capabilityId);
  if (gate.allowed) {
    return {
      status: 'sanctioned',
      reason: 'Authorized by Rank & Standing',
      canRequestWrit: false,
      writFeeClean: 0,
      writCutPct: 0,
      canOffBookBypass: false,
      stealthExposurePct: 0,
    };
  }

  const activeWrit = (state.activeWrits ?? []).find(
    (w) => w.capabilityId === capabilityId && w.expiresInDays > 0,
  );
  if (activeWrit) {
    return {
      status: 'writ_held',
      reason: `Authorized via Writ from ${activeWrit.issuerRoleLabel} ${activeWrit.issuerName} (${activeWrit.expiresInDays}d left)`,
      activeWritId: activeWrit.id,
      canRequestWrit: false,
      writFeeClean: 0,
      writCutPct: activeWrit.cutPct,
      issuerCharacterId: activeWrit.issuerCharacterId,
      issuerName: activeWrit.issuerName,
      issuerRoleLabel: activeWrit.issuerRoleLabel,
      canOffBookBypass: false,
      stealthExposurePct: 0,
    };
  }

  const career = getPlayerCareer(state);
  const protagonist = getProtagonistCharacter(state);
  const archetype = getEffectiveArchetype(state);

  // Pick a superior figure who can grant a writ (Sponsor, Patron Boss/Capo, or Corrupt Official)
  const potentialIssuers = state.characters
    .filter(
      (c) =>
        c.alive &&
        (c.imprisonedDays ?? 0) === 0 &&
        c.id !== protagonist?.id &&
        ((c.factionId === career.affiliatedFactionId &&
          (c.role === 'Boss' || c.role === 'Underboss' || c.role === 'Capo')) ||
          c.id === career.sponsorCharacterId ||
          (c.role === 'Boss' && c.opinionOfPlayer >= 18)),
    )
    .sort((a, b) => {
      const aSponsor = a.id === career.sponsorCharacterId ? 30 : 0;
      const bSponsor = b.id === career.sponsorCharacterId ? 30 : 0;
      return b.opinionOfPlayer + bSponsor - (a.opinionOfPlayer + aSponsor);
    });
  const issuer = potentialIssuers[0];
  const issuerFac = issuer
    ? state.factions.find((f) => f.id === issuer.factionId)
    : undefined;
  const issuerRoleLabel = issuer
    ? getHistoricalRoleLabel(issuerFac?.archetype ?? archetype, issuer.role)
    : 'Superior';

  const canRequestWrit =
    WRIT_ELIGIBLE_CAPS.has(capabilityId) &&
    !!issuer &&
    (career.rankTier >= 1 || issuer.opinionOfPlayer >= 15 || issuer.playerHasHook);

  const writFeeClean =
    capabilityId === 'op_hit' || capabilityId === 'op_bombing'
      ? 950
      : capabilityId === 'turf_claim' || capabilityId === 'op_kidnapping'
        ? 750
        : 450;

  const canOffBookBypass =
    OFF_BOOK_BYPASSABLE_CAPS.has(capabilityId) &&
    (career.rankTier >= 1 ||
      capabilityId === 'op_shootout' ||
      capabilityId === 'op_bribe' ||
      capabilityId === 'op_hit');

  const cunning = protagonist?.stats.cunning ?? 10;
  const concealment = (protagonist?.inventory ?? [])
    .filter((i) => i.equipped)
    .reduce((s, i) => s + i.concealment, 0);
  const stealthExposurePct = Math.max(
    18,
    Math.min(82, 48 - cunning * 2 - concealment * 3 + Math.round((state.notoriety ?? 20) * 0.35)),
  );

  if (canOffBookBypass || canRequestWrit) {
    return {
      status: 'bypass_available',
      reason: gate.reason,
      canRequestWrit,
      writFeeClean: issuer?.playerHasHook ? Math.round(writFeeClean * 0.4) : writFeeClean,
      writCutPct: capabilityId === 'op_hit' ? 20 : 15,
      issuerCharacterId: issuer?.id,
      issuerName: issuer?.name,
      issuerRoleLabel,
      canOffBookBypass,
      stealthExposurePct,
    };
  }

  return {
    status: 'hard_locked',
    reason: gate.reason,
    canRequestWrit: false,
    writFeeClean: 0,
    writCutPct: 0,
    canOffBookBypass: false,
    stealthExposurePct: 100,
  };
}

