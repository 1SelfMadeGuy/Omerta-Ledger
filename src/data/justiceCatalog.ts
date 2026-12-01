import {
  getCharacterLoadoutSummary,
  getEffectiveCharacterStats,
  hasDynastyPerk,
} from '../engine/simulation';
import type {
  AiSceneVisualDirective,
  BreakoutMethod,
  CampaignState,
  CharacterEntity,
  CourtCase,
  EraId,
} from '../types/game';
import {formatCampaignDate} from '../utils/storage';

interface EraChargeTemplate {
  chargeTitle: string;
  statuteCode: string;
  baseEvidence: number;
  baseSentenceDays: number;
  bailBase: number;
  brief: string;
  witnessNote: string;
}

const ERA_CHARGES: Record<EraId, EraChargeTemplate[]> = {
  '1920s': [
    {
      chargeTitle: 'Volstead Act & Interstate Liquor Conspiracy',
      statuteCode: '27 U.S.C. § 12',
      baseEvidence: 58,
      baseSentenceDays: 240,
      bailBase: 2800,
      brief:
        'Federal Prohibition Bureau agents tied seized truck manifests and speakeasy ledgers directly to syndicate distributors.',
      witnessNote:
        'Two bonded warehouse clerks signed sworn depositions after an overnight precinct hold.',
    },
    {
      chargeTitle: 'Federal Income Tax Evasion & Unreported Receipts',
      statuteCode: '26 U.S.C. § 1265',
      baseEvidence: 64,
      baseSentenceDays: 360,
      bailBase: 4200,
      brief:
        'Treasury Special Intelligence Unit auditors subpoenaed clearinghouse drafts showing cash far exceeding front business filings.',
      witnessNote:
        'A former bookkeeper holds duplicate carbon-copy deposit slips ready for Grand Jury testimony.',
    },
    {
      chargeTitle: 'Bribery of Municipal Officers & Obstruction',
      statuteCode: '18 U.S.C. § 91',
      baseEvidence: 52,
      baseSentenceDays: 180,
      bailBase: 2400,
      brief:
        'Reformer prosecutors flagged marked bills recovered from a precinct captain’s safe linking back to waterfront payoffs.',
      witnessNote:
        'An honest patrol sergeant corroborated the midnight envelope drop outside City Hall.',
    },
  ],
  '1970s': [
    {
      chargeTitle: 'RICO Continuing Criminal Enterprise',
      statuteCode: '18 U.S.C. § 1962(c)',
      baseEvidence: 66,
      baseSentenceDays: 540,
      bailBase: 6500,
      brief:
        'Organized Crime Strike Force prosecutors bundled two predicate extortion incidents and wiretap reels into a federal racketeering indictment.',
      witnessNote:
        'A flipping union shop steward is under U.S. Marshal protection waiting to identify chain-of-command orders.',
    },
    {
      chargeTitle: 'Waterfront Extortion & Hobbs Act Violation',
      statuteCode: '18 U.S.C. § 1951',
      baseEvidence: 56,
      baseSentenceDays: 300,
      bailBase: 3900,
      brief:
        'Dockside freight brokers turned over tape recordings of protection collections and crane slowdowns.',
      witnessNote:
        'Two stevedore foremen agreed to testify unless pressured before the pre-trial cutoff.',
    },
    {
      chargeTitle: 'Narcotics Trafficking & Customs Conspiracy',
      statuteCode: '21 U.S.C. § 846',
      baseEvidence: 62,
      baseSentenceDays: 450,
      bailBase: 5400,
      brief:
        'Joint DEA and Customs inspectors traced false-bottom maritime crates from Mediterranean ports to local distribution stash houses.',
      witnessNote:
        'An indicted courier is negotiating a cooperation proffer to cut his own exposure.',
    },
  ],
  '1990s': [
    {
      chargeTitle: 'Federal Money Laundering & Asset Forfeiture RICO',
      statuteCode: '18 U.S.C. § 1956',
      baseEvidence: 65,
      baseSentenceDays: 600,
      bailBase: 8200,
      brief:
        'FinCEN and federal prosecutors mapped shell holding wires across offshore clearing houses to freeze clean corporate fronts.',
      witnessNote:
        'A compliance officer turned confidential informant with decrypted wire logs.',
    },
    {
      chargeTitle: 'Transnational Smuggling & Continuing Enterprise',
      statuteCode: '21 U.S.C. § 848',
      baseEvidence: 68,
      baseSentenceDays: 720,
      bailBase: 9500,
      brief:
        'Multi-agency task-force wiretaps captured coded route dispatches linking street captains to cross-border cargo movements.',
      witnessNote:
        'A mid-level logistics broker is weighing federal witness protection before trial opens.',
    },
    {
      chargeTitle: 'Obstruction, Tampering & Illicit Arms Conspiracy',
      statuteCode: '18 U.S.C. § 1512',
      baseEvidence: 58,
      baseSentenceDays: 360,
      bailBase: 5200,
      brief:
        'Ballistics matches and pager logs tied syndicate enforcers to contraband weapons caches and intimidated city witnesses.',
      witnessNote:
        'Ballistics lab examiners and two reluctant bystanders appear on the prosecution witness list.',
    },
  ],
};

