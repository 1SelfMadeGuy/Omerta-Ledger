import React from 'react';
import type {
  AiCropFocus,
  AiFilmTone,
  AiSceneVisualDirective,
  CharacterEntity,
  EventSceneKey,
} from '../types/game';
import {CharacterMugshot} from './CharacterMugshot';

const SCENE_IMAGES: Record<EventSceneKey, string> = {
  raid: '/src/assets/images/event_raid_noir_1796052367851.jpg',
  parley: '/src/assets/images/event_parley_noir_1796052368675.jpg',
  ambush: '/src/assets/images/event_ambush_noir_1796052368964.jpg',
  courtroom: '/src/assets/images/event_courtroom_noir_1796057720523.jpg',
  prison: '/src/assets/images/event_prison_cellblock_1796057721146.jpg',
  breakout: '/src/assets/images/event_breakout_noir_1796057721269.jpg',
};

const SCENE_CAPTIONS: Record<EventSceneKey, string> = {
  raid: 'PRECINCT SURVEILLANCE · FIELD EXHIBIT A',
  parley: 'SYNDICATE BACKROOM ARCHIVE · EXHIBIT B',
  ambush: 'NIGHT PATROL CRIME SCENE · EXHIBIT C',
  courtroom: 'FEDERAL COURTROOM DOCKET · EXHIBIT D',
  prison: 'PENITENTIARY CELLBLOCK ARCHIVE · EXHIBIT E',
  breakout: 'CORRECTIONS APB & EXTRACTION · EXHIBIT F',
};

const TONE_CLASSES: Record<AiFilmTone, string> = {
  noir_sepia: 'sepia-[0.22] contrast-[1.08] brightness-[0.98]',
  sodium_night: 'sepia-[0.18] saturate-[1.15] contrast-[1.12] brightness-[0.94]',
  cold_fluorescent: 'saturate-[0.72] contrast-[1.12] brightness-[0.97]',
  high_contrast_bw: 'grayscale contrast-[1.22] brightness-[0.96]',
  crimson_tint: 'sepia-[0.28] contrast-[1.14] brightness-[0.93]',
};

const CROP_CLASSES: Record<AiCropFocus, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right',
};

interface EventArtworkProps {
  sceneKey: EventSceneKey;
  title: string;
  captionOverride?: string;
  visualDirective?: AiSceneVisualDirective;
  featuredCharacter?: CharacterEntity;
  secondaryCharacter?: CharacterEntity;
  className?: string;
}

export const EventArtwork: React.FC<EventArtworkProps> = ({
  sceneKey,
  title,
  captionOverride,
  visualDirective,
  featuredCharacter,
  secondaryCharacter,
  className = '',
}) => {
  const src = SCENE_IMAGES[sceneKey] ?? SCENE_IMAGES.parley;
  const toneCls = visualDirective
    ? TONE_CLASSES[visualDirective.filmTone]
    : 'sepia-[0.14] contrast-[1.06]';
  const cropCls = visualDirective ? CROP_CLASSES[visualDirective.cropFocus] : 'object-center';
  const zoomCls = !visualDirective
    ? ''
    : visualDirective.zoomScale >= 1.09
      ? 'scale-110'
      : visualDirective.zoomScale >= 1.04
        ? 'scale-105'
        : 'scale-100';

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-[#1C1917]/30 bg-[#1C1917] shadow-md ${className}`}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden">
        <img
          src={src}
          alt={title}
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover transition-transform duration-500 ${toneCls} ${cropCls} ${zoomCls}`}
        />
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C1917]/88 via-transparent ${
            visualDirective?.filmTone === 'crimson_tint'
              ? 'to-[#8B1E1E]/25'
              : 'to-[#1C1917]/22'
          }`}
        />

        {visualDirective?.exhibitStamp && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 border border-[#FAF5E8]/45 bg-[#1C1917]/85 px-2 py-0.5 font-ledger text-[9px] font-bold tracking-wider text-[#E6DAC0]">
            {visualDirective.exhibitStamp}
          </div>
        )}

        {visualDirective?.evidenceTag && (
          <div className="pointer-events-none absolute top-2.5 right-2.5 border border-[#9A6E27]/60 bg-[#1C1917]/85 px-2 py-0.5 font-ledger text-[9px] tracking-wider text-[#FAF5E8]">
            {visualDirective.evidenceTag}
          </div>
        )}

        {(featuredCharacter || secondaryCharacter) && (
          <div className="absolute bottom-2.5 right-2.5 flex items-end gap-2 rounded-lg border border-[#FAF5E8]/35 bg-[#1C1917]/85 p-1.5 backdrop-blur-[2px]">
            {featuredCharacter && (
              <div className="flex items-end gap-2">
                <CharacterMugshot
                  character={featuredCharacter}
                  size="sm"
                  showPlacard
                  className="border-[#FAF5E8]/40"
                />
                <div className="hidden pr-1 text-left sm:block">
                  <div className="font-ledger text-[9px] uppercase tracking-wider text-[#E6DAC0]">
                    {featuredCharacter.role}
                  </div>
                  <div className="font-display text-xs font-bold text-[#FAF5E8]">
                    {featuredCharacter.name}
                  </div>
                </div>
              </div>
            )}
            {secondaryCharacter && (
              <div className="flex items-end gap-2 border-l border-[#FAF5E8]/25 pl-2">
                <CharacterMugshot
                  character={secondaryCharacter}
                  size="sm"
                  showPlacard
                  className="border-[#8B1E1E]/60"
                />
                <div className="hidden pr-1 text-left sm:block">
                  <div className="font-ledger text-[9px] uppercase tracking-wider text-[#E6DAC0]">
                    VS · {secondaryCharacter.role}
                  </div>
                  <div className="font-display text-xs font-bold text-[#FAF5E8]">
                    {secondaryCharacter.name}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="pointer-events-none absolute bottom-2 left-3 right-24">
          <div className="font-ledger text-[10px] tracking-wider text-[#E6DAC0]/95 truncate">
            {visualDirective?.captionLine ?? captionOverride ?? SCENE_CAPTIONS[sceneKey]}
          </div>
        </div>
      </div>
    </div>
  );
};
