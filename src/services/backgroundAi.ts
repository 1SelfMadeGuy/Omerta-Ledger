import type {
  AiCropFocus,
  AiFilmTone,
  AiSceneVisualDirective,
  CampaignState,
  CourtCase,
  CrimeGazetteIssue,
} from '../types/game';

export interface AiEnrichmentPayload {
  targetType: 'court_case' | 'encounter' | 'dilemma' | 'prison_brief';
  targetId: string;
  headline: string;
  narrative: string;
  secondaryNote: string;
  visualDirective: AiSceneVisualDirective;
}

const VALID_TONES = new Set<AiFilmTone>([
  'noir_sepia',
  'sodium_night',
  'cold_fluorescent',
  'high_contrast_bw',
  'crimson_tint',
]);

const VALID_CROPS = new Set<AiCropFocus>([
  'center',
  'top',
  'bottom',
  'left',
  'right',
]);

const attemptedKeys = new Set<string>();
let aiHealthChecked = false;
let aiAvailable = true;

export async function checkBackgroundAiAvailable(): Promise<boolean> {
  if (aiHealthChecked) return aiAvailable;
  try {
    const res = await fetch('/api/ai/health');
    if (!res.ok) {
      aiAvailable = false;
    } else {
      const json = (await res.json()) as {configured?: boolean};
      aiAvailable = Boolean(json.configured);
    }
  } catch {
    aiAvailable = false;
  }
  aiHealthChecked = true;
  return aiAvailable;
}

export function resetBackgroundAiCache(): void {
  attemptedKeys.clear();
  aiHealthChecked = false;
  aiAvailable = true;
}

function normalizeDirective(
  raw: Record<string, unknown>,
  fallbackStamp: string,
  fallbackCaption: string,
): AiSceneVisualDirective {
  const tone = VALID_TONES.has(raw.filmTone as AiFilmTone)
    ? (raw.filmTone as AiFilmTone)
    : 'noir_sepia';
  const crop = VALID_CROPS.has(raw.cropFocus as AiCropFocus)
    ? (raw.cropFocus as AiCropFocus)
    : 'center';
  const zoomRaw = typeof raw.zoomScale === 'number' ? raw.zoomScale : 1.04;
  return {
    filmTone: tone,
    cropFocus: crop,
    zoomScale: Math.max(1, Math.min(1.14, Number(zoomRaw.toFixed(3)))),
    exhibitStamp:
      typeof raw.exhibitStamp === 'string' && raw.exhibitStamp.trim().length > 0
        ? raw.exhibitStamp.trim().slice(0, 42)
        : fallbackStamp,
    captionLine:
      typeof raw.captionLine === 'string' && raw.captionLine.trim().length > 0
        ? raw.captionLine.trim().slice(0, 62)
        : fallbackCaption,
    evidenceTag:
      typeof raw.evidenceTag === 'string' && raw.evidenceTag.trim().length > 0
        ? raw.evidenceTag.trim().slice(0, 48)
        : undefined,
  };
}