const ERA_COURTHOUSES: Record<EraId, string[]> = {
  '1920s': [
    'U.S. District Court · Foley Square',
    'Cook County Criminal Courthouse',
    'Federal Customs & Revenue Bench',
  ],
  '1970s': [
    'Southern District Federal Court',
    'Palazzo di Giustizia · Naples',
    'Eastern District Strike Force Court',
  ],
  '1990s': [
    'SDNY Federal Racketeering Court',
    'Tribunale Penale · Special Section',
    'Federal Asset Forfeiture Tribunal',
  ],
};

const ERA_PRISONS: Record<EraId, {name: string; security: number}[]> = {
  '1920s': [
    {name: 'Atlanta Federal Penitentiary', security: 62},
    {name: 'Sing Sing State Prison', security: 56},
    {name: 'Leavenworth Disciplinary Yard', security: 68},
  ],
  '1970s': [
    {name: 'USP Marion Federal Yard', security: 74},
    {name: 'Rikers Island Remand Block', security: 58},
    {name: 'Poggioreale High-Security Wing', security: 64},
  ],
  '1990s': [
    {name: 'ADX Federal Maximum Wing', security: 82},
    {name: 'Terre Haute Federal Compound', security: 70},
    {name: 'Metropolitan Detention Center', security: 61},
  ],
};

const PROSECUTORS = [
  'AUSA Eliot Vance',
  'Special Prosecutor Arthur Pendelton',
  'Magistrate Giulio Bellini',
  'Strike Force Chief Sandra Morales',
  'U.S. Attorney Victor Halstead',
  'Senior Prosecutor Haruto Kuroda',
];

const JUDGES = [
  'Hon. Harold Wainwright',
  'Hon. Evelyn Castellano',
  'Hon. Martin O’Rourke',
  'Hon. Francesca De Luca',
  'Hon. Bernard Holloway',
];

export interface BreakoutPlanInfo {
  method: BreakoutMethod;
  label: string;
  costClean: number;
  notorietyGain: number;
  heatGain: number;
  summary: string;
}

export const BREAKOUT_PLANS: BreakoutPlanInfo[] = [
  {
    method: 'guard_bribe',
    label: 'Bribe Night-Shift Guards & Gate Transfer',
    costClean: 4200,
    notorietyGain: 9,
    heatGain: 10,
    summary:
      'Quietly buys off two wing turnkeys during the 03:00 shift change; favors high Diplomacy & Clean treasury.',
  },
  {
    method: 'perimeter_cut',
    label: 'Exterior Fence Cut & Blacked-Out Sedan',
    costClean: 1800,
    notorietyGain: 13,
    heatGain: 12,
    summary:
      'Low-cost midnight yard breach relying on outside crew Cunning, Concealment & Logistics.',
  },
  {
    method: 'transit_ambush',
    label: 'Courthouse Prisoner-Van Ambush',
    costClean: 2600,
    notorietyGain: 18,
    heatGain: 16,
    summary:
      'Hits the federal transport escort at a traffic bottleneck; favors Ruthlessness & equipped Weaponry.',
  },
  {
    method: 'medical_switch',
    label: 'Infirmary Ambulance & Coroner Switch',
    costClean: 3200,
    notorietyGain: 7,
    heatGain: 8,
    summary:
      'Stages an acute medical crisis to extract the prisoner from an unguarded county hospital wing; rewards Legal Cover & Cunning.',
  },
];

