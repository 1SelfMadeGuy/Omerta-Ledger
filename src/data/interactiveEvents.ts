import {getCharacterTraitEffects} from './traitCatalog';
import type {
  CampaignState,
  CharacterEntity,
  CharacterStats,
  DilemmaEvent,
} from '../types/game';

function getLocalEffStats(char: CharacterEntity): {
  stats: CharacterStats;
  protection: number;
  combatPower: number;
} {
  const tfx = getCharacterTraitEffects(char.traits ?? []);
  const base = {
    cunning: char.stats.cunning + tfx.statBonuses.cunning,
    ruthlessness: char.stats.ruthlessness + tfx.statBonuses.ruthlessness,
    diplomacy: char.stats.diplomacy + tfx.statBonuses.diplomacy,
    logistics: char.stats.logistics + tfx.statBonuses.logistics,
    paranoia: char.stats.paranoia + tfx.statBonuses.paranoia,
  };
  let protection = 0;
  let combatPower = 0;
  for (const item of char.inventory ?? []) {
    if (!item.equipped) continue;
    combatPower += item.combatPower;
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
    protection,
    combatPower,
  };
}

export function buildContextualDilemma(
  state: CampaignState,
  seedOffset = 0,
): DilemmaEvent | null {
  const boss = state.characters.find(
    (c) => c.factionId === state.playerFactionId && c.role === 'Boss' && c.alive,
  );
  if (!boss) return null;

  const bossGear = getLocalEffStats(boss);
  const retainers = state.characters.filter(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      c.role !== 'Boss' &&
      c.role !== 'Corrupt Official',
  );
  const lowestRetainer = [...retainers].sort(
    (a, b) => a.opinionOfPlayer - b.opinionOfPlayer,
  )[0];
  const primaryRetainer =
    lowestRetainer ??
    retainers[(state.turnCount + state.day + seedOffset) % Math.max(1, retainers.length)];
  const secondaryRetainer =
    retainers.find((c) => c.id !== primaryRetainer?.id) ?? primaryRetainer;

  const rivalFactions = state.factions.filter(
    (f) => f.id !== state.playerFactionId && !f.annexed,
  );
  const vendettaRival = rivalFactions.find((f) => f.treatyStatus === 'Vendetta');
  const activeRival =
    vendettaRival ??
    rivalFactions[(state.turnCount + state.day + seedOffset) % Math.max(1, rivalFactions.length)];
  const rivalBoss = activeRival
    ? state.characters.find(
        (c) => c.factionId === activeRival.id && c.alive && c.role === 'Boss',
      )
    : undefined;
  const rivalLieutenant = activeRival
    ? state.characters.find(
        (c) =>
          c.factionId === activeRival.id &&
          c.alive &&
          c.role !== 'Boss' &&
          c.role !== 'Corrupt Official',
      ) ?? rivalBoss
    : undefined;

  const ownedTurf = state.territories.filter(
    (t) => t.controllerFactionId === state.playerFactionId,
  );
  const hottestTurf =
    [...ownedTurf].sort((a, b) => b.localHeat - a.localHeat)[0] ?? state.territories[0];
  const rivalTurf =
    state.territories.find((t) => t.controllerFactionId === activeRival?.id) ??
    state.territories[0];
  const activeRoutes = state.routes.filter((r) => r.active);
  const flags = state.worldFlags ?? [];
  const faction = state.factions.find((f) => f.id === state.playerFactionId)!;

  const kinNamesByArch: Record<typeof faction.archetype, {kin: string; venue: string}> = {
    mafia: {kin: 'Brother-in-Law Sal', venue: 'St. Anthony’s Corner Bakery'},
    camorra: {kin: 'Cousin Gennaro', venue: 'Via Marina Espresso & Butcher'},
    cartel: {kin: 'Primo Mateo', venue: 'San Isidro Freight & Ranch'},
    yakuza: {kin: 'Cousin Kenji', venue: 'Kobe Harbor Bathhouse & Izakaya'},
  };
  const kinProfile = kinNamesByArch[faction.archetype] ?? kinNamesByArch.mafia;

  // Gameplay-aware pool ordering
  const pool: DilemmaEvent[] = [];

  // 1. Harbor Customs Sting & Smuggling Interception (triggered by active smuggling or high notoriety)
  if (activeRoutes.length > 0 || state.notoriety >= 35 || seedOffset > 0) {
    const highNotoriety = state.notoriety >= 45;
    const hasPrecinctSource = flags.includes('Precinct Inside Source');
    pool.push({
      id: `evt_customs_${state.turnCount}_${state.day}`,
      title: 'Port Inspectors & Federal Agents Lock Down the Piers',
      category: 'Smuggling',
      sceneKey: 'raid',
      featuredCharacterId: primaryRetainer?.id ?? boss.id,
      triggerContext: highNotoriety
        ? `Triggered by Elevated Notoriety (${state.notoriety}%) & Active Smuggling`
        : `Triggered by ${activeRoutes[0]?.name ?? hottestTurf?.name ?? 'Transit Corridor'} Traffic`,
      stage: 1,
      description: `Unmarked sedans just sealed the loading slips in ${hottestTurf?.name ?? 'the harbor'}. Senior customs inspectors claim they hold manifests tied directly to ${faction.shortName} and demand an immediate answer before dawn.`,
      choices: [
        {
          id: 'customs_pay',
          label: 'Send Clean Payoff Envelope ($3,200 Clean)',
          minCleanCash: 3200,
          requirementText: 'Costs $3,200 Clean',
          futureImpactLabel: highNotoriety
            ? 'Triggers Surveillance Sting Sub-Event'
            : 'Opens Long-Term Smuggling Backchannel',
          outcomeSummary: 'Envelope delivered to the pier office—drawing immediate street fallout.',
          effects: {cleanCash: -3200, heat: -3},
          subEvent:
            highNotoriety && !hasPrecinctSource
              ? {
                  id: 'sub_ia_photographer',
                  title: 'Sub-Event: Treasury Agent Photographed the Handoff!',
                  sceneKey: 'ambush',
                  featuredCharacterId: primaryRetainer?.id ?? boss.id,
                  contextTag: `Notoriety ${state.notoriety}% drew federal countersurveillance`,
                  description: `Because your syndicate's notoriety stands at ${state.notoriety}%, an internal affairs photographer snapped plates from a rooftop van as the envelope changed hands. How do you handle the exposure?`,
                  choices: [
                    {
                      id: 'sub_flip_agent',
                      label: 'Buy Out the Photographer as a Mole ($1,800 Clean)',
                      minCleanCash: 1800,
                      requirementText: 'Costs $1,800 Clean',
                      futureImpactLabel: 'Unlocks Permanent "Precinct Inside Source" (-Heat)',
                      outcomeSummary:
                        'The photographer hands over negatives and stays on payroll, shielding future shipments.',
                      effects: {
                        cleanCash: -1800,
                        notoriety: -9,
                        heat: -7,
                        renown: 10,
                        addWorldFlag: 'Precinct Inside Source',
                      },
                    },
                    {
                      id: 'sub_torch_darkroom',
                      label: 'Send Enforcers to Torch His Darkroom',
                      requirementText: 'Requires Boss Ruthlessness ≥ 12',
                      minStat: {stat: 'ruthlessness', value: 12},
                      futureImpactLabel: 'Grants Boss Trait: Street-Hardened (+Dread)',
                      outcomeSummary:
                        'Flames erased the film before morning, cementing fear along the docks.',
                      effects: {
                        dread: 9,
                        notoriety: 8,
                        heat: 6,
                        grantTraitToBoss: 'Street-Hardened',
                        territoryId: hottestTurf?.id,
                        territoryHeatDelta: 8,
                      },
                    },
                    {
                      id: 'sub_frame_rival',
                      label: `Doctor Manifests Blaming ${activeRival?.shortName ?? 'Rivals'}`,
                      futureImpactLabel: `Sparks Feud with ${activeRival?.shortName ?? 'Rivals'}`,
                      outcomeSummary:
                        'Federal indictments pivot onto rival docks, cooling your heat while souring relations.',
                      effects: {
                        notoriety: -5,
                        heat: -5,
                        rivalFactionId: activeRival?.id,
                        rivalRelationDelta: -26,
                      },
                    },
                  ],
                }
              : {
                  id: 'sub_customs_backchannel',
                  title: 'Sub-Event: Inspector Proposes Permanent Pier Backchannel',
                  sceneKey: 'parley',
                  featuredCharacterId: boss.id,
                  contextTag: 'Low heat let the bribe turn into a structural asset',
                  description:
                    'Impressed by your clean cash and quiet handling, the senior customs chief meets you in a backroom tavern offering either permanent harbor clearance or signed blackmail insurance.',
                  choices: [
                    {
                      id: 'sub_lock_corridor',
                      label: 'Seal Monthly Harbor Customs Pact',
                      futureImpactLabel: 'Upgrades Route Shield & Adds "Harbor Customs Backchannel"',
                      outcomeSummary:
                        'Smuggling routes gain permanent bribe protection and market confidence rises.',
                      effects: {
                        upgradeRouteShield: true,
                        economicStability: 5,
                        underworldInfluence: 4,
                        addWorldFlag: 'Harbor Customs Backchannel',
                      },
                    },
                    {
                      id: 'sub_take_confession',
                      label: 'Coerce Signed Receipt as Permanent Leverage',
                      futureImpactLabel: 'Grants Boss Trait: Silver-Tongued (+Renown)',
                      outcomeSummary:
                        'You pocket his signed confession, boosting underworld prestige without paying another dime.',
                      effects: {
                        renown: 12,
                        respect: 6,
                        grantTraitToBoss: 'Silver-Tongued',
                      },
                    },
                  ],
                },
        },
        {
          id: 'customs_porch',
          label: 'Send Armed Crew to His Residence Tonight',
          requirementText: 'Requires Boss Ruthlessness ≥ 12',
          minStat: {stat: 'ruthlessness', value: 12},
          futureImpactLabel: 'Escalates Into Armed Standoff Sub-Event',
          outcomeSummary: 'Enforcers forced the lock on his brownstone porch—things turned loud fast.',
          effects: {dread: 6, heat: 4},
          subEvent: {
            id: 'sub_porch_standoff',
            title: 'Sub-Event: Inspector Drew a Service Revolver on the Stairs!',
            sceneKey: 'ambush',
            featuredCharacterId: primaryRetainer?.id ?? boss.id,
            contextTag: `Boss Combat Power +${bossGear.combatPower} · Armor +${bossGear.protection}`,
            description:
              'Cornered on his landing, the inspector raises a snub-nosed revolver and screams for neighbors to call the precinct. Seconds remain before sirens converge.',
            choices: [
              {
                id: 'sub_drop_inspector',
                label: 'Put Him Down & Dump the Manifests in the River',
                futureImpactLabel: 'Grants Cold Executioner · +12 Notoriety & Vendetta Risk',
                outcomeSummary:
                  'Silence returned to the piers, though task-force investigators swore retaliation.',
                effects: {
                  dread: 10,
                  notoriety: 11,
                  heat: 8,
                  underworldInfluence: 5,
                  grantTraitToBoss: 'Cold Executioner',
                },
              },
              {
                id: 'sub_disarm_blackmail',
                label: 'Disarm & Photograph Him With Marked Bribe Cash',
                requirementText: 'Requires Boss Cunning ≥ 12',
                minStat: {stat: 'cunning', value: 12},
                futureImpactLabel: 'Unlocks "Harbor Customs Backchannel" · -5 Notoriety',
                outcomeSummary:
                  'Broken and compromised, the inspector cleared all future manifests by sunrise.',
                effects: {
                  respect: 7,
                  notoriety: -5,
                  addWorldFlag: 'Harbor Customs Backchannel',
                },
              },
              {
                id: 'sub_retreat_block',
                label: 'Scatter Before Squad Cars Box the Block',
                futureImpactLabel:
                  bossGear.protection >= 3 ? 'Armor prevents wounds' : 'Boss wounded 4 days',
                outcomeSummary:
                  bossGear.protection >= 3
                    ? 'Your armored escort absorbed return shots and slipped clean down the fire escape.'
                    : 'A ricochet grazed you during the sprint through the alley (+4d recovery).',
                effects: {
                  heat: 5,
                  notoriety: 4,
                  bossInjuryDays: bossGear.protection >= 3 ? 0 : 4,
                },
              },
            ],
          },
        },
        {
          id: 'customs_dump',
          label: 'Ditch the Manifests & Scatter Crews',
          futureImpactLabel: 'Triggers Pier Salvage Sub-Event',
          outcomeSummary: 'Paperwork burned cleanly in an oil drum—leaving two stray crates behind.',
          effects: {dirtyCash: -2000, heat: -3, notoriety: -3},
          subEvent: {
            id: 'sub_salvage_crates',
            title: 'Sub-Event: Dockhands Stashed Two Unclaimed Crates',
            sceneKey: 'parley',
            featuredCharacterId: primaryRetainer?.id,
            contextTag: 'Salvage choice shapes local street standing',
            description:
              'After inspectors cleared out, union stevedores quietly offer to hand over two unlogged contraband crates salvaged from the pier.',
            choices: [
              {
                id: 'sub_fence_crates',
                label: 'Fence Stock Quietly for Unwashed Cash',
                futureImpactLabel: '+$3,400 Dirty Cash · +3% Local Heat',
                outcomeSummary: 'Quick midnight buyers turned the salvage into street bankroll.',
                effects: {
                  dirtyCash: 3400,
                  territoryId: hottestTurf?.id,
                  territoryHeatDelta: 3,
                },
              },
              {
                id: 'sub_gift_merchants',
                label: 'Distribute to Neighborhood Shopkeepers',
                futureImpactLabel: '+7 Respect · -5% Local Heat · +8 Renown',
                outcomeSummary:
                  'Neighborhood storefronts cheered your generosity and locked lips around police.',
                effects: {
                  respect: 7,
                  renown: 8,
                  territoryId: hottestTurf?.id,
                  territoryHeatDelta: -5,
                },
              },
            ],
          },
        },
      ],
    });
  }

  // 2. Disloyal / Skimming Lieutenant Crisis (features that character's Mugshot!)
  if (primaryRetainer) {
    const suspicious = primaryRetainer.opinionOfPlayer < 15;
    pool.push({
      id: `evt_capo_${state.turnCount}_${state.day}`,
      title: `${primaryRetainer.name} Caught With Double Books`,
      category: 'Dynasty',
      sceneKey: 'parley',
      featuredCharacterId: primaryRetainer.id,
      triggerContext: suspicious
        ? `Triggered by Low Loyalty (${primaryRetainer.opinionOfPlayer} Opinion)`
        : `Triggered by Back-Room Audit on ${primaryRetainer.role}`,
      stage: 1,
      description: `Auditors uncovered a second ledger in ${primaryRetainer.name}'s desk showing 18% of weekly collections routed into off-book envelopes—and suspicious calls to ${activeRival?.shortName ?? 'outsiders'}.`,
      choices: [
        {
          id: 'capo_audit_trap',
          label: 'Confront Privately With the Signed Receipts',
          requirementText: 'Requires Boss Cunning ≥ 12',
          minStat: {stat: 'cunning', value: 12},
          futureImpactLabel: suspicious
            ? 'Triggers Desperate Defection Stand-Off'
            : 'Uncovers Rival Extortion Scheme',
          outcomeSummary: `You locked the counting-room door and laid both ledgers across ${primaryRetainer.name}'s desk.`,
          effects: {respect: 3},
          subEvent: suspicious
            ? {
                id: 'sub_capo_flip',
                title: `Sub-Event: Cornered ${primaryRetainer.name} Threatens to Go Federal!`,
                sceneKey: 'ambush',
                featuredCharacterId: primaryRetainer.id,
                contextTag: `${primaryRetainer.name} Loyalty ${primaryRetainer.opinionOfPlayer} · High Flight Risk`,
                description: `Sweating hard under the brass lamp, ${primaryRetainer.name} reaches toward an inside pocket and warns that copies of your route sheets sit with an attorney ready for federal indictment.`,
                choices: [
                  {
                    id: 'sub_force_oath',
                    label: 'Seize the Copies & Force a Binding Blackmail Hook',
                    futureImpactLabel: `Holds Hook on ${primaryRetainer.name} · +12 Opinion`,
                    outcomeSummary: `${primaryRetainer.name} broke down, surrendered the copies, and swore renewed obedience.`,
                    effects: {
                      targetCharacterId: primaryRetainer.id,
                      targetOpinion: 12,
                      grantHookOnTarget: true,
                      respect: 5,
                    },
                  },
                  {
                    id: 'sub_exile_buyout',
                    label: 'Pay $2,200 Severance & Wipe the Books Clean',
                    minCleanCash: 2200,
                    requirementText: 'Costs $2,200 Clean',
                    futureImpactLabel: '-5 Global Heat · +22 Loyalty',
                    outcomeSummary:
                      'Clean settlement buried the copies and kept federal noses off your corridors.',
                    effects: {
                      cleanCash: -2200,
                      heat: -5,
                      notoriety: -4,
                      targetCharacterId: primaryRetainer.id,
                      targetOpinion: 22,
                    },
                  },
                  {
                    id: 'sub_silence_capo',
                    label: 'Make Sure He Never Reaches the Courthouse',
                    futureImpactLabel: '+10 Dread · +8 Notoriety · Cold Executioner Trait',
                    outcomeSummary:
                      'The counting room was scrubbed by morning. Every lieutenant heard the message.',
                    effects: {
                      dread: 10,
                      notoriety: 8,
                      heat: 5,
                      allCapoOpinion: -6,
                      grantTraitToBoss: 'Cold Executioner',
                    },
                  },
                ],
              }
            : {
                id: 'sub_capo_confess',
                title: `Sub-Event: ${primaryRetainer.name} Reveals ${activeRival?.shortName ?? 'Rival'} Blackmail`,
                sceneKey: 'parley',
                featuredCharacterId: primaryRetainer.id,
                contextTag: `${primaryRetainer.name} remains reachable · Opportunity to counter-strike`,
                description: `${primaryRetainer.name} swears the skim went to ransom a cousin held by ${activeRival?.shortName ?? 'rival gunmen'} and offers exact warehouse lock codes in exchange for backing.`,
                choices: [
                  {
                    id: 'sub_back_strike',
                    label: `Use His Codes to Hit ${activeRival?.shortName ?? 'Rival'} Turf`,
                    futureImpactLabel: `Weakens ${rivalTurf?.name ?? 'Rival Turf'} (-12% Def) · +22 Opinion`,
                    outcomeSummary:
                      'Your crew hit their depot before midnight, recovering double the skim.',
                    effects: {
                      dirtyCash: 3600,
                      territoryId: rivalTurf?.id,
                      territoryDefenseDelta: -12,
                      rivalFactionId: activeRival?.id,
                      rivalRelationDelta: -20,
                      targetCharacterId: primaryRetainer.id,
                      targetOpinion: 22,
                      renown: 9,
                    },
                  },
                  {
                    id: 'sub_forgive_audit',
                    label: 'Forgive the Cut & Upgrade Front Accounting',
                    futureImpactLabel: `+$1,800 Laundering Cap · ${primaryRetainer.name} Gains Ledger Savant`,
                    outcomeSummary:
                      'Reformed double-entry books boosted permanent syndicate laundering throughput.',
                    effects: {
                      launderingBonus: 1800,
                      targetCharacterId: primaryRetainer.id,
                      targetOpinion: 18,
                      grantTraitToTarget: 'Ledger Savant',
                    },
                  },
                ],
              },
        },
        {
          id: 'capo_forgive',
          label: 'Cover the Deficit Quietly & Keep Crew Calm',
          futureImpactLabel: 'Triggers Crew Whisper Sub-Event',
          outcomeSummary: `${primaryRetainer.name} stayed loyal and slipped you fresh street intelligence.`,
          effects: {
            targetCharacterId: primaryRetainer.id,
            targetOpinion: 15,
            dread: -2,
          },
          subEvent: {
            id: 'sub_capo_whisper',
            title: 'Sub-Event: Grateful Lieutenant Leaks Rival Convoy Route',
            sceneKey: 'raid',
            featuredCharacterId: primaryRetainer.id,
            contextTag: 'Loyalty gesture paid off with actionable street intel',
            description: `Moved by your backing, ${primaryRetainer.name} brings exact departure times for a ${activeRival?.shortName ?? 'rival'} cash courier passing tonight.`,
            choices: [
              {
                id: 'sub_rob_convoy',
                label: 'Hijack the Courier Before Midnight',
                futureImpactLabel: '+$4,200 Dirty Cash · +6 Notoriety',
                outcomeSummary: 'Masked gunmen intercepted the courier car without losing a man.',
                effects: {
                  dirtyCash: 4200,
                  notoriety: 6,
                  rivalFactionId: activeRival?.id,
                  rivalRelationDelta: -18,
                  renown: 7,
                },
              },
              {
                id: 'sub_tip_precinct',
                label: 'Leak the Schedule Anonymously to Narcotics Squad',
                futureImpactLabel: '-8 Notoriety · -6 Global Heat · +5 Stability',
                outcomeSummary:
                  'Police swarmed your rival’s corridor while leaving your neighborhoods untouched.',
                effects: {
                  notoriety: -8,
                  heat: -6,
                  economicStability: 5,
                  rivalFactionId: activeRival?.id,
                  rivalRelationDelta: -12,
                },
              },
            ],
          },
        },
      ],
    });
  }

  // 3. Rival Vendetta / Turf Crossfire (features Rival Boss Mugshot!)
  if (activeRival) {
    const isVendetta = activeRival.treatyStatus === 'Vendetta';
    pool.push({
      id: `evt_rival_${state.turnCount}_${state.day}`,
      title: `${activeRival.shortName} Gunmen Shadow Your Social Club`,
      category: 'Syndicate',
      sceneKey: 'ambush',
      featuredCharacterId: rivalBoss?.id ?? boss.id,
      triggerContext: isVendetta
        ? `Triggered by Active Vendetta with ${activeRival.shortName}`
        : `Triggered by Escalating Turf Tension (${activeRival.relationToPlayer} Rel)`,
      stage: 1,
      description: `Spotters spotted two dark sedans owned by ${rivalBoss?.name ?? activeRival.name} cruising slowly outside ${hottestTurf?.name ?? 'your headquarters'} after midnight.`,
      choices: [
        {
          id: 'rival_counter_ambush',
          label: 'Spring a Counter-Ambush in the Alley',
          futureImpactLabel: 'Branches Into Close-Quarters Gunfight',
          outcomeSummary: 'Headlights killed and doors flung wide—both crews traded fire under rain.',
          effects: {dread: 5, notoriety: 4},
          subEvent: {
            id: 'sub_club_crossfire',
            title: 'Sub-Event: Crossfire Pins Both Crews Behind Parked Coupes!',
            sceneKey: 'ambush',
            featuredCharacterId: rivalBoss?.id ?? boss.id,
            contextTag: `Equipped Armor +${bossGear.protection} · Combat +${bossGear.combatPower}`,
            description:
              'Shotgun blasts shatter storefront glass while rival bodyguards scramble toward their getaway sedan. Call the next move.',
            choices: [
              {
                id: 'sub_storm_sedan',
                label: 'Storm Their Lead Car & Seize the War Chest',
                futureImpactLabel:
                  bossGear.protection >= 3
                    ? '+$4,800 Dirty · Street-Hardened (Armor Protects)'
                    : '+$4,800 Dirty · Risks 6d Wound',
                outcomeSummary:
                  'You broke their line, hauled out the cash satchel, and pushed rivals off the block.',
                effects: {
                  dirtyCash: 4800,
                  dread: 7,
                  notoriety: 7,
                  territoryId: rivalTurf?.id,
                  territoryDefenseDelta: -14,
                  bossInjuryDays: bossGear.protection >= 3 ? 0 : 6,
                  grantTraitToBoss: 'Street-Hardened',
                },
              },
              {
                id: 'sub_grab_paymaster',
                label: 'Capture Their Paymaster Alive',
                futureImpactLabel: `Blackmail Hook on ${rivalBoss?.name ?? activeRival.shortName} · +$3k Clean`,
                outcomeSummary:
                  'You dragged their bagman into a basement and extracted signed bank routing sheets.',
                effects: {
                  cleanCash: 3000,
                  targetCharacterId: rivalBoss?.id,
                  grantHookOnTarget: true,
                  renown: 10,
                },
              },
            ],
          },
        },
        {
          id: 'rival_sitdown',
          label: 'Send Envoy for Neutral Backroom Sit-Down',
          requirementText: 'Requires Boss Diplomacy ≥ 12',
          minStat: {stat: 'diplomacy', value: 12},
          futureImpactLabel: 'Opens Commission Truce or Wiretap Sub-Event',
          outcomeSummary: `${rivalBoss?.name ?? activeRival.shortName} agreed to meet under neutral brass lamps.`,
          effects: {respect: 4},
          subEvent: {
            id: 'sub_sitdown_table',
            title: `Sub-Event: Face-to-Face With ${rivalBoss?.name ?? activeRival.shortName}`,
            sceneKey: 'parley',
            featuredCharacterId: rivalBoss?.id,
            contextTag: `Treaty Status: ${activeRival.treatyStatus} · Rel ${activeRival.relationToPlayer}`,
            description: `${rivalBoss?.name ?? 'Their Boss'} taps a whiskey glass and offers to pull his shooters off ${hottestTurf?.name ?? 'your turf'}—if you sign a boundary compact tonight.`,
            choices: [
              {
                id: 'sub_sign_truce',
                label: 'Sign Mutual Non-Aggression Truce',
                futureImpactLabel: `Sets ${activeRival.shortName} Treaty to Truce · -6 Notoriety`,
                outcomeSummary:
                  'Both families toasted the pact, cooling street heat and steadying illicit markets.',
                effects: {
                  rivalFactionId: activeRival.id,
                  rivalRelationDelta: 32,
                  setTreatyStatus: 'Truce',
                  notoriety: -6,
                  economicStability: 6,
                },
              },
              {
                id: 'sub_wiretap_room',
                label: 'Bug the Table & Extract Hidden Leverage',
                futureImpactLabel: `Blackmail Hook on ${rivalBoss?.name ?? 'Boss'} · +6 Influence`,
                outcomeSummary:
                  'Hidden reels captured his admissions—handing you permanent diplomatic leverage.',
                effects: {
                  targetCharacterId: rivalBoss?.id,
                  grantHookOnTarget: true,
                  underworldInfluence: 6,
                  renown: 9,
                },
              },
              {
                id: 'sub_declare_vendetta',
                label: 'Flip the Table & Declare Blood Vendetta',
                futureImpactLabel: `Sets ${activeRival.shortName} to Vendetta · +11 Dread`,
                outcomeSummary:
                  'Chairs crashed backward—total turf war opened across every shared district.',
                effects: {
                  rivalFactionId: activeRival.id,
                  rivalRelationDelta: -35,
                  setTreatyStatus: 'Vendetta',
                  dread: 11,
                  notoriety: 7,
                },
              },
            ],
          },
        },
        {
          id: 'rival_fortify',
          label: 'Fortify Street Barricades ($2,000 Clean)',
          minCleanCash: 2000,
          requirementText: 'Costs $2,000 Clean',
          futureImpactLabel: 'Triggers Precinct Cruiser Lockdown Sub-Event',
          outcomeSummary: `Extra lookouts locked down ${hottestTurf?.name ?? 'the block'} before sirens rolled in.`,
          effects: {
            cleanCash: -2000,
            territoryId: hottestTurf?.id,
            territoryDefenseDelta: 10,
          },
          subEvent: {
            id: 'sub_cruiser_lockdown',
            title: 'Sub-Event: Precinct Cruisers Surround Both Crews!',
            sceneKey: 'raid',
            featuredCharacterId: boss.id,
            contextTag: 'Police arrival lets you steer who takes the collar',
            description:
              'Spotlights sweep the avenue as patrol sergeants spot armed men on both corners. Someone is going in cuffs tonight.',
            choices: [
              {
                id: 'sub_grease_watch',
                label: 'Grease the Watch Sergeant ($1,400 Clean)',
                minCleanCash: 1400,
                requirementText: 'Costs $1,400 Clean',
                futureImpactLabel: '-8 Heat · -6 Notoriety · +8% Turf Defense',
                outcomeSummary:
                  'Cruisers turned blind eyes to your club while booking rival spotters.',
                effects: {
                  cleanCash: -1400,
                  heat: -8,
                  notoriety: -6,
                  territoryId: hottestTurf?.id,
                  territoryDefenseDelta: 8,
                },
              },
              {
                id: 'sub_let_rivals_bust',
                label: 'Tip Off Where Rivals Hid Sawed-Offs',
                futureImpactLabel: '-4 Notoriety · -20 Rival Relations',
                outcomeSummary:
                  'Detectives hauled rival enforcers away in irons while your crew walked inside.',
                effects: {
                  notoriety: -4,
                  respect: 5,
                  rivalFactionId: activeRival.id,
                  rivalRelationDelta: -20,
                },
              },
            ],
          },
        },
      ],
    });
  }

  // 4. Secret Lodge / Shadow Banking Summit
  pool.push({
    id: `evt_society_${state.turnCount}_${state.day}`,
    title: 'Shadow Lodge Requests Offshore Syndicate Pact',
    category: 'Secret Society',
    sceneKey: 'parley',
    featuredCharacterId: boss.id,
    triggerContext: `Underworld Influence ${state.underworldInfluence}% · Economic Stability ${state.economicStability}%`,
    stage: 1,
    description:
      'Masked couriers deliver a wax-sealed ledger inviting your house to underwrite a private appellate bench and Zurich clearing vault before next quarter.',
    choices: [
      {
        id: 'lodge_buy_in',
        label: 'Invest $4,000 Clean Into the Shadow Vault',
        minCleanCash: 4000,
        requirementText: 'Costs $4,000 Clean',
        futureImpactLabel: 'Unlocks Judicial Immunity Sub-Event',
        outcomeSummary: 'Zurich bankers logged your cipher and opened private clearance channels.',
        effects: {cleanCash: -4000, underworldInfluence: 5, respect: 4},
        subEvent: {
          id: 'sub_lodge_charter',
          title: 'Sub-Event: Lodge Grandmaster Offers One Permanent Privilege',
          sceneKey: 'parley',
          featuredCharacterId: boss.id,
          contextTag: 'Permanent structural choice for your dynasty',
          description:
            'Behind closed oak doors, the Grandmaster slides two parchment charters across the green lamp.',
          choices: [
            {
              id: 'sub_shell_charter',
              label: 'Sign the Offshore Shell-Clearing Charter',
              futureImpactLabel: '+$3,000 Laundering Cap · Adds "Offshore Shadow Clearing"',
              outcomeSummary:
                'Dirty street cash now flows smoothly through sovereign clearing houses.',
              effects: {
                launderingBonus: 3000,
                economicStability: 5,
                addWorldFlag: 'Offshore Shadow Clearing',
                renown: 10,
              },
            },
            {
              id: 'sub_judicial_shield',
              label: 'Claim Appellate Indictment Immunity',
              futureImpactLabel: '-14 Notoriety · -10 Global Heat · "Federal Wiretap Sealed"',
              outcomeSummary:
                'Pending grand-jury warrants vanished from court dockets before sunrise.',
              effects: {
                notoriety: -14,
                heat: -10,
                addWorldFlag: 'Federal Wiretap Sealed',
                renown: 10,
              },
            },
          ],
        },
      },
      {
        id: 'lodge_diplomacy',
        label: 'Negotiate Reduced Seat Fee via Backchannels',
        requirementText: 'Requires Boss Diplomacy ≥ 13',
        minStat: {stat: 'diplomacy', value: 13},
        futureImpactLabel: 'Branches Into Brokered Settlement',
        outcomeSummary: 'Your envoys traded street intelligence for half-price entry.',
        effects: {cleanCash: -2000, economicStability: 4, notoriety: -5},
        subEvent: {
          id: 'sub_lodge_broker',
          title: 'Sub-Event: Lodge Brokers Ask for a Rival Dossier',
          sceneKey: 'parley',
          featuredCharacterId: rivalBoss?.id ?? boss.id,
          contextTag: 'Trade political dirt for permanent syndicate influence',
          description:
            'To finalize your half-price seat, the brokers ask whether you want to burn rival assets or boost your own diplomatic aura.',
          choices: [
            {
              id: 'sub_burn_rival_files',
              label: `Hand Over ${activeRival?.shortName ?? 'Rival'} Banking Slips`,
              futureImpactLabel: '+7 Underworld Influence · -18 Rival Relations',
              outcomeSummary: 'Rival accounts froze overnight while your prestige soared.',
              effects: {
                underworldInfluence: 7,
                rivalFactionId: activeRival?.id,
                rivalRelationDelta: -18,
                renown: 8,
              },
            },
            {
              id: 'sub_keep_clean_hands',
              label: 'Broker Pure Neutral Trade Guarantee',
              futureImpactLabel: 'Grants Connected Insider · +5 Respect',
              outcomeSummary:
                'Judges and bankers praised your discretion, elevating your standing across the city.',
              effects: {
                respect: 5,
                economicStability: 4,
                grantTraitToBoss: 'Connected Insider',
              },
            },
          ],
        },
      },
      {
        id: 'lodge_refuse',
        label: 'Keep Books Independent & Pocket $1,500 Reserve',
        futureImpactLabel: 'Triggers Midnight Warning Sub-Event',
        outcomeSummary: 'You burned the wax seal in an ashtray—drawing immediate reaction.',
        effects: {respect: 3, notoriety: 3},
        subEvent: {
          id: 'sub_lodge_warning',
          title: 'Sub-Event: Unmarked Car Clips Your Courier Outside HQ',
          sceneKey: 'ambush',
          featuredCharacterId: primaryRetainer?.id ?? boss.id,
          contextTag: 'Independent stance tested on the pavement',
          description:
            'Hours after rejecting the Lodge, two masked men corner your night courier as a quiet warning.',
          choices: [
            {
              id: 'sub_pay_courier_bonus',
              label: 'Double Guard Pay & Fortify Home Turf ($1,200 Clean)',
              minCleanCash: 1200,
              requirementText: 'Costs $1,200 Clean',
              futureImpactLabel: '+12% Home Defense · +12 All Capo Loyalty',
              outcomeSummary:
                'Your crew rallied hard behind your independence, turning HQ into a fortress.',
              effects: {
                cleanCash: -1200,
                territoryId: hottestTurf?.id,
                territoryDefenseDelta: 12,
                allCapoOpinion: 12,
              },
            },
            {
              id: 'sub_retaliate_streets',
              label: 'Hit Lodge Fronts & Claim Independence by Force',
              futureImpactLabel: '+$3,200 Dirty · +9 Dread · +7 Notoriety',
              outcomeSummary:
                'Your enforcers tore through a Lodge social club, proving nobody taxes your crown.',
              effects: {
                dirtyCash: 3200,
                dread: 9,
                notoriety: 7,
                heat: 5,
                renown: 10,
              },
            },
          ],
        },
      },
    ],
  });

  // 5. Internal Faction Character Showdown (Two Crew Members Clash)
  if (primaryRetainer && secondaryRetainer && primaryRetainer.id !== secondaryRetainer.id) {
    pool.push({
      id: `evt_internal_rivalry_${state.turnCount}_${state.day}`,
      title: `${primaryRetainer.name} & ${secondaryRetainer.name} Draw Lines in the Back Room`,
      category: 'Dynasty',
      sceneKey: 'parley',
      featuredCharacterId: primaryRetainer.id,
      triggerContext: `Internal Crew Friction · ${primaryRetainer.role} vs ${secondaryRetainer.role}`,
      stage: 1,
      description: `${primaryRetainer.name} storms into your social club accusing ${secondaryRetainer.name} of poaching protection envelopes along ${hottestTurf?.name ?? 'your core blocks'}. Both men have crews waiting outside in parked sedans.`,
      choices: [
        {
          id: 'rivalry_sit_both',
          label: 'Summon Both Men to a Closed-Door Table',
          requirementText: 'Requires Boss Diplomacy ≥ 11',
          minStat: {stat: 'diplomacy', value: 11},
          futureImpactLabel: 'Branches Into Joint Pact or Rival Sabotage Discovery',
          outcomeSummary: `You barred the door and demanded both ${primaryRetainer.name} and ${secondaryRetainer.name} lay their street tallies on the table.`,
          effects: {respect: 4},
          subEvent: {
            id: 'sub_crew_truce_table',
            title: `Sub-Event: ${secondaryRetainer.name} Claims ${activeRival?.shortName ?? 'Outsiders'} Paid for the Rumor!`,
            sceneKey: 'parley',
            featuredCharacterId: secondaryRetainer.id,
            contextTag: 'Mediation uncovers whether the feud is personal pride or rival interference',
            description: `Once voices drop, ${secondaryRetainer.name} slides a torn matchbook across the green felt—suggesting ${activeRival?.shortName ?? 'rival instigators'} fed bad intel to split your captains.`,
            choices: [
              {
                id: 'sub_seal_brotherhood',
                label: 'Force Both Men Into a Shared District Split ($1,000 Clean)',
                minCleanCash: 1000,
                requirementText: 'Costs $1,000 Clean',
                futureImpactLabel: '+16 Loyalty Both · +10 Renown · +6% Turf Defense',
                outcomeSummary:
                  'Both captains clasped hands over whiskey and turned their crews back outward against rivals.',
                effects: {
                  cleanCash: -1000,
                  targetCharacterId: primaryRetainer.id,
                  targetOpinion: 16,
                  allCapoOpinion: 8,
                  renown: 10,
                  territoryId: hottestTurf?.id,
                  territoryDefenseDelta: 6,
                },
              },
              {
                id: 'sub_counter_whisper',
                label: `Send Both Crews to Ambush ${activeRival?.shortName ?? 'Rival'} Whisperers`,
                futureImpactLabel: '+$3,000 Dirty · +6 Dread · -16 Rival Relations',
                outcomeSummary:
                  'Nothing unites quarreling lieutenants faster than kicking in a rival social club together.',
                effects: {
                  dirtyCash: 3000,
                  dread: 6,
                  notoriety: 4,
                  rivalFactionId: activeRival?.id,
                  rivalRelationDelta: -16,
                  targetCharacterId: primaryRetainer.id,
                  targetOpinion: 12,
                },
              },
            ],
          },
        },
        {
          id: 'rivalry_back_primary',
          label: `Back ${primaryRetainer.name} & Humiliate ${secondaryRetainer.name}`,
          futureImpactLabel: `Triggers ${secondaryRetainer.name} Backlash Sub-Event`,
          outcomeSummary: `You awarded the contested blocks to ${primaryRetainer.name} in front of the whole crew.`,
          effects: {
            targetCharacterId: primaryRetainer.id,
            targetOpinion: 18,
            dread: 3,
          },
          subEvent: {
            id: 'sub_spurned_capo',
            title: `Sub-Event: ${secondaryRetainer.name} Cornered at the Curb With Packed Bags`,
            sceneKey: 'ambush',
            featuredCharacterId: secondaryRetainer.id,
            contextTag: 'Wounded pride threatens crew solidarity',
            description: `Hours later, lookouts report ${secondaryRetainer.name} drinking alone near ${hottestTurf?.name ?? 'the docks'} while ${activeRival?.shortName ?? 'rival'} runners watch from across the street.`,
            choices: [
              {
                id: 'sub_reconcile_gift',
                label: 'Send Personal Peace Offering ($1,400 Clean)',
                minCleanCash: 1400,
                requirementText: 'Costs $1,400 Clean',
                futureImpactLabel: '+14 Loyalty · Prevents Defection',
                outcomeSummary: `${secondaryRetainer.name} pocketed the peace envelope and waved the rival spotters off.`,
                effects: {
                  cleanCash: -1400,
                  targetCharacterId: secondaryRetainer.id,
                  targetOpinion: 14,
                },
              },
              {
                id: 'sub_crack_whip',
                label: 'Put Him Under Armed Watch & Demand Leverage',
                futureImpactLabel: `Hook on ${secondaryRetainer.name} · +5 Dread`,
                outcomeSummary:
                  'Two enforcers escorted him straight back to work with a reminder of how blood oaths end.',
                effects: {
                  targetCharacterId: secondaryRetainer.id,
                  grantHookOnTarget: true,
                  dread: 5,
                },
              },
            ],
          },
        },
      ],
    });
  }

  // 6. Relative NPC & Personal Lifestyle Crisis
  pool.push({
    id: `evt_relative_npc_${state.turnCount}_${state.day}`,
    title: `${kinProfile.kin} Squeezed at ${kinProfile.venue}`,
    category: 'Personal & Kin',
    sceneKey: 'parley',
    featuredCharacterId: boss.id,
    triggerContext: `Relative NPC Ties · Personal Family Honor vs Street Exposure`,
    stage: 1,
    description: `Sunday calm shatters when ${kinProfile.kin} arrives at your back door bruised and shaking. Federal tax inspectors and ${activeRival?.shortName ?? 'street'} toughs both leaned on ${kinProfile.venue} this week trying to trace your family’s private life.`,
    choices: [
      {
        id: 'kin_pay_clean_shield',
        label: `Clear Family Debts & Hire Private Counsel ($1,800 Clean)`,
        minCleanCash: 1800,
        requirementText: 'Costs $1,800 Clean',
        futureImpactLabel: 'Triggers Sunday Table Counsel Sub-Event',
        outcomeSummary: `You settled ${kinProfile.kin}’s ledger cleanly and put your name between the family shop and the street.`,
        effects: {cleanCash: -1800, respect: 6, notoriety: -3},
        subEvent: {
          id: 'sub_kin_sunday_table',
          title: `Sub-Event: ${kinProfile.kin} Hands Over Neighborhood Street Whispers`,
          sceneKey: 'parley',
          featuredCharacterId: primaryRetainer?.id ?? boss.id,
          contextTag: 'Protecting civilian relatives earns fierce neighborhood silence',
          description: `At Sunday supper, ${kinProfile.kin} quietly passes along license plates of unmarked federal cars—and notes which ${activeRival?.shortName ?? 'rival'} runners have been drinking nearby.`,
          choices: [
            {
              id: 'sub_kin_burn_plates',
              label: 'Pass Plate Numbers to Bought Precinct Captains',
              futureImpactLabel: '-8 Global Heat · -6 Notoriety · +8 Renown',
              outcomeSummary:
                'Friendly clerks buried the neighborhood surveillance file before dawn.',
              effects: {
                heat: -8,
                notoriety: -6,
                renown: 8,
                allCapoOpinion: 6,
              },
            },
            {
              id: 'sub_kin_fortify_block',
              label: 'Post Unmarked Lookouts Around Family Doorways',
              futureImpactLabel: '+10% Home Turf Defense · +6 Respect',
              outcomeSummary:
                'Every storefront on the block now acts as eyes and ears for your household.',
              effects: {
                territoryId: hottestTurf?.id,
                territoryDefenseDelta: 10,
                respect: 6,
                renown: 7,
              },
            },
          ],
        },
      },
      {
        id: 'kin_blood_reprisal',
        label: `Send Crew to Break Every Collector Who Touched ${kinProfile.kin}`,
        requirementText: 'Requires Boss Ruthlessness ≥ 11',
        minStat: {stat: 'ruthlessness', value: 11},
        futureImpactLabel: 'Escalates Into Storefront Reprisal Sub-Event',
        outcomeSummary: `You swore nobody lays a finger on blood kin and marched straight toward ${kinProfile.venue}.`,
        effects: {dread: 7, notoriety: 5},
        subEvent: {
          id: 'sub_kin_reprisal',
          title: `Sub-Event: ${activeRival?.shortName ?? 'Rival'} Enforcers Cornered Behind ${kinProfile.venue}`,
          sceneKey: 'ambush',
          featuredCharacterId: rivalLieutenant?.id ?? boss.id,
          contextTag: `Boss Combat +${bossGear.combatPower} · Armor +${bossGear.protection}`,
          description: `Two collectors hired out of ${activeRival?.shortName ?? 'a rival house'} are still hanging around the loading alley laughing over broken glass.`,
          choices: [
            {
              id: 'sub_kin_drop_collectors',
              label: 'Hospitalize Both Collectors & Send Their Watches Back',
              futureImpactLabel: '+10 Dread · +$2,400 Dirty · -18 Rival Relations',
              outcomeSummary:
                'The block went dead silent—nobody dared cross your kin’s doorway again.',
              effects: {
                dirtyCash: 2400,
                dread: 10,
                notoriety: 6,
                rivalFactionId: activeRival?.id,
                rivalRelationDelta: -18,
                grantTraitToBoss: 'Street-Hardened',
              },
            },
            {
              id: 'sub_kin_ransom_debt',
              label: 'Force Signed Apology & Tax Their Collections',
              futureImpactLabel: '+$2,200 Clean · +6 Respect',
              outcomeSummary:
                'Bruised and terrified, the collectors paid triple restitution to your cousin’s counter.',
              effects: {
                cleanCash: 2200,
                respect: 6,
                renown: 9,
              },
            },
          ],
        },
      },
    ],
  });

  // 7. Cross-Faction Backchannel Meet (Other Factions)
  if (activeRival && rivalLieutenant) {
    pool.push({
      id: `evt_cross_faction_table_${state.turnCount}_${state.day}`,
      title: `${rivalLieutenant.name} (${activeRival.shortName}) Requests Secret Sit-Down`,
      category: 'Syndicate',
      sceneKey: 'parley',
      featuredCharacterId: rivalLieutenant.id,
      triggerContext: `Cross-Faction Backchannel · ${activeRival.name} (${activeRival.treatyStatus})`,
      stage: 1,
      description: `${rivalLieutenant.name}, a key ${rivalLieutenant.role} inside ${activeRival.shortName}, sends word through a neutral bartender asking to meet ${boss.name} privately—without ${rivalBoss?.name ?? 'their Boss'} knowing.`,
      choices: [
        {
          id: 'cross_meet_neutral',
          label: 'Meet at the Neutral Bathhouse With Concealed Piece',
          futureImpactLabel: 'Branches Into Smuggling Split or Setup Ambush',
          outcomeSummary: `Steam hung thick in the bathhouse while ${rivalLieutenant.name} checked the hallway twice.`,
          effects: {respect: 3},
          subEvent: {
            id: 'sub_cross_faction_deal',
            title: `Sub-Event: ${rivalLieutenant.name} Offers ${activeRival.shortName}’s Manifests`,
            sceneKey: 'parley',
            featuredCharacterId: rivalLieutenant.id,
            contextTag: `Rival Lieutenant Opinion ${rivalLieutenant.opinionOfPlayer} · ${activeRival.shortName} Rel ${activeRival.relationToPlayer}`,
            description: `${rivalLieutenant.name} whispers that ${rivalBoss?.name ?? 'their top chair'} is skimming pension money and offers either a joint black-market run or exact dock security schedules.`,
            choices: [
              {
                id: 'sub_cross_split',
                label: 'Run Quiet Joint Contraband Drop ($1,600 Clean)',
                minCleanCash: 1600,
                requirementText: 'Costs $1,600 Clean',
                futureImpactLabel: `+$4,400 Dirty · +18 ${activeRival.shortName} Relations`,
                outcomeSummary:
                  'Both syndicates cleared midnight freight through the docks and split clean profits.',
                effects: {
                  cleanCash: -1600,
                  dirtyCash: 4400,
                  rivalFactionId: activeRival.id,
                  rivalRelationDelta: 18,
                  renown: 9,
                },
              },
              {
                id: 'sub_cross_hook',
                label: `Record His Confession for Leverage Over ${activeRival.shortName}`,
                requirementText: 'Requires Boss Cunning ≥ 11',
                minStat: {stat: 'cunning', value: 11},
                futureImpactLabel: `Blackmail Hook on ${rivalLieutenant.name} · -10% Rival Def`,
                outcomeSummary: `With ${rivalLieutenant.name} on wax, you hold silent eyes inside ${activeRival.shortName}.`,
                effects: {
                  targetCharacterId: rivalLieutenant.id,
                  grantHookOnTarget: true,
                  territoryId: rivalTurf?.id,
                  territoryDefenseDelta: -10,
                  underworldInfluence: 5,
                },
              },
            ],
          },
        },
        {
          id: 'cross_expose_to_boss',
          label: `Tip Off ${rivalBoss?.name ?? activeRival.shortName} About the Side Deal`,
          futureImpactLabel: `Triggers ${activeRival.shortName} Gratitude Sub-Event`,
          outcomeSummary: `You forwarded word directly to ${rivalBoss?.name ?? activeRival.shortName}—proving old-school syndicate etiquette.`,
          effects: {
            rivalFactionId: activeRival.id,
            rivalRelationDelta: 22,
            respect: 6,
          },
          subEvent: {
            id: 'sub_cross_commission_grace',
            title: `Sub-Event: ${rivalBoss?.name ?? activeRival.shortName} Offers Reciprocal Favor`,
            sceneKey: 'parley',
            featuredCharacterId: rivalBoss?.id ?? rivalLieutenant.id,
            contextTag: 'Old-world honor earns diplomatic capital across houses',
            description: `Grateful for warning them of internal leaks, ${rivalBoss?.name ?? activeRival.shortName} offers either a formal Truce or a clean cash gift for your treasury.`,
            choices: [
              {
                id: 'sub_cross_truce',
                label: `Formalize a Mutual Truce With ${activeRival.shortName}`,
                futureImpactLabel: `Sets ${activeRival.shortName} to Truce · -6 Notoriety`,
                outcomeSummary:
                  'Gunmen stood down across shared borders while markets settled.',
                effects: {
                  rivalFactionId: activeRival.id,
                  setTreatyStatus: 'Truce',
                  rivalRelationDelta: 16,
                  notoriety: -6,
                  economicStability: 5,
                },
              },
              {
                id: 'sub_cross_gift',
                label: 'Accept $2,800 Clean Courtesy Envelope',
                futureImpactLabel: '+$2,800 Clean · +8 Renown',
                outcomeSummary:
                  'A courier left a wax-sealed envelope of crisp bills on your desk by sunrise.',
                effects: {
                  cleanCash: 2800,
                  renown: 8,
                },
              },
            ],
          },
        },
      ],
    });
  }

  // 8. Rival Boss's Relative Seeks Asylum (Cross-Faction + Relative NPC)
  if (activeRival) {
    pool.push({
      id: `evt_rival_kin_${state.turnCount}_${state.day}`,
      title: `Disgraced Relative of ${activeRival.shortName} Asks for Sanctuary`,
      category: 'Personal & Kin',
      sceneKey: 'parley',
      featuredCharacterId: rivalBoss?.id ?? boss.id,
      triggerContext: `Cross-Faction Blood Ties · ${rivalBoss?.name ?? activeRival.shortName}’s Nephew`,
      stage: 1,
      description: `Battered from a barroom gambling debt, ${rivalBoss?.name ?? activeRival.shortName}’s own nephew slips into your back parlor begging for sanctuary—offering inside family gossip in exchange for hiding him for three days.`,
      choices: [
        {
          id: 'rival_kin_shelter',
          label: 'Hide Him in a Safehouse & Hear Everything ($900 Clean)',
          minCleanCash: 900,
          requirementText: 'Costs $900 Clean',
          futureImpactLabel: 'Unlocks Rival Family Secrets Sub-Event',
          outcomeSummary: `You tucked the terrified nephew into a cold-water flat with hot coffee and a locked door.`,
          effects: {cleanCash: -900, respect: 3},
          subEvent: {
            id: 'sub_rival_kin_secrets',
            title: `Sub-Event: ${activeRival.shortName}’s Nephew Draws Map of Family Stashes`,
            sceneKey: 'raid',
            featuredCharacterId: rivalBoss?.id ?? boss.id,
            contextTag: 'Turn blood embarrassment into hard leverage or quiet goodwill',
            description: `Before midnight, the nephew sketches two unguarded drop houses and confesses where ${rivalBoss?.name ?? 'his uncle'} hides private bearer bonds.`,
            choices: [
              {
                id: 'sub_raid_kin_stash',
                label: 'Hit the Drop House Tonight & Split With Crew',
                futureImpactLabel: '+$4,000 Dirty · -12% Rival Turf Def · -22 Relations',
                outcomeSummary:
                  'Your crew emptied the drop house cleanly while rivals scrambled in confusion.',
                effects: {
                  dirtyCash: 4000,
                  territoryId: rivalTurf?.id,
                  territoryDefenseDelta: -12,
                  rivalFactionId: activeRival.id,
                  rivalRelationDelta: -22,
                  notoriety: 4,
                },
              },
              {
                id: 'sub_return_with_grace',
                label: 'Return Him Unharmed as a Godfather Courtesy',
                futureImpactLabel: `+26 ${activeRival.shortName} Relations · Hook on ${rivalBoss?.name ?? 'Rival Boss'}`,
                outcomeSummary: `${rivalBoss?.name ?? activeRival.shortName} owed you a personal blood debt nobody in the Commission could ignore.`,
                effects: {
                  rivalFactionId: activeRival.id,
                  rivalRelationDelta: 26,
                  targetCharacterId: rivalBoss?.id,
                  grantHookOnTarget: true,
                  renown: 12,
                },
              },
            ],
          },
        },
        {
          id: 'rival_kin_sell_back',
          label: `Call ${activeRival.shortName} Directly to Collect Their Own`,
          futureImpactLabel: '+$2,500 Clean · +14 Rival Relations',
          outcomeSummary: `${activeRival.shortName} paid a crisp courier fee to bring their wayward nephew home quietly.`,
          effects: {
            cleanCash: 2500,
            rivalFactionId: activeRival.id,
            rivalRelationDelta: 14,
            respect: 5,
          },
        },
      ],
    });
  }

  const idx = Math.abs(state.turnCount + state.day + seedOffset) % pool.length;
  return pool[idx] ?? pool[0] ?? null;
}
