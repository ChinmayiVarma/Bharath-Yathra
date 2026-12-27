import { useState } from 'react';
import type { Destination } from '../types';

interface DestinationMediaProps {
  destination: Destination;
  className?: string;
  aspectClass?: string;
}

function ArchivalMotifPlate({ destination }: { destination: Destination }) {
  const motif = destination.svgMotif ?? 'forest';

  return (
    <div className="relative flex h-full w-full flex-col justify-between bg-[#ECE7DD] p-6 text-[#1C1917]">
      <svg
        viewBox="0 0 400 260"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full opacity-45"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern
            id={`grid-${destination.id}`}
            width="32"
            height="32"
            patternUnits="userSpaceOnUse"
          >
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#CFC7B8" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="400" height="260" fill={`url(#grid-${destination.id})`} />
        {motif === 'river' && (
          <g fill="none" stroke="#1E3A5F" strokeWidth="1.2">
            <path d="M -20 90 C 90 40, 180 140, 290 95 C 340 75, 380 110, 420 90" />
            <path d="M -20 115 C 90 65, 170 165, 290 120 C 340 100, 380 135, 420 115" opacity="0.65" />
            <path d="M -20 140 C 85 95, 175 190, 295 145 C 345 125, 385 160, 420 140" opacity="0.4" />
            <ellipse cx="205" cy="130" rx="68" ry="20" fill="#E4DED2" stroke="#1B4D3E" strokeWidth="1" />
          </g>
        )}
        {motif === 'caves' && (
          <g fill="none" stroke="#785630" strokeWidth="1.2">
            <path d="M 40 210 L 40 120 Q 200 45 360 120 L 360 210" />
            <path d="M 90 210 L 90 130 Q 130 95 170 130 L 170 210" fill="#E4DED2" />
            <path d="M 185 210 L 185 122 Q 200 102 215 122 L 215 210" fill="#E4DED2" />
            <path d="M 230 210 L 230 130 Q 270 95 310 130 L 310 210" fill="#E4DED2" />
            <line x1="20" y1="210" x2="380" y2="210" stroke="#1C1917" strokeOpacity="0.35" />
          </g>
        )}
        {(motif === 'forest' || motif === 'monastery') && (
          <g fill="none" stroke="#1B4D3E" strokeWidth="1.1">
            <ellipse cx="200" cy="140" rx="140" ry="62" opacity="0.35" />
            <ellipse cx="200" cy="140" rx="102" ry="42" opacity="0.55" />
            <ellipse cx="200" cy="140" rx="64" ry="24" opacity="0.75" />
            <circle cx="200" cy="140" r="4" fill="#1E3A5F" stroke="none" />
          </g>
        )}
      </svg>

      <div className="relative z-10 flex items-center justify-between font-mono text-[11px] tracking-wide text-[#57534E] tabular-nums">
        <span>{destination.coordinates.lat.toFixed(2)}° N</span>
        <span>{destination.coordinates.lon.toFixed(2)}° E</span>
      </div>

      <div className="relative z-10 mt-auto">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#57534E]">
          Archival Plate · {destination.region}
        </p>
        <p className="mt-1 font-serif text-xl font-medium leading-tight text-[#1C1917]">
          {destination.state}
        </p>
      </div>
    </div>
  );
}

export function DestinationMedia({
  destination,
  className = '',
  aspectClass = 'aspect-[4/3]',
}: DestinationMediaProps) {
  const [imageError, setImageError] = useState(false);

  if (!destination.image || imageError) {
    return (
      <div className={`overflow-hidden bg-[#ECE7DD] ${aspectClass} ${className}`}>
        <ArchivalMotifPlate destination={destination} />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#ECE7DD] ${aspectClass} ${className}`}>
      <img
        src={destination.image}
        alt={
          destination.isGeneratedIllustration
            ? `AI-generated illustration inspired by ${destination.name} (not an actual photograph)`
            : destination.name
        }
        referrerPolicy="no-referrer"
        onError={() => setImageError(true)}
        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
      {destination.isGeneratedIllustration && (
        <span className="pointer-events-none absolute left-2 top-2 rounded bg-[#1C1917]/75 px-2 py-0.5 text-[10px] font-medium tracking-wide text-[#FAF8F4] backdrop-blur-[2px]">
          AI illustration
        </span>
      )}
    </div>
  );
}