export function buildDefaultVisualDirective(
  scene: 'courtroom' | 'prison' | 'breakout',
  seed: number,
  stamp: string,
  caption: string,
  evidenceTag?: string,
): AiSceneVisualDirective {
  const tones: AiSceneVisualDirective['filmTone'][] =
    scene === 'courtroom'
      ? ['noir_sepia', 'high_contrast_bw', 'noir_sepia']
      : scene === 'prison'
        ? ['cold_fluorescent', 'high_contrast_bw', 'noir_sepia']
        : ['sodium_night', 'crimson_tint', 'high_contrast_bw'];
  const crops: AiSceneVisualDirective['cropFocus'][] = ['center', 'top', 'left', 'right'];
  return {
    filmTone: tones[Math.abs(seed) % tones.length],
    cropFocus: crops[Math.abs(seed * 3) % crops.length],
    zoomScale: Number((1.02 + (Math.abs(seed) % 8) * 0.012).toFixed(3)),
    exhibitStamp: stamp,
    captionLine: caption.slice(0, 62),
    evidenceTag,
  };
}

export function pickFacilityForCharacter(eraId: EraId, seed: number): {
  name: string;
  security: number;
} {
  const list = ERA_PRISONS[eraId] ?? ERA_PRISONS['1920s'];
  return list[Math.abs(seed) % list.length];
}