export async function requestBackgroundAiEnrichment(opts: {
  targetType: AiEnrichmentPayload['targetType'];
  targetId: string;
  state: CampaignState;
  title: string;
  baselineText: string;
  characterName?: string;
  characterRole?: string;
  traits?: string[];
  territoryName?: string;
  venueName?: string;
  chargeTitle?: string;
  facilityName?: string;
  fallbackStamp: string;
  fallbackCaption: string;
  force?: boolean;
}): Promise<{ok: boolean; payload?: AiEnrichmentPayload; error?: string}> {
  const dedupeKey = `${opts.targetType}:${opts.targetId}`;
  if (!opts.force && attemptedKeys.has(dedupeKey)) {
    return {ok: false};
  }
  attemptedKeys.add(dedupeKey);

  const available = await checkBackgroundAiAvailable();
  if (!available) {
    return {ok: false, error: 'Background AI key unavailable.'};
  }

  const faction =
    opts.state.factions.find((f) => f.id === opts.state.playerFactionId) ??
    opts.state.factions[0];
  const seed =
    (opts.state.aiDynamicSeed ?? 417) +
    opts.state.turnCount * 97 +
    (opts.state.day ?? 1) * 19 +
    opts.targetId.length * 11;

  try {
    const res = await fetch('/api/ai/enrich', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        kind: opts.targetType,
        eraId: opts.state.eraId,
        year: opts.state.year,
        month: opts.state.month,
        factionName: faction?.name ?? 'Syndicate',
        title: opts.title,
        baselineText: opts.baselineText,
        characterName: opts.characterName,
        characterRole: opts.characterRole,
        traits: opts.traits ?? [],
        territoryName: opts.territoryName,
        venueName: opts.venueName,
        chargeTitle: opts.chargeTitle,
        facilityName: opts.facilityName,
        campaignSeed: seed,
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {error?: string};
      return {ok: false, error: errBody.error ?? `HTTP ${res.status}`};
    }

    const body = (await res.json()) as {
      ok?: boolean;
      data?: Record<string, unknown>;
    };
    const raw = body.data;
    if (!raw || typeof raw.narrative !== 'string') {
      return {ok: false, error: 'Malformed enrichment response.'};
    }

    const payload: AiEnrichmentPayload = {
      targetType: opts.targetType,
      targetId: opts.targetId,
      headline:
        typeof raw.headline === 'string' && raw.headline.trim().length > 0
          ? raw.headline.trim()
          : opts.title,
      narrative: raw.narrative.trim(),
      secondaryNote:
        typeof raw.secondaryNote === 'string' ? raw.secondaryNote.trim() : '',
      visualDirective: normalizeDirective(
        raw,
        opts.fallbackStamp,
        opts.fallbackCaption,
      ),
    };
    return {ok: true, payload};
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function enrichCourtCaseInBackground(
  state: CampaignState,
  courtCase: CourtCase,
): Promise<{ok: boolean; payload?: AiEnrichmentPayload; error?: string}> {
  const defendant = state.characters.find((c) => c.id === courtCase.defendantId);
  return requestBackgroundAiEnrichment({
    targetType: 'court_case',
    targetId: courtCase.id,
    state,
    title: courtCase.chargeTitle,
    baselineText: `${courtCase.prosecutionBrief} Witness intel: ${courtCase.witnessNote}`,
    characterName: courtCase.defendantName,
    characterRole: courtCase.defendantRole,
    traits: defendant?.traits ?? [],
    chargeTitle: `${courtCase.chargeTitle} (${courtCase.statuteCode})`,
    venueName: courtCase.courthouse,
    fallbackStamp: `DOCKET · ${courtCase.statuteCode}`,
    fallbackCaption: `${courtCase.courthouse.toUpperCase()} · ${courtCase.defendantName.toUpperCase()}`,
  });
}

export async function fetchCrimeGazette(
  state: CampaignState,
  opts?: {force?: boolean; editionNonce?: number},
): Promise<{ok: boolean; issue?: CrimeGazetteIssue; error?: string}> {
  const issueKey = `${state.year}-${state.month}-${Math.floor(state.turnCount / 2)}`;
  const dedupeKey = `gazette:${state.id}:${issueKey}`;
  if (!opts?.force && attemptedKeys.has(dedupeKey)) {
    return {ok: false};
  }
  attemptedKeys.add(dedupeKey);

  const available = await checkBackgroundAiAvailable();
  if (!available) {
    return {ok: false, error: 'Background AI key unavailable.'};
  }

  const faction =
    state.factions.find((f) => f.id === state.playerFactionId) ?? state.factions[0];
  const recentEvents = state.chronicle
    .slice(0, 6)
    .map((c) => `[${c.dateLabel}] ${c.headline}: ${c.detail}`);
  const activeWars = state.factions
    .filter((f) => f.id !== state.playerFactionId && !f.annexed && f.treatyStatus === 'Vendetta')
    .map((f) => `${f.name} (${f.treatyStatus})`);
  const activeTrials = (state.courtCases ?? []).map(
    (c) => `${c.defendantName} on ${c.chargeTitle} (${c.stage})`,
  );
  const seed =
    (state.aiDynamicSeed ?? 417) +
    state.year * 31 +
    state.month * 17 +
    state.turnCount * 53 +
    (opts?.editionNonce ?? 0) * 101;

  try {
    const res = await fetch('/api/ai/gazette', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        eraId: state.eraId,
        eraTitle: state.eraTitle,
        year: state.year,
        month: state.month,
        day: state.day,
        factionName: faction?.name ?? 'The Syndicate',
        globalHeat: state.globalHeat,
        notoriety: state.notoriety,
        economicStability: state.economicStability,
        recentEvents,
        activeWars,
        activeTrials,
        campaignSeed: seed,
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {error?: string};
      return {ok: false, error: errBody.error ?? `HTTP ${res.status}`};
    }

    const body = (await res.json()) as {
      ok?: boolean;
      data?: Record<string, unknown>;
    };
    const raw = body.data;
    if (!raw || typeof raw.leadHeadline !== 'string') {
      return {ok: false, error: 'Malformed gazette payload.'};
    }

    const dateLabel = `${state.month}/${state.day}/${state.year}`;
    const issue: CrimeGazetteIssue = {
      id: `gaz_${Date.now()}_${opts?.editionNonce ?? 0}`,
      issueKey,
      dateLabel,
      year: state.year,
      masthead:
        typeof raw.masthead === 'string' && raw.masthead.trim()
          ? raw.masthead.trim().toUpperCase()
          : 'THE UNDERWORLD CHRONICLE',
      editionLine:
        typeof raw.editionLine === 'string' && raw.editionLine.trim()
          ? raw.editionLine.trim().toUpperCase()
          : `FINAL EDITION · ${dateLabel}`,
      leadHeadline: raw.leadHeadline.trim(),
      leadSubhead:
        typeof raw.leadSubhead === 'string' ? raw.leadSubhead.trim() : '',
      leadBody:
        typeof raw.leadBody === 'string' ? raw.leadBody.trim() : '',
      secondHeadline:
        typeof raw.secondHeadline === 'string' ? raw.secondHeadline.trim() : '',
      secondBrief:
        typeof raw.secondBrief === 'string' ? raw.secondBrief.trim() : '',
      thirdHeadline:
        typeof raw.thirdHeadline === 'string' ? raw.thirdHeadline.trim() : '',
      thirdBrief:
        typeof raw.thirdBrief === 'string' ? raw.thirdBrief.trim() : '',
      bulletinLine:
        typeof raw.bulletinLine === 'string' ? raw.bulletinLine.trim() : '',
      aiGenerated: true,
    };

    return {ok: true, issue};
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export interface EncounterStepAiResponse {
  outcomeTier:
    | 'Critical Success'
    | 'Success'
    | 'Partial Success'
    | 'Complication'
    | 'Failure'
    | 'Interruption';
  resolutionSummary: string;
  consequenceNotes: string[];
  hpDelta: number;
  staminaDelta: number;
  painDelta: number;
  bleeding: boolean;
  addedInjuries: string[];
  mentalState: 'Calm' | 'Adrenaline' | 'Shaken' | 'Enraged' | 'Tunnel Vision' | 'Panic';
  newPosition: string;
  coverQuality: 'Exposed' | 'Light' | 'Solid';
  lawProximityDelta: number;
  witnessRiskDelta: number;
  bystanders: 'None' | 'Civilians Watching' | 'Hostile Crowd' | 'Witnesses Fleeing';
  participantUpdates: {
    id: string;
    status:
      | 'Ready'
      | 'Pressing'
      | 'Wounded'
      | 'Staggered'
      | 'Fleeing'
      | 'Subdued'
      | 'Incapacitated'
      | 'Dead';
    distance: 'Grappling' | 'Close' | 'Mid' | 'Far';
    alertness: 'Unaware' | 'Alert' | 'Flustered' | 'Focused';
    intent: string;
  }[];
  consumedItemIds: string[];
  cleanCashDelta: number;
  dirtyCashDelta: number;
  heatDelta: number;
  notorietyDelta: number;
  renownDelta: number;
  dreadDelta: number;
  respectDelta: number;
  traitGained?: string;
  traitLost?: string;
  shouldConclude: boolean;
  endingType?:
    | 'Escaped'
    | 'Targets Neutralized'
    | 'Negotiated Settlement'
    | 'Targets Fled'
    | 'Surrendered'
    | 'Arrested'
    | 'Hospitalized'
    | 'Killed';
  conclusionHeadline?: string;
  conclusionSummary?: string;
  stealthCleanEscape: boolean;
  witnessExposed: boolean;
  nextSituation: string;
  nextTensionLabel: 'Tense' | 'Escalating' | 'Desperate' | 'Flashpoint';
  activeTraitsUsed: string[];
  nextOptions: {
    id: string;
    label: string;
    detail: string;
    tacticType:
      | 'combat'
      | 'stealth'
      | 'bluff'
      | 'bribe'
      | 'escape'
      | 'trait'
      | 'inventory'
      | 'intimidate'
      | 'aid';
    linkedTraits: string[];
    linkedItems: string[];
    riskHint: string;
    costClean?: number;
  }[];
}

export async function requestAiEncounterStep(payload: {
  eraId: string;
  year: number;
  archetype: string;
  protagonist: Record<string, unknown>;
  hierarchyContext: Record<string, unknown>;
  personalStakes: string[];
  encounterMeta: Record<string, unknown>;
  simState: Record<string, unknown>;
  chosenOption: Record<string, unknown>;
  customIntentNote?: string;
  seed: number;
}): Promise<{ok: boolean; data?: EncounterStepAiResponse; error?: string}> {
  const available = await checkBackgroundAiAvailable();
  if (!available) {
    return {
      ok: false,
      error: 'Gemini encounter engine not configured (using local tactical simulation).',
    };
  }

  try {
    const res = await fetch('/api/ai/encounter-step', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {error?: string};
      return {
        ok: false,
        error: errBody.error ?? `Encounter AI HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as {
      ok?: boolean;
      data?: EncounterStepAiResponse;
    };
    if (!json.data || typeof json.data.resolutionSummary !== 'string') {
      return {ok: false, error: 'Malformed encounter simulation payload.'};
    }
    return {ok: true, data: json.data};
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Encounter AI connection failed.',
    };
  }
}

