import {resolveCustomCharacterProfile} from './customCharacterCatalog';
import {generateRecruitPool} from './dynastyCatalog';
import {getDefaultInventoryForCharacter} from './inventoryCatalog';
import {generateEraLocalGroups} from './localGroupsCatalog';
import {generateInitialPersonalContacts} from './personalLifeCatalog';
import type {
  CampaignState,
  CharacterEntity,
  CommodityType,
  CouncilMotion,
  DynastyHistoryEvent,
  EraId,
  GroupType,
  HeistContract,
  InventoryItem,
  LineageAncestor,
  MarriageAllianceRecord,
  OriginMode,
  PlayerCareerState,
  SecretSociety,
  SocialFeedEntry,
  SoloCharacterOption,
  SupplyRoute,
  SyndicateArchetype,
  SyndicateFaction,
  TerritoryNode,
} from '../types/game';

export const WORLD_MAP_IMAGE = '/src/assets/images/dossier_world_map_1795630578255.jpg';

export const CREST_IMAGES = {
  mafia: '/src/assets/images/crest_mafia_vintage_1795630578639.jpg',
  camorra: '/src/assets/images/crest_camorra_vintage_1795630579170.jpg',
  cartel: '/src/assets/images/crest_cartel_vintage_1795630580641.jpg',
  yakuza: '/src/assets/images/crest_yakuza_vintage_1795630580314.jpg',
} as const;

export interface EraBookmarkMeta {
  id: EraId;
  yearLabel: string;
  title: string;
  subtitle: string;
  historicalContext: string;
  featuredCommodities: CommodityType[];
}

export const ERA_BOOKMARKS: EraBookmarkMeta[] = [
  {
    id: '1920s',
    yearLabel: '1928',
    title: 'Prohibition & The Castellammarese Shadow',
    subtitle: 'Speakeasies, Maritime Rum-Runners & Old-World Blood Feuds',
    historicalContext:
      'The Volstead Act has turned urban bootlegging into an industrial empire while Sicilian Mustache Petes clash with Young Turks over national syndicate unification. Meanwhile, Naples waterfront clans and Kobe dockworker yakuza consolidate port labor.',
    featuredCommodities: ['Bootleg Spirits', 'Illicit Firearms', 'Heroin & Opium'],
  },
  {
    id: '1970s',
    yearLabel: '1976',
    title: 'The French Connection & Narcotics Boom',
    subtitle: 'Pizza Connections, Camorra Castle Wars & Andean Cartels',
    historicalContext:
      'Heroin refineries in Marseille give way to Sicilian pizza-parlor distribution pipelines, Raffaele Cutolo militarizes the Nuova Camorra from prison, Medellín pilots transform air smuggling, and post-war Yakuza syndicates dominate Japanese nightlife.',
    featuredCommodities: ['Heroin & Opium', 'Cocaine', 'Illicit Firearms'],
  },
  {
    id: '1990s',
    yearLabel: '1993',
    title: 'Post-Cold War Global Corridors',
    subtitle: 'Corporate Cartels, Bubble-Era Yakuza & Eurasian Arms',
    historicalContext:
      'With Soviet borders dissolved and maritime trade deregulated, Cali engineers computerized banking trusts, Secondigliano Camorra clans flood European ports, and Yamaguchi-gumi navigates Japan’s Anti-Boryokudan crackdown.',
    featuredCommodities: ['Cocaine', 'Heroin & Opium', 'Illicit Firearms', 'Offshore Assets'],
  },
];

type EraFactionSeed = Omit<SyndicateFaction, 'groupType' | 'tradePact'> & {
  groupType?: GroupType;
  tradePact?: boolean;
};

type EraCharacterSeed = Omit<
  CharacterEntity,
  'inventory' | 'injuredDays' | 'madeStatus' | 'ambition' | 'partnerId' | 'kills' | 'scars'
> & {
  inventory?: InventoryItem[];
  injuredDays?: number;
  madeStatus?: CharacterEntity['madeStatus'];
  ambition?: string;
  partnerId?: string | null;
  kills?: number;
  scars?: number;
};

interface EraTemplate {
  eraId: EraId;
  eraTitle: string;
  year: number;
  month: number;
  globalHeat: number;
  notoriety: number;
  economicStability: number;
  underworldInfluence: number;
  commodityPrices: Record<CommodityType, number>;
  factions: EraFactionSeed[];
  characters: EraCharacterSeed[];
  territories: TerritoryNode[];
  routes: SupplyRoute[];
  societies: SecretSociety[];
  councilMotions: CouncilMotion[];
  heistContracts: HeistContract[];
}

