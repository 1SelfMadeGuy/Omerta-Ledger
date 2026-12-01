import React, {useEffect, useMemo, useRef, useState} from 'react';
import {BookOpen, FolderOpen, Play, Shield, Trash2, Upload, UserPlus, Users} from 'lucide-react';
import {
  CUSTOM_BACKGROUNDS,
  CUSTOM_CRIMINAL_REASONS,
  CUSTOM_NATIONALITIES,
  resolveCustomCharacterProfile,
} from '../data/customCharacterCatalog';
import {ERA_BOOKMARKS, getEraTemplate} from '../data/historicalEras';
import {getGroupingNames, getHistoricalRoleLabel} from '../data/historicalHierarchies';
import {generateEraLocalGroups} from '../data/localGroupsCatalog';
import type {
  CampaignState,
  CustomBackgroundId,
  CustomCriminalReasonId,
  CustomNationalityId,
  EraId,
  OriginMode,
  SaveSlotSummary,
  SoloCharacterOption,
} from '../types/game';
import {
  playPromotionCue,
  playStampSound,
  playTypewriterTick,
  setAudioTheme,
} from '../utils/audio';
import {parseImportedDossier} from '../utils/storage';
import {CrestArtwork} from './CrestArtwork';
import {PWAInstallButton} from './PWAControls';

