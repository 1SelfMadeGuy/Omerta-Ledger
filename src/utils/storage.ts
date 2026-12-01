import {generateRecruitPool} from '../data/dynastyCatalog';
import {getDefaultInventoryForCharacter} from '../data/inventoryCatalog';
import {generateInitialPersonalContacts} from '../data/personalLifeCatalog';
import type {
  CampaignState,
  GroupType,
  SaveSlotSummary,
  SyndicateArchetype,
} from '../types/game';

const ACTIVE_KEY = 'omerta_active_campaign_v1';
const SLOTS_KEY = 'omerta_save_slots_v1';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatCampaignDate(year: number, month: number, day?: number): string {
  const idx = Math.max(0, Math.min(11, month - 1));
  if (typeof day === 'number') {
    return `${MONTH_NAMES[idx]} ${day}, ${year}`;
  }
  return `${MONTH_NAMES[idx]} ${year}`;
}

function defaultGroupType(archetype: SyndicateArchetype): GroupType {
  if (archetype === 'camorra') return 'Camorra Clan';
  if (archetype === 'cartel') return 'Cartel';
  if (archetype === 'yakuza') return 'Yakuza Clan';
  return 'Mafia Family';
}

export function saveActiveCampaign(state: CampaignState): void {
  const updated: CampaignState = {
    ...state,
    lastSavedAt: Date.now(),
  };
  try {
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(updated));
    upsertSaveSlot(updated);
  } catch {
    // storage quota fallback ignored gracefully
  }
}

