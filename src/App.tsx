import {useEffect, useRef, useState} from 'react';
import {BottomThumbNav} from './components/BottomThumbNav';
import {CrewOfferModal} from './components/CrewOfferModal';
import {DialogueModal} from './components/DialogueModal';
import {DilemmaModal} from './components/DilemmaModal';
import {FamilyLoyaltyView} from './components/FamilyLoyaltyView';
import {IntriguePlotsView} from './components/IntriguePlotsView';
import {MapTurfView} from './components/MapTurfView';
import {OfflineIndicator} from './components/PWAControls';
import {RoutesLedgerView} from './components/RoutesLedgerView';
import {SaveDrawer} from './components/SaveDrawer';
import {StealthHeistGame} from './components/StealthHeistGame';
import {StreetEncounterModal} from './components/StreetEncounterModal';
import {SuccessionModal} from './components/SuccessionModal';
import {TitleScreen} from './components/TitleScreen';
import {TopLedgerBar} from './components/TopLedgerBar';
import {WorldChronicleView} from './components/WorldChronicleView';
import {buildCampaignFromEra} from './data/historicalEras';
import {
  getEffectiveArchetype,
  getPlayerCareer,
  getProtagonistCharacter,
  getSponsorCharacter,
} from './engine/progression';
import {
  advanceDay,
  advanceEmpireTier,
  advanceMonth,
  advanceWeek,
  applyAiEnrichmentToState,
  applyHeistOutcome,
  becomeMadeBoss,
  bribeTaskForce,
  buyInventoryItemForCharacter,
  commitEncounterStepAction,
  confirmSuccession,
  conveneInductionCouncil,
  conveneRoutePlanningMeeting,
  createSupplyRoute,
  dismissCouncilVote,
  dismissDilemma,
  dismissStreetEncounter,
  dispatchCharacterAssignment,
  emergencySpotWash,
  executeBlackMarketBarter,
  executeBossOperation,
  finalizeCouncilVote,
  forgePartnership,
  getEffectiveCharacterStats,
  getPlayerFaction,
  handleCourtAction,
  handlePrisonAction,
  interactWithLocalGroup,
  launchPlot,
  liquidateBlackMarketLot,
  lobbyCouncilVoter,
  makeCharacterMember,
  openCharacterDialogue,
  paySponsorTribute,
  performCharacterAction,
  performFactionDiplomacy,
  performPersonalActionInCampaign,
  performSocietyMission,
  performTerritoryAction,
  promoteCharacterRank,
  recallCharacterAssignment,
  recruitCandidate,
  requestPatronWritAction,
  requestRankAdvance,
  resolveDialogueChoice,
  resolveDilemmaChoice,
  resolveEncounterStepLocally,
  resolveHierarchySanctionAction,
  respondToCrewOffer,
  storeCrimeGazetteIssue,
  toggleCharacterItemEquip,
  toggleSupplyRoute,
  transferInventoryItem,
  triggerStreetPatrol,
  triggerSyndicateDispatch,
  unlockDynastyPerk,
  upgradeRouteBribe,
  upgradeRouteVolume,
  voteCouncilMotion,
} from './engine/simulation';
import {
  enrichCourtCaseInBackground,
  requestAiEncounterStep,
  requestBackgroundAiEnrichment,
} from './services/backgroundAi';
import type {
  BossOperationResult,
  BossOperationType,
  CampaignState,
  EraId,
  GameScreenMode,
  HeistContract,
  HeistOutcome,
  NavTab,
  OriginMode,
  SaveSlotSummary,
  SoloCharacterOption,
} from './types/game';
import {
  getAudioMuted,
  installGlobalButtonAudio,
  playButtonSound,
  playEventCue,
  playPromotionCue,
  playStampSound,
  playSuccessionCue,
  playTurnAdvanceSound,
  setAudioMuted,
  setAudioTheme,
} from './utils/audio';
import {
  deleteSaveSlot,
  listSaveSlots,
  loadActiveCampaign,
  loadCampaignFromSlot,
  saveActiveCampaign,
} from './utils/storage';

