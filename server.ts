import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const FREE_MODEL = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({limit: '1mb'}));

  app.get('/api/ai/health', (_req, res) => {
    const client = createGeminiClient();
    res.json({
      configured: client !== null,
      model: FREE_MODEL,
    });
  });

  app.post('/api/ai/enrich', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in environment secrets.',
      });
      return;
    }

    const body = req.body as {
      kind?: 'court_case' | 'prison_brief' | 'encounter' | 'dilemma';
      eraId?: string;
      year?: number;
      month?: number;
      factionName?: string;
      title?: string;
      baselineText?: string;
      characterName?: string;
      characterRole?: string;
      traits?: string[];
      territoryName?: string;
      venueName?: string;
      chargeTitle?: string;
      facilityName?: string;
      campaignSeed?: number;
    };

    const kind = body.kind ?? 'encounter';
    const seed = body.campaignSeed ?? Math.floor(Math.random() * 100000);

    const systemInstruction = [
      'You write gritty, historically grounded crime-fiction courtroom indictments, prison dispatches, and street confrontation briefs for an organized crime grand strategy simulation.',
      'Stay strictly within the specified historical era (1920s Prohibition, 1970s RICO & Waterfront/Narcotics era, or 1990s Asset Forfeiture & Cartel era). Never mention modern smartphones in the 1920s or 1970s.',
      'Write concise, vivid prose (2-3 punchy sentences max for main narrative, 1 crisp sentence for secondary detail) and return a unique visual framing directive so every playthrough feels distinct.',
    ].join(' ');

    const promptText = JSON.stringify({
      requestKind: kind,
      era: body.eraId ?? '1920s',
      year: body.year ?? 1928,
      month: body.month ?? 1,
      syndicate: body.factionName ?? 'The Syndicate',
      title: body.title ?? '',
      character: body.characterName ?? 'Operative',
      role: body.characterRole ?? 'Capo',
      traits: (body.traits ?? []).slice(0, 4),
      district: body.territoryName ?? 'Downtown',
      venue: body.venueName ?? '',
      charge: body.chargeTitle ?? '',
      facility: body.facilityName ?? '',
      baselineContext: body.baselineText ?? '',
      uniqueRunSeed: seed,
    });

    try {
      const response = await ai.models.generateContent({
        model: FREE_MODEL,
        contents: `Generate fresh, era-authentic narrative copy and photographic plate framing for this event:\n${promptText}`,
        config: {
          systemInstruction,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          seed,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: {
                type: Type.STRING,
                description: 'Short 4-8 word archival title or docket headline.',
              },
              narrative: {
                type: Type.STRING,
                description: '2-3 gritty, realistic, era-accurate sentences.',
              },
              secondaryNote: {
                type: Type.STRING,
                description: '1 concise sentence on witness testimony, cellblock rumor, or tactical stake.',
              },
              filmTone: {
                type: Type.STRING,
                description:
                  'One of: noir_sepia, sodium_night, cold_fluorescent, high_contrast_bw, crimson_tint',
              },
              cropFocus: {
                type: Type.STRING,
                description: 'One of: center, top, bottom, left, right',
              },
              zoomScale: {
                type: Type.NUMBER,
                description: 'Photographic crop scale between 1.0 and 1.12',
              },
              exhibitStamp: {
                type: Type.STRING,
                description: 'Short uppercase exhibit stamp like DOCKET #402-B or CELLBLOCK C ARCHIVE',
              },
              captionLine: {
                type: Type.STRING,
                description: 'Short uppercase photo caption under 56 characters.',
              },
              evidenceTag: {
                type: Type.STRING,
                description: 'Brief 3-6 word forensic or wiretap tag.',
              },
            },
            required: [
              'headline',
              'narrative',
              'secondaryNote',
              'filmTone',
              'cropFocus',
              'zoomScale',
              'exhibitStamp',
              'captionLine',
              'evidenceTag',
            ],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      res.json({ok: true, model: FREE_MODEL, data: parsed});
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Upstream Gemini request failed.';
      res.status(502).json({
        error: message,
      });
    }
  });

  app.post('/api/ai/gazette', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in environment secrets.',
      });
      return;
    }

    const body = req.body as {
      eraId?: string;
      eraTitle?: string;
      year?: number;
      month?: number;
      day?: number;
      factionName?: string;
      globalHeat?: number;
      notoriety?: number;
      economicStability?: number;
      recentEvents?: string[];
      activeWars?: string[];
      activeTrials?: string[];
      campaignSeed?: number;
    };

    const seed = body.campaignSeed ?? Math.floor(Math.random() * 100000);
    const systemInstruction = [
      'You are the managing editor of a major crime & underworld metro broadsheet writing front-page newspaper copy grounded in the exact historical year and campaign events.',
      'Stay strictly authentic to the historical decade (1920s Prohibition tabloids, 1970s investigative waterfront/RICO dailies, or 1990s cartel/federal-taskforce press).',
      'Write punchy, authoritative newspaper headlines and concise, atmospheric journalism reflecting the player syndicate pressure, street wars, trials, or era history.',
    ].join(' ');

    const contextPayload = JSON.stringify({
      era: body.eraId ?? '1920s',
      eraTitle: body.eraTitle ?? '',
      year: body.year ?? 1928,
      month: body.month ?? 1,
      day: body.day ?? 1,
      syndicateInFocus: body.factionName ?? 'The Syndicate',
      globalHeatPct: body.globalHeat ?? 25,
      notorietyPct: body.notoriety ?? 20,
      economicStabilityPct: body.economicStability ?? 60,
      recentGlobalCriminalEvents: (body.recentEvents ?? []).slice(0, 6),
      activeSyndicateVendettas: (body.activeWars ?? []).slice(0, 4),
      activeFederalTrials: (body.activeTrials ?? []).slice(0, 4),
      editionSeed: seed,
    });

    try {
      const response = await ai.models.generateContent({
        model: FREE_MODEL,
        contents: `Print a fresh Crime Gazette front-page newspaper edition reacting to this year and underworld intelligence:\n${contextPayload}`,
        config: {
          systemInstruction,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          seed,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              masthead: {
                type: Type.STRING,
                description:
                  'Period newspaper title like THE HARBOR SENTINEL or THE DAILY RACKETIER',
              },
              editionLine: {
                type: Type.STRING,
                description: 'Short uppercase edition header with year and price.',
              },
              leadHeadline: {
                type: Type.STRING,
                description: 'Bold 5-10 word front-page banner headline.',
              },
              leadSubhead: {
                type: Type.STRING,
                description: '10-16 word secondary deck subheadline.',
              },
              leadBody: {
                type: Type.STRING,
                description: '2-3 crisp journalistic sentences citing era, year, and global events.',
              },
              secondHeadline: {
                type: Type.STRING,
                description: '5-9 word column two headline on law enforcement or courts.',
              },
              secondBrief: {
                type: Type.STRING,
                description: '1-2 sharp sentences on police pressure, raids, or indictments.',
              },
              thirdHeadline: {
                type: Type.STRING,
                description: '5-9 word column three headline on smuggling markets or rival clans.',
              },
              thirdBrief: {
                type: Type.STRING,
                description: '1-2 sharp sentences on contraband prices, ports, or street turf.',
              },
              bulletinLine: {
                type: Type.STRING,
                description: 'Single telegraph wire flash under 95 characters.',
              },
            },
            required: [
              'masthead',
              'editionLine',
              'leadHeadline',
              'leadSubhead',
              'leadBody',
              'secondHeadline',
              'secondBrief',
              'thirdHeadline',
              'thirdBrief',
              'bulletinLine',
            ],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      res.json({ok: true, model: FREE_MODEL, data: parsed});
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Upstream Gemini gazette request failed.';
      res.status(502).json({
        error: message,
      });
    }
  });

  app.post('/api/ai/encounter-step', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in environment secrets.',
      });
      return;
    }

    const body = req.body as {
      eraId?: string;
      year?: number;
      archetype?: string;
      protagonist?: Record<string, unknown>;
      hierarchyContext?: Record<string, unknown>;
      personalStakes?: string[];
      encounterMeta?: Record<string, unknown>;
      simState?: Record<string, unknown>;
      chosenOption?: Record<string, unknown>;
      customIntentNote?: string;
      seed?: number;
    };

    const seed =
      typeof body.seed === 'number'
        ? body.seed
        : Math.floor(Math.random() * 100000);

    const systemInstruction = [
      'You are the tactical encounter simulation engine for a Rated-M gritty organized-crime RPG set in the exact specified historical decade (1920s, 1970s, or 1990s).',
      'Act as an uncompromising causal simulation engine—NOT merely a narrator.',
      'Core rule: Resolve ONLY the single immediate chosen action based strictly on the protagonist traits, stats, equipped weapons/armor/tools, inventory items, current physical condition (HP, stamina, pain, bleeding, injuries), mental state, positioning/cover, opponent statuses/weapons/distances, bystanders, law proximity, and hierarchy stakes.',
      'Never resolve an entire fight, chase, ambush, or standoff in one jump unless the chosen action genuinely ends it (clean escape, all threats subdued/dead, surrender, arrest, or fatal wound).',
      'Enforce partial successes, complications, weapon jams, bleeding pain penalties, stamina exhaustion, civilian witnesses panic, off-book stealth vs exposure risk, interruptions, and realistic Rated-M violence consequences.',
      'Maintain strict continuity: injuries, fatigue, lost/consumed items, position, and emotional state persist into the next micro-event.',
      'If shouldConclude is false, output a crisp next immediate situation and 3 to 4 distinct tactical options explicitly tied to the protagonist traits, equipped items, inventory, or environmental openings.',
    ].join(' ');

    const payloadJson = JSON.stringify({
      eraId: body.eraId ?? '1920s',
      year: body.year ?? 1928,
      archetype: body.archetype ?? 'mafia',
      protagonist: body.protagonist ?? {},
      hierarchyContext: body.hierarchyContext ?? {},
      personalStakes: (body.personalStakes ?? []).slice(0, 4),
      encounterMeta: body.encounterMeta ?? {},
      currentSimState: body.simState ?? {},
      chosenOption: body.chosenOption ?? {},
      playerTacticalDetail: (body.customIntentNote ?? '').slice(0, 180),
    });

    try {
      const response = await ai.models.generateContent({
        model: FREE_MODEL,
        contents: `Resolve this single micro-event beat, compute exact causal deltas, and either conclude or generate the next immediate micro-event:\n${payloadJson}`,
        config: {
          systemInstruction,
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          seed,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              outcomeTier: {
                type: Type.STRING,
                description:
                  'One of: Critical Success, Success, Partial Success, Complication, Failure, Interruption',
              },
              resolutionSummary: {
                type: Type.STRING,
                description:
                  '2-3 gritty, concrete sentences describing exact mechanical & physical outcome of this single action.',
              },
              consequenceNotes: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
                description: '2-4 short mechanical state notes (e.g. Left shoulder grazed (-14 HP), dropped ledger, sirens closing).',
              },
              hpDelta: {type: Type.INTEGER, description: 'Change to player HP (-55 to +15).'},
              staminaDelta: {type: Type.INTEGER, description: 'Change to stamina (-35 to +20).'},
              painDelta: {type: Type.INTEGER, description: 'Change to pain (-20 to +35).'},
              bleeding: {type: Type.BOOLEAN, description: 'Whether player is now actively bleeding.'},
              addedInjuries: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
                description: 'New physical trauma tags sustained this beat (e.g. Lacerated Forearm, Concussed, Cracked Ribs).',
              },
              mentalState: {
                type: Type.STRING,
                description: 'One of: Calm, Adrenaline, Shaken, Enraged, Tunnel Vision, Panic',
              },
              newPosition: {
                type: Type.STRING,
                description: 'Short description of protagonist current tactical position.',
              },
              coverQuality: {
                type: Type.STRING,
                description: 'One of: Exposed, Light, Solid',
              },
              lawProximityDelta: {type: Type.INTEGER, description: 'Delta -25 to +35.'},
              witnessRiskDelta: {type: Type.INTEGER, description: 'Delta -30 to +40.'},
              bystanders: {
                type: Type.STRING,
                description: 'One of: None, Civilians Watching, Hostile Crowd, Witnesses Fleeing',
              },
              participantUpdates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: {type: Type.STRING},
                    status: {
                      type: Type.STRING,
                      description: 'Ready, Pressing, Wounded, Staggered, Fleeing, Subdued, Incapacitated, or Dead',
                    },
                    distance: {
                      type: Type.STRING,
                      description: 'Grappling, Close, Mid, or Far',
                    },
                    alertness: {
                      type: Type.STRING,
                      description: 'Unaware, Alert, Flustered, or Focused',
                    },
                    intent: {type: Type.STRING},
                  },
                  required: ['id', 'status', 'distance', 'alertness', 'intent'],
                },
              },
              consumedItemIds: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
                description: 'IDs from activeItemsAvailable expended, jammed, or dropped this beat.',
              },
              cleanCashDelta: {type: Type.INTEGER},
              dirtyCashDelta: {type: Type.INTEGER},
              heatDelta: {type: Type.INTEGER},
              notorietyDelta: {type: Type.INTEGER},
              renownDelta: {type: Type.INTEGER},
              dreadDelta: {type: Type.INTEGER},
              respectDelta: {type: Type.INTEGER},
              traitGained: {type: Type.STRING},
              traitLost: {type: Type.STRING},
              shouldConclude: {type: Type.BOOLEAN},
              endingType: {
                type: Type.STRING,
                description: 'If shouldConclude: Escaped, Targets Neutralized, Negotiated Settlement, Targets Fled, Surrendered, Arrested, Hospitalized, or Killed',
              },
              conclusionHeadline: {type: Type.STRING},
              conclusionSummary: {type: Type.STRING},
              stealthCleanEscape: {type: Type.BOOLEAN},
              witnessExposed: {type: Type.BOOLEAN},
              nextSituation: {
                type: Type.STRING,
                description: 'If not concluded: 2-3 gritty sentences establishing the immediate next situational beat.',
              },
              nextTensionLabel: {
                type: Type.STRING,
                description: 'One of: Tense, Escalating, Desperate, Flashpoint',
              },
              activeTraitsUsed: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
              },
              nextOptions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: {type: Type.STRING},
                    label: {type: Type.STRING, description: 'Short punchy 4-8 word tactical choice.'},
                    detail: {type: Type.STRING, description: 'Concrete tactical consequence & mechanics hint.'},
                    tacticType: {
                      type: Type.STRING,
                      description: 'combat, stealth, bluff, bribe, escape, trait, inventory, intimidate, or aid',
                    },
                    linkedTraits: {type: Type.ARRAY, items: {type: Type.STRING}},
                    linkedItems: {type: Type.ARRAY, items: {type: Type.STRING}},
                    riskHint: {type: Type.STRING, description: 'Short 2-5 word risk assessment.'},
                    costClean: {type: Type.INTEGER},
                  },
                  required: ['id', 'label', 'detail', 'tacticType', 'linkedTraits', 'linkedItems', 'riskHint'],
                },
              },
            },
            required: [
              'outcomeTier',
              'resolutionSummary',
              'consequenceNotes',
              'hpDelta',
              'staminaDelta',
              'painDelta',
              'bleeding',
              'addedInjuries',
              'mentalState',
              'newPosition',
              'coverQuality',
              'lawProximityDelta',
              'witnessRiskDelta',
              'bystanders',
              'participantUpdates',
              'consumedItemIds',
              'cleanCashDelta',
              'dirtyCashDelta',
              'heatDelta',
              'notorietyDelta',
              'renownDelta',
              'dreadDelta',
              'respectDelta',
              'shouldConclude',
              'stealthCleanEscape',
              'witnessExposed',
              'nextSituation',
              'nextTensionLabel',
              'activeTraitsUsed',
              'nextOptions',
            ],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      res.json({ok: true, model: FREE_MODEL, data: parsed});
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Upstream Gemini encounter simulation request failed.';
      res.status(502).json({
        error: message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {server: httpServer},
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Omertà & Ledger server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
