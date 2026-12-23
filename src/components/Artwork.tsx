import { useState, useEffect } from 'react';
import { Disc3 } from 'lucide-react';
import { buildCoverUrl } from '../lib/navidromeApi';

import FALLBACK_ART from '../assets/images/cover_placeholder_ambient_1797982723875.jpg';

interface ArtworkProps {
  coverArtId?: string;
  streamTicket?: string;
  alt: string;
  size?: number;
  className?: string;
  rounded?: 'sm' | 'md' | 'lg' | 'full';
}

export function Artwork({
  coverArtId,
  streamTicket,
  alt,
  size = 400,
  className = '',
  rounded = 'md',
}: ArtworkProps) {
  const url = buildCoverUrl(coverArtId, streamTicket, size);
  const [failed, setFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  const roundedClass =
    rounded === 'full'
      ? 'rounded-full'
      : rounded === 'lg'
        ? 'rounded-xl'
        : rounded === 'sm'
          ? 'rounded-md'
          : 'rounded-lg';

  const resolvedSrc = url && !failed ? url : !fallbackFailed ? FALLBACK_ART : null;

  return (
    <div
      className={`relative overflow-hidden bg-[#EFEFF4] dark:bg-[#2C2C2E] shrink-0 select-none ${roundedClass} ${className}`}
    >
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            if (url && !failed) setFailed(true);
            else setFallbackFailed(true);
          }}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F2F2F7] to-[#E5E5EA] dark:from-[#2C2C2E] dark:to-[#1C1C1E] text-[#8E8E93]">
          <Disc3 className="w-1/3 h-1/3" />
        </div>
      )}
    </div>
  );
}
