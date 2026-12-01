import React, {useState} from 'react';
import {Shield} from 'lucide-react';
import type {SyndicateArchetype} from '../types/game';

interface CrestArtworkProps {
  src: string;
  alt: string;
  archetype: SyndicateArchetype;
  className?: string;
}

export const CrestArtwork: React.FC<CrestArtworkProps> = ({
  src,
  alt,
  archetype,
  className = 'h-16 w-16',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        aria-label={alt}
        className={`flex flex-col items-center justify-center rounded-lg border border-[#1C1917]/20 bg-[#E6DAC0] text-[#1C1917] ${className}`}
      >
        <Shield className="h-6 w-6 text-[#8B1E1E]" />
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
          {archetype}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`rounded-lg border border-[#1C1917]/20 object-cover ${className}`}
    />
  );
};