export function normalizeCampaign(c: CampaignState): CampaignState {
  const factions = (c.factions ?? []).map((f) => ({
    ...f,
    groupType: f.groupType ?? defaultGroupType(f.archetype),
    tradePact: typeof f.tradePact === 'boolean' ? f.tradePact : false,
  }));
  const playerFac = factions.find((f) => f.id === c.playerFactionId) ?? factions[0];

  const normalizedChars = (c.characters ?? []).map((ch) => {
    const fac = factions.find((f) => f.id === ch.factionId);
    const injuredDays =
      typeof ch.injuredDays === 'number'
        ? ch.injuredDays
        : (ch.injuredMonths ?? 0) * 30;
    const defaultMade =
      ch.role === 'Associate' || ch.role === 'Corrupt Official' ? 'Unmade' : 'Made';
    return {
      ...ch,
      madeStatus: ch.madeStatus ?? defaultMade,
      ambition: ch.ambition ?? 'Serve the Family',
      partnerId: ch.partnerId ?? null,
      kills: typeof ch.kills === 'number' ? ch.kills : 0,
      scars: typeof ch.scars === 'number' ? ch.scars : 0,
      injuredDays,
      injuredMonths: Math.ceil(injuredDays / 30),
      inventory:
        Array.isArray(ch.inventory) && ch.inventory.length > 0
          ? ch.inventory
          : getDefaultInventoryForCharacter({
              id: ch.id,
              role: ch.role,
              eraId: c.eraId,
              archetype: fac?.archetype,
            }),
    };
  });

  const boss = normalizedChars.find(
    (ch) =>
      (ch.id === c.career?.protagonistId ||
        (ch.factionId === c.playerFactionId && ch.role === 'Boss')) &&
      ch.alive,
  );
  const ownedCount = (c.territories ?? []).filter(
    (t) => t.controllerFactionId === c.playerFactionId,
  ).length;
  const resolvedOrigin = c.originMode ?? 'established';
  const fallbackCareer = c.career ?? {
    protagonistId: boss?.id ?? '',
    rankTier:
      resolvedOrigin === 'established'
        ? (6 as const)
        : resolvedOrigin === 'solo_outsider'
          ? (0 as const)
          : boss?.madeStatus === 'Unmade'
            ? (1 as const)
            : (4 as const),
    affiliatedFactionId:
      resolvedOrigin === 'solo_outsider' ? null : c.playerFactionId,
    crewName: resolvedOrigin === 'street_rise' ? 'Corner Crew' : null,
    sponsorCharacterId: null,
    brokerNpcId: null,
    patronStatus:
      resolvedOrigin === 'established'
        ? ('family_boss' as const)
        : resolvedOrigin === 'solo_outsider'
          ? ('unaffiliated' as const)
          : boss?.madeStatus === 'Unmade'
            ? ('crew_associate' as const)
            : ('crew_leader' as const),
    hasHeldTurf: ownedCount > 0,
    offerCooldownDays: 0,
    yubitsumeCount: 0,
    achievements: {
      jobsCompleted: resolvedOrigin === 'established' ? 6 : 1,
      streetWins: resolvedOrigin === 'established' ? 4 : 1,
      heistsCleared: resolvedOrigin === 'established' ? 1 : 0,
      tributePaidClean: resolvedOrigin === 'established' ? 5000 : 0,
      rivalsNeutralized: resolvedOrigin === 'established' ? 1 : 0,
      favorsBrokered: resolvedOrigin === 'established' ? 2 : 0,
    },
    pendingCrewOffer: null,
    activeInductionVote: null,
  };

  return {
    ...c,
    originMode: resolvedOrigin,
    career: fallbackCareer,
    day: typeof c.day === 'number' ? Math.max(1, Math.min(30, c.day)) : 1,
    bossActionsRemaining:
      typeof c.bossActionsRemaining === 'number' ? c.bossActionsRemaining : 2,
    maxBossActionsPerDay:
      typeof c.maxBossActionsPerDay === 'number' ? c.maxBossActionsPerDay : 2,
    notoriety: typeof c.notoriety === 'number' ? c.notoriety : 20,
    factions,
    characters: normalizedChars,
    plots: (c.plots ?? []).map((p) => ({
      ...p,
      daysRemaining:
        typeof p.daysRemaining === 'number'
          ? p.daysRemaining
          : Math.max(1, (p.monthsRemaining ?? 1) * 30),
    })),
    dynasty: c.dynasty ?? {
      name: `House ${boss?.name.split(' ').slice(-1)[0] ?? playerFac?.shortName ?? 'Syndicate'}`,
      generation: 1,
      renown: 45,
      empireTier: ownedCount >= 3 ? 3 : ownedCount >= 2 ? 2 : 1,
      unlockedPerks: [],
      ancestors: [],
    },
    recruitPool:
      Array.isArray(c.recruitPool) && c.recruitPool.length > 0
        ? c.recruitPool
        : generateRecruitPool(
            c.eraId,
            playerFac?.archetype ?? 'mafia',
            c.turnCount ?? 1,
          ),
    socialFeed: Array.isArray(c.socialFeed) ? c.socialFeed : [],
    assignments: Array.isArray(c.assignments) ? c.assignments : [],
    assignmentReports: Array.isArray(c.assignmentReports) ? c.assignmentReports : [],
    scheduledConfrontations: Array.isArray(c.scheduledConfrontations)
      ? c.scheduledConfrontations
      : [],
    activeEncounter: c.activeEncounter
      ? {
          ...c.activeEncounter,
          triggerSource: c.activeEncounter.triggerSource ?? 'random',
          triggerLabel: c.activeEncounter.triggerLabel ?? 'Street Encounter',
          factorBreakdown: Array.isArray(c.activeEncounter.factorBreakdown)
            ? c.activeEncounter.factorBreakdown
            : [],
        }
      : null,
    activeDialogue: c.activeDialogue ?? null,
    pendingSuccession: c.pendingSuccession ?? null,
    activeWrits: Array.isArray(c.activeWrits) ? c.activeWrits : [],
    offBookDeeds: Array.isArray(c.offBookDeeds) ? c.offBookDeeds : [],
    hierarchySanctions: Array.isArray(c.hierarchySanctions)
      ? c.hierarchySanctions
      : [],
    ...(() => {
      if (Array.isArray(c.personalContacts) && c.personalContacts.length > 0) {
        return {
          personalContacts: c.personalContacts,
          personalHistory: Array.isArray(c.personalHistory) ? c.personalHistory : [],
        };
      }
      const fallbackPersonal = generateInitialPersonalContacts({
        eraId: c.eraId,
        archetype: playerFac?.archetype ?? 'mafia',
        protagonistName: boss?.name ?? 'The Boss',
        originMode: resolvedOrigin,
      });
      return {
        personalContacts: fallbackPersonal.contacts,
        personalHistory: Array.isArray(c.personalHistory) && c.personalHistory.length > 0
          ? c.personalHistory
          : fallbackPersonal.history,
      };
    })(),
    worldFlags: Array.isArray(c.worldFlags) ? c.worldFlags : [],
  };
}

