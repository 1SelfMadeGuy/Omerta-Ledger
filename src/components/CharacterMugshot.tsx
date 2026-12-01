import React from 'react';
import type {CharacterEntity} from '../types/game';

const MUGSHOT_BOSS = '/src/assets/images/mugshot_boss_noir_1796052366075.jpg';
const MUGSHOT_ENFORCER = '/src/assets/images/mugshot_enforcer_noir_1796052365987.jpg';
const MUGSHOT_FIXER = '/src/assets/images/mugshot_fixer_noir_1796052367423.jpg';

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function getCharacterMugshotSrc(character: Pick<CharacterEntity, 'id' | 'name' | 'role'>): string {
  const h = hashStr(`${character.id}_${character.name}`);
  if (character.role === 'Boss' || character.role === 'Underboss') {
    if (character.id.includes('boss') && h % 5 === 0) return MUGSHOT_FIXER;
    return MUGSHOT_BOSS;
  }
  if (character.role === 'Consigliere' || character.role === 'Corrupt Official') {
    return MUGSHOT_FIXER;
  }
  if (character.role === 'Capo') {
    return h % 2 === 0 ? MUGSHOT_BOSS : MUGSHOT_FIXER;
  }
  if (character.role === 'Enforcer' || character.role === 'Soldier') {
    return MUGSHOT_ENFORCER;
  }
  // Associate fallback alternates between fixer and enforcer
  return h % 2 === 0 ? MUGSHOT_ENFORCER : MUGSHOT_FIXER;
}

interface CharacterMugshotProps {
  character: CharacterEntity;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showPlacard?: boolean;
  className?: string;
}

export const CharacterMugshot: React.FC<CharacterMugshotProps> = ({
  character,
  size = 'md',
  showPlacard = false,
  className = '',
}) => {
  const src = getCharacterMugshotSrc(character);
  const h = hashStr(`${character.id}_${character.name}`);
  const bookingNo = `${24 + (h % 65)}-${108 + (h % 890)}`;

  // Subtle vintage plate tone variations so roster portraits carry distinct photographic mood
  const toneFilter =
    h % 3 === 0
      ? 'sepia-[0.28] contrast-[1.08]'
      : h % 3 === 1
        ? 'grayscale contrast-[1.12] brightness-[0.96]'
        : 'sepia-[0.16] contrast-[1.05] brightness-[0.98]';

  const sizeClass =
    size === 'xs'
      ? 'h-10 w-10'
      : size === 'sm'
        ? 'h-12 w-12'
        : size === 'lg'
          ? 'h-24 w-24'
          : 'h-16 w-16';

  const isDead = !character.alive;
  const isImprisoned = character.alive && (character.imprisonedDays ?? 0) > 0;
  const isIndicted = character.alive && !isImprisoned && !!character.indictedCaseId;
  const isWounded = character.alive && (character.injuredDays ?? 0) > 0;

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg border border-[#1C1917]/35 bg-[#1C1917] shadow-sm select-none ${sizeClass} ${className}`}
      title={`${character.name} (${character.role}) · Booking #${bookingNo}${
        isImprisoned ? ` · Imprisoned (${character.imprisonedDays}d)` : ''
      }`}
    >
      <img
        src={src}
        alt={`${character.name} police mugshot`}
        referrerPolicy="no-referrer"
        className={`h-full w-full object-cover object-top ${toneFilter} ${
          isDead ? 'opacity-65 grayscale' : isImprisoned ? 'grayscale contrast-[1.15]' : ''
        }`}
      />

      {/* Archival vignette */}
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_12px_rgba(0,0,0,0.45)]" />

      {/* Status stamps */}
      {isDead && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
          <span className="-rotate-12 border border-[#FAF5E8]/80 bg-[#8B1E1E]/90 px-1 py-0.5 font-ledger text-[9px] font-bold tracking-wider text-[#FAF5E8]">
            DECEASED
          </span>
        </div>
      )}
      {isImprisoned && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
          <span className="-rotate-12 border border-[#FAF5E8]/80 bg-[#1C1917]/92 px-1 py-0.5 font-ledger text-[8px] font-bold tracking-wider text-[#FAF5E8]">
            IN PRISON
          </span>
        </div>
      )}
      {isIndicted && (
        <div className="pointer-events-none absolute top-1 left-1">
          <span className="border border-[#FAF5E8]/70 bg-[#9A6E27]/95 px-1 py-0.2 font-ledger text-[8px] font-bold text-[#FAF5E8]">
            INDICTED
          </span>
        </div>
      )}
      {isWounded && !isImprisoned && (
        <div className="pointer-events-none absolute top-1 right-1">
          <span className="border border-[#FAF5E8]/70 bg-[#8B1E1E]/90 px-1 py-0.2 font-ledger text-[8px] font-bold text-[#FAF5E8]">
            WOUNDED
          </span>
        </div>
      )}

      {/* Precinct booking placard */}
      {showPlacard && (
        <div className="pointer-events-none absolute bottom-0 inset-x-0 bg-[#1C1917]/88 px-1.5 py-0.5 text-center font-ledger text-[8px] tracking-wider text-[#FAF5E8]">
          #{bookingNo}
        </div>
      )}
    </div>
  );
};