const ERA_TEMPLATES: Record<EraId, EraTemplate> = {
  '1920s': {
    eraId: '1920s',
    eraTitle: '1928 · Prohibition & Birth of the Commission',
    year: 1928,
    month: 10,
    globalHeat: 28,
    notoriety: 18,
    economicStability: 72,
    underworldInfluence: 48,
    commodityPrices: {
      'Bootleg Spirits': 1250,
      'Heroin & Opium': 1700,
      Cocaine: 1100,
      'Illicit Firearms': 980,
      'Offshore Assets': 850,
    },
    factions: [
      {
        id: 'ny_cosa_nostra',
        name: 'Manhattan–Castellammarese Family',
        shortName: 'NY Commission',
        archetype: 'mafia',
        motto: 'Silenzio e Ferro',
        historicalNote:
          'New York Cosa Nostra syndicates poised between Old-World Sicilian bloodlines and Luciano’s vision of a modern national Commission.',
        crestImage: CREST_IMAGES.mafia,
        treasuryDirty: 46000,
        treasuryClean: 24000,
        dread: 44,
        respect: 58,
        heat: 26,
        relationToPlayer: 100,
        treatyStatus: 'Neutral',
        difficulty: 'Measured',
      },
      {
        id: 'chicago_outfit',
        name: 'The South Side Outfit',
        shortName: 'Chicago Outfit',
        archetype: 'mafia',
        motto: 'Cash & Thompson Steel',
        historicalNote:
          'Alphonse Capone’s industrialized Chicago syndicate controlling Midwestern breweries, municipal judges, and Canadian whiskey pipelines.',
        crestImage: CREST_IMAGES.mafia,
        treasuryDirty: 52000,
        treasuryClean: 28000,
        dread: 62,
        respect: 48,
        heat: 39,
        relationToPlayer: 15,
        treatyStatus: 'Truce',
        difficulty: 'Volatile',
      },
      {
        id: 'napoli_camorra',
        name: 'Guapparia di Napoli',
        shortName: 'Napoli Camorra',
        archetype: 'camorra',
        motto: 'Porto e Pugnale',
        historicalNote:
          'Campanian waterfront clans surviving fascist pressure through clandestine port smuggling, tobacco monopolies, and Marseille ties.',
        crestImage: CREST_IMAGES.camorra,
        treasuryDirty: 27000,
        treasuryClean: 15000,
        dread: 38,
        respect: 52,
        heat: 24,
        relationToPlayer: 5,
        treatyStatus: 'Neutral',
        difficulty: 'Cutthroat',
      },
      {
        id: 'kobe_yakuza',
        name: 'Yamaguchi-gumi Dock Guild',
        shortName: 'Kobe Yakuza',
        archetype: 'yakuza',
        motto: 'Giri & Ninjō',
        historicalNote:
          'Founded in Kobe harbor in 1915, uniting stevedores, gambling parlors, and East Asian maritime contraband.',
        crestImage: CREST_IMAGES.yakuza,
        treasuryDirty: 31000,
        treasuryClean: 21000,
        dread: 40,
        respect: 66,
        heat: 18,
        relationToPlayer: 0,
        treatyStatus: 'Neutral',
        difficulty: 'Measured',
      },
      {
        id: 'bowery_gang_28',
        name: 'Bowery Dock Rats',
        shortName: 'Bowery Gang',
        archetype: 'mafia',
        groupType: 'Street Gang',
        motto: 'Brass Knuckles & Pier Tax',
        historicalNote:
          'Scrappy Lower Manhattan dockside street gang shaking down trucking depots and illegal boxing clubs.',
        crestImage: CREST_IMAGES.mafia,
        treasuryDirty: 14000,
        treasuryClean: 8500,
        dread: 34,
        respect: 24,
        heat: 22,
        relationToPlayer: -5,
        treatyStatus: 'Neutral',
        difficulty: 'Measured',
      },
    ],
    characters: [
      {
        id: 'char_luciano_28',
        name: 'Salvatore Lucania',
        alias: 'Lucky',
        factionId: 'ny_cosa_nostra',
        role: 'Boss',
        age: 31,
        alive: true,
        injuredMonths: 0,
        traits: ['Calculating Architect', 'Code of Silence', 'Cross-Syndicate Pragmatist'],
        stats: {cunning: 16, ruthlessness: 13, diplomacy: 15, logistics: 14, paranoia: 11},
        opinionOfPlayer: 100,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_black_hand',
        bio: 'Advocates replacing ancient Sicilian blood feuds with a corporate board of crime bosses.',
      },
      {
        id: 'char_costello_28',
        name: 'Francesco Castiglia',
        alias: 'The Prime Minister',
        factionId: 'ny_cosa_nostra',
        role: 'Consigliere',
        age: 37,
        alive: true,
        injuredMonths: 0,
        traits: ['Silver-Tongued Fixer', 'Politically Connected'],
        stats: {cunning: 14, ruthlessness: 8, diplomacy: 17, logistics: 15, paranoia: 9},
        opinionOfPlayer: 64,
        loyaltyModifiers: [
          {label: 'Shared Commission Vision', delta: 24},
          {label: 'Council Prestige', delta: 15},
        ],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_unione',
        bio: 'Specializes in municipal Tammany Hall bribes and slot-machine concessions.',
      },
      {
        id: 'char_genovese_28',
        name: 'Vito Genovese',
        alias: 'Don Vitone',
        factionId: 'ny_cosa_nostra',
        role: 'Underboss',
        age: 31,
        alive: true,
        injuredMonths: 0,
        traits: ['Ambitious', 'Ruthless Enforcer', 'Suspicious'],
        stats: {cunning: 14, ruthlessness: 17, diplomacy: 8, logistics: 11, paranoia: 15},
        opinionOfPlayer: 18,
        loyaltyModifiers: [
          {label: 'Underboss Authority', delta: 12},
          {label: 'Covets Top Chair', delta: -22},
        ],
        playerHasHook: false,
        holdsHookOnPlayer: true,
        bloodOath: true,
        isHeir: true,
        secretSocietyId: 'soc_black_hand',
        bio: 'Fiercely loyal to power, yet watches every slip for an opening to seize the Manhattan throne.',
      },
      {
        id: 'char_lansky_28',
        name: 'Meyer Suchowljansky',
        alias: 'The Accountant',
        factionId: 'ny_cosa_nostra',
        role: 'Capo',
        age: 26,
        alive: true,
        injuredMonths: 0,
        traits: ['Ledger Savant', 'Quiet Operator'],
        stats: {cunning: 16, ruthlessness: 9, diplomacy: 14, logistics: 18, paranoia: 10},
        opinionOfPlayer: 58,
        loyaltyModifiers: [{label: 'Mutual Trust', delta: 28}],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Architect of Atlantic City rum transfers and early offshore banking ledgers.',
      },
      {
        id: 'char_anastasia_28',
        name: 'Umberto Anastasio',
        alias: 'Lord High Executioner',
        factionId: 'ny_cosa_nostra',
        role: 'Enforcer',
        age: 26,
        alive: true,
        injuredMonths: 0,
        traits: ['Trigger-Happy', 'Waterfront Tough'],
        stats: {cunning: 10, ruthlessness: 18, diplomacy: 6, logistics: 11, paranoia: 13},
        opinionOfPlayer: 32,
        loyaltyModifiers: [{label: 'Respects Dread', delta: 18}],
        playerHasHook: true,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Commands Brooklyn longshoremen and handles stubborn union delegates.',
      },
      {
        id: 'char_judge_ny_28',
        name: 'Magistrate Harold Quinn',
        alias: 'The Velvet Gavel',
        factionId: 'ny_cosa_nostra',
        role: 'Corrupt Official',
        age: 52,
        alive: true,
        injuredMonths: 0,
        traits: ['Venal Jurist', 'Nervous Under Heat'],
        stats: {cunning: 11, ruthlessness: 5, diplomacy: 15, logistics: 9, paranoia: 14},
        opinionOfPlayer: 24,
        loyaltyModifiers: [{label: 'Monthly Envelope', delta: 20}],
        playerHasHook: true,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: 'soc_unione',
        bio: 'Quashes Volstead Act indictments in exchange for clean cash and quiet favors.',
      },
      {
        id: 'char_capone_28',
        name: 'Alphonse Capone',
        alias: 'Scarface',
        factionId: 'chicago_outfit',
        role: 'Boss',
        age: 29,
        alive: true,
        injuredMonths: 0,
        traits: ['Showman', 'Ruthless Enforcer', 'Heavy Spender'],
        stats: {cunning: 13, ruthlessness: 17, diplomacy: 12, logistics: 14, paranoia: 14},
        opinionOfPlayer: 18,
        loyaltyModifiers: [{label: 'Bootleg Truce', delta: 10}],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: 'soc_unione',
        bio: 'Rules Cicero and South Side Chicago with armored Cadillacs and public notoriety.',
      },
      {
        id: 'char_nitti_28',
        name: 'Frank Nitti',
        alias: 'The Enforcer',
        factionId: 'chicago_outfit',
        role: 'Underboss',
        age: 42,
        alive: true,
        injuredMonths: 0,
        traits: ['Methodical', 'Tax Skimmer'],
        stats: {cunning: 13, ruthlessness: 14, diplomacy: 10, logistics: 15, paranoia: 12},
        opinionOfPlayer: 10,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: true,
        secretSocietyId: null,
        bio: 'Keeps Outfit books balanced when street warfare threatens federal audits.',
      },
      {
        id: 'char_spaventa_28',
        name: 'Don Gennaro Russo',
        alias: 'Il Guappo',
        factionId: 'napoli_camorra',
        role: 'Boss',
        age: 46,
        alive: true,
        injuredMonths: 0,
        traits: ['Traditionalist', 'Smuggler Captain'],
        stats: {cunning: 13, ruthlessness: 14, diplomacy: 11, logistics: 13, paranoia: 13},
        opinionOfPlayer: 6,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_black_hand',
        bio: 'Defends Campanian contraband docks from both Blackshirt raids and Sicilian rivals.',
      },
      {
        id: 'char_noboru_28',
        name: 'Noboru Yamaguchi',
        alias: 'Second Oyabun',
        factionId: 'kobe_yakuza',
        role: 'Boss',
        age: 26,
        alive: true,
        injuredMonths: 0,
        traits: ['Iron Discipline', 'Honor Bound'],
        stats: {cunning: 12, ruthlessness: 14, diplomacy: 14, logistics: 15, paranoia: 10},
        opinionOfPlayer: 4,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_genyosha',
        bio: 'Expanding Kobe harbor labor protection into entertainment districts and sea freight.',
      },
      {
        id: 'char_mickey_28',
        name: 'Mickey O’Hara',
        alias: 'Iron Hooks',
        factionId: 'bowery_gang_28',
        role: 'Boss',
        age: 28,
        alive: true,
        injuredMonths: 0,
        traits: ['Street Brawler', 'Pier Extortionist'],
        stats: {cunning: 11, ruthlessness: 14, diplomacy: 9, logistics: 10, paranoia: 12},
        opinionOfPlayer: -5,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Commands Irish and Italian dock toughs along the East River freight slips.',
      },
    ],
    territories: [
      {
        id: 'node_ny',
        name: 'New York Docks',
        region: 'Americas',
        xPercent: 29,
        yPercent: 36,
        controllerFactionId: 'ny_cosa_nostra',
        racketType: 'Garment Unions & Speakeasies',
        baseYield: 3600,
        defense: 62,
        localHeat: 24,
        frontBusinessLevel: 2,
        assignedCapoId: 'char_anastasia_28',
        isHub: true,
        historicalFlavor: 'Red Hook piers and Lower East Side warehouses feed the Eastern Seaboard.',
      },
      {
        id: 'node_ac',
        name: 'Atlantic City',
        region: 'Americas',
        xPercent: 30,
        yPercent: 39,
        controllerFactionId: 'ny_cosa_nostra',
        racketType: 'Boardwalk Casinos & Rum Landing',
        baseYield: 2600,
        defense: 48,
        localHeat: 16,
        frontBusinessLevel: 2,
        assignedCapoId: 'char_lansky_28',
        isHub: true,
        historicalFlavor: 'Neutral summit ground where syndicates negotiate coastal liquor landings.',
      },
      {
        id: 'node_chicago',
        name: 'Chicago South Side',
        region: 'Americas',
        xPercent: 24,
        yPercent: 35,
        controllerFactionId: 'chicago_outfit',
        racketType: 'Illegal Breweries & Protection',
        baseYield: 3400,
        defense: 64,
        localHeat: 38,
        frontBusinessLevel: 2,
        assignedCapoId: 'char_nitti_28',
        isHub: false,
        historicalFlavor: 'Armored trucks roll nightly from Cicero distilleries.',
      },
      {
        id: 'node_montreal',
        name: 'Montreal Corridor',
        region: 'Americas',
        xPercent: 30,
        yPercent: 31,
        controllerFactionId: 'chicago_outfit',
        racketType: 'Cross-Border Liquor Supply',
        baseYield: 2200,
        defense: 44,
        localHeat: 14,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Legal Canadian distilleries supplying southbound rum runners.',
      },
      {
        id: 'node_naples',
        name: 'Naples Waterfront',
        region: 'Mediterranean',
        xPercent: 53,
        yPercent: 37,
        controllerFactionId: 'napoli_camorra',
        racketType: 'Contraband Tobacco & Port Levies',
        baseYield: 2400,
        defense: 54,
        localHeat: 26,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Labyrinthine Spanish Quarters shelter smugglers from state raids.',
      },
      {
        id: 'node_palermo',
        name: 'Palermo Basin',
        region: 'Mediterranean',
        xPercent: 52,
        yPercent: 40,
        controllerFactionId: 'napoli_camorra',
        racketType: 'Citrus Groves & Old-World Tribute',
        baseYield: 1900,
        defense: 50,
        localHeat: 30,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: false,
        historicalFlavor: 'Traditional cosche endure harsh anti-Mafia sieges.',
      },
      {
        id: 'node_marseille',
        name: 'Marseille Quays',
        region: 'Europe',
        xPercent: 49,
        yPercent: 34,
        controllerFactionId: 'ny_cosa_nostra',
        racketType: 'Corsican Transit & Apothecary Labs',
        baseYield: 2300,
        defense: 46,
        localHeat: 18,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Gateway port bridging Mediterranean narcotics and Atlantic steamers.',
      },
      {
        id: 'node_kobe',
        name: 'Kobe Harbor',
        region: 'Asia',
        xPercent: 86,
        yPercent: 38,
        controllerFactionId: 'kobe_yakuza',
        racketType: 'Dock Stevedores & Bakuto Gambling',
        baseYield: 2800,
        defense: 60,
        localHeat: 15,
        frontBusinessLevel: 2,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Disciplined oyabun-kobun bonds command every pier crane.',
      },
      {
        id: 'node_shanghai',
        name: 'Shanghai Concession',
        region: 'Asia',
        xPercent: 81,
        yPercent: 40,
        controllerFactionId: 'kobe_yakuza',
        racketType: 'Opium Warehouses & Silver Exchange',
        baseYield: 2900,
        defense: 52,
        localHeat: 22,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Foreign concessions shelter sprawling opium syndicates and gunrunners.',
      },
      {
        id: 'node_bowery_28',
        name: 'Bowery Freight Yard',
        region: 'Americas',
        xPercent: 32,
        yPercent: 34,
        controllerFactionId: 'bowery_gang_28',
        racketType: 'Numbers Running & Hijacked Trucks',
        baseYield: 1650,
        defense: 36,
        localHeat: 18,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: false,
        historicalFlavor: 'Low-rent alleys where aspiring crews cut their teeth.',
      },
    ],
    routes: [
      {
        id: 'route_rum_28',
        name: 'Atlantic Rum Pipeline',
        commodity: 'Bootleg Spirits',
        originNodeId: 'node_montreal',
        transitNodeId: 'node_ac',
        marketNodeId: 'node_ny',
        volume: 3,
        bribeShieldLevel: 1,
        interceptionRisk: 14,
        active: true,
      },
      {
        id: 'route_med_28',
        name: 'Corsican Apothecary Line',
        commodity: 'Heroin & Opium',
        originNodeId: 'node_shanghai',
        transitNodeId: 'node_marseille',
        marketNodeId: 'node_ny',
        volume: 2,
        bribeShieldLevel: 1,
        interceptionRisk: 18,
        active: true,
      },
    ],
    societies: [
      {
        id: 'soc_black_hand',
        name: 'The Black Hand (Mano Nera)',
        doctrine: 'Extortion & Coded Retribution',
        description:
          'Clandestine extortion brotherhood enforcing omertà across Atlantic ports and Italian quarters.',
        rank: 2,
        exposureRisk: 22,
        influenceBonus: 10,
        missionCooldown: 0,
      },
      {
        id: 'soc_unione',
        name: 'Unione Siciliana',
        doctrine: 'Fraternal Ballot & Judicial Capture',
        description:
          'Benevolent front lodge masking political bribery, jury tampering, and inter-family mediation.',
        rank: 1,
        exposureRisk: 12,
        influenceBonus: 8,
        missionCooldown: 0,
      },
      {
        id: 'soc_genyosha',
        name: 'Black Ocean Fixers',
        doctrine: 'Maritime Ultranationalist Brokerage',
        description:
          'Secret society linking East Asian shipping syndicates, intelligence brokers, and contraband arms.',
        rank: 0,
        exposureRisk: 16,
        influenceBonus: 12,
        missionCooldown: 0,
      },
    ],
    councilMotions: [
      {
        id: 'motion_commission_28',
        title: 'Ratify Atlantic City Non-Aggression Charter',
        summary: 'Freeze open turf assassinations across East Coast ports for 6 months while sharing rum tariffs.',
        effectLabel: '-10 Global Heat · +12 Stability · +10 Syndicate Relations',
        status: 'Open',
        playerVote: null,
        supportCount: 2,
        opposeCount: 1,
      },
      {
        id: 'motion_arms_ban_28',
        title: 'Sanction Unlicensed Thompson Shipments',
        summary: 'Curb public street massacres to prevent federal prohibition task forces from doubling patrols.',
        effectLabel: '-15 Heat · -15% Firearms Market Price',
        status: 'Open',
        playerVote: null,
        supportCount: 1,
        opposeCount: 2,
      },
    ],
    heistContracts: [
      {
        id: 'heist_28_1',
        title: 'Cicero Treasury Vault Raid',
        missionType: 'Vault Heist',
        targetFactionId: 'chicago_outfit',
        targetNodeId: 'node_chicago',
        difficulty: 2,
        rewardCleanCash: 8500,
        rewardDirtyCash: 14000,
        grantsHook: false,
        weakensDefense: 12,
        briefing:
          'Infiltrate an Outfit counting house behind a Cicero florist shop, crack the dual safes, and extract before Capone’s guards seal the alley.',
      },
      {
        id: 'heist_28_2',
        title: 'Magistrate Ledger Wiretap',
        missionType: 'Ledger Wiretap',
        targetFactionId: 'chicago_outfit',
        targetNodeId: 'node_ny',
        difficulty: 1,
        rewardCleanCash: 4200,
        rewardDirtyCash: 4500,
        grantsHook: true,
        weakensDefense: 6,
        briefing:
          'Slip into the municipal courthouse archives after curfew to photograph covert bribe ledgers and plant a line tap.',
      },
      {
        id: 'heist_28_3',
        title: 'Naples Customs Pier Sabotage',
        missionType: 'Customs Sabotage',
        targetFactionId: 'napoli_camorra',
        targetNodeId: 'node_naples',
        difficulty: 3,
        rewardCleanCash: 11000,
        rewardDirtyCash: 18500,
        grantsHook: true,
        weakensDefense: 18,
        briefing:
          'Bypass searchlights along the Campanian docks to seize shipping manifests and cripple rival customs protection.',
      },
    ],
  },

  '1970s': {
    eraId: '1970s',
    eraTitle: '1976 · French Connection & Narcotics Boom',
    year: 1976,
    month: 6,
    globalHeat: 35,
    notoriety: 24,
    economicStability: 64,
    underworldInfluence: 62,
    commodityPrices: {
      'Bootleg Spirits': 600,
      'Heroin & Opium': 2650,
      Cocaine: 2900,
      'Illicit Firearms': 1450,
      'Offshore Assets': 1200,
    },
    factions: [
      {
        id: 'medellin_cartel',
        name: 'Medellín Directorate',
        shortName: 'Medellín Cartel',
        archetype: 'cartel',
        motto: 'Plata o Plomo',
        historicalNote:
          'Pioneering Andean air corridors into Miami and Caribbean cays, turning cocaine into a multi-billion-dollar industrial network.',
        crestImage: CREST_IMAGES.cartel,
        treasuryDirty: 95000,
        treasuryClean: 38000,
        dread: 68,
        respect: 44,
        heat: 42,
        relationToPlayer: 100,
        treatyStatus: 'Neutral',
        difficulty: 'Volatile',
      },
      {
        id: 'gambino_pizza',
        name: 'New York–Palermo Pizza Network',
        shortName: 'Cosa Nostra',
        archetype: 'mafia',
        motto: 'Sangue e Farina',
        historicalNote:
          'Transatlantic alliance linking Sicilian refineries and American suburban pizzerias for pure heroin distribution.',
        crestImage: CREST_IMAGES.mafia,
        treasuryDirty: 68000,
        treasuryClean: 44000,
        dread: 54,
        respect: 62,
        heat: 30,
        relationToPlayer: 12,
        treatyStatus: 'Truce',
        difficulty: 'Measured',
      },
      {
        id: 'nco_camorra',
        name: 'Nuova Camorra Organizzata',
        shortName: 'NCO Camorra',
        archetype: 'camorra',
        motto: 'Il Castello di Ottaviano',
        historicalNote:
          'Raffaele Cutolo’s centralized prison-born army fighting old Neapolitan clans for total Campanian narcotics and reconstruction tribute.',
        crestImage: CREST_IMAGES.camorra,
        treasuryDirty: 54000,
        treasuryClean: 25000,
        dread: 66,
        respect: 46,
        heat: 36,
        relationToPlayer: -8,
        treatyStatus: 'Neutral',
        difficulty: 'Cutthroat',
      },
      {
        id: 'kansai_yakuza_76',
        name: 'Kansai Fifth-Gen Syndicate',
        shortName: 'Yamaguchi-gumi',
        archetype: 'yakuza',
        motto: 'Sakazuki Brotherhood',
        historicalNote:
          'Peak-expansion post-war Yakuza empire commanding maritime ports, construction kickbacks, and Pacific stimulant routes.',
        crestImage: CREST_IMAGES.yakuza,
        treasuryDirty: 72000,
        treasuryClean: 56000,
        dread: 52,
        respect: 72,
        heat: 22,
        relationToPlayer: 5,
        treatyStatus: 'Neutral',
        difficulty: 'Measured',
      },
      {
        id: 'havana_crew_76',
        name: 'Little Havana Enforcers',
        shortName: 'Havana Crew',
        archetype: 'cartel',
        groupType: 'Street Gang',
        motto: 'Machete & Speedboat',
        historicalNote:
          'Aggressive street crew contesting Miami nightclubs, speedboats, and street-corner cocaine distribution.',
        crestImage: CREST_IMAGES.cartel,
        treasuryDirty: 24000,
        treasuryClean: 12000,
        dread: 46,
        respect: 26,
        heat: 31,
        relationToPlayer: -10,
        treatyStatus: 'Neutral',
        difficulty: 'Volatile',
      },
    ],
    characters: [
      {
        id: 'char_escobar_76',
        name: 'Pablo Gaviria',
        alias: 'El Patrón',
        factionId: 'medellin_cartel',
        role: 'Boss',
        age: 27,
        alive: true,
        injuredMonths: 0,
        traits: ['Plata o Plomo', 'Popular Patron', 'Ruthless Enforcer'],
        stats: {cunning: 15, ruthlessness: 18, diplomacy: 12, logistics: 15, paranoia: 15},
        opinionOfPlayer: 100,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_mas_76',
        bio: 'Combines populist neighborhood patronage in Antioquia with relentless terror against state prosecutors.',
      },
      {
        id: 'char_lehder_76',
        name: 'Carlos Rivas',
        alias: 'The Pilot',
        factionId: 'medellin_cartel',
        role: 'Capo',
        age: 27,
        alive: true,
        injuredMonths: 0,
        traits: ['Aviation Pioneer', 'Erratic Ego'],
        stats: {cunning: 13, ruthlessness: 12, diplomacy: 10, logistics: 18, paranoia: 14},
        opinionOfPlayer: 45,
        loyaltyModifiers: [
          {label: 'Norman’s Cay Monopoly', delta: 22},
          {label: 'Reckless Exposure', delta: -10},
        ],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Replaced suitcase couriers with private twin-engine island airfields.',
      },
      {
        id: 'char_ochoa_76',
        name: 'Jorge Ochoa',
        alias: 'The Rancher',
        factionId: 'medellin_cartel',
        role: 'Consigliere',
        age: 26,
        alive: true,
        injuredMonths: 0,
        traits: ['Diplomatic Broker', 'Old Money'],
        stats: {cunning: 14, ruthlessness: 9, diplomacy: 17, logistics: 16, paranoia: 10},
        opinionOfPlayer: 62,
        loyaltyModifiers: [{label: 'Founding Partnership', delta: 26}],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: true,
        secretSocietyId: 'soc_p2_76',
        bio: 'Prefers discreet banking channels and alliances with Sicilian buyers over bombings.',
      },
      {
        id: 'char_gacha_76',
        name: 'Gonzalo Rodríguez',
        alias: 'El Mexicano',
        factionId: 'medellin_cartel',
        role: 'Underboss',
        age: 29,
        alive: true,
        injuredMonths: 0,
        traits: ['Militant Tactician', 'Emerald Baron'],
        stats: {cunning: 12, ruthlessness: 18, diplomacy: 7, logistics: 14, paranoia: 16},
        opinionOfPlayer: 28,
        loyaltyModifiers: [{label: 'Shared War Chest', delta: 15}],
        playerHasHook: true,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_mas_76',
        bio: 'Runs paramilitary training camps and guards jungle laboratory compounds.',
      },
      {
        id: 'char_miami_customs_76',
        name: 'Inspector Vance Miller',
        alias: 'Night Watch',
        factionId: 'medellin_cartel',
        role: 'Corrupt Official',
        age: 44,
        alive: true,
        injuredMonths: 0,
        traits: ['Bought Customs Chief', 'Greedy'],
        stats: {cunning: 11, ruthlessness: 7, diplomacy: 13, logistics: 14, paranoia: 12},
        opinionOfPlayer: 30,
        loyaltyModifiers: [{label: 'Miami Dock Kickbacks', delta: 24}],
        playerHasHook: true,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Looks the other way when shrimp trawlers unload at Biscayne Bay.',
      },
      {
        id: 'char_castellano_76',
        name: 'Paul Castellano',
        alias: 'Big Paul',
        factionId: 'gambino_pizza',
        role: 'Boss',
        age: 61,
        alive: true,
        injuredMonths: 0,
        traits: ['Corporate Capo', 'Detached Aristocrat'],
        stats: {cunning: 15, ruthlessness: 12, diplomacy: 16, logistics: 16, paranoia: 11},
        opinionOfPlayer: 12,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_p2_76',
        bio: 'Runs New York construction cartels from a Staten Island mansion while Sicilian allies refine heroin.',
      },
      {
        id: 'char_cutolo_76',
        name: 'Raffaele Cutolo',
        alias: 'Il Professore',
        factionId: 'nco_camorra',
        role: 'Boss',
        age: 35,
        alive: true,
        injuredMonths: 0,
        traits: ['Prison Sovereign', 'Charismatic Demagogue'],
        stats: {cunning: 16, ruthlessness: 17, diplomacy: 13, logistics: 12, paranoia: 15},
        opinionOfPlayer: -8,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_p2_76',
        bio: 'Issues decrees from Poggioreale cellblocks and rules thousands of young Campanian recruits.',
      },
      {
        id: 'char_taoka_76',
        name: 'Kazuo Taoka',
        alias: 'Kuma',
        factionId: 'kansai_yakuza_76',
        role: 'Boss',
        age: 63,
        alive: true,
        injuredMonths: 0,
        traits: ['Master Strategist', 'Corporate Patron'],
        stats: {cunning: 16, ruthlessness: 14, diplomacy: 17, logistics: 17, paranoia: 12},
        opinionOfPlayer: 5,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_golden_76',
        bio: 'Transformed Yamaguchi-gumi into an entertainment, shipping, and real estate colossus.',
      },
      {
        id: 'char_ramon_76',
        name: 'Ramón Vega',
        alias: 'El Tiburón',
        factionId: 'havana_crew_76',
        role: 'Boss',
        age: 32,
        alive: true,
        injuredMonths: 0,
        traits: ['Street Brawler', 'Reckless Ambition'],
        stats: {cunning: 12, ruthlessness: 16, diplomacy: 9, logistics: 11, paranoia: 13},
        opinionOfPlayer: -10,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Holds South Beach nightspots with sawed-off shotguns and fast cigarette boats.',
      },
    ],
    territories: [
      {
        id: 'node_medellin',
        name: 'Medellín & Antioquia',
        region: 'Americas',
        xPercent: 28,
        yPercent: 55,
        controllerFactionId: 'medellin_cartel',
        racketType: 'Refineries & Airstrip Estates',
        baseYield: 4400,
        defense: 70,
        localHeat: 28,
        frontBusinessLevel: 2,
        assignedCapoId: 'char_gacha_76',
        isHub: true,
        historicalFlavor: 'Andean valleys shield processing labs and clandestine landing strips.',
      },
      {
        id: 'node_miami',
        name: 'Miami & Biscayne',
        region: 'Americas',
        xPercent: 27,
        yPercent: 44,
        controllerFactionId: 'medellin_cartel',
        racketType: 'Cash-Only Banks & Condo Laundering',
        baseYield: 4200,
        defense: 54,
        localHeat: 40,
        frontBusinessLevel: 2,
        assignedCapoId: 'char_lehder_76',
        isHub: true,
        historicalFlavor: 'Brickell Avenue banks overflow with stacked twenty-dollar bills.',
      },
      {
        id: 'node_guadalajara',
        name: 'Guadalajara Plaza',
        region: 'Americas',
        xPercent: 20,
        yPercent: 47,
        controllerFactionId: 'medellin_cartel',
        racketType: 'Border Highway Transit',
        baseYield: 3100,
        defense: 58,
        localHeat: 26,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Pacific transit hub bridging South American flights to US highways.',
      },
      {
        id: 'node_ny',
        name: 'New York Tri-State',
        region: 'Americas',
        xPercent: 29,
        yPercent: 36,
        controllerFactionId: 'gambino_pizza',
        racketType: 'Concrete Cartels & Pizza Franchises',
        baseYield: 4000,
        defense: 66,
        localHeat: 29,
        frontBusinessLevel: 3,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Suburban pizzerias launder millions in Sicilian heroin proceeds.',
      },
      {
        id: 'node_palermo',
        name: 'Palermo Labs',
        region: 'Mediterranean',
        xPercent: 52,
        yPercent: 40,
        controllerFactionId: 'gambino_pizza',
        racketType: 'Heroin Conversion & Offshore Trusts',
        baseYield: 3300,
        defense: 62,
        localHeat: 32,
        frontBusinessLevel: 2,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Chemists inherited Marseille techniques after the French Connection fell.',
      },
      {
        id: 'node_naples',
        name: 'Naples & Ottaviano',
        region: 'Mediterranean',
        xPercent: 53,
        yPercent: 37,
        controllerFactionId: 'nco_camorra',
        racketType: 'Cigarette Fleet & Extortion',
        baseYield: 3400,
        defense: 64,
        localHeat: 36,
        frontBusinessLevel: 2,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Speedboats outrun coast guard cutters in the Gulf of Naples.',
      },
      {
        id: 'node_marseille',
        name: 'Marseille Docks',
        region: 'Europe',
        xPercent: 49,
        yPercent: 34,
        controllerFactionId: 'nco_camorra',
        racketType: 'Morphine Base Transit',
        baseYield: 2600,
        defense: 48,
        localHeat: 27,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Remaining Corsican chemists barter blueprints for Mediterranean turf.',
      },
      {
        id: 'node_bangkok',
        name: 'Bangkok Triangle Port',
        region: 'Asia',
        xPercent: 76,
        yPercent: 49,
        controllerFactionId: 'kansai_yakuza_76',
        racketType: 'Raw Opium & Maritime Freight',
        baseYield: 3500,
        defense: 54,
        localHeat: 24,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Mountain caravans funnel high-purity base toward Pacific container ships.',
      },
      {
        id: 'node_kobe',
        name: 'Kobe & Osaka',
        region: 'Asia',
        xPercent: 86,
        yPercent: 38,
        controllerFactionId: 'kansai_yakuza_76',
        racketType: 'Entertainment & Construction Kickbacks',
        baseYield: 3900,
        defense: 68,
        localHeat: 18,
        frontBusinessLevel: 3,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Tightly regimented clans dominate nightlife, ports, and talent agencies.',
      },
      {
        id: 'node_havana_76',
        name: 'Calle Ocho Strip',
        region: 'Americas',
        xPercent: 25,
        yPercent: 47,
        controllerFactionId: 'havana_crew_76',
        racketType: 'Nightclubs & Street Corners',
        baseYield: 2100,
        defense: 40,
        localHeat: 25,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: false,
        historicalFlavor: 'Neon-lit blocks where street gangs battle for cartel wholesale rights.',
      },
    ],
    routes: [
      {
        id: 'route_coke_76',
        name: 'Bahamian Air Bridge',
        commodity: 'Cocaine',
        originNodeId: 'node_medellin',
        transitNodeId: 'node_guadalajara',
        marketNodeId: 'node_miami',
        volume: 4,
        bribeShieldLevel: 1,
        interceptionRisk: 19,
        active: true,
      },
    ],
    societies: [
      {
        id: 'soc_p2_76',
        name: 'Propaganda Due (P2 Shadow Lodge)',
        doctrine: 'Intelligence, Ministers & Vatican Banking',
        description:
          'Covert Masonic-styled power network linking financiers, generals, and southern Italian syndicates.',
        rank: 1,
        exposureRisk: 20,
        influenceBonus: 14,
        missionCooldown: 0,
      },
      {
        id: 'soc_mas_76',
        name: 'Andean Shadow Directorate',
        doctrine: 'Paramilitary Counter-Strike',
        description:
          'Secret council coordinating cartel security forces against guerrilla kidnappings and DEA raids.',
        rank: 2,
        exposureRisk: 25,
        influenceBonus: 11,
        missionCooldown: 0,
      },
      {
        id: 'soc_golden_76',
        name: 'Golden Crescent Brokers',
        doctrine: 'Cross-Border Currency Clearing',
        description:
          'Informal hawala and shell-freight network moving bullion from Bangkok to Zurich.',
        rank: 0,
        exposureRisk: 14,
        influenceBonus: 13,
        missionCooldown: 0,
      },
    ],
    councilMotions: [
      {
        id: 'motion_tariffs_76',
        title: 'Standardize Miami Port Bribery Pool',
        summary: 'All Atlantic-bound syndicates contribute 8% to a shared coastal radar blind-spot fund.',
        effectLabel: '-12 Heat · +10% Route Safety · -4,000 Clean Treasury',
        status: 'Open',
        playerVote: null,
        supportCount: 2,
        opposeCount: 1,
      },
      {
        id: 'motion_cutolo_76',
        title: 'Condemn Campanian Prison Conscription',
        summary: 'Sanction aggressive NCO expansion before Interpol consolidates European anti-mafia units.',
        effectLabel: '+10 Economic Stability · -15 NCO Relations',
        status: 'Open',
        playerVote: null,
        supportCount: 2,
        opposeCount: 2,
      },
    ],
    heistContracts: [
      {
        id: 'heist_76_1',
        title: 'Biscayne DEA Evidence Vault',
        missionType: 'Ledger Wiretap',
        targetFactionId: 'gambino_pizza',
        targetNodeId: 'node_miami',
        difficulty: 2,
        rewardCleanCash: 12000,
        rewardDirtyCash: 9000,
        grantsHook: true,
        weakensDefense: 10,
        briefing:
          'Break into a federal annex warehouse to copy informant rosters and erase flight tail-number dossiers.',
      },
      {
        id: 'heist_76_2',
        title: 'Ottaviano Castle Payoff Safe',
        missionType: 'Vault Heist',
        targetFactionId: 'nco_camorra',
        targetNodeId: 'node_naples',
        difficulty: 3,
        rewardCleanCash: 16500,
        rewardDirtyCash: 26000,
        grantsHook: true,
        weakensDefense: 16,
        briefing:
          'Slip past armed Campanian sentries into Cutolo’s treasury wing to seize bearer bonds and bribe receipts.',
      },
      {
        id: 'heist_76_3',
        title: 'Marseille Dockside Lab Raid',
        missionType: 'Customs Sabotage',
        targetFactionId: 'nco_camorra',
        targetNodeId: 'node_marseille',
        difficulty: 1,
        rewardCleanCash: 7500,
        rewardDirtyCash: 12000,
        grantsHook: false,
        weakensDefense: 12,
        briefing:
          'Sabotage rival customs seals on Pier 4 and divert two crates of refined base.',
      },
    ],
  },

  '1990s': {
    eraId: '1990s',
    eraTitle: '1993 · Globalized Syndicates & Maritime Corridors',
    year: 1993,
    month: 3,
    globalHeat: 40,
    notoriety: 22,
    economicStability: 58,
    underworldInfluence: 70,
    commodityPrices: {
      'Bootleg Spirits': 450,
      'Heroin & Opium': 2800,
      Cocaine: 3250,
      'Illicit Firearms': 2400,
      'Offshore Assets': 2600,
    },
    factions: [
      {
        id: 'cali_cartel',
        name: 'Cali Corporate Syndicate',
        shortName: 'Cali Cartel',
        archetype: 'cartel',
        motto: 'Silencio, Datos y Capital',
        historicalNote:
          'Quietly dismantled Medellín’s monopoly through encrypted pagers, legitimate-appearing logistics firms, and deep political lobbying.',
        crestImage: CREST_IMAGES.cartel,
        treasuryDirty: 110000,
        treasuryClean: 82000,
        dread: 46,
        respect: 66,
        heat: 30,
        relationToPlayer: 100,
        treatyStatus: 'Neutral',
        difficulty: 'Measured',
      },
      {
        id: 'secondigliano_camorra',
        name: 'Secondigliano Camorra Alliance',
        shortName: 'Camorra Alliance',
        archetype: 'camorra',
        motto: 'Container & Cemento',
        historicalNote:
          'Entrepreneurial Neapolitan federation dominating European cocaine wholesale, counterfeit luxury logistics, and EU port tenders.',
        crestImage: CREST_IMAGES.camorra,
        treasuryDirty: 84000,
        treasuryClean: 58000,
        dread: 64,
        respect: 52,
        heat: 34,
        relationToPlayer: 10,
        treatyStatus: 'Truce',
        difficulty: 'Volatile',
      },
      {
        id: 'corleonesi_sicily',
        name: 'Corleonesi Directorate',
        shortName: 'Sicilian Mafia',
        archetype: 'mafia',
        motto: 'Totale Omertà',
        historicalNote:
          'Locked in a fierce war of attrition against Italian anti-mafia magistrates while trying to retain transatlantic laundering lines.',
        crestImage: CREST_IMAGES.mafia,
        treasuryDirty: 62000,
        treasuryClean: 39000,
        dread: 76,
        respect: 36,
        heat: 52,
        relationToPlayer: -15,
        treatyStatus: 'Neutral',
        difficulty: 'Cutthroat',
      },
      {
        id: 'yamaguchi_bubble_93',
        name: 'Yamaguchi-gumi Holding Group',
        shortName: 'Yamaguchi-gumi',
        archetype: 'yakuza',
        motto: 'Corporate Shadow',
        historicalNote:
          'Navigating Japan’s 1992 Anti-Boryokudan Act by shifting into distressed real estate debt, stock extortion, and Hong Kong finance.',
        crestImage: CREST_IMAGES.yakuza,
        treasuryDirty: 88000,
        treasuryClean: 92000,
        dread: 48,
        respect: 74,
        heat: 28,
        relationToPlayer: 8,
        treatyStatus: 'Neutral',
        difficulty: 'Measured',
      },
      {
        id: 'balkan_crew_93',
        name: 'Adriatic Harbor Crew',
        shortName: 'Balkan Crew',
        archetype: 'camorra',
        groupType: 'Street Gang',
        motto: 'Fast Boats & Kalashnikovs',
        historicalNote:
          'Mobile post-Cold War street gang hijacking cigarettes, weapons crates, and border couriers.',
        crestImage: CREST_IMAGES.camorra,
        treasuryDirty: 29000,
        treasuryClean: 16000,
        dread: 48,
        respect: 28,
        heat: 33,
        relationToPlayer: -5,
        treatyStatus: 'Neutral',
        difficulty: 'Volatile',
      },
    ],
    characters: [
      {
        id: 'char_gilberto_93',
        name: 'Gilberto Orejuela',
        alias: 'The Chess Player',
        factionId: 'cali_cartel',
        role: 'Boss',
        age: 54,
        alive: true,
        injuredMonths: 0,
        traits: ['Corporate Strategist', 'Wiretap Paranoia', 'Code of Silence'],
        stats: {cunning: 17, ruthlessness: 11, diplomacy: 17, logistics: 18, paranoia: 14},
        opinionOfPlayer: 100,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_offshore_93',
        bio: 'Treats cocaine trafficking like a Fortune 500 pharmaceutical supply chain.',
      },
      {
        id: 'char_miguel_93',
        name: 'Miguel Orejuela',
        alias: 'El Señor',
        factionId: 'cali_cartel',
        role: 'Underboss',
        age: 49,
        alive: true,
        injuredMonths: 0,
        traits: ['Operational Micromanager', 'Bribe Ledger Master'],
        stats: {cunning: 15, ruthlessness: 13, diplomacy: 14, logistics: 17, paranoia: 15},
        opinionOfPlayer: 72,
        loyaltyModifiers: [{label: 'Blood Brotherhood', delta: 36}],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: true,
        secretSocietyId: 'soc_offshore_93',
        bio: 'Maintains meticulous payroll books listing every bribed official in Bogotá.',
      },
      {
        id: 'char_santacruz_93',
        name: 'José Santacruz',
        alias: 'Don Chepe',
        factionId: 'cali_cartel',
        role: 'Capo',
        age: 49,
        alive: true,
        injuredMonths: 0,
        traits: ['Counter-Surveillance Expert', 'New York Cell Boss'],
        stats: {cunning: 16, ruthlessness: 14, diplomacy: 11, logistics: 15, paranoia: 16},
        opinionOfPlayer: 48,
        loyaltyModifiers: [{label: 'US Distribution Autonomy', delta: 20}],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Built independent distribution cells inside Queens while funding retired intelligence analysts.',
      },
      {
        id: 'char_herrera_93',
        name: 'Helmer Herrera',
        alias: 'Pacho',
        factionId: 'cali_cartel',
        role: 'Enforcer',
        age: 41,
        alive: true,
        injuredMonths: 0,
        traits: ['Cold Executioner', 'Sinaloa Liaison'],
        stats: {cunning: 13, ruthlessness: 17, diplomacy: 13, logistics: 14, paranoia: 12},
        opinionOfPlayer: 40,
        loyaltyModifiers: [{label: 'Mexican Corridor Share', delta: 16}],
        playerHasHook: true,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Forged the direct Sonora and Sinaloa maritime handover contracts.',
      },
      {
        id: 'char_senator_93',
        name: 'Senator Mateo Serrano',
        alias: 'Campaign Chair',
        factionId: 'cali_cartel',
        role: 'Corrupt Official',
        age: 55,
        alive: true,
        injuredMonths: 0,
        traits: ['Campaign Financier', 'Media Savvy'],
        stats: {cunning: 12, ruthlessness: 6, diplomacy: 17, logistics: 10, paranoia: 13},
        opinionOfPlayer: 34,
        loyaltyModifiers: [{label: 'Dark Campaign Donations', delta: 26}],
        playerHasHook: true,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: 'soc_offshore_93',
        bio: 'Blocks extradition treaties inside parliament in exchange for discreet shell-trust transfers.',
      },
      {
        id: 'char_dilaura_93',
        name: 'Paolo Di Lauro',
        alias: 'Ciruzzo il Milionario',
        factionId: 'secondigliano_camorra',
        role: 'Boss',
        age: 39,
        alive: true,
        injuredMonths: 0,
        traits: ['Ghost Financier', 'Wholesale Monopoly'],
        stats: {cunning: 17, ruthlessness: 15, diplomacy: 14, logistics: 17, paranoia: 16},
        opinionOfPlayer: 10,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_eurasian_93',
        bio: 'Controls Europe’s largest open-air narcotics supermarket from unmarked Secondigliano offices.',
      },
      {
        id: 'char_provenzano_93',
        name: 'Bernardo Provenzano',
        alias: 'The Tractor',
        factionId: 'corleonesi_sicily',
        role: 'Boss',
        age: 60,
        alive: true,
        injuredMonths: 0,
        traits: ['Pizzini Ghost', 'Extreme Paranoia'],
        stats: {cunning: 16, ruthlessness: 16, diplomacy: 10, logistics: 13, paranoia: 19},
        opinionOfPlayer: -15,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Issues orders solely on tiny folded paper slips to evade electronic eavesdropping.',
      },
      {
        id: 'char_watanabe_93',
        name: 'Yoshinori Watanabe',
        alias: 'Fifth Kumicho',
        factionId: 'yamaguchi_bubble_93',
        role: 'Boss',
        age: 52,
        alive: true,
        injuredMonths: 0,
        traits: ['Financial Syndicate', 'Stoic'],
        stats: {cunning: 15, ruthlessness: 12, diplomacy: 16, logistics: 18, paranoia: 12},
        opinionOfPlayer: 8,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: 'soc_keiretsu_93',
        bio: 'Steers the clan through bad-debt real estate restructuring and transnational investments.',
      },
      {
        id: 'char_marko_93',
        name: 'Marko Kovač',
        alias: 'The Ferryman',
        factionId: 'balkan_crew_93',
        role: 'Boss',
        age: 34,
        alive: true,
        injuredMonths: 0,
        traits: ['Smuggler Captain', 'Trigger-Happy'],
        stats: {cunning: 13, ruthlessness: 15, diplomacy: 10, logistics: 13, paranoia: 14},
        opinionOfPlayer: -5,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Runs speedboats across Adriatic lanes, undercutting major European syndicates.',
      },
    ],
    territories: [
      {
        id: 'node_cali',
        name: 'Cali & Valle del Cauca',
        region: 'Americas',
        xPercent: 27,
        yPercent: 58,
        controllerFactionId: 'cali_cartel',
        racketType: 'Encrypted Hubs & Sugar Conglomerates',
        baseYield: 4800,
        defense: 72,
        localHeat: 24,
        frontBusinessLevel: 3,
        assignedCapoId: 'char_miguel_93',
        isHub: true,
        historicalFlavor: 'Pharmaceutical and agricultural fronts disguise industrial cocaine exports.',
      },
      {
        id: 'node_sinaloa',
        name: 'Sinaloa Corridor',
        region: 'Americas',
        xPercent: 18,
        yPercent: 44,
        controllerFactionId: 'cali_cartel',
        racketType: 'Border Tunnels & Pacific Landing',
        baseYield: 4100,
        defense: 64,
        localHeat: 28,
        frontBusinessLevel: 2,
        assignedCapoId: 'char_herrera_93',
        isHub: true,
        historicalFlavor: 'Fast-boat corridors hand off multi-ton loads into northern border tunnels.',
      },
      {
        id: 'node_ny',
        name: 'Queens & Tri-State',
        region: 'Americas',
        xPercent: 29,
        yPercent: 36,
        controllerFactionId: 'cali_cartel',
        racketType: 'Cellular Wholesale & Remittance Shops',
        baseYield: 4300,
        defense: 58,
        localHeat: 32,
        frontBusinessLevel: 2,
        assignedCapoId: 'char_santacruz_93',
        isHub: true,
        historicalFlavor: 'Compartmentalized wholesale cells minimize arrest exposure.',
      },
      {
        id: 'node_rotterdam',
        name: 'Rotterdam Europort',
        region: 'Europe',
        xPercent: 49,
        yPercent: 28,
        controllerFactionId: 'secondigliano_camorra',
        racketType: 'Container Terminals & Customs Clones',
        baseYield: 4700,
        defense: 66,
        localHeat: 28,
        frontBusinessLevel: 2,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Millions of maritime containers mask transatlantic cocaine and arms.',
      },
      {
        id: 'node_naples',
        name: 'Secondigliano & Naples',
        region: 'Mediterranean',
        xPercent: 53,
        yPercent: 37,
        controllerFactionId: 'secondigliano_camorra',
        racketType: 'Wholesale Blocks & EU Public Works',
        baseYield: 4200,
        defense: 68,
        localHeat: 36,
        frontBusinessLevel: 2,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Fortified housing estates serve as high-turnover distribution bazaars.',
      },
      {
        id: 'node_palermo',
        name: 'Palermo & Corleone',
        region: 'Mediterranean',
        xPercent: 52,
        yPercent: 40,
        controllerFactionId: 'corleonesi_sicily',
        racketType: 'Construction Pizzo & Bunker Cells',
        baseYield: 3100,
        defense: 64,
        localHeat: 48,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: false,
        historicalFlavor: 'Heavy state counter-offensives squeeze rural hideouts.',
      },
      {
        id: 'node_moscow',
        name: 'Moscow Exchange',
        region: 'Europe',
        xPercent: 59,
        yPercent: 25,
        controllerFactionId: 'corleonesi_sicily',
        racketType: 'Surplus Arms & Privatized Banks',
        baseYield: 3800,
        defense: 58,
        localHeat: 30,
        frontBusinessLevel: 2,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Post-Soviet depots and newly privatized banks rewrite illicit finance.',
      },
      {
        id: 'node_hk',
        name: 'Hong Kong Pier',
        region: 'Asia',
        xPercent: 80,
        yPercent: 45,
        controllerFactionId: 'yamaguchi_bubble_93',
        racketType: 'Offshore Clearing & Triad Shipping',
        baseYield: 4600,
        defense: 65,
        localHeat: 22,
        frontBusinessLevel: 3,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Shell shipping registries move capital seamlessly across Pacific rims.',
      },
      {
        id: 'node_tokyo',
        name: 'Tokyo & Ginza',
        region: 'Asia',
        xPercent: 88,
        yPercent: 36,
        controllerFactionId: 'yamaguchi_bubble_93',
        racketType: 'Distressed Real Estate & Corporate Sokaiya',
        baseYield: 4900,
        defense: 72,
        localHeat: 26,
        frontBusinessLevel: 3,
        assignedCapoId: null,
        isHub: true,
        historicalFlavor: 'Post-bubble bad debt creates vast leverage inside commercial banks.',
      },
      {
        id: 'node_balkan_93',
        name: 'Adriatic Cove',
        region: 'Mediterranean',
        xPercent: 56,
        yPercent: 35,
        controllerFactionId: 'balkan_crew_93',
        racketType: 'Speedboat Smuggling & Surplus Arms',
        baseYield: 2350,
        defense: 42,
        localHeat: 24,
        frontBusinessLevel: 1,
        assignedCapoId: null,
        isHub: false,
        historicalFlavor: 'Small coves linking post-Soviet gunrunners to Italian shores.',
      },
    ],
    routes: [
      {
        id: 'route_global_93',
        name: 'Pacific–Queens Container Line',
        commodity: 'Cocaine',
        originNodeId: 'node_cali',
        transitNodeId: 'node_sinaloa',
        marketNodeId: 'node_ny',
        volume: 4,
        bribeShieldLevel: 2,
        interceptionRisk: 14,
        active: true,
      },
    ],
    societies: [
      {
        id: 'soc_offshore_93',
        name: 'Offshore Trust Directorate',
        doctrine: 'Shell Corporations & Wire Clearing',
        description:
          'Discrete Cayman and Panamanian banking lawyers insulating syndicate capital from seizure.',
        rank: 2,
        exposureRisk: 14,
        influenceBonus: 16,
        missionCooldown: 0,
      },
      {
        id: 'soc_eurasian_93',
        name: 'Eurasian Shadow Exchange',
        doctrine: 'Surplus Arms & Port Arbitration',
        description:
          'Backchannel clearinghouse connecting Camorra ports, Sicilian brokers, and Black Sea arms depots.',
        rank: 1,
        exposureRisk: 18,
        influenceBonus: 14,
        missionCooldown: 0,
      },
      {
        id: 'soc_keiretsu_93',
        name: 'Keiretsu Dark Brokers',
        doctrine: 'Boardroom Extortion & Debt Capture',
        description:
          'Shareholder intimidation and shadow underwriting across East Asian conglomerates.',
        rank: 0,
        exposureRisk: 12,
        influenceBonus: 15,
        missionCooldown: 0,
      },
    ],
    councilMotions: [
      {
        id: 'motion_rotterdam_93',
        title: 'Establish Rotterdam Neutral Free-Port Protocol',
        summary: 'Guarantee container inspections remain bribed for all signing syndicates.',
        effectLabel: '-10 Interception Risk · +12 Underworld Influence',
        status: 'Open',
        playerVote: null,
        supportCount: 2,
        opposeCount: 1,
      },
      {
        id: 'motion_corleone_93',
        title: 'Isolate Corleonesi Bombing Campaign',
        summary: 'Freeze joint financial clearing with Palermo until state crackdowns subside.',
        effectLabel: '-14 Global Heat · -20 Sicilian Relations',
        status: 'Open',
        playerVote: null,
        supportCount: 2,
        opposeCount: 1,
      },
    ],
    heistContracts: [
      {
        id: 'heist_93_1',
        title: 'Rotterdam Customs Manifest Server',
        missionType: 'Ledger Wiretap',
        targetFactionId: 'secondigliano_camorra',
        targetNodeId: 'node_rotterdam',
        difficulty: 2,
        rewardCleanCash: 16000,
        rewardDirtyCash: 12000,
        grantsHook: true,
        weakensDefense: 12,
        briefing:
          'Infiltrate the Europort logistics annex after shift change to clone shipping container seals and bribe rosters.',
      },
      {
        id: 'heist_93_2',
        title: 'Palermo Bunker Cash Extraction',
        missionType: 'Vault Heist',
        targetFactionId: 'corleonesi_sicily',
        targetNodeId: 'node_palermo',
        difficulty: 3,
        rewardCleanCash: 21000,
        rewardDirtyCash: 32000,
        grantsHook: true,
        weakensDefense: 18,
        briefing:
          'Breach a rural Corleonesi farmhouse vault and lift folded pizzini ciphers before armed patrols converge.',
      },
      {
        id: 'heist_93_3',
        title: 'Moscow Depot Diversion',
        missionType: 'Customs Sabotage',
        targetFactionId: 'corleonesi_sicily',
        targetNodeId: 'node_moscow',
        difficulty: 1,
        rewardCleanCash: 11500,
        rewardDirtyCash: 15000,
        grantsHook: false,
        weakensDefense: 10,
        briefing:
          'Tamper with freight invoices at a rail marshalling office to redirect illicit arms consignments.',
      },
    ],
  },
};

