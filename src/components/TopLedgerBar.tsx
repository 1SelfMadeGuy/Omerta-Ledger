import React from 'react';
import {Archive, Volume2, VolumeX} from 'lucide-react';
import {getCareerRankLabel} from '../data/historicalHierarchies';
import {getEffectiveArchetype, getPlayerCareer} from '../engine/progression';
import {getPlayerFaction} from '../engine/simulation';
import type {CampaignState} from '../types/game';
import {formatCampaignDate} from '../utils/storage';

interface TopLedgerBarProps {
  state: CampaignState;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSaveDrawer: () => void;
}

export const TopLedgerBar: React.FC<TopLedgerBarProps> = ({
  state,
  muted,
  onToggleMute,
  onOpenSaveDrawer,
}) => {
  const faction = getPlayerFaction(state);
  const career = getPlayerCareer(state);
  const archetype = getEffectiveArchetype(state);
  const rankTitle = getCareerRankLabel(archetype, career.rankTier);
  const affFaction = career.affiliatedFactionId
    ? state.factions.find((f) => f.id === career.affiliatedFactionId)
    : null;
  const affiliationText = career.crewName
    ? career.crewName
    : career.rankTier === 0
      ? 'Unaffiliated'
      : affFaction?.shortName ?? faction.shortName;
  const dateText = formatCampaignDate(state.year, state.month, state.day ?? 1);

  return (
    <header className="sticky top-0 z-30 h-[52px] border-b border-[#1C1917]/18 bg-[#FAF5E8]/95 px-3 backdrop-blur-sm lg:px-6">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2">
        {/* Left: Faction/Affiliation + Rank + Date */}
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="font-display text-sm font-bold text-[#1C1917] truncate max-w-[110px] sm:max-w-[180px]">
            {career.rankTier >= 6 ? faction.shortName : affiliationText}
          </span>
          <span className="hidden sm:inline font-ledger text-[11px] font-semibold text-[#8B1E1E] whitespace-nowrap shrink-0">
            {rankTitle}
          </span>
          <span className="font-ledger text-xs font-semibold text-[#9A6E27] whitespace-nowrap shrink-0">
            {dateText}
          </span>
        </div>

        {/* Center: Compact Tabular Key Metrics */}
        <div className="flex items-center gap-2.5 sm:gap-5 font-ledger text-xs">
          <div className="whitespace-nowrap">
            <span className="hidden sm:inline text-[#57534E] mr-1">Clean</span>
            <span className="font-semibold text-[#235E4A]">
              ${(faction.treasuryClean / 1000).toFixed(1)}k
            </span>
          </div>
          <div className="whitespace-nowrap">
            <span className="hidden sm:inline text-[#57534E] mr-1">Dirty</span>
            <span className="font-semibold text-[#1C1917]">
              ${(faction.treasuryDirty / 1000).toFixed(1)}k
            </span>
          </div>
          <div className="whitespace-nowrap">
            <span className="text-[#57534E] mr-1">Heat</span>
            <span
              className={`font-semibold ${
                state.globalHeat >= 65 ? 'text-[#8B1E1E]' : 'text-[#1C1917]'
              }`}
            >
              {state.globalHeat}%
            </span>
          </div>
          <div className="whitespace-nowrap">
            <span className="sm:hidden text-[#57534E] mr-1">Notor.</span>
            <span className="hidden sm:inline text-[#57534E] mr-1">Notoriety</span>
            <span
              className={`font-semibold ${
                (state.notoriety ?? 20) >= 50 ? 'text-[#8B1E1E]' : 'text-[#9A6E27]'
              }`}
            >
              {state.notoriety ?? 20}%
            </span>
          </div>
          <div className="hidden md:block whitespace-nowrap">
            <span className="text-[#57534E] mr-1">Boss Ops</span>
            <span className="font-semibold text-[#1C1917]">
              {state.bossActionsRemaining ?? 2}/{state.maxBossActionsPerDay ?? 2}
            </span>
          </div>
          <div className="hidden lg:block whitespace-nowrap">
            <span className="text-[#57534E] mr-1">Stability</span>
            <span className="font-semibold text-[#1C1917]">
              {state.economicStability}%
            </span>
          </div>
        </div>

        {/* Right: Audio & Dossier Save Drawer */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#E6DAC0] hover:text-[#1C1917]"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenSaveDrawer}
            aria-label="Campaign ledger and saves"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#1C1917] transition-colors hover:bg-[#E6DAC0]"
          >
            <Archive className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