interface TitleScreenProps {
  activeCampaign: CampaignState | null;
  saveSlots: SaveSlotSummary[];
  onResumeActive: () => void;
  onStartNewCampaign: (
    eraId: EraId,
    factionId: string,
    originMode: OriginMode,
    soloOptions?: SoloCharacterOption,
  ) => void;
  onLoadSlot: (slotId: string) => void;
  onDeleteSlot: (slotId: string) => void;
  onImportCampaign: (campaign: CampaignState) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  activeCampaign,
  saveSlots,
  onResumeActive,
  onStartNewCampaign,
  onLoadSlot,
  onDeleteSlot,
  onImportCampaign,
}) => {
  const [selectedEra, setSelectedEra] = useState<EraId>('1920s');
  const [originMode, setOriginMode] = useState<OriginMode>('solo_outsider');
  const template = getEraTemplate(selectedEra);
  const [selectedFactionId, setSelectedFactionId] = useState<string>(
    template.factions[0].id,
  );
  const [soloSubMode, setSoloSubMode] = useState<'custom' | 'roster_pick'>('custom');
  const [pickedCharId, setPickedCharId] = useState<string>(
    template.characters[0]?.id ?? '',
  );
  const [customName, setCustomName] = useState<string>('');
  const [customAlias, setCustomAlias] = useState<string>('');
  const [customBackground, setCustomBackground] =
    useState<CustomBackgroundId>('numbers_runner');
  const [customNationality, setCustomNationality] =
    useState<CustomNationalityId>('italian_sicilian');
  const [customReason, setCustomReason] =
    useState<CustomCriminalReasonId>('family_debt');

  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const eraMeta = ERA_BOOKMARKS.find((b) => b.id === selectedEra)!;
  const activeFaction =
    template.factions.find((f) => f.id === selectedFactionId) ?? template.factions[0];
  const activeBoss = template.characters.find(
    (c) => c.factionId === activeFaction.id && c.role === 'Boss',
  );
  const startingTerritories = template.territories.filter(
    (t) => t.controllerFactionId === activeFaction.id,
  );
  const activeGrouping = getGroupingNames(activeFaction.archetype);

  const eraLocalGroups = useMemo(
    () => generateEraLocalGroups(selectedEra),
    [selectedEra],
  );
  const customPreview = useMemo(
    () =>
      resolveCustomCharacterProfile(
        {
          background: customBackground,
          nationality: customNationality,
          criminalReason: customReason,
        },
        selectedEra,
        template.factions,
        eraLocalGroups,
      ),
    [
      customBackground,
      customNationality,
      customReason,
      selectedEra,
      template.factions,
      eraLocalGroups,
    ],
  );

  const eraPlayableCharacters = useMemo(() => {
    const owned = template.characters.filter(
      (c) => c.factionId === activeFaction.id && c.alive,
    );
    const others = template.characters.filter(
      (c) => c.factionId !== activeFaction.id && c.alive,
    );
    return [...owned, ...others];
  }, [template.characters, activeFaction.id]);

  const resolvedPickedChar =
    eraPlayableCharacters.find((c) => c.id === pickedCharId) ??
    eraPlayableCharacters[0];

  const isCustomUnaffiliated =
    originMode === 'solo_outsider' && soloSubMode === 'custom';

  useEffect(() => {
    setAudioTheme(selectedEra, activeFaction.archetype);
  }, [selectedEra, activeFaction.archetype]);

  const handleSelectEra = (eraId: EraId) => {
    const nextTpl = getEraTemplate(eraId);
    setAudioTheme(eraId, nextTpl.factions[0].archetype);
    playTypewriterTick();
    setSelectedEra(eraId);
    setSelectedFactionId(nextTpl.factions[0].id);
    setPickedCharId(nextTpl.characters[0]?.id ?? '');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedDossier(text);
      if (!parsed) {
        setImportError('Invalid dossier file format. Please choose an exported JSON save.');
        return;
      }
      setImportError(null);
      playStampSound();
      onImportCampaign(parsed);
    } catch {
      setImportError('Could not read the selected save file.');
    }
  };

  const handleLaunchCampaign = () => {
    playPromotionCue();
    if (originMode === 'solo_outsider') {
      const soloPayload: SoloCharacterOption =
        soloSubMode === 'custom'
          ? {
              mode: 'custom',
              customName: customName.trim() || customPreview.suggestedName,
              customAlias: customAlias.trim() || customPreview.suggestedAlias,
              background: customBackground,
              nationality: customNationality,
              criminalReason: customReason,
            }
          : {
              mode: 'roster_pick',
              sourceCharacterId: resolvedPickedChar?.id,
              startingOrbitFactionId:
                resolvedPickedChar?.factionId ?? activeFaction.id,
            };
      onStartNewCampaign(
        selectedEra,
        resolvedPickedChar?.factionId ?? activeFaction.id,
        'solo_outsider',
        soloPayload,
      );
      return;
    }
    onStartNewCampaign(selectedEra, activeFaction.id, originMode);
  };

  return (
    <div className="paper-grain min-h-screen text-[#1C1917]">
      {/* Top Archival Masthead */}
      <header className="border-b border-[#1C1917]/15 bg-[#FAF5E8]/90 px-4 py-3 backdrop-blur-sm lg:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <span className="font-display text-lg font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0">
            Omertà &amp; Ledger
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
            {activeCampaign && (
              <button
                type="button"
                onClick={() => {
                  playStampSound();
                  onResumeActive();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#8B1E1E] px-4 py-2 text-xs font-semibold text-[#FAF5E8] transition-colors hover:bg-[#701616] whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Resume Campaign</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 pb-16 lg:px-8 lg:py-10">
        {/* Intro Hero Strip */}
        <section className="border-b border-[#1C1917]/15 pb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8B1E1E]">
            Historical Underworld Grand Strategy
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-[#1C1917] sm:text-4xl lg:text-5xl">
            Dynasties of Shadow, Blood &amp; Contraband
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#57534E] sm:text-base">
            Start alone on the pavement with zero syndicate ties or command a Mafia family, Camorra
            clan, Cartel, or Yakuza house across three historical eras. Earn an Associate seat,
            win Factional Council induction, and ascend the hierarchy.
          </p>
        </section>

        {/* Era Selector Tabs */}
        <section className="mt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1C1917]">
              01. Select Historical Era
            </h2>
            <div
              role="tablist"
              aria-label="Historical Eras"
              className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#1C1917]/15 bg-[#E6DAC0]/75 p-1"
            >
              {ERA_BOOKMARKS.map((era) => {
                const active = era.id === selectedEra;
                return (
                  <button
                    key={era.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectEra(era.id)}
                    className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {era.yearLabel} · {era.id}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4 sm:p-5">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-baseline lg:justify-between">
              <h3 className="font-display text-xl font-semibold text-[#1C1917]">
                {eraMeta.title}
              </h3>
              <span className="font-ledger text-xs text-[#9A6E27]">
                Key Goods: {eraMeta.featuredCommodities.join(' · ')}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              {eraMeta.historicalContext}
            </p>
          </div>
        </section>

        {/* Playable Syndicate Grid + Selected Faction / Solo Origin Dossier */}
        <section className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                  02. {isCustomUnaffiliated ? 'Syndicate Landscape in This Era' : 'Choose Your Syndicate'}
                </h2>
                {isCustomUnaffiliated && (
                  <span className="font-ledger text-xs font-semibold text-[#8B1E1E]">
                    Custom Character Starts Unaffiliated (No Syndicate Chosen)
                  </span>
                )}
              </div>
              <div
                className={`mt-3 grid gap-3 sm:grid-cols-2 ${
                  isCustomUnaffiliated ? 'opacity-70' : ''
                }`}
              >
                {template.factions.map((fac) => {
                  const isSelected = !isCustomUnaffiliated && fac.id === activeFaction.id;
                  const boss = template.characters.find(
                    (c) => c.factionId === fac.id && c.role === 'Boss',
                  );
                  const turfCount = template.territories.filter(
                    (t) => t.controllerFactionId === fac.id,
                  ).length;
                  const grp = getGroupingNames(fac.archetype);

                  return (
                    <button
                      key={fac.id}
                      type="button"
                      onClick={() => {
                        playTypewriterTick();
                        setSelectedFactionId(fac.id);
                        const firstInFac = template.characters.find(
                          (c) => c.factionId === fac.id && c.alive,
                        );
                        if (firstInFac) setPickedCharId(firstInFac.id);
                      }}
                      className={`flex min-h-[108px] items-start gap-3.5 rounded-xl border p-4 text-left transition-all ${
                        isSelected
                          ? 'border-[#8B1E1E] bg-[#FAF5E8] ring-2 ring-[#8B1E1E]/25'
                          : 'border-[#1C1917]/15 bg-[#FAF5E8]/75 hover:bg-[#FAF5E8]'
                      }`}
                    >
                      <CrestArtwork
                        src={fac.crestImage}
                        alt={`${fac.name} emblem`}
                        archetype={fac.archetype}
                        className="h-16 w-16 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-[#9A6E27]">
                          {grp.traditionName} · {fac.difficulty}
                        </div>
                        <div className="mt-0.5 font-display text-base font-bold text-[#1C1917] leading-snug">
                          {fac.shortName}
                        </div>
                        <div className="mt-0.5 text-xs text-[#57534E]">
                          {boss?.name ?? 'Council'} · {turfCount} Districts
                        </div>
                        <div className="mt-0.5 font-ledger text-[10px] text-[#57534E]">
                          {grp.crewTerm} · {grp.councilName}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Solo Character Creation / Historical Character Picker when Solo Outsider selected */}
            {originMode === 'solo_outsider' && (
              <div className="rounded-xl border border-[#8B1E1E]/30 bg-[#FAF5E8] p-4 sm:p-5 space-y-4">
                <div className="flex flex-col gap-3 border-b border-[#1C1917]/12 pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-ledger text-xs font-semibold text-[#8B1E1E]">
                      03. SOLO START · ZERO RANK · ZERO CREW
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#1C1917]">
                      Choose or Create Your Protagonist
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#1C1917]/15 bg-[#E6DAC0]/75 p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playTypewriterTick();
                        setSoloSubMode('custom');
                      }}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        soloSubMode === 'custom'
                          ? 'bg-[#8B1E1E] text-[#FAF5E8]'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Custom Unaffiliated</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTypewriterTick();
                        setSoloSubMode('roster_pick');
                      }}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        soloSubMode === 'roster_pick'
                          ? 'bg-[#1C1917] text-[#FAF5E8]'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>Era Character</span>
                    </button>
                  </div>
                </div>

                {soloSubMode === 'custom' ? (
                  <div className="space-y-4">
                    <div className="rounded-lg border border-[#9A6E27]/35 bg-[#F2EAD7]/70 px-3.5 py-2.5 text-xs text-[#1C1917]">
                      <span className="font-semibold text-[#8B1E1E]">Unaffiliated Start:</span>{' '}
                      Your custom protagonist starts completely outside every syndicate with{' '}
                      <span className="font-semibold">0 crew members</span>,{' '}
                      <span className="font-semibold">0 turf</span>, and{' '}
                      <span className="font-semibold">no protection</span>. You can only become an
                      Associate of a crew later through gameplay, favors, and officer opinions.
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="custom-char-name"
                          className="block text-xs font-semibold text-[#1C1917]"
                        >
                          Full Name
                        </label>
                        <input
                          id="custom-char-name"
                          type="text"
                          value={customName}
                          onChange={(e) => setCustomName(e.target.value)}
                          placeholder={customPreview.suggestedName}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-sm text-[#1C1917]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="custom-char-alias"
                          className="block text-xs font-semibold text-[#1C1917]"
                        >
                          Street Alias
                        </label>
                        <input
                          id="custom-char-alias"
                          type="text"
                          value={customAlias}
                          onChange={(e) => setCustomAlias(e.target.value)}
                          placeholder={customPreview.suggestedAlias}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-3 text-sm text-[#1C1917]"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="custom-bg-select"
                          className="block text-xs font-semibold text-[#1C1917]"
                        >
                          Background
                        </label>
                        <select
                          id="custom-bg-select"
                          value={customBackground}
                          onChange={(e) => {
                            playTypewriterTick();
                            setCustomBackground(e.target.value as CustomBackgroundId);
                          }}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-2.5 text-xs font-medium text-[#1C1917]"
                        >
                          {CUSTOM_BACKGROUNDS.map((bg) => (
                            <option key={bg.id} value={bg.id}>
                              {bg.label}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[11px] text-[#57534E]">
                          {customPreview.backgroundDef.shortDesc}
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="custom-nat-select"
                          className="block text-xs font-semibold text-[#1C1917]"
                        >
                          Nationality &amp; Heritage
                        </label>
                        <select
                          id="custom-nat-select"
                          value={customNationality}
                          onChange={(e) => {
                            playTypewriterTick();
                            setCustomNationality(e.target.value as CustomNationalityId);
                          }}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-2.5 text-xs font-medium text-[#1C1917]"
                        >
                          {CUSTOM_NATIONALITIES.map((nat) => (
                            <option key={nat.id} value={nat.id}>
                              {nat.label}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[11px] text-[#57534E]">
                          {customPreview.nationalityDef.shortDesc}
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="custom-reason-select"
                          className="block text-xs font-semibold text-[#1C1917]"
                        >
                          Reason in Criminal Life
                        </label>
                        <select
                          id="custom-reason-select"
                          value={customReason}
                          onChange={(e) => {
                            playTypewriterTick();
                            setCustomReason(e.target.value as CustomCriminalReasonId);
                          }}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-[#1C1917]/20 bg-[#F2EAD7] px-2.5 text-xs font-medium text-[#1C1917]"
                        >
                          {CUSTOM_CRIMINAL_REASONS.map((rs) => (
                            <option key={rs.id} value={rs.id}>
                              {rs.label}
                            </option>
                          ))}
                        </select>
                        <p className="mt-1 text-[11px] text-[#57534E]">
                          {customPreview.reasonDef.shortDesc}
                        </p>
                      </div>
                    </div>

                    {/* Derived Custom Character Dossier Preview */}
                    <div className="rounded-xl border border-[#1C1917]/15 bg-[#F2EAD7]/65 p-3.5 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1C1917]/10 pb-2">
                        <span className="font-display text-sm font-bold text-[#1C1917]">
                          {customName.trim() || customPreview.suggestedName} (“
                          {customAlias.trim() || customPreview.suggestedAlias}”)
                        </span>
                        <span className="font-ledger text-[11px] font-semibold text-[#8B1E1E]">
                          Unaffiliated · Rank 0 · 0 Crew
                        </span>
                      </div>

                      <dl className="grid grid-cols-5 gap-2 text-center font-ledger">
                        <div>
                          <dt className="text-[10px] text-[#57534E]">Cunning</dt>
                          <dd className="font-bold text-[#1C1917]">{customPreview.stats.cunning}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] text-[#57534E]">Ruthless</dt>
                          <dd className="font-bold text-[#1C1917]">{customPreview.stats.ruthlessness}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] text-[#57534E]">Diplomacy</dt>
                          <dd className="font-bold text-[#1C1917]">{customPreview.stats.diplomacy}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] text-[#57534E]">Logistics</dt>
                          <dd className="font-bold text-[#1C1917]">{customPreview.stats.logistics}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] text-[#57534E]">Paranoia</dt>
                          <dd className="font-bold text-[#1C1917]">{customPreview.stats.paranoia}</dd>
                        </div>
                      </dl>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div>
                          <span className="font-semibold text-[#1C1917]">Traits:</span>{' '}
                          <span className="text-[#9A6E27] font-semibold">
                            {customPreview.traits.join(' · ')}
                          </span>
                        </div>
                        <div className="font-ledger text-[#235E4A]">
                          ${customPreview.startingCleanCash.toLocaleString()} Clean · $
                          {customPreview.startingDirtyCash.toLocaleString()} Dirty · Heat{' '}
                          {customPreview.startingHeat}%
                        </div>
                      </div>

                      <div className="grid gap-2 border-t border-[#1C1917]/10 pt-2 sm:grid-cols-2 text-[11px]">
                        <div>
                          <div className="font-semibold text-[#1C1917]">
                            Initial Syndicate Opinions
                          </div>
                          <ul className="mt-1 space-y-0.5 font-ledger">
                            {customPreview.previewFactionImpacts.map((imp) => (
                              <li key={imp.factionId} className="flex justify-between gap-2">
                                <span className="text-[#57534E] truncate">{imp.factionName}</span>
                                <span
                                  className={
                                    imp.relationDelta + imp.officerOpinionDelta >= 0
                                      ? 'text-[#235E4A]'
                                      : 'text-[#8B1E1E]'
                                  }
                                >
                                  Rel {imp.relationDelta >= 0 ? `+${imp.relationDelta}` : imp.relationDelta} · Officers{' '}
                                  {imp.officerOpinionDelta >= 0
                                    ? `+${imp.officerOpinionDelta}`
                                    : imp.officerOpinionDelta}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="font-semibold text-[#1C1917]">
                            Local Street &amp; NPC Opinions
                          </div>
                          <ul className="mt-1 space-y-0.5 font-ledger">
                            {customPreview.previewNpcImpacts.slice(0, 4).map((npc) => (
                              <li key={npc.npcId} className="flex justify-between gap-2">
                                <span className="text-[#57534E] truncate">{npc.npcName}</span>
                                <span
                                  className={
                                    npc.opinionDelta >= 0 ? 'text-[#235E4A]' : 'text-[#8B1E1E]'
                                  }
                                >
                                  {npc.opinionDelta >= 0 ? `+${npc.opinionDelta}` : npc.opinionDelta}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-[#57534E]">
                      Pick any historical character from the {eraMeta.yearLabel} era to strip down
                      to Rank 0 and climb alone from the bottom without starting crew or turf.
                    </p>
                    <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                      {eraPlayableCharacters.map((ch) => {
                        const fac = template.factions.find((f) => f.id === ch.factionId);
                        const selected = resolvedPickedChar?.id === ch.id;
                        const roleTitle = fac
                          ? getHistoricalRoleLabel(fac.archetype, ch.role)
                          : ch.role;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                              playTypewriterTick();
                              setPickedCharId(ch.id);
                              if (fac) setSelectedFactionId(fac.id);
                            }}
                            className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left text-xs transition-colors ${
                              selected
                                ? 'border-[#8B1E1E] bg-[#E6DAC0]/80'
                                : 'border-[#1C1917]/15 bg-[#F2EAD7]/55 hover:bg-[#E6DAC0]/45'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-display text-sm font-bold text-[#1C1917] truncate">
                                {ch.name} (“{ch.alias}”)
                              </div>
                              <div className="text-[11px] text-[#57534E] truncate">
                                Era Ties: {fac?.shortName} · Formerly {roleTitle} ·{' '}
                                {ch.traits.slice(0, 2).join(', ')}
                              </div>
                            </div>
                            <span className="font-ledger text-[11px] font-semibold text-[#8B1E1E] shrink-0">
                              Starts Rank 0
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Dossier Inspection & Launch Card */}
          <div className="rounded-xl border border-[#1C1917]/20 bg-[#FAF5E8] p-5 lg:col-span-5">
            {isCustomUnaffiliated ? (
              <div className="border-b border-[#1C1917]/12 pb-4">
                <div className="flex items-center gap-2 font-ledger text-xs text-[#8B1E1E]">
                  <Shield className="h-4 w-4 shrink-0" />
                  <span>UNAFFILIATED DOSSIER · {eraMeta.yearLabel}</span>
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-[#1C1917]">
                  {customName.trim() || customPreview.suggestedName}
                </h3>
                <p className="mt-0.5 text-xs italic text-[#57534E]">
                  “{customAlias.trim() || customPreview.suggestedAlias}” · Ambition:{' '}
                  {customPreview.ambition}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
                  {customPreview.bio}
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-4 border-b border-[#1C1917]/12 pb-4">
                  <CrestArtwork
                    src={activeFaction.crestImage}
                    alt={`${activeFaction.name} seal`}
                    archetype={activeFaction.archetype}
                    className="h-20 w-20 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-ledger text-xs text-[#8B1E1E]">
                      {activeGrouping.traditionName.toUpperCase()} · {activeFaction.motto}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold text-[#1C1917]">
                      {activeFaction.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#57534E]">
                      Led by {activeBoss?.name ?? 'Syndicate Council'} ({activeBoss?.alias})
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[#57534E]">
                  {activeFaction.historicalNote}
                </p>

                <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-[#1C1917]/12 py-3">
                  <div>
                    <dt className="text-xs text-[#57534E]">Clean Reserve</dt>
                    <dd className="font-ledger text-sm font-semibold text-[#1C1917]">
                      {originMode === 'solo_outsider'
                        ? '$1,200'
                        : `$${activeFaction.treasuryClean.toLocaleString()}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#57534E]">Crew Unit</dt>
                    <dd className="font-ledger text-sm font-semibold text-[#1C1917]">
                      {activeGrouping.crewTerm}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#57534E]">Starting Turf</dt>
                    <dd className="font-ledger text-sm font-semibold text-[#1C1917]">
                      {originMode === 'solo_outsider'
                        ? '0 Hubs'
                        : `${startingTerritories.length} Hubs`}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 text-xs text-[#57534E]">
                  <span className="font-semibold text-[#1C1917]">
                    {activeGrouping.councilName} ({activeGrouping.councilQuorumPct}% Quorum):
                  </span>{' '}
                  {activeGrouping.signatureRuleSummary}
                </div>
              </>
            )}

            <div className="mt-4 border-t border-[#1C1917]/12 pt-4">
              <div className="text-xs font-semibold text-[#1C1917]">
                Starting Standing &amp; Dynasty Origin
              </div>
              <div className="mt-2 grid grid-cols-1 gap-1.5 rounded-xl border border-[#1C1917]/15 bg-[#E6DAC0]/75 p-1 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    playTypewriterTick();
                    setOriginMode('solo_outsider');
                  }}
                  className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                    originMode === 'solo_outsider'
                      ? 'bg-[#8B1E1E] text-[#FAF5E8] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Solo Outsider (Rank 0)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTypewriterTick();
                    setOriginMode('street_rise');
                  }}
                  className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                    originMode === 'street_rise'
                      ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Corner Crew
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTypewriterTick();
                    setOriginMode('established');
                  }}
                  className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                    originMode === 'established'
                      ? 'bg-[#1C1917] text-[#FAF5E8] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Established Family
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-[#57534E]">
                {originMode === 'solo_outsider'
                  ? 'Start completely alone with 0 crew and 0 turf. Earn an Associate crew offer through Made contacts, then petition the Factional Council to be Made and run a family.'
                  : originMode === 'street_rise'
                    ? 'Begin unmade with one corner block and a single loyal partner—earn your button and build an empire.'
                    : 'Command the syndicate at full historical strength with established officers, fronts, and full territories.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLaunchCampaign}
              className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#8B1E1E] px-5 py-3 text-sm font-semibold text-[#FAF5E8] shadow-sm transition-colors hover:bg-[#701616]"
            >
              <BookOpen className="h-4 w-4" />
              <span>
                {isCustomUnaffiliated
                  ? 'Enter Underworld Unaffiliated'
                  : 'Open Dossier & Begin'}
              </span>
            </button>
          </div>
        </section>

        {/* Local Save Slots & Import */}
        <section className="mt-10 border-t border-[#1C1917]/15 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                Saved Local Campaigns
              </h2>
              <p className="text-xs text-[#57534E]">
                Stored offline on this device · Automatic monthly snapshots
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#1C1917]/20 bg-[#FAF5E8] px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#E6DAC0]"
              >
                <Upload className="h-4 w-4 text-[#9A6E27]" />
                <span>Import JSON Save</span>
              </button>
            </div>
          </div>

          {importError && (
            <p className="mt-3 text-xs font-medium text-[#8B1E1E]">{importError}</p>
          )}

          {saveSlots.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-[#1C1917]/20 bg-[#FAF5E8]/60 p-6 text-center text-sm text-[#57534E]">
              No saved ledgers on this device yet. Select an era and syndicate above to start your
              first criminal dynasty.
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {saveSlots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#1C1917]/15 bg-[#FAF5E8] p-4"
                >
                  <button
                    type="button"
                    onClick={() => {
                      playStampSound();
                      onLoadSlot(slot.id);
                    }}
                    className="min-h-[44px] flex-1 text-left"
                  >
                    <div className="font-ledger text-xs text-[#9A6E27]">
                      {slot.eraId} · {slot.dateLabel}
                    </div>
                    <div className="mt-0.5 font-display text-sm font-bold text-[#1C1917]">
                      {slot.factionName}
                    </div>
                    <div className="mt-1 text-xs text-[#57534E]">
                      {slot.bossName} · ${slot.cleanCash.toLocaleString()} Clean ·{' '}
                      {slot.territoriesOwned} Turf
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Load ${slot.factionName}`}
                      onClick={() => {
                        playStampSound();
                        onLoadSlot(slot.id);
                      }}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#235E4A] hover:bg-[#E6DAC0]"
                    >
                      <FolderOpen className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${slot.factionName}`}
                      onClick={() => onDeleteSlot(slot.id)}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#8B1E1E] hover:bg-[#E6DAC0]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
