import type {
  CampaignState,
  CharacterEntity,
  DilemmaEvent,
  EraId,
  PersonalActionType,
  PersonalContact,
  PersonalLifeRecord,
  PersonalRelationKind,
  SyndicateArchetype,
} from '../types/game';
import {formatCampaignDate} from '../utils/storage';

interface ContactSeed {
  relation: PersonalRelationKind;
  name: string;
  age: number;
  profession: string;
  opinion: number;
  closeness: number;
  health: PersonalContact['health'];
  knowsCriminalLife: boolean;
  financialNeedClean: number;
  statusNote: string;
  canGrantAlibi: boolean;
  canLeakToLaw: boolean;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function pickNamePool(archetype: SyndicateArchetype, eraId: EraId): string[] {
  if (archetype === 'camorra') {
    return [
      'Lucia Esposito',
      'Gennaro Ferraro',
      'Rosa Di Maio',
      'Antonio Russo',
      'Carmela Amato',
      'Matteo Greco',
    ];
  }
  if (archetype === 'cartel') {
    return [
      'Elena Reyes',
      'Mateo Salazar',
      'Sofía Mendoza',
      'Carlos Cárdenas',
      'Mariana Vega',
      'Tomás Morales',
    ];
  }
  if (archetype === 'yakuza') {
    return [
      'Haruka Saito',
      'Kenji Watanabe',
      'Yumi Kobayashi',
      'Daichi Tanaka',
      'Fumiko Takahashi',
      'Ren Morita',
    ];
  }
  return eraId === '1990s'
    ? [
        'Maria Bellomo',
        'Anthony Caruso',
        'Claire Sullivan',
        'Vincent Morelli',
        'Theresa Gallo',
        'Detective Ray Doyle',
      ]
    : [
        'Concetta Moretti',
        'Salvatore Rinaldi',
        'Grace Callahan',
        'Joseph Marino',
        'Nora Conti',
        'Officer Frank Brennan',
      ];
}

export function generateInitialPersonalContacts(params: {
  eraId: EraId;
  archetype: SyndicateArchetype;
  protagonistName: string;
  originMode: CampaignState['originMode'];
  customBackground?: string;
  customCriminalReason?: string;
}): {contacts: PersonalContact[]; history: PersonalLifeRecord[]} {
  const {
    eraId,
    archetype,
    protagonistName,
    originMode,
    customBackground,
    customCriminalReason,
  } = params;
  const pool = pickNamePool(archetype, eraId);
  const lastName = protagonistName.split(' ').slice(-1)[0] || 'Moretti';
  const startDate = formatCampaignDate(
    eraId === '1920s' ? 1928 : eraId === '1970s' ? 1974 : 1993,
    1,
    1,
  );

  const spouseName = `${pool[0].split(' ')[0]} ${lastName}`;
  const parentName =
    archetype === 'yakuza'
      ? `Fumiko ${lastName}`
      : archetype === 'cartel'
        ? `Elena ${lastName}`
        : `Concetta ${lastName}`;
  const siblingName = `${pool[1].split(' ')[0]} ${lastName}`;
  const friendName = pool[5];
  const patronName = pool[3];

  const isDebtReason = customCriminalReason === 'family_debt';
  const isFramed = customCriminalReason === 'framed_outcast';
  const isVengeance = customCriminalReason === 'blood_vengeance';
  const isClerk =
    customBackground === 'customs_clerk' || customBackground === 'numbers_runner';

  const seeds: ContactSeed[] = [
    {
      relation: 'Parent',
      name: parentName,
      age: eraId === '1920s' ? 58 : 63,
      profession: isDebtReason
        ? 'Neighborhood Grocer (Indebted)'
        : 'Retired Seamstress & Parish Regular',
      opinion: isVengeance ? 40 : 62,
      closeness: 74,
      health: isDebtReason ? 'Ailing' : 'Well',
      knowsCriminalLife: originMode === 'established',
      financialNeedClean: isDebtReason ? 650 : 250,
      statusNote: isDebtReason
        ? 'Hiding overdue clinic & storefront notes from neighborhood loan collectors.'
        : 'Prays every Sunday that you keep blood off your cuffs.',
      canGrantAlibi: true,
      canLeakToLaw: false,
    },
    {
      relation: originMode === 'solo_outsider' ? 'Lover' : 'Spouse',
      name: spouseName,
      age: 29,
      profession: eraId === '1990s' ? 'Hospital Intake Nurse' : 'Department Store Milliner',
      opinion: originMode === 'established' ? 48 : 56,
      closeness: 70,
      health: 'Well',
      knowsCriminalLife: originMode === 'established',
      financialNeedClean: 300,
      statusNote:
        originMode === 'established'
          ? 'Carries the quiet exhaustion of late-night sirens and unexplained cash.'
          : 'Believes you still work double shifts at the freight depot—for now.',
      canGrantAlibi: true,
      canLeakToLaw: originMode === 'established',
    },
    {
      relation: 'Sibling',
      name: siblingName,
      age: 26,
      profession: isClerk ? 'Junior Municipal Payroll Clerk' : 'Apprentice Machinist',
      opinion: isDebtReason ? 38 : 48,
      closeness: 58,
      health: 'Well',
      knowsCriminalLife: isVengeance,
      financialNeedClean: isDebtReason ? 500 : 150,
      statusNote: isVengeance
        ? 'Knows who ruined the family and fears what you will do next.'
        : 'Trying to stay clean while rent climbs across the ward.',
      canGrantAlibi: true,
      canLeakToLaw: false,
    },
    {
      relation: 'Childhood Friend',
      name: friendName,
      age: 31,
      profession: isFramed ? 'Internal Affairs Patrolman' : 'Precinct Desk Sergeant',
      opinion: isFramed ? -14 : 34,
      closeness: 52,
      health: 'Well',
      knowsCriminalLife: true,
      financialNeedClean: 0,
      statusNote: isFramed
        ? 'Knows you were railroaded by dirty brass—watches you with uneasy suspicion.'
        : 'Grew up shooting craps beside you; still tips off minor beat sweeps if respected.',
      canGrantAlibi: !isFramed,
      canLeakToLaw: true,
    },
    {
      relation: 'Legitimate Patron',
      name: patronName,
      age: 49,
      profession:
        eraId === '1920s'
          ? 'Wholesale Produce Broker'
          : 'Commercial Real Estate Broker',
      opinion: isClerk ? 36 : 18,
      closeness: 35,
      health: 'Well',
      knowsCriminalLife: false,
      financialNeedClean: 0,
      statusNote:
        'Willing to sign legitimate leases and tax fronts while your record looks clean.',
      canGrantAlibi: false,
      canLeakToLaw: true,
    },
  ];

  const contacts: PersonalContact[] = seeds.map((s, idx) => ({
    id: `pcontact_${idx}_${s.relation.toLowerCase().replace(/\s+/g, '_')}`,
    name: s.name,
    age: s.age,
    relation: s.relation,
    profession: s.profession,
    opinion: s.opinion,
    closeness: s.closeness,
    health: s.health,
    knowsCriminalLife: s.knowsCriminalLife,
    financialNeedClean: s.financialNeedClean,
    compromisedBySyndicate: false,
    statusNote: s.statusNote,
    canGrantAlibi: s.canGrantAlibi,
    canLeakToLaw: s.canLeakToLaw,
    lastContactDay: 1,
  }));

  const history: PersonalLifeRecord[] = [
    {
      id: `plife_init_${Date.now()}`,
      dateLabel: startDate,
      kind: 'milestone',
      title: isDebtReason
        ? 'Private Debt Weighs on the Household'
        : 'Foot in Two Worlds',
      detail: isDebtReason
        ? `${parentName}'s grocer ledger sits weeks behind—driving ${protagonistName} onto harder streets.`
        : `${protagonistName} maintains quiet ties with ${spouseName}, ${parentName}, and precinct contact ${friendName} outside syndicate circles.`,
      contactName: parentName,
      impactSummary: 'Private ties track stress, alibis, medical bills & exposure risk.',
    },
  ];

  return {contacts, history};
}

export function buildPersonalDilemmaIfTriggered(
  state: CampaignState,
  protagonist: CharacterEntity,
): DilemmaEvent | null {
  const contacts = (state.personalContacts ?? []).filter(
    (c) => c.health !== 'Deceased',
  );
  if (contacts.length === 0) return null;

  const seed = state.turnCount * 37 + state.day * 13 + Math.round(state.notoriety);
  const dateLabel = formatCampaignDate(state.year, state.month, state.day);

  const ailingParent = contacts.find(
    (c) => c.health === 'Ailing' || c.financialNeedClean >= 500,
  );
  const precinctFriend = contacts.find(
    (c) => c.relation === 'Childhood Friend' && c.canLeakToLaw,
  );
  const partner = contacts.find(
    (c) => c.relation === 'Spouse' || c.relation === 'Lover',
  );
  const cleanPatron = contacts.find((c) => c.relation === 'Legitimate Patron');

  const roll = seed % 5;

  if (roll === 0 && ailingParent) {
    return {
      id: `dil_pers_med_${state.turnCount}`,
      title: `${ailingParent.name}'s Clinic Bill & Backroom Lenders`,
      category: 'Personal & Kin',
      sceneKey: 'parley',
      featuredCharacterId: protagonist.id,
      triggerContext: `${ailingParent.relation} Health Crisis`,
      description: `${ailingParent.name} (${ailingParent.relation}) collapsed behind the counter from worsening illness. An off-the-books private surgeon wants $900 clean cash tonight—or neighborhood sharks will hold your kin's deed as collateral.`,
      choices: [
        {
          id: 'pay_private_surgeon',
          label: 'Pay Private Surgeon ($900 Clean)',
          minCleanCash: 900,
          futureImpactLabel: '+Kin Trust · -2 Heat · Protects Household',
          outcomeSummary: `Saved ${ailingParent.name} privately without syndicate strings attached.`,
          effects: {
            cleanCash: -900,
            heat: -2,
            notoriety: -1,
            renown: 4,
            respect: 3,
          },
        },
        {
          id: 'tap_dirty_fixer',
          label: 'Coerce Clinic Chief via Street Muscle',
          futureImpactLabel: '+5 Heat · Kin Learns Your Real Business',
          outcomeSummary: `Medical board intimidated—${ailingParent.name} learns what your name really buys.`,
          effects: {
            dirtyCash: -300,
            heat: 5,
            notoriety: 4,
            dread: 4,
            respect: -2,
          },
        },
        {
          id: 'delay_care',
          label: 'Send Small Envelope Only ($250 Clean)',
          minCleanCash: 250,
          futureImpactLabel: '-3 Respect · Household Bitterness',
          outcomeSummary: `${ailingParent.name} enters cramped ward care under growing household bitterness.`,
          effects: {
            cleanCash: -250,
            renown: -2,
            respect: -3,
          },
        },
      ],
    };
  }

  if (roll === 1 && precinctFriend && state.notoriety >= 22) {
    return {
      id: `dil_pers_cop_${state.turnCount}`,
      title: `Off-Duty Warning from ${precinctFriend.name}`,
      category: 'Law Enforcement',
      sceneKey: 'raid',
      featuredCharacterId: protagonist.id,
      triggerContext: `${precinctFriend.profession} Leak`,
      description: `Late outside a corner diner, ${precinctFriend.name} (${precinctFriend.profession}) slides an unmarked folder beside your coffee: detectives are pulling witnesses on recent street rackets, and your name sits in the margin.`,
      choices: [
        {
          id: 'honor_old_friendship',
          label: 'Slip $750 Clean & Promise Quiet Streets',
          minCleanCash: 750,
          futureImpactLabel: '-8 Heat · -6 Notoriety · Preserves Friend',
          outcomeSummary: `${precinctFriend.name} misfiled the witness canvas and cooled the precinct desk.`,
          effects: {
            cleanCash: -750,
            heat: -8,
            notoriety: -6,
            renown: 2,
            respect: 2,
          },
        },
        {
          id: 'pressure_friend',
          label: 'Remind Him Who Owns His Ward',
          futureImpactLabel: '+5 Dread · Friend Turned Cold Enemy Risk',
          outcomeSummary: `${precinctFriend.name} dropped the file with cold eyes—do not expect another warning.`,
          effects: {
            heat: -4,
            notoriety: 3,
            dread: 5,
            respect: -2,
          },
        },
        {
          id: 'walk_away_cold',
          label: 'Deny Everything & Walk Out',
          futureImpactLabel: '+6 Heat · +5 Notoriety · Inquiry Continues',
          outcomeSummary: `Maintained silence, leaving detectives pressing witness leads unchecked.`,
          effects: {
            heat: 6,
            notoriety: 5,
            dread: 2,
            respect: 3,
          },
        },
      ],
    };
  }

  if (roll === 2 && partner) {
    return {
      id: `dil_pers_partner_${state.turnCount}`,
      title: `${partner.name} Finds Bloodied Cuffs & Cash`,
      category: 'Personal & Kin',
      sceneKey: 'parley',
      featuredCharacterId: protagonist.id,
      triggerContext: `${partner.relation} Confrontation`,
      description: `${partner.name} found a torn coat lining stuffed with stained bills behind the bedroom radiator. Tears and fury collide in the kitchen—demanding to know the truth about who you really work for.`,
      choices: [
        {
          id: 'confess_protect',
          label: 'Tell Truth & Set Aside $600 Safety Reserve',
          minCleanCash: 600,
          futureImpactLabel: 'Shared Omertà · -2 Heat · Calms Nerves',
          outcomeSummary: `${partner.name} swallowed the bitter truth and agreed to keep the door locked for ${dateLabel}.`,
          effects: {
            cleanCash: -600,
            heat: -2,
            renown: 2,
            respect: 2,
          },
        },
        {
          id: 'spin_cover_story',
          label: 'Lie Coldly & Blame Dockside Gambling',
          futureImpactLabel: '+2 Heat · Growing Home Estrangement',
          outcomeSummary: `${partner.name} saw through half the lie; silence hangs cold at dinner.`,
          effects: {
            heat: 2,
            notoriety: 1,
            dread: 1,
          },
        },
      ],
    };
  }

  if (roll === 3 && cleanPatron && state.globalHeat < 65) {
    return {
      id: `dil_pers_legit_${state.turnCount}`,
      title: `${cleanPatron.name} Offers Legitimate Partnership Stake`,
      category: 'Dynasty',
      sceneKey: 'parley',
      featuredCharacterId: protagonist.id,
      triggerContext: `Civilian Opportunity`,
      description: `${cleanPatron.name} (${cleanPatron.profession}) has an opening for a quiet silent partner in a clean commercial freight lease—offering legitimate tax cover and monthly clean receipts if you invest upfront.`,
      choices: [
        {
          id: 'invest_clean_lease',
          label: 'Buy In ($1,400 Clean Cash)',
          minCleanCash: 1400,
          futureImpactLabel: '+$2,500 Laundering Cap · -7 Notoriety',
          outcomeSummary: `Quiet stake with ${cleanPatron.name} legitimized income channels and lowered heat.`,
          effects: {
            cleanCash: -1400,
            heat: -5,
            notoriety: -7,
            renown: 8,
            respect: 6,
            launderingBonus: 2500,
          },
        },
        {
          id: 'pass_stay_liquid',
          label: 'Decline & Keep Street Liquidity',
          futureImpactLabel: '+$300 Dirty Cash · Purely Underworld',
          outcomeSummary: `Turned down legitimate freight paper to keep cash moving on the street.`,
          effects: {
            dirtyCash: 300,
            heat: 1,
            notoriety: 2,
            dread: 2,
          },
        },
      ],
    };
  }

  return null;
}

export function performPersonalLifeAction(
  state: CampaignState,
  contactId: string,
  action: PersonalActionType,
  protagonist: CharacterEntity,
  factionTreasuryClean: {get: () => number; add: (d: number) => void},
): {ok: boolean; message: string} {
  const list = state.personalContacts ?? [];
  const idx = list.findIndex((c) => c.id === contactId);
  if (idx === -1) return {ok: false, message: 'Contact not found.'};
  const contact = list[idx];
  if (contact.health === 'Deceased') {
    return {ok: false, message: `${contact.name} has already passed away.`};
  }

  const dateLabel = formatCampaignDate(state.year, state.month, state.day);
  const history = state.personalHistory ?? [];
  const pushRecord = (
    kind: PersonalLifeRecord['kind'],
    title: string,
    detail: string,
    impactSummary: string,
  ) => {
    state.personalHistory = [
      {
        id: `plife_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dateLabel,
        kind,
        title,
        detail,
        contactName: contact.name,
        impactSummary,
      },
      ...history,
    ].slice(0, 32);
  };

  if (action === 'send_allowance') {
    const cost = Math.max(300, Math.min(800, contact.financialNeedClean || 350));
    if (factionTreasuryClean.get() < cost) {
      return {ok: false, message: `Need $${cost} clean cash.`};
    }
    factionTreasuryClean.add(-cost);
    contact.financialNeedClean = Math.max(0, contact.financialNeedClean - cost);
    contact.opinion = clamp(contact.opinion + 14, -100, 100);
    contact.closeness = clamp(contact.closeness + 8, 0, 100);
    contact.lastContactDay = state.turnCount;
    contact.statusNote = `Received $${cost} household support—debts eased for the month.`;
    protagonist.viceStress = clamp((protagonist.viceStress ?? 18) - 8, 0, 100);
    pushRecord(
      'milestone',
      `Supported ${contact.name}`,
      `Delivered $${cost} clean household cash to ${contact.name} (${contact.relation}).`,
      `+14 Opinion · -8 Stress`,
    );
    return {ok: true, message: `Delivered $${cost} clean cash to ${contact.name}.`};
  }

  if (action === 'visit_confide') {
    contact.opinion = clamp(contact.opinion + 8, -100, 100);
    contact.closeness = clamp(contact.closeness + 10, 0, 100);
    contact.lastContactDay = state.turnCount;
    protagonist.composure = clamp((protagonist.composure ?? 78) + 14, 0, 100);
    protagonist.fatigue = clamp((protagonist.fatigue ?? 12) - 16, 0, 100);
    protagonist.viceStress = clamp((protagonist.viceStress ?? 18) - 12, 0, 100);
    contact.statusNote = 'Shared an unguarded evening away from syndicate lookouts.';
    pushRecord(
      'milestone',
      `Quiet Evening w/ ${contact.name}`,
      `${protagonist.name} stepped out of syndicate business to dine quietly with ${contact.name}.`,
      `+14 Composure · -16 Fatigue`,
    );
    return {ok: true, message: `Visited ${contact.name}—composure restored.`};
  }

  if (action === 'private_medical') {
    const cost = contact.health === 'Hospitalized' ? 1200 : 700;
    if (factionTreasuryClean.get() < cost) {
      return {ok: false, message: `Need $${cost} clean cash for private surgeon.`};
    }
    factionTreasuryClean.add(-cost);
    contact.health = 'Well';
    contact.financialNeedClean = 0;
    contact.opinion = clamp(contact.opinion + 20, -100, 100);
    contact.closeness = clamp(contact.closeness + 12, 0, 100);
    contact.statusNote = 'Recovered under quiet off-ledger private medical care.';
    pushRecord(
      'favor',
      `Private Physician Saved ${contact.name}`,
      `Paid $${cost} clean cash to keep ${contact.name} out of public hospital charity wards.`,
      `Health Restored · +20 Opinion`,
    );
    return {ok: true, message: `${contact.name} recovered under private care.`};
  }

  if (action === 'ask_alibi') {
    if (!contact.canGrantAlibi && !contact.canLeakToLaw) {
      return {ok: false, message: `${contact.name} cannot provide useful legal or precinct cover.`};
    }
    if (contact.opinion < 20) {
      return {ok: false, message: `${contact.name}'s trust is too low (+20 Opinion needed).`};
    }
    contact.opinion = clamp(contact.opinion - 8, -100, 100);
    contact.compromisedBySyndicate = true;
    contact.knowsCriminalLife = true;
    contact.statusNote =
      'Provided an alibi or precinct tip-off—now tied to your street exposure.';
    state.globalHeat = clamp(state.globalHeat - 8, 0, 100);
    state.notoriety = clamp(state.notoriety - 6, 0, 100);
    pushRecord(
      'favor',
      `Alibi & Cover via ${contact.name}`,
      `${contact.name} vouched for ${protagonist.name}'s whereabouts to precinct canvassers.`,
      `-8% Global Heat · -6 Notoriety`,
    );
    return {ok: true, message: `${contact.name} covered your alibi (-8% Heat, -6 Notoriety).`};
  }

  if (action === 'distance_protect') {
    contact.closeness = clamp(contact.closeness - 18, 0, 100);
    contact.opinion = clamp(contact.opinion - 6, -100, 100);
    contact.compromisedBySyndicate = false;
    contact.statusNote =
      'Kept at cold arm’s length so rival guns do not trace them to your doorstep.';
    protagonist.composure = clamp((protagonist.composure ?? 78) - 8, 0, 100);
    pushRecord(
      'milestone',
      `Distanced ${contact.name}`,
      `Cut public appearances with ${contact.name} to keep family off rival surveillance sheets.`,
      `Insulated from Syndicate Collateral`,
    );
    return {ok: true, message: `Distanced ${contact.name} from your street footprint.`};
  }

  // cut_off
  contact.closeness = 0;
  contact.opinion = clamp(contact.opinion - 30, -100, 100);
  contact.canGrantAlibi = false;
  contact.statusNote = 'Severed contact completely.';
  protagonist.viceStress = clamp((protagonist.viceStress ?? 18) + 12, 0, 100);
  pushRecord(
    'betrayal',
    `Severed Ties with ${contact.name}`,
    `Closed the door permanently on ${contact.name}. Old loyalties turn bitter.`,
    `-30 Opinion · +12 Stress`,
  );
  return {ok: true, message: `Severed all personal ties with ${contact.name}.`};
}

export function tickPersonalContactsDaily(
  state: CampaignState,
  protagonist: CharacterEntity,
): void {
  const contacts = state.personalContacts;
  if (!contacts || contacts.length === 0) return;

  const dateLabel = formatCampaignDate(state.year, state.month, state.day);
  const history = state.personalHistory ?? [];
  const pushRecord = (
    kind: PersonalLifeRecord['kind'],
    title: string,
    detail: string,
    impactSummary: string,
    contactName?: string,
  ) => {
    state.personalHistory = [
      {
        id: `plife_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dateLabel,
        kind,
        title,
        detail,
        contactName,
        impactSummary,
      },
      ...history,
    ].slice(0, 32);
  };

  for (const c of contacts) {
    if (c.health === 'Deceased') continue;

    // Ailing kin can deteriorate if neglected for 12+ turns
    if (
      c.health === 'Ailing' &&
      state.turnCount - c.lastContactDay >= 14 &&
      (state.day + state.turnCount) % 11 === 0
    ) {
      c.health = 'Hospitalized';
      c.financialNeedClean += 550;
      c.statusNote = 'Admitted with acute complications—needs private surgical care.';
      pushRecord(
        'crisis',
        `${c.name} Hospitalized`,
        `Untreated illness pushed ${c.name} (${c.relation}) into acute care.`,
        `Requires $1,200 Private Surgeon`,
        c.name,
      );
    } else if (
      c.health === 'Hospitalized' &&
      state.turnCount - c.lastContactDay >= 20 &&
      (state.day + c.age) % 9 === 0
    ) {
      // Natural/neglect death with real RPG trauma
      c.health = 'Deceased';
      c.statusNote = `Passed away on ${dateLabel}.`;
      protagonist.composure = clamp((protagonist.composure ?? 78) - 24, 0, 100);
      protagonist.viceStress = clamp((protagonist.viceStress ?? 18) + 22, 0, 100);
      const nextTraumas = new Set(protagonist.activeTraumas ?? []);
      nextTraumas.add('Grief-Stricken');
      protagonist.activeTraumas = Array.from(nextTraumas).slice(0, 5);
      pushRecord(
        'death',
        `${c.name} Passed Away`,
        `${c.name} (${c.relation}) died after worsening illness while street affairs pulled you away.`,
        `-24 Composure · +Grief-Stricken Trauma`,
        c.name,
      );
    }

    // Collateral risk when global notoriety >= 68 and contact wasn't distanced
    if (
      state.notoriety >= 68 &&
      c.closeness >= 65 &&
      !c.compromisedBySyndicate &&
      (state.turnCount * 7 + state.day) % 29 === 0
    ) {
      c.compromisedBySyndicate = true;
      c.opinion = clamp(c.opinion - 14, -100, 100);
      c.statusNote = 'Spotters photographed outside their doorway—shadowed by rival crews.';
      pushRecord(
        'crisis',
        `Rivals Shadowed ${c.name}`,
        `Sky-high street notoriety brought hostile watchers to ${c.name}'s stoop.`,
        `-14 Opinion · Collateral Danger`,
        c.name,
      );
    }

    // Leak / Rat risk if civilian knows criminal life, canLeakToLaw, and hates player (<-30)
    if (
      c.knowsCriminalLife &&
      c.canLeakToLaw &&
      c.opinion <= -32 &&
      (state.turnCount + state.day) % 17 === 0
    ) {
      c.opinion = clamp(c.opinion - 6, -100, 100);
      state.globalHeat = clamp(state.globalHeat + 7, 0, 100);
      state.notoriety = clamp(state.notoriety + 6, 0, 100);
      pushRecord(
        'betrayal',
        `${c.name} Passed Anonymous Tip`,
        `Bitter estrangement led ${c.name} to drop names into a precinct detective's mailbox.`,
        `+7% Global Heat · +6 Notoriety`,
        c.name,
      );
    }
  }
}