export function getEraTemplate(eraId: EraId): EraTemplate {
  return ERA_TEMPLATES[eraId];
}

function defaultGroupType(archetype: SyndicateArchetype): GroupType {
  if (archetype === 'camorra') return 'Camorra Clan';
  if (archetype === 'cartel') return 'Cartel';
  if (archetype === 'yakuza') return 'Yakuza Clan';
  return 'Mafia Family';
}

export function buildCampaignFromEra(
  eraId: EraId,
  playerFactionId: string,
  originMode: OriginMode = 'solo_outsider',
  soloOptions?: SoloCharacterOption,
): CampaignState {
  const tpl = structuredClone(ERA_TEMPLATES[eraId]);
  const factions: SyndicateFaction[] = tpl.factions.map((f) => ({
    ...f,
    groupType: f.groupType ?? defaultGroupType(f.archetype),
    tradePact: f.tradePact ?? false,
  }));

  const selectedTemplateFaction =
    factions.find((f) => f.id === (soloOptions?.startingOrbitFactionId || playerFactionId)) ??
    factions[0];
  const playerFaction =
    factions.find((f) => f.id === playerFactionId) ?? factions[0];
  let resolvedPlayerId = playerFaction.id;

  // Ensure player faction has relation 100 and at least 3 character retainers in established mode
  const playerChars = tpl.characters.filter((c) => c.factionId === resolvedPlayerId);
  if (playerChars.length < 3) {
    const boss = playerChars.find((c) => c.role === 'Boss');
    const extras: EraCharacterSeed[] = [
      {
        id: `char_${resolvedPlayerId}_underboss`,
        name:
          playerFaction.archetype === 'yakuza'
            ? 'Kenji Mori'
            : playerFaction.archetype === 'camorra'
              ? 'Salvatore Esposito'
              : playerFaction.archetype === 'cartel'
                ? 'Mateo Montoya'
                : 'Carmine Valenti',
        alias: 'Wakagashira',
        factionId: resolvedPlayerId,
        role: 'Underboss',
        age: 38,
        alive: true,
        injuredMonths: 0,
        traits: ['Loyal Deputy', 'Street Logistics'],
        stats: {cunning: 13, ruthlessness: 14, diplomacy: 11, logistics: 15, paranoia: 12},
        opinionOfPlayer: 56,
        loyaltyModifiers: [{label: 'Elevated Deputy', delta: 24}],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: !playerChars.some((c) => c.isHeir),
        secretSocietyId: boss?.secretSocietyId ?? null,
        bio: 'Maintains day-to-day discipline among street crews and port captains.',
      },
      {
        id: `char_${resolvedPlayerId}_consigliere`,
        name:
          playerFaction.archetype === 'yakuza'
            ? 'Haruto Takahashi'
            : playerFaction.archetype === 'camorra'
              ? 'Avvocato De Luca'
              : playerFaction.archetype === 'cartel'
                ? 'Elena Vargas'
                : 'Tommaso Greco',
        alias: 'The Counselor',
        factionId: resolvedPlayerId,
        role: 'Consigliere',
        age: 45,
        alive: true,
        injuredMonths: 0,
        traits: ['Ledger Savant', 'Bribe Broker'],
        stats: {cunning: 15, ruthlessness: 8, diplomacy: 16, logistics: 15, paranoia: 10},
        opinionOfPlayer: 62,
        loyaltyModifiers: [{label: 'Counselor Trust', delta: 25}],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: true,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Structures front businesses, lawyers, and offshore accounts.',
      },
      {
        id: `char_${resolvedPlayerId}_official`,
        name:
          playerFaction.archetype === 'yakuza'
            ? 'Commissioner Sato'
            : playerFaction.archetype === 'camorra'
              ? 'Prefect Bellini'
              : playerFaction.archetype === 'cartel'
                ? 'Colonel Ramirez'
                : 'Captain Doyle',
        alias: 'Inside Contact',
        factionId: resolvedPlayerId,
        role: 'Corrupt Official',
        age: 49,
        alive: true,
        injuredMonths: 0,
        traits: ['Venal Official', 'Nervous Under Heat'],
        stats: {cunning: 11, ruthlessness: 7, diplomacy: 14, logistics: 11, paranoia: 13},
        opinionOfPlayer: 28,
        loyaltyModifiers: [{label: 'Retainer Envelope', delta: 22}],
        playerHasHook: true,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        secretSocietyId: null,
        bio: 'Provides early warning on police raids and customs sweeps.',
      },
    ];
    for (const ex of extras) {
      if (!tpl.characters.some((c) => c.role === ex.role && c.factionId === resolvedPlayerId)) {
        tpl.characters.push(ex);
      }
    }
  }

  let hydratedCharacters: CharacterEntity[] = tpl.characters.map((c) => {
    const fac = factions.find((f) => f.id === c.factionId);
    const injuredDays = c.injuredDays ?? (c.injuredMonths ?? 0) * 30;
    const defaultMade =
      c.role === 'Associate' || c.role === 'Corrupt Official' ? 'Unmade' : 'Made';
    return {
      ...c,
      madeStatus: c.madeStatus ?? defaultMade,
      ambition:
        c.ambition ??
        (c.traits.includes('Ambitious')
          ? 'Claim Top Chair'
          : c.role === 'Capo'
            ? 'Expand District Rackets'
            : 'Serve the Family'),
      partnerId: c.partnerId ?? null,
      kills: c.kills ?? 0,
      scars: c.scars ?? 0,
      injuredDays,
      injuredMonths: Math.ceil(injuredDays / 30),
      inventory:
        c.inventory && c.inventory.length > 0
          ? c.inventory
          : getDefaultInventoryForCharacter({
              id: c.id,
              role: c.role,
              eraId,
              archetype: fac?.archetype,
            }),
    };
  });

  let playerBoss = hydratedCharacters.find(
    (c) => c.factionId === resolvedPlayerId && c.role === 'Boss',
  );
  let activeFactions: SyndicateFaction[] = factions;
  let initialCareer: PlayerCareerState;

  let initialLocalGroups = generateEraLocalGroups(eraId);
  let soloCleanCash = 1200;
  let soloDirtyCash = 600;
  let soloHeat = 6;
  let soloNotoriety = 5;

  if (originMode === 'solo_outsider') {
    const orbitFaction = selectedTemplateFaction;
    const soloLedgerId = 'player_solo_ledger';
    let protagonist: CharacterEntity | null = null;
    let isCustomStart = false;

    if (soloOptions?.mode === 'roster_pick' && soloOptions.sourceCharacterId) {
      const pickedIdx = hydratedCharacters.findIndex(
        (c) => c.id === soloOptions.sourceCharacterId,
      );
      if (pickedIdx >= 0) {
        const picked = hydratedCharacters[pickedIdx];
        const origFactionId = picked.factionId;
        const wasBoss = picked.role === 'Boss';

        // Keep original syndicate intact if picked character was its Boss
        if (wasBoss) {
          const successor = hydratedCharacters.find(
            (c) => c.factionId === origFactionId && c.id !== picked.id && c.alive,
          );
          if (successor) {
            successor.role = 'Boss';
            successor.madeStatus = 'Made';
          }
        }

        hydratedCharacters.splice(pickedIdx, 1);
        protagonist = {
          ...picked,
          id: `solo_${picked.id}`,
          factionId: soloLedgerId,
          role: 'Associate',
          madeStatus: 'Unmade',
          rankTier: 0,
          age: Math.max(20, Math.min(31, picked.age - 6)),
          bloodOath: false,
          isHeir: false,
          partnerId: null,
          kills: 0,
          scars: 0,
          opinionOfPlayer: 100,
          loyaltyModifiers: [],
          playerHasHook: false,
          holdsHookOnPlayer: false,
          secretSocietyId: null,
          stats: {
            cunning: Math.max(8, Math.min(13, picked.stats.cunning - 3)),
            ruthlessness: Math.max(8, Math.min(13, picked.stats.ruthlessness - 3)),
            diplomacy: Math.max(8, Math.min(13, picked.stats.diplomacy - 3)),
            logistics: Math.max(8, Math.min(13, picked.stats.logistics - 3)),
            paranoia: Math.max(8, Math.min(12, picked.stats.paranoia - 2)),
          },
          inventory: getDefaultInventoryForCharacter({
            id: `solo_${picked.id}`,
            role: 'Associate',
            eraId,
            archetype: orbitFaction.archetype,
          }),
          bio: `${picked.name} (“${picked.alias}”) begins completely alone on the streets with zero syndicate rank, aiming to earn trust and rise from the bottom.`,
        };
      }
    }

    if (!protagonist) {
      isCustomStart = true;
      const profile = resolveCustomCharacterProfile(
        {
          background: soloOptions?.background,
          nationality: soloOptions?.nationality,
          criminalReason: soloOptions?.criminalReason,
        },
        eraId,
        factions,
        initialLocalGroups,
      );

      const customName =
        soloOptions?.customName?.trim() || profile.suggestedName;
      const customAlias =
        soloOptions?.customAlias?.trim() || profile.suggestedAlias;

      soloCleanCash = profile.startingCleanCash;
      soloDirtyCash = profile.startingDirtyCash;
      soloHeat = profile.startingHeat;
      soloNotoriety = profile.startingNotoriety;

      // Apply background, nationality, and criminal reason starting opinions (no free affiliations!)
      for (const fac of factions) {
        const relDelta =
          (profile.archetypeFactionRelDeltas[fac.archetype] ?? 0) +
          profile.factionRelAllDelta;
        fac.relationToPlayer = Math.max(
          -100,
          Math.min(100, fac.relationToPlayer + relDelta),
        );
      }

      for (const ch of hydratedCharacters) {
        const fac = factions.find((f) => f.id === ch.factionId);
        const archDelta = fac
          ? (profile.archetypeOpinionDeltas[fac.archetype] ?? 0)
          : 0;
        const roleDelta = profile.roleOpinionDeltas[ch.role] ?? 0;
        ch.opinionOfPlayer = Math.max(
          -100,
          Math.min(100, ch.opinionOfPlayer + archDelta + roleDelta),
        );
      }

      initialLocalGroups = initialLocalGroups.map((lg) => {
        const npcDelta =
          profile.npcAllDelta + (profile.npcSpecialtyDeltas[lg.specialty] ?? 0);
        return {
          ...lg,
          relation: Math.max(-100, Math.min(100, lg.relation + npcDelta)),
        };
      });

      protagonist = {
        id: `solo_custom_${Date.now()}`,
        name: customName,
        alias: customAlias,
        factionId: soloLedgerId,
        role: 'Associate',
        madeStatus: 'Unmade',
        rankTier: 0,
        age: 23,
        alive: true,
        injuredMonths: 0,
        injuredDays: 0,
        traits: profile.traits,
        ambition: profile.ambition,
        stats: profile.stats,
        inventory: getDefaultInventoryForCharacter({
          id: 'solo_custom',
          role: 'Associate',
          eraId,
          archetype: 'mafia',
        }),
        opinionOfPlayer: 100,
        loyaltyModifiers: [],
        playerHasHook: false,
        holdsHookOnPlayer: false,
        bloodOath: false,
        isHeir: false,
        partnerId: null,
        kills: 0,
        scars: 0,
        secretSocietyId: null,
        bio: profile.bio,
      };
    }

    const soloFaction: SyndicateFaction = {
      id: soloLedgerId,
      name: `${protagonist.name} (Unaffiliated)`,
      shortName: protagonist.name,
      archetype: isCustomStart ? 'mafia' : orbitFaction.archetype,
      groupType: 'Street Gang',
      motto: 'No Syndicate · No Crew · Earn Your Name',
      historicalNote: isCustomStart
        ? 'Walking the streets completely unaffiliated with zero syndicate ties and zero crew. Must earn an Associate offer through gameplay.'
        : `Starting alone at the absolute bottom in ${orbitFaction.shortName}’s neighborhood orbit with zero syndicate protection.`,
      crestImage: orbitFaction.crestImage,
      treasuryDirty: soloDirtyCash,
      treasuryClean: soloCleanCash,
      dread: 6,
      respect: 8,
      heat: soloHeat,
      relationToPlayer: 100,
      treatyStatus: 'Neutral',
      tradePact: false,
      difficulty: orbitFaction.difficulty,
    };

    if (!isCustomStart) {
      // Roster-pick mode preserves a modest neighborhood acquaintance in their original orbit
      const orbitContact =
        hydratedCharacters.find(
          (c) => c.factionId === orbitFaction.id && c.role === 'Capo' && c.alive,
        ) ??
        hydratedCharacters.find(
          (c) => c.factionId === orbitFaction.id && c.alive,
        );
      if (orbitContact) {
        orbitContact.opinionOfPlayer = Math.max(orbitContact.opinionOfPlayer, 10);
      }
      orbitFaction.relationToPlayer = Math.max(orbitFaction.relationToPlayer, 6);
    }

    hydratedCharacters = [protagonist, ...hydratedCharacters];
    activeFactions = [soloFaction, ...factions];
    resolvedPlayerId = soloLedgerId;
    playerBoss = protagonist;
    tpl.routes = [];

    initialCareer = {
      protagonistId: protagonist.id,
      rankTier: 0,
      affiliatedFactionId: null,
      crewName: null,
      sponsorCharacterId: null,
      brokerNpcId: null,
      patronStatus: 'unaffiliated',
      hasHeldTurf: false,
      offerCooldownDays: 0,
      yubitsumeCount: 0,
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
  } else if (originMode === 'street_rise') {
    playerFaction.treasuryClean = 5500;
    playerFaction.treasuryDirty = 3800;
    playerFaction.dread = 20;
    playerFaction.respect = 18;
    playerFaction.heat = 12;

    if (playerBoss) {
      playerBoss.madeStatus = 'Unmade';
      playerBoss.rankTier = 1;
      playerBoss.age = Math.max(21, playerBoss.age - 6);
      playerBoss.bloodOath = false;
      playerBoss.bio = `${playerBoss.bio} Starting from a humble neighborhood block to prove their bone and earn a Made button.`;
    }

    const owned = tpl.territories.filter((t) => t.controllerFactionId === resolvedPlayerId);
    const fallbackRival =
      factions.find((f) => f.id !== resolvedPlayerId && f.groupType === 'Street Gang') ??
      factions.find((f) => f.id !== resolvedPlayerId)!;
    owned.slice(1).forEach((t) => {
      t.controllerFactionId = fallbackRival.id;
      t.assignedCapoId = null;
      t.frontBusinessLevel = 1;
    });
    if (owned[0]) {
      owned[0].assignedCapoId = null;
      owned[0].frontBusinessLevel = 1;
      owned[0].baseYield = Math.min(owned[0].baseYield, 2400);
    }

    const nonBossPlayerChars = hydratedCharacters.filter(
      (c) => c.factionId === resolvedPlayerId && c.role !== 'Boss',
    );
    const partner = nonBossPlayerChars[0];
    const sidekick = nonBossPlayerChars[1];
    if (partner && playerBoss) {
      partner.role = 'Soldier';
      partner.madeStatus = 'Sworn Partner';
      partner.partnerId = playerBoss.id;
      playerBoss.partnerId = partner.id;
      partner.isHeir = true;
      partner.opinionOfPlayer = 68;
      partner.loyaltyModifiers = [{label: 'Came Up Together on the Block', delta: 38}];
    }
    if (sidekick) {
      sidekick.role = 'Associate';
      sidekick.madeStatus = 'Unmade';
      sidekick.opinionOfPlayer = 36;
      sidekick.loyaltyModifiers = [{label: 'Hungry Street Runner', delta: 18}];
    }
    const dropIds = new Set(nonBossPlayerChars.slice(2).map((c) => c.id));
    hydratedCharacters = hydratedCharacters.filter((c) => !dropIds.has(c.id));

    tpl.routes = tpl.routes.slice(0, 1).map((r) => ({
      ...r,
      volume: 1,
      active: true,
    }));

    const streetSponsor = hydratedCharacters.find(
      (c) => c.factionId !== resolvedPlayerId && c.madeStatus !== 'Unmade' && c.alive,
    );
    if (streetSponsor) {
      streetSponsor.opinionOfPlayer = Math.max(streetSponsor.opinionOfPlayer, 28);
    }
    const streetPatron = factions.find((f) => f.id !== resolvedPlayerId);

    initialCareer = {
      protagonistId: playerBoss?.id ?? '',
      rankTier: 1,
      affiliatedFactionId: streetPatron?.id ?? resolvedPlayerId,
      crewName: 'Corner Crew',
      sponsorCharacterId: streetSponsor?.id ?? null,
      brokerNpcId: null,
      patronStatus: 'crew_associate',
      hasHeldTurf: true,
      offerCooldownDays: 0,
      yubitsumeCount: 0,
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
  } else {
    initialCareer = {
      protagonistId: playerBoss?.id ?? '',
      rankTier: 6,
      affiliatedFactionId: resolvedPlayerId,
      crewName: null,
      sponsorCharacterId: null,
      brokerNpcId: null,
      patronStatus: 'family_boss',
      hasHeldTurf: true,
      offerCooldownDays: 0,
      yubitsumeCount: 0,
      achievements: {
        jobsCompleted: 8,
        streetWins: 5,
        heistsCleared: 2,
        tributePaidClean: 8000,
        rivalsNeutralized: 2,
        favorsBrokered: 3,
      },
      pendingCrewOffer: null,
      activeInductionVote: null,
    };
  }

  // Ensure initial route belongs to player's controlled territory if they picked another clan (non-solo)
  const ownedNodes = tpl.territories.filter((t) => t.controllerFactionId === resolvedPlayerId);
  if (originMode !== 'solo_outsider' && ownedNodes.length > 0) {
    const primaryNode = ownedNodes[0];
    const hasPlayerRoute = tpl.routes.some(
      (r) =>
        tpl.territories.find((t) => t.id === r.marketNodeId)?.controllerFactionId ===
        resolvedPlayerId,
    );
    if (!hasPlayerRoute) {
      const otherNode =
        tpl.territories.find((t) => t.id !== primaryNode.id && t.isHub) ?? tpl.territories[0];
      tpl.routes.push({
        id: `route_init_${resolvedPlayerId}`,
        name: `${primaryNode.name} Supply Corridor`,
        commodity: ERA_BOOKMARKS.find((b) => b.id === eraId)!.featuredCommodities[0],
        originNodeId: otherNode.id,
        transitNodeId: otherNode.id,
        marketNodeId: primaryNode.id,
        volume: originMode === 'street_rise' ? 1 : 3,
        bribeShieldLevel: 1,
        interceptionRisk: 14,
        active: true,
      });
    }
  }

  const activePlayerFaction =
    activeFactions.find((f) => f.id === resolvedPlayerId) ?? playerFaction;
  const frontTotal = ownedNodes.reduce((sum, n) => sum + n.frontBusinessLevel, 0);
  const surname =
    playerBoss?.name.split(' ').slice(-1)[0] ?? activePlayerFaction.shortName;
  const initialSocial: SocialFeedEntry[] = [
    {
      id: 'soc_init_1',
      dateLabel: `${tpl.month}/1/${tpl.year}`,
      speakerName: playerBoss?.name ?? activePlayerFaction.shortName,
      kind: 'banter',
      quote:
        originMode === 'solo_outsider'
          ? `"No badge, no crew, no territory—just nerve and a few names worth knowing. Every Don started on a corner."`
          : originMode === 'street_rise'
            ? `"Every empire starts with one corner, two loyal fists, and a ledger nobody else can read. Let’s earn our button."`
            : `"The council table is set, the piers are watched, and every rival boss knows our seal."`,
      summary:
        originMode === 'solo_outsider'
          ? `${playerBoss?.name ?? 'The Outsider'} stepped onto the street alone in ${tpl.eraTitle}.`
          : originMode === 'street_rise'
            ? `${playerBoss?.name ?? 'The Boss'} opened a humble street crew in ${ownedNodes[0]?.name ?? 'town'}.`
            : `${activePlayerFaction.name} opened its ledger across ${ownedNodes.length} districts.`,
    },
  ];

  const initialSwornPartner = hydratedCharacters.find(
    (c) =>
      c.factionId === resolvedPlayerId &&
      c.madeStatus === 'Sworn Partner' &&
      c.role !== 'Boss',
  );
  const friendlyNeighbor = activeFactions.find(
    (f) => f.id !== resolvedPlayerId && f.treatyStatus !== 'Vendetta',
  );
  const initialAncestors: LineageAncestor[] =
    originMode === 'established' && playerBoss
      ? [
          {
            id: `anc_founder_${resolvedPlayerId}`,
            name: `${activePlayerFaction.archetype === 'yakuza' ? 'Kenji' : activePlayerFaction.archetype === 'cartel' ? 'Ernesto' : 'Carmine'} ${surname}`,
            alias: 'The Old Man',
            generation: 1,
            yearsLabel: `${tpl.year - 21}–${tpl.year - 2}`,
            causeOfEnd: `Passed the ledger to ${playerBoss.name} after cementing ${activePlayerFaction.shortName}'s early rackets`,
            kills: 4,
            peakTurf: Math.max(2, ownedNodes.length),
            spouseName:
              activePlayerFaction.archetype === 'yakuza'
                ? 'Fumiko Takahashi'
                : activePlayerFaction.archetype === 'cartel'
                  ? 'Lucía Morales'
                  : 'Concetta Bellini',
          },
        ]
      : [];

  const initialMarriages: MarriageAllianceRecord[] = [];
  const initialHistory: DynastyHistoryEvent[] = [];

  if (originMode === 'established' && initialAncestors[0]) {
    const anc = initialAncestors[0];
    initialHistory.push({
      id: `dhist_found_${resolvedPlayerId}`,
      year: tpl.year - 21,
      month: 1,
      day: 1,
      dateLabel: `${tpl.year - 21}`,
      generation: 1,
      category: 'milestone',
      title: `House ${surname} Established`,
      subtitle: `${activePlayerFaction.name} · Founding Era`,
      detail: `${anc.name} organized the first neighborhood protection books and dockside tribute rings.`,
      bossName: anc.name,
      renownDelta: 25,
      statsNote: `${ownedNodes.length} Founding Districts`,
    });
    if (friendlyNeighbor && anc.spouseName) {
      initialMarriages.push({
        id: `mar_init_${resolvedPlayerId}`,
        factionId: friendlyNeighbor.id,
        houseName: friendlyNeighbor.shortName,
        familyMemberName: anc.name,
        spouseName: anc.spouseName,
        dateLabel: `${tpl.year - 12}`,
        generation: 1,
        dowryClean: 2500,
        kind: 'Dynastic Marriage',
      });
      initialHistory.push({
        id: `dhist_mar_init_${resolvedPlayerId}`,
        year: tpl.year - 12,
        month: 6,
        day: 15,
        dateLabel: `${tpl.year - 12}`,
        generation: 1,
        category: 'marriage_alliance',
        title: `Marriage Pact with ${friendlyNeighbor.shortName}`,
        subtitle: `${anc.name} & ${anc.spouseName}`,
        detail: `Pre-campaign kin union stabilized cross-borough smuggling lanes and family standing.`,
        partnerHouse: friendlyNeighbor.shortName,
        renownDelta: 15,
        statsNote: 'Lineage Bond',
      });
    }
    initialHistory.push({
      id: `dhist_anc_pass_${resolvedPlayerId}`,
      year: tpl.year - 2,
      month: 11,
      day: 14,
      dateLabel: `${tpl.year - 2}`,
      generation: 1,
      category: 'deceased_boss',
      title: `${anc.name} (“${anc.alias}”) Laid to Rest`,
      subtitle: `Generation 1 · ${anc.yearsLabel}`,
      detail: anc.causeOfEnd,
      bossName: anc.name,
      statsNote: `Peak ${anc.peakTurf} Turf · ${anc.kills} Hits`,
    });
  }

  initialHistory.push({
    id: `dhist_start_${resolvedPlayerId}`,
    year: tpl.year,
    month: tpl.month,
    day: 1,
    dateLabel: `${tpl.month}/1/${tpl.year}`,
    generation: originMode === 'established' ? 2 : 1,
    category: 'milestone',
    title:
      originMode === 'solo_outsider'
        ? `${playerBoss?.name ?? 'The Outsider'} Walks the Street Alone`
        : originMode === 'street_rise'
          ? `${playerBoss?.name ?? activePlayerFaction.shortName} Opens Street Ledger`
          : `${playerBoss?.name ?? activePlayerFaction.shortName} Assumes Tier 3 Crime Family Chair`,
    subtitle: `${originMode === 'solo_outsider' ? 'Unranked Origin' : `House ${surname}`} · ${tpl.eraTitle}`,
    detail:
      originMode === 'solo_outsider'
        ? `Began at rank zero with zero crew and zero turf—seeking a Made patron or street broker to open the door.`
        : originMode === 'street_rise'
          ? `Started from a single block in ${ownedNodes[0]?.name ?? 'town'} with loyal street muscle and unmade ambitions.`
          : `Commanding ${ownedNodes.length} districts and full syndicate operations across ${tpl.eraTitle}.`,
    bossName: playerBoss?.name,
    renownDelta: originMode === 'solo_outsider' ? 0 : originMode === 'street_rise' ? 20 : 85,
    statsNote: `${ownedNodes.length} Turf Held`,
  });

  if (initialSwornPartner && playerBoss) {
    initialMarriages.push({
      id: `mar_partner_init_${initialSwornPartner.id}`,
      factionId: resolvedPlayerId,
      houseName: `House ${surname}`,
      familyMemberName: playerBoss.name,
      spouseName: initialSwornPartner.name,
      dateLabel: `${tpl.month}/1/${tpl.year}`,
      generation: 1,
      dowryClean: 0,
      kind: 'Sworn Union',
    });
    initialHistory.push({
      id: `dhist_partner_init_${initialSwornPartner.id}`,
      year: tpl.year,
      month: tpl.month,
      day: 1,
      dateLabel: `${tpl.month}/1/${tpl.year}`,
      generation: 1,
      category: 'marriage_alliance',
      title: `Sworn Street Union: ${playerBoss.name} & ${initialSwornPartner.name}`,
      subtitle: 'Inner-Circle Bloodline Bond',
      detail: `${initialSwornPartner.name} (“${initialSwornPartner.alias}”) stands beside you from day one, securing continuity if the chair falls.`,
      partnerHouse: `House ${surname}`,
      renownDelta: 10,
      statsNote: 'Succession Secured',
    });
  }

  const initialPersonal = generateInitialPersonalContacts({
    eraId,
    archetype: activePlayerFaction.archetype,
    protagonistName: playerBoss?.name ?? 'The Protagonist',
    originMode,
    customBackground: soloOptions?.background,
    customCriminalReason: soloOptions?.criminalReason,
  });

  return {
    id: `campaign_${eraId}_${resolvedPlayerId}_${Date.now()}`,
    eraId: tpl.eraId,
    eraTitle: tpl.eraTitle,
    originMode,
    year: tpl.year,
    month: tpl.month,
    day: 1,
    turnCount: 1,
    bossActionsRemaining: originMode === 'solo_outsider' ? 2 : 2,
    maxBossActionsPerDay: 2,
    playerFactionId: resolvedPlayerId,
    factions: activeFactions.map((f) =>
      f.id === resolvedPlayerId ? {...f, relationToPlayer: 100} : f,
    ),
    characters: hydratedCharacters.map((c) => ({
      ...c,
      woundSeverity: c.woundSeverity ?? 'Healthy',
      fatigue: c.fatigue ?? 10,
      composure: c.composure ?? 78,
      viceStress: c.viceStress ?? 14,
      activeTraumas: c.activeTraumas ?? [],
    })),
    territories: tpl.territories,
    routes: tpl.routes,
    societies: tpl.societies,
    plots: [],
    councilMotions: tpl.councilMotions,
    heistContracts:
      tpl.heistContracts.filter((h) => h.targetFactionId !== resolvedPlayerId).length > 0
        ? tpl.heistContracts.filter((h) => h.targetFactionId !== resolvedPlayerId)
        : tpl.heistContracts,
    commodityPrices: tpl.commodityPrices,
    globalHeat:
      originMode === 'solo_outsider'
        ? soloHeat
        : originMode === 'street_rise'
          ? 14
          : tpl.globalHeat,
    notoriety:
      originMode === 'solo_outsider'
        ? soloNotoriety
        : originMode === 'street_rise'
          ? 10
          : tpl.notoriety,
    economicStability: tpl.economicStability,
    underworldInfluence:
      originMode === 'solo_outsider'
        ? 6
        : originMode === 'street_rise'
          ? 18
          : tpl.underworldInfluence,
    launderingCapacity:
      originMode === 'solo_outsider' ? 1500 : 4500 + frontTotal * 3500,
    dynasty: {
      name:
        originMode === 'solo_outsider'
          ? `${playerBoss?.name ?? 'Solo'} Ledger`
          : `House ${surname}`,
      generation: originMode === 'established' ? 2 : 1,
      renown:
        originMode === 'solo_outsider'
          ? 0
          : originMode === 'street_rise'
            ? 20
            : 85,
      empireTier:
        originMode === 'established' ? 3 : 1,
      unlockedPerks: [],
      ancestors: initialAncestors,
      marriageAlliances: initialMarriages,
      history: initialHistory.reverse(),
    },
    career: initialCareer,
    activeWrits: [],
    offBookDeeds: [],
    hierarchySanctions: [],
    personalContacts: initialPersonal.contacts,
    personalHistory: initialPersonal.history,
    recruitPool: generateRecruitPool(eraId, activePlayerFaction.archetype, 1, 3),
    socialFeed: initialSocial,
    localGroups: initialLocalGroups,
    assignments: [],
    assignmentReports: [],
    scheduledConfrontations: [],
    activeEncounter: null,
    activeDialogue: null,
    pendingSuccession: null,
    activeEvent: null,
    courtCases: [],
    aiDynamicSeed: Math.floor(Math.random() * 100000),
    worldFlags: [],
    chronicle: [
      {
        id: 'chron_start',
        dateLabel: `${tpl.year}`,
        headline:
          originMode === 'solo_outsider'
            ? `${playerBoss?.name ?? 'The Outsider'} Enters the Underworld Unranked`
            : originMode === 'street_rise'
              ? `${playerBoss?.name ?? activePlayerFaction.shortName} Starts From the Street`
              : `${activePlayerFaction.name} Opens the Ledger`,
        detail:
          originMode === 'solo_outsider'
            ? `Alone with $1,200 clean cash, zero crew, and no rank. Win street jobs and earn a Made patron’s trust to receive a crew offer.`
            : originMode === 'street_rise'
              ? `Unmade and hungry, ${playerBoss?.name ?? 'you'} hold a single corner racket and aim to climb to Commission hegemony.`
              : activePlayerFaction.historicalNote,
        tone: 'neutral',
      },
    ],
    gameOverReason: null,
    lastSavedAt: Date.now(),
  };
}