export function loadActiveCampaign(): CampaignState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CampaignState;
    if (!parsed || !parsed.playerFactionId || !Array.isArray(parsed.factions)) {
      return null;
    }
    return normalizeCampaign(parsed);
  } catch {
    return null;
  }
}

export function clearActiveCampaign(): void {
  try {
    localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // ignore
  }
}

export function upsertSaveSlot(state: CampaignState): void {
  try {
    const all = loadAllSaveSlotsMap();
    all[state.id] = state;
    const entries = Object.values(all)
      .sort((a, b) => b.lastSavedAt - a.lastSavedAt)
      .slice(0, 6);
    const trimmed: Record<string, CampaignState> = {};
    for (const item of entries) {
      trimmed[item.id] = item;
    }
    localStorage.setItem(SLOTS_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

function loadAllSaveSlotsMap(): Record<string, CampaignState> {
  try {
    const raw = localStorage.getItem(SLOTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CampaignState>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function listSaveSlots(): SaveSlotSummary[] {
  const map = loadAllSaveSlotsMap();
  return Object.values(map)
    .sort((a, b) => b.lastSavedAt - a.lastSavedAt)
    .map((c) => {
      const faction = c.factions.find((f) => f.id === c.playerFactionId);
      const boss = c.characters.find(
        (ch) =>
          (ch.id === c.career?.protagonistId ||
            (ch.factionId === c.playerFactionId && ch.role === 'Boss')) &&
          ch.alive,
      );
      const territoriesOwned = c.territories.filter(
        (t) => t.controllerFactionId === c.playerFactionId,
      ).length;
      return {
        id: c.id,
        eraId: c.eraId,
        factionName: faction?.name ?? 'Unknown Syndicate',
        bossName: boss?.name ?? 'Interregnum',
        dateLabel: formatCampaignDate(c.year, c.month),
        cleanCash: faction?.treasuryClean ?? 0,
        territoriesOwned,
        lastSavedAt: c.lastSavedAt,
      };
    });
}

export function loadCampaignFromSlot(id: string): CampaignState | null {
  const map = loadAllSaveSlotsMap();
  const found = map[id];
  if (!found) return null;
  const normalized = normalizeCampaign(found);
  saveActiveCampaign(normalized);
  return normalized;
}

export function deleteSaveSlot(id: string): void {
  try {
    const map = loadAllSaveSlotsMap();
    delete map[id];
    localStorage.setItem(SLOTS_KEY, JSON.stringify(map));
    const active = loadActiveCampaign();
    if (active && active.id === id) {
      localStorage.removeItem(ACTIVE_KEY);
    }
  } catch {
    // ignore
  }
}

export function parseImportedDossier(jsonText: string): CampaignState | null {
  try {
    const parsed = JSON.parse(jsonText) as CampaignState;
    if (
      !parsed ||
      typeof parsed.id !== 'string' ||
      !parsed.eraId ||
      !Array.isArray(parsed.factions) ||
      !Array.isArray(parsed.characters) ||
      !Array.isArray(parsed.territories)
    ) {
      return null;
    }
    return normalizeCampaign(parsed);
  } catch {
    return null;
  }
}