export function createIndictmentCase(
  state: CampaignState,
  defendant: CharacterEntity,
  reasonLabel: string,
  seedOffset = 0,
): CourtCase {
  const charges = ERA_CHARGES[state.eraId] ?? ERA_CHARGES['1920s'];
  const seed =
    (state.turnCount * 31 +
      (state.day ?? 1) * 17 +
      defendant.name.length * 13 +
      seedOffset) |
    0;
  const tpl = charges[Math.abs(seed) % charges.length];
  const courts = ERA_COURTHOUSES[state.eraId] ?? ERA_COURTHOUSES['1920s'];
  const courthouse = courts[Math.abs(seed * 5) % courts.length];
  const prosecutorName = PROSECUTORS[Math.abs(seed * 7) % PROSECUTORS.length];
  const judgeName = JUDGES[Math.abs(seed * 11) % JUDGES.length];

  const isBoss = defendant.role === 'Boss';
  const evidence = Math.min(
    92,
    Math.max(
      28,
      tpl.baseEvidence +
        Math.round(((state.notoriety ?? 20) - 35) * 0.35) +
        (hasDynastyPerk(state, 'bribed_precincts') ? -10 : 0),
    ),
  );
  const witness = Math.min(
    88,
    Math.max(25, tpl.baseEvidence - 4 + ((state.globalHeat ?? 20) >= 60 ? 10 : 0)),
  );
  const bailAmount = Math.round(
    (tpl.bailBase + (isBoss ? 2200 : 0)) * (state.eraId === '1990s' ? 1.25 : 1),
  );

  return {
    id: `case_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    defendantId: defendant.id,
    defendantName: defendant.name,
    defendantRole: defendant.role,
    chargeTitle: tpl.chargeTitle,
    statuteCode: tpl.statuteCode,
    courthouse,
    stage: 'Grand Jury',
    prosecutorName,
    judgeName,
    evidenceStrength: evidence,
    witnessStrength: witness,
    bailAmount,
    bailPosted: false,
    daysUntilHearing: 4 + (Math.abs(seed) % 4),
    potentialSentenceDays: tpl.baseSentenceDays + (isBoss ? 120 : 0),
    prosecutionBrief: `${reasonLabel}: ${tpl.brief}`,
    witnessNote: tpl.witnessNote,
    judgeBribed: false,
    witnessesSilenced: false,
    defenseCounselHired: false,
    filedDateLabel: formatCampaignDate(state.year, state.month, state.day),
    visualDirective: buildDefaultVisualDirective(
      'courtroom',
      seed,
      `INDICTMENT · ${tpl.statuteCode}`,
      `${courthouse.toUpperCase()} · ${defendant.name.toUpperCase()}`,
      `PROSECUTOR: ${prosecutorName.toUpperCase()}`,
    ),
  };
}

export function evaluateCourtAcquittalOdds(
  state: CampaignState,
  c: CourtCase,
): {odds: number; factors: {label: string; impact: string; positive: boolean}[]} {
  const defendant = state.characters.find((ch) => ch.id === c.defendantId);
  const consigliere = state.characters.find(
    (ch) =>
      ch.factionId === state.playerFactionId &&
      ch.alive &&
      (ch.imprisonedDays ?? 0) === 0 &&
      (ch.role === 'Consigliere' || ch.role === 'Corrupt Official'),
  );
  const defStats = defendant ? getEffectiveCharacterStats(defendant) : null;
  const consStats = consigliere ? getEffectiveCharacterStats(consigliere) : null;
  const alignedLegalNpc = (state.localGroups ?? []).some(
    (g) => g.standing !== 'Independent' && g.specialty === 'Legal Cover',
  );

  let odds = 64;
  const factors: {label: string; impact: string; positive: boolean}[] = [];

  const evDrag = Math.round(c.evidenceStrength * 0.42);
  odds -= evDrag;
  factors.push({
    label: `Prosecution Evidence (${c.evidenceStrength}%)`,
    impact: `-${evDrag}%`,
    positive: false,
  });

  const witDrag = Math.round(c.witnessStrength * 0.28);
  odds -= witDrag;
  factors.push({
    label: `State Witnesses (${c.witnessStrength}%)`,
    impact: `-${witDrag}%`,
    positive: false,
  });

  if (c.judgeBribed) {
    odds += 28;
    factors.push({label: `${c.judgeName} Compromised`, impact: '+28%', positive: true});
  }
  if (c.witnessesSilenced) {
    odds += 22;
    factors.push({label: 'Key Witnesses Recanted / Vanished', impact: '+22%', positive: true});
  }
  if (c.defenseCounselHired) {
    odds += 16;
    factors.push({label: 'Retained Top Trial Counsel', impact: '+16%', positive: true});
  }
  if (c.bailPosted) {
    odds += 7;
    factors.push({label: 'Out on Bail (Active Defense Prep)', impact: '+7%', positive: true});
  }
  if (consStats) {
    const bonus = Math.round(consStats.diplomacy * 0.7);
    odds += bonus;
    factors.push({
      label: `${consigliere!.name} Legal Fix (${consStats.diplomacy} Dip)`,
      impact: `+${bonus}%`,
      positive: true,
    });
  }
  if (defStats && defStats.cunning >= 14) {
    const cBonus = defStats.cunning - 10;
    odds += cBonus;
    factors.push({
      label: `Defendant Alibi Cunning (${defStats.cunning})`,
      impact: `+${cBonus}%`,
      positive: true,
    });
  }
  if (hasDynastyPerk(state, 'bribed_precincts')) {
    odds += 10;
    factors.push({label: 'Perk: Bribed Precincts', impact: '+10%', positive: true});
  }
  if (alignedLegalNpc) {
    odds += 9;
    factors.push({label: 'Aligned Legal Cover Contact', impact: '+9%', positive: true});
  }
  if ((state.worldFlags ?? []).includes('Federal Wiretap Sealed')) {
    odds += 10;
    factors.push({label: 'Federal Wiretaps Sealed', impact: '+10%', positive: true});
  }

  return {
    odds: Math.max(8, Math.min(95, Math.round(odds))),
    factors,
  };
}

export function evaluateBreakoutOdds(
  state: CampaignState,
  prisoner: CharacterEntity,
  method: BreakoutMethod,
): {odds: number; factors: {label: string; impact: string; positive: boolean}[]} {
  const facilityInfo =
    ERA_PRISONS[state.eraId]?.find((p) => p.name === prisoner.prisonFacility) ??
    pickFacilityForCharacter(state.eraId, prisoner.name.length);
  const outsideCrew = state.characters.filter(
    (c) =>
      c.factionId === state.playerFactionId &&
      c.alive &&
      c.id !== prisoner.id &&
      (c.imprisonedDays ?? 0) === 0 &&
      (c.injuredDays ?? 0) === 0,
  );

  // Best outside fixer / muscle spearheading the extraction
  const lead = [...outsideCrew].sort((a, b) => {
    const ea = getEffectiveCharacterStats(a);
    const eb = getEffectiveCharacterStats(b);
    return eb.cunning + eb.ruthlessness - (ea.cunning + ea.ruthlessness);
  })[0];
  const leadStats = lead ? getEffectiveCharacterStats(lead) : null;
  const leadGear = lead ? getCharacterLoadoutSummary(lead) : null;
  const prisStats = getEffectiveCharacterStats(prisoner);

  let odds = 78 - Math.round(facilityInfo.security * 0.55);
  const factors: {label: string; impact: string; positive: boolean}[] = [
    {
      label: `${facilityInfo.name} Security (${facilityInfo.security}%)`,
      impact: `-${Math.round(facilityInfo.security * 0.55)}%`,
      positive: false,
    },
  ];

  if (lead && leadStats && leadGear) {
    if (method === 'guard_bribe') {
      const b = Math.round(leadStats.diplomacy * 1.1 + leadStats.logistics * 0.5);
      odds += b;
      factors.push({
        label: `${lead.name} Bribe Logistics (${leadStats.diplomacy} Dip)`,
        impact: `+${b}%`,
        positive: true,
      });
    } else if (method === 'perimeter_cut') {
      const b = Math.round(leadStats.cunning * 1.2 + Math.max(0, leadGear.concealment) * 2);
      odds += b;
      factors.push({
        label: `${lead.name} Stealth Extraction (${leadStats.cunning} Cun)`,
        impact: `+${b}%`,
        positive: true,
      });
    } else if (method === 'transit_ambush') {
      const b = Math.round(leadStats.ruthlessness * 1.1 + leadGear.combatPower * 1.8);
      odds += b;
      factors.push({
        label: `${lead.name} Escort Assault (+${leadGear.combatPower} Combat)`,
        impact: `+${b}%`,
        positive: true,
      });
    } else {
      // medical_switch
      const b = Math.round((leadStats.cunning + leadStats.diplomacy) * 0.75);
      odds += b;
      factors.push({
        label: `${lead.name} Forged Transfer (${leadStats.cunning} Cun / ${leadStats.diplomacy} Dip)`,
        impact: `+${b}%`,
        positive: true,
      });
    }
  } else {
    odds -= 18;
    factors.push({
      label: 'No Free Outside Crew Ready',
      impact: '-18%',
      positive: false,
    });
  }

  const prisEdge = Math.round(prisStats.cunning * 0.45);
  odds += prisEdge;
  factors.push({
    label: `Prisoner Nerve (${prisStats.cunning} Cun)`,
    impact: `+${prisEdge}%`,
    positive: true,
  });

  const alignedLocal = (state.localGroups ?? []).find(
    (g) => g.standing !== 'Independent' && (g.specialty === 'Legal Cover' || g.specialty === 'Muscle'),
  );
  if (alignedLocal) {
    odds += 9;
    factors.push({
      label: `${alignedLocal.name} Outside Relay`,
      impact: '+9%',
      positive: true,
    });
  }

  if (hasDynastyPerk(state, 'bribed_precincts')) {
    odds += 8;
    factors.push({label: 'Perk: Bribed Precincts', impact: '+8%', positive: true});
  }

  return {
    odds: Math.max(12, Math.min(92, Math.round(odds))),
    factors,
  };
}