export default function App() {
  const [screenMode, setScreenMode] = useState<GameScreenMode>('TITLE_MENU');
  const [activeTab, setActiveTab] = useState<NavTab>('map');
  const [campaign, setCampaign] = useState<CampaignState | null>(() =>
    loadActiveCampaign(),
  );
  const [saveSlots, setSaveSlots] = useState<SaveSlotSummary[]>(() =>
    listSaveSlots(),
  );
  const [saveDrawerOpen, setSaveDrawerOpen] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => getAudioMuted());
  const [activeHeist, setActiveHeist] = useState<{
    contract: HeistContract;
    operativeId: string;
  } | null>(null);
  const [assignmentIntent, setAssignmentIntent] = useState<{
    seed: number;
    territoryId?: string | null;
    characterId?: string | null;
  } | null>(null);
  const [isResolvingEncounterStep, setIsResolvingEncounterStep] = useState(false);

  const lastEventKeyRef = useRef<string | null>(null);
  const lastEncounterKeyRef = useRef<string | null>(null);
  const lastSuccessionKeyRef = useRef<string | null>(null);

  useEffect(() => {
    return installGlobalButtonAudio();
  }, []);

  useEffect(() => {
    if (campaign) {
      saveActiveCampaign(campaign);
      setSaveSlots(listSaveSlots());
      const pf = getPlayerFaction(campaign);
      setAudioTheme(campaign.eraId, pf.archetype);
    }
  }, [campaign]);

  useEffect(() => {
    const ev = campaign?.activeEvent;
    const key = ev ? `${ev.id}:${ev.stage ?? 1}` : null;
    if (key && key !== lastEventKeyRef.current) {
      playEventCue(ev!.category, ev!.stage ?? 1);
    }
    lastEventKeyRef.current = key;
  }, [campaign?.activeEvent]);

  useEffect(() => {
    const enc = campaign?.activeEncounter;
    const key = enc ? `${enc.id}:${enc.stage}` : null;
    if (key && key !== lastEncounterKeyRef.current) {
      playEventCue(enc!.category, enc!.stage);
    }
    lastEncounterKeyRef.current = key;
  }, [campaign?.activeEncounter]);

  useEffect(() => {
    const succKey = campaign?.pendingSuccession
      ? `succ:${campaign.pendingSuccession.fallenBossName}`
      : campaign?.gameOverReason
        ? `over:${campaign.gameOverReason}`
        : null;
    if (succKey && succKey !== lastSuccessionKeyRef.current) {
      playSuccessionCue();
    }
    lastSuccessionKeyRef.current = succKey;
  }, [campaign?.pendingSuccession, campaign?.gameOverReason]);

  // Non-blocking background Gemini enrichment for encounters, dilemmas, and court dockets
  useEffect(() => {
    if (!campaign || screenMode !== 'PLAYING') return;
    const enc = campaign.activeEncounter;
    if (!enc || enc.aiEnriched) return;
    let cancelled = false;
    const focusChar = campaign.characters.find((c) => c.id === enc.characterId);
    const territory = campaign.territories.find((t) => t.id === enc.territoryId);
    void requestBackgroundAiEnrichment({
      targetType: 'encounter',
      targetId: enc.id,
      state: campaign,
      title: enc.title,
      baselineText: enc.narrative,
      characterName: focusChar?.name,
      characterRole: focusChar?.role,
      traits: focusChar?.traits ?? [],
      territoryName: territory?.name,
      venueName: enc.environmentTag,
      fallbackStamp: `FIELD BRIEF · ${enc.category.toUpperCase()}`,
      fallbackCaption: `${(territory?.name ?? enc.environmentTag).toUpperCase()}`,
    }).then((res) => {
      if (cancelled || !res.ok || !res.payload) return;
      setCampaign((prev) => (prev ? applyAiEnrichmentToState(prev, res.payload!) : prev));
    });
    return () => {
      cancelled = true;
    };
  }, [campaign?.activeEncounter?.id, campaign?.activeEncounter?.aiEnriched, screenMode]);

  useEffect(() => {
    if (!campaign || screenMode !== 'PLAYING') return;
    const ev = campaign.activeEvent;
    if (!ev || ev.aiEnriched) return;
    let cancelled = false;
    const focusChar = ev.featuredCharacterId
      ? campaign.characters.find((c) => c.id === ev.featuredCharacterId)
      : undefined;
    void requestBackgroundAiEnrichment({
      targetType: 'dilemma',
      targetId: ev.id,
      state: campaign,
      title: ev.title,
      baselineText: ev.description,
      characterName: focusChar?.name,
      characterRole: focusChar?.role,
      traits: focusChar?.traits ?? [],
      fallbackStamp: `DOSSIER · ${ev.category.toUpperCase()}`,
      fallbackCaption: `${campaign.year} · ${ev.title.toUpperCase()}`,
    }).then((res) => {
      if (cancelled || !res.ok || !res.payload) return;
      setCampaign((prev) => (prev ? applyAiEnrichmentToState(prev, res.payload!) : prev));
    });
    return () => {
      cancelled = true;
    };
  }, [campaign?.activeEvent?.id, campaign?.activeEvent?.aiEnriched, screenMode]);

  useEffect(() => {
    if (!campaign || screenMode !== 'PLAYING') return;
    const nextCase = (campaign.courtCases ?? []).find((c) => !c.aiEnriched);
    if (!nextCase) return;
    let cancelled = false;
    void enrichCourtCaseInBackground(campaign, nextCase).then((res) => {
      if (cancelled || !res.ok || !res.payload) return;
      setCampaign((prev) => (prev ? applyAiEnrichmentToState(prev, res.payload!) : prev));
    });
    return () => {
      cancelled = true;
    };
  }, [campaign?.courtCases, screenMode]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setAudioMuted(next);
    if (!next) {
      playButtonSound('tap');
    }
  };

  const handleStartNewCampaign = (
    eraId: EraId,
    factionId: string,
    originMode: OriginMode,
    soloOptions?: SoloCharacterOption,
  ) => {
    const fresh = buildCampaignFromEra(eraId, factionId, originMode, soloOptions);
    const pf = getPlayerFaction(fresh);
    setAudioTheme(fresh.eraId, pf.archetype);
    playPromotionCue();
    setCampaign(fresh);
    setActiveTab(originMode === 'solo_outsider' ? 'family' : 'map');
    setScreenMode('PLAYING');
  };

  const handleResumeActive = () => {
    if (!campaign) return;
    setScreenMode(campaign.gameOverReason ? 'GAME_OVER' : 'PLAYING');
  };

  const handleLoadSlot = (slotId: string) => {
    const loaded = loadCampaignFromSlot(slotId);
    if (!loaded) return;
    setCampaign(loaded);
    setActiveTab('map');
    setScreenMode(loaded.gameOverReason ? 'GAME_OVER' : 'PLAYING');
  };

  const handleDeleteSlot = (slotId: string) => {
    deleteSaveSlot(slotId);
    setSaveSlots(listSaveSlots());
    if (campaign?.id === slotId) {
      setCampaign(null);
    }
  };

  const handleImportCampaign = (imported: CampaignState) => {
    saveActiveCampaign(imported);
    setCampaign(imported);
    setSaveSlots(listSaveSlots());
    setScreenMode(imported.gameOverReason ? 'GAME_OVER' : 'PLAYING');
  };

  const handleAdvanceDay = () => {
    if (
      !campaign ||
      campaign.activeEvent ||
      campaign.activeEncounter ||
      campaign.pendingSuccession
    )
      return;
    playTurnAdvanceSound('day');
    const next = advanceDay(campaign);
    setCampaign(next);
    if (next.gameOverReason) {
      setScreenMode('GAME_OVER');
    }
  };

  const handleAdvanceWeek = () => {
    if (
      !campaign ||
      campaign.activeEvent ||
      campaign.activeEncounter ||
      campaign.pendingSuccession
    )
      return;
    playTurnAdvanceSound('week');
    const next = advanceWeek(campaign);
    setCampaign(next);
    if (next.gameOverReason) {
      setScreenMode('GAME_OVER');
    }
  };

  const handleAdvanceMonth = () => {
    if (
      !campaign ||
      campaign.activeEvent ||
      campaign.activeEncounter ||
      campaign.pendingSuccession
    )
      return;
    playTurnAdvanceSound('month');
    const next = advanceMonth(campaign);
    setCampaign(next);
    if (next.gameOverReason) {
      setScreenMode('GAME_OVER');
    }
  };

  const handleExecuteBossOp = (payload: {
    type: BossOperationType;
    targetCharacterId?: string;
    targetTerritoryId?: string;
    allowOffBook?: boolean;
  }): BossOperationResult | null => {
    if (!campaign) return null;
    const outcome = executeBossOperation(campaign, payload);
    if (!outcome) return null;
    setCampaign(outcome.state);
    if (outcome.state.gameOverReason) {
      setScreenMode('GAME_OVER');
    }
    return outcome.result;
  };

  const handleSelectEncounterStepOption = async (
    optionId: string,
    customNote?: string,
  ) => {
    if (!campaign || !campaign.activeEncounter?.simState || isResolvingEncounterStep) {
      return;
    }
    const enc = campaign.activeEncounter;
    const sim = enc.simState!;
    const chosenOption = sim.currentOptions.find((o) => o.id === optionId);
    if (!chosenOption) return;

    const protagonist =
      campaign.characters.find((c) => c.id === enc.characterId && c.alive) ??
      getProtagonistCharacter(campaign) ??
      campaign.characters[0];
    if (!protagonist) return;

    const career = getPlayerCareer(campaign);
    const sponsor = getSponsorCharacter(campaign);
    const archetype = getEffectiveArchetype(campaign);

    setIsResolvingEncounterStep(true);
    try {
      const personalStakes = (campaign.personalContacts ?? [])
        .filter((pc) => pc.health !== 'Deceased')
        .slice(0, 3)
        .map((pc) => `${pc.name} (${pc.relation}, ${pc.health}, Op ${pc.opinion})`);

      const aiRes = await requestAiEncounterStep({
        eraId: campaign.eraId,
        year: campaign.year,
        archetype,
        protagonist: {
          name: protagonist.name,
          role: protagonist.role,
          rankTier: protagonist.rankTier ?? career.rankTier,
          madeStatus: protagonist.madeStatus,
          stats: getEffectiveCharacterStats(protagonist),
          traits: protagonist.traits,
          woundSeverity: protagonist.woundSeverity ?? 'Healthy',
          fatigue: protagonist.fatigue ?? 10,
          composure: protagonist.composure ?? 78,
          activeTraumas: protagonist.activeTraumas ?? [],
        },
        hierarchyContext: {
          rankTier: career.rankTier,
          patronStatus: career.patronStatus,
          sponsorName: sponsor?.name ?? null,
          isOffBook: !!sim.offBookContext?.isOffBook,
          activeWritsCount: (campaign.activeWrits ?? []).length,
        },
        personalStakes,
        encounterMeta: {
          title: enc.title,
          category: enc.category,
          venueName: enc.venueName,
          territoryName:
            campaign.territories.find((t) => t.id === enc.territoryId)?.name ??
            enc.venueName,
        },
        simState: sim as unknown as Record<string, unknown>,
        chosenOption: chosenOption as unknown as Record<string, unknown>,
        customIntentNote: customNote,
        seed:
          (campaign.aiDynamicSeed ?? 417) +
          campaign.turnCount * 31 +
          campaign.day * 17 +
          sim.stepNumber * 13,
      });

      if (aiRes.ok && aiRes.data) {
        setCampaign((prev) => {
          if (!prev) return prev;
          const next = commitEncounterStepAction(
            prev,
            chosenOption,
            aiRes.data!,
            'gemini',
            null,
          );
          if (next.gameOverReason) setScreenMode('GAME_OVER');
          return next;
        });
      } else {
        const localRes = resolveEncounterStepLocally(
          campaign,
          enc,
          protagonist,
          chosenOption,
          customNote,
        );
        setCampaign((prev) => {
          if (!prev) return prev;
          const next = commitEncounterStepAction(
            prev,
            chosenOption,
            localRes,
            'local',
            aiRes.error ?? null,
          );
          if (next.gameOverReason) setScreenMode('GAME_OVER');
          return next;
        });
      }
    } finally {
      setIsResolvingEncounterStep(false);
    }
  };

  const handleStartHeist = (contract: HeistContract, operativeId: string) => {
    setActiveHeist({contract, operativeId});
    setScreenMode('STEALTH_HEIST');
  };

  const handleFinishHeist = (outcome: HeistOutcome) => {
    if (campaign) {
      setCampaign(applyHeistOutcome(campaign, outcome));
    }
    setActiveHeist(null);
    setScreenMode('PLAYING');
  };

  if (screenMode === 'TITLE_MENU' || !campaign) {
    return (
      <>
        <OfflineIndicator />
        <TitleScreen
          activeCampaign={campaign}
          saveSlots={saveSlots}
          onResumeActive={handleResumeActive}
          onStartNewCampaign={handleStartNewCampaign}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onImportCampaign={handleImportCampaign}
        />
      </>
    );
  }

  if (screenMode === 'STEALTH_HEIST' && activeHeist) {
    const baseOperative =
      campaign.characters.find((c) => c.id === activeHeist.operativeId) ??
      campaign.characters[0];
    const effectiveOperative = {
      ...baseOperative,
      stats: getEffectiveCharacterStats(baseOperative),
    };
    return (
      <>
        <OfflineIndicator />
        <StealthHeistGame
          contract={activeHeist.contract}
          operative={effectiveOperative}
          onFinish={handleFinishHeist}
        />
      </>
    );
  }

  if (screenMode === 'GAME_OVER' || campaign.gameOverReason) {
    return (
      <div className="paper-grain min-h-screen flex items-center justify-center p-4">
        <OfflineIndicator />
        <div className="w-full max-w-md rounded-2xl border border-[#8B1E1E]/40 bg-[#FAF5E8] p-6 text-center shadow-xl">
          <p className="font-ledger text-xs font-semibold text-[#8B1E1E]">
            LEDGER CLOSED · {campaign.year}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#1C1917]">
            Syndicate Dissolved
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
            {campaign.gameOverReason}
          </p>
          <button
            type="button"
            onClick={() => {
              playStampSound();
              setScreenMode('TITLE_MENU');
            }}
            className="mt-6 min-h-[48px] w-full rounded-lg bg-[#8B1E1E] px-5 py-3 text-sm font-semibold text-[#FAF5E8] hover:bg-[#701616]"
          >
            Return to Era &amp; Clan Desk
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="paper-grain min-h-screen pb-24">
      <OfflineIndicator />
      <TopLedgerBar
        state={campaign}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenSaveDrawer={() => setSaveDrawerOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
        {activeTab === 'map' && (
          <MapTurfView
            state={campaign}
            onTerritoryAction={(nodeId, action, capoId) =>
              setCampaign((prev) =>
                prev ? performTerritoryAction(prev, nodeId, action, capoId) : prev,
              )
            }
            onSubvertTurfPlot={(nodeId, nodeName) =>
              setCampaign((prev) =>
                prev ? launchPlot(prev, 'Subvert Turf', nodeId, nodeName) : prev,
              )
            }
            onAssignToTerritory={(territoryId) => {
              setAssignmentIntent({seed: Date.now(), territoryId});
              setActiveTab('family');
            }}
          />
        )}

        {activeTab === 'family' && (
          <FamilyLoyaltyView
            state={campaign}
            assignmentIntent={assignmentIntent}
            onCharacterAction={(characterId, action) =>
              setCampaign((prev) =>
                prev ? performCharacterAction(prev, characterId, action) : prev,
              )
            }
            onBuyItem={(characterId, catalogId) =>
              setCampaign((prev) =>
                prev ? buyInventoryItemForCharacter(prev, characterId, catalogId) : prev,
              )
            }
            onToggleEquipItem={(characterId, itemId) =>
              setCampaign((prev) =>
                prev ? toggleCharacterItemEquip(prev, characterId, itemId) : prev,
              )
            }
            onTransferItem={(fromCharId, toCharId, itemId) =>
              setCampaign((prev) =>
                prev ? transferInventoryItem(prev, fromCharId, toCharId, itemId) : prev,
              )
            }
            onAssignTerritoryCapo={(nodeId, capoId) =>
              setCampaign((prev) =>
                prev ? performTerritoryAction(prev, nodeId, 'assign_capo', capoId) : prev,
              )
            }
            onOpenDialogue={(characterId) =>
              setCampaign((prev) =>
                prev ? openCharacterDialogue(prev, characterId) : prev,
              )
            }
            onMakeMember={(characterId) =>
              setCampaign((prev) =>
                prev ? makeCharacterMember(prev, characterId) : prev,
              )
            }
            onPromoteRole={(characterId, role) =>
              setCampaign((prev) =>
                prev ? promoteCharacterRank(prev, characterId, role) : prev,
              )
            }
            onForgePartnership={(characterId) =>
              setCampaign((prev) =>
                prev ? forgePartnership(prev, characterId) : prev,
              )
            }
            onBecomeMadeBoss={() =>
              setCampaign((prev) => (prev ? becomeMadeBoss(prev) : prev))
            }
            onAdvanceEmpireTier={() =>
              setCampaign((prev) => (prev ? advanceEmpireTier(prev) : prev))
            }
            onUnlockPerk={(perkId) =>
              setCampaign((prev) => (prev ? unlockDynastyPerk(prev, perkId) : prev))
            }
            onRecruitCandidate={(candidateId) =>
              setCampaign((prev) =>
                prev ? recruitCandidate(prev, candidateId) : prev,
              )
            }
            onDispatchAssignment={(payload) =>
              setCampaign((prev) =>
                prev ? dispatchCharacterAssignment(prev, payload) : prev,
              )
            }
            onRecallAssignment={(assignmentId) =>
              setCampaign((prev) =>
                prev ? recallCharacterAssignment(prev, assignmentId) : prev,
              )
            }
            onArrangeMarriage={(targetFactionId) =>
              setCampaign((prev) =>
                prev
                  ? performFactionDiplomacy(prev, targetFactionId, 'marriage_alliance')
                  : prev,
              )
            }
            onPaySponsorTribute={() =>
              setCampaign((prev) => (prev ? paySponsorTribute(prev) : prev))
            }
            onRequestRankAdvance={() =>
              setCampaign((prev) => (prev ? requestRankAdvance(prev) : prev))
            }
            onConveneCouncil={(kind) =>
              setCampaign((prev) => (prev ? conveneInductionCouncil(prev, kind) : prev))
            }
            onLobbyVoter={(characterId, method) =>
              setCampaign((prev) =>
                prev ? lobbyCouncilVoter(prev, characterId, method) : prev,
              )
            }
            onFinalizeCouncilVote={() =>
              setCampaign((prev) => (prev ? finalizeCouncilVote(prev) : prev))
            }
            onDismissCouncilVote={() =>
              setCampaign((prev) => (prev ? dismissCouncilVote(prev) : prev))
            }
            onResolveSanction={(sanctionId, method) =>
              setCampaign((prev) =>
                prev ? resolveHierarchySanctionAction(prev, sanctionId, method) : prev,
              )
            }
            onPersonalAction={(contactId, action) =>
              setCampaign((prev) =>
                prev ? performPersonalActionInCampaign(prev, contactId, action).state : prev,
              )
            }
          />
        )}

        {activeTab === 'routes' && (
          <RoutesLedgerView
            state={campaign}
            onCreateRoute={(payload) =>
              setCampaign((prev) => (prev ? createSupplyRoute(prev, payload) : prev))
            }
            onToggleRoute={(routeId) =>
              setCampaign((prev) => (prev ? toggleSupplyRoute(prev, routeId) : prev))
            }
            onUpgradeRouteBribe={(routeId) =>
              setCampaign((prev) => (prev ? upgradeRouteBribe(prev, routeId) : prev))
            }
            onUpgradeRouteVolume={(routeId) =>
              setCampaign((prev) => (prev ? upgradeRouteVolume(prev, routeId) : prev))
            }
            onEmergencySpotWash={() =>
              setCampaign((prev) => (prev ? emergencySpotWash(prev) : prev))
            }
            onExecuteBlackMarketBarter={(payload) =>
              setCampaign((prev) =>
                prev ? executeBlackMarketBarter(prev, payload) : prev,
              )
            }
            onLiquidateBlackMarketLot={(payload) =>
              setCampaign((prev) =>
                prev ? liquidateBlackMarketLot(prev, payload) : prev,
              )
            }
          />
        )}

        {activeTab === 'intrigue' && (
          <IntriguePlotsView
            state={campaign}
            onStartHeist={handleStartHeist}
            onLaunchPlot={(type, targetId, targetLabel) =>
              setCampaign((prev) =>
                prev ? launchPlot(prev, type, targetId, targetLabel) : prev,
              )
            }
            onSocietyMission={(societyId) =>
              setCampaign((prev) => (prev ? performSocietyMission(prev, societyId) : prev))
            }
            onVoteMotion={(motionId, vote) =>
              setCampaign((prev) =>
                prev ? voteCouncilMotion(prev, motionId, vote) : prev,
              )
            }
            onExecuteBossOperation={handleExecuteBossOp}
            onRequestPatronWrit={(capabilityId, actionLabel) =>
              setCampaign((prev) =>
                prev ? requestPatronWritAction(prev, capabilityId, actionLabel) : prev,
              )
            }
            onTriggerStreetPatrol={(territoryId) => {
              setCampaign((prev) => {
                if (!prev) return prev;
                return triggerStreetPatrol(prev, territoryId) ?? prev;
              });
            }}
            onTriggerSyndicateDispatch={() => {
              setCampaign((prev) => {
                if (!prev) return prev;
                return triggerSyndicateDispatch(prev) ?? prev;
              });
            }}
            onCourtAction={(caseId, action) =>
              setCampaign((prev) => (prev ? handleCourtAction(prev, caseId, action) : prev))
            }
            onPrisonAction={(prisonerId, action, breakoutMethod) =>
              setCampaign((prev) =>
                prev
                  ? handlePrisonAction(prev, prisonerId, action, breakoutMethod)
                  : prev,
              )
            }
          />
        )}

        {activeTab === 'world' && (
          <WorldChronicleView
            state={campaign}
            onFactionDiplomacy={(targetFactionId, action) =>
              setCampaign((prev) =>
                prev ? performFactionDiplomacy(prev, targetFactionId, action) : prev,
              )
            }
            onBribeTaskForce={() =>
              setCampaign((prev) => (prev ? bribeTaskForce(prev) : prev))
            }
            onOpenDialogue={(characterId) =>
              setCampaign((prev) =>
                prev ? openCharacterDialogue(prev, characterId) : prev,
              )
            }
            onRoutePlanningMeeting={(payload) =>
              setCampaign((prev) =>
                prev ? conveneRoutePlanningMeeting(prev, payload) : prev,
              )
            }
            onInteractLocalGroup={(groupId, action) =>
              setCampaign((prev) =>
                prev ? interactWithLocalGroup(prev, groupId, action) : prev,
              )
            }
            onSaveGazetteIssue={(issue) =>
              setCampaign((prev) => (prev ? storeCrimeGazetteIssue(prev, issue) : prev))
            }
          />
        )}
      </main>

      <BottomThumbNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          playButtonSound('tab');
          setActiveTab(tab);
        }}
        onAdvanceDay={handleAdvanceDay}
        onAdvanceWeek={handleAdvanceWeek}
        onAdvanceMonth={handleAdvanceMonth}
        hasPendingEvent={
          !!campaign.activeEvent ||
          !!campaign.activeEncounter ||
          !!campaign.pendingSuccession
        }
      />

      <StreetEncounterModal
        state={campaign}
        isResolvingStep={isResolvingEncounterStep}
        onSelectStepOption={handleSelectEncounterStepOption}
        onDismiss={() =>
          setCampaign((prev) => (prev ? dismissStreetEncounter(prev) : prev))
        }
      />

      <DilemmaModal
        state={campaign}
        onSelectChoice={(choice) =>
          setCampaign((prev) => (prev ? resolveDilemmaChoice(prev, choice) : prev))
        }
        onDismiss={() =>
          setCampaign((prev) => (prev ? dismissDilemma(prev) : prev))
        }
      />

      <DialogueModal
        state={campaign}
        onSelectChoice={(choiceId) =>
          setCampaign((prev) => (prev ? resolveDialogueChoice(prev, choiceId) : prev))
        }
      />

      <SuccessionModal
        state={campaign}
        onSelectSuccessor={(successorId) =>
          setCampaign((prev) => (prev ? confirmSuccession(prev, successorId) : prev))
        }
      />

      <CrewOfferModal
        state={campaign}
        onRespond={(accept) =>
          setCampaign((prev) => (prev ? respondToCrewOffer(prev, accept) : prev))
        }
      />

      <SaveDrawer
        open={saveDrawerOpen}
        state={campaign}
        onClose={() => setSaveDrawerOpen(false)}
        onManualSave={() => {
          playStampSound();
          saveActiveCampaign(campaign);
          setSaveSlots(listSaveSlots());
        }}
        onReturnToTitle={() => {
          setSaveDrawerOpen(false);
          setScreenMode('TITLE_MENU');
        }}
      />
    </div>
  );
}
