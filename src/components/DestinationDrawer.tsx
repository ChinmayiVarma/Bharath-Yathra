import { useState, useEffect } from 'react';
import {
  X,
  Bookmark,
  Check,
  MapPin,
  Shield,
  Calendar,
  Compass,
  Navigation,
  Phone,
  ThumbsUp,
} from 'lucide-react';
import type { Destination } from '../types';
import { DestinationMedia } from './DestinationMedia';

interface DestinationDrawerProps {
  destination: Destination | null;
  onClose: () => void;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  isVerified: boolean;
  onVerify: (id: string) => void;
  onAddFieldNote: (id: string, author: string, text: string) => void;
  onViewOnMap: (id: string) => void;
}

export function DestinationDrawer({
  destination,
  onClose,
  isBookmarked,
  onToggleBookmark,
  isVerified,
  onVerify,
  onAddFieldNote,
  onViewOnMap,
}: DestinationDrawerProps) {
  const [author, setAuthor] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteSubmitted, setNoteSubmitted] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (destination) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [destination, onClose]);

  if (!destination) return null;

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddFieldNote(destination.id, author.trim() || 'Fellow Traveller', noteText.trim());
    setAuthor('');
    setNoteText('');
    setNoteSubmitted(true);
    setTimeout(() => setNoteSubmitted(false), 3000);
  };

  const safetyRows = [
    { label: 'Daylight Visibility', value: destination.safety.daylight },
    { label: 'Solo Traveller Comfort', value: destination.safety.soloComfort },
    { label: 'Mobile Connectivity', value: destination.safety.connectivity },
    { label: 'Medical Access', value: destination.safety.medicalAccess },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={destination.name}
      onClick={onClose}
    >
      <div
        className="relative flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-[#FAF8F4] text-[#1C1917] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#E6E0D5] bg-[#FAF8F4]/95 px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-xs text-[#57534E]">
            <span>{destination.region} India</span>
            <span aria-hidden="true">·</span>
            <span>{destination.category}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close destination details"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#F2EFE9] hover:text-[#1C1917]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          <DestinationMedia destination={destination} aspectClass="aspect-[16/10]" />
          <p className="mt-2 font-serif text-xs italic text-[#57534E]">{destination.imageCaption}</p>

          <div className="mt-6">
            <h2 className="font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
              {destination.name}
            </h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#57534E]">
              <span>{destination.state}</span>
              <span aria-hidden="true">·</span>
              <span>{destination.era}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs tabular-nums">
                {destination.verifications} community verifications
              </span>
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-b border-[#E6E0D5] pb-6">
            <button
              type="button"
              onClick={() => onVerify(destination.id)}
              disabled={isVerified}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isVerified
                  ? 'bg-[#1B4D3E]/10 text-[#1B4D3E] cursor-default'
                  : 'bg-[#1E3A5F] text-[#FAF8F4] hover:bg-[#152B47]'
              }`}
            >
              <Check className="h-4 w-4" />
              {isVerified ? 'Verified by you' : 'Verify this place'}
            </button>

            <button
              type="button"
              onClick={() => onToggleBookmark(destination.id)}
              className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isBookmarked
                  ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 text-[#1E3A5F]'
                  : 'border-[#D6CEBE] bg-transparent text-[#1C1917] hover:bg-[#F2EFE9]'
              }`}
            >
              <Bookmark className="h-4 w-4" fill={isBookmarked ? 'currentColor' : 'none'} />
              {isBookmarked ? 'Saved' : 'Save place'}
            </button>

            <button
              type="button"
              onClick={() => onViewOnMap(destination.id)}
              className="inline-flex items-center gap-2 rounded-md border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F2EFE9] whitespace-nowrap shrink-0"
            >
              <MapPin className="h-4 w-4" />
              Locate on map
            </button>
          </div>

          <section className="mt-8">
            <h3 className="font-serif text-xl font-medium text-[#1C1917]">Curatorial Overview</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#292524]">{destination.narrative}</p>
          </section>

          <dl className="mt-8 grid grid-cols-1 gap-x-8 gap-y-4 border-y border-[#E6E0D5] py-6 sm:grid-cols-2">
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-[#57534E]">
                <Compass className="h-3.5 w-3.5" />
                Coordinates & Elevation
              </dt>
              <dd className="mt-1 font-mono text-sm text-[#1C1917] tabular-nums">
                {destination.coordinates.lat.toFixed(4)}° N, {destination.coordinates.lon.toFixed(4)}° E ·{' '}
                {destination.elevation}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-[#57534E]">
                <Calendar className="h-3.5 w-3.5" />
                Best Season
              </dt>
              <dd className="mt-1 text-sm font-medium text-[#1C1917]">{destination.bestSeason}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-[#57534E]">
                <Navigation className="h-3.5 w-3.5" />
                Nearest Transit
              </dt>
              <dd className="mt-1 text-sm font-medium text-[#1C1917]">{destination.nearestTransit}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs text-[#57534E]">
                <Shield className="h-3.5 w-3.5" />
                Terrain & Safety Index
              </dt>
              <dd className="mt-1 font-mono text-sm text-[#1C1917] tabular-nums">
                {destination.safety.overall}/100 ({destination.safety.tier}) · {destination.safety.terrain}
              </dd>
            </div>
          </dl>

          <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2">
            <section>
              <h3 className="font-serif text-lg font-medium text-[#1C1917]">Key Highlights</h3>
              <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#292524]">
                {destination.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#1E3A5F]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3 className="font-serif text-lg font-medium text-[#1C1917]">Visitor Etiquette</h3>
              <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#292524]">
                {destination.etiquette.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#1B4D3E]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="mt-8 rounded-lg bg-[#F2EFE9] p-6">
            <div className="flex items-baseline justify-between">
              <h3 className="font-serif text-lg font-medium text-[#1C1917]">Safety Breakdown</h3>
              <span className="font-mono text-xs text-[#57534E] tabular-nums">
                Overall {destination.safety.overall} / 100
              </span>
            </div>

            {destination.safety.permitRequired && (
              <p className="mt-3 border-b border-[#DED8CC] pb-3 text-sm text-[#8A5A18]">
                Permit note: {destination.safety.permitRequired}
              </p>
            )}

            <div className="mt-4 space-y-3">
              {safetyRows.map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between text-xs text-[#292524]">
                    <span>{row.label}</span>
                    <span className="font-mono tabular-nums">{row.value}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E1DBD0]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        row.value >= 80
                          ? 'bg-[#1B4D3E]'
                          : row.value >= 65
                            ? 'bg-[#8A5A18]'
                            : 'bg-[#8C2D2D]'
                      }`}
                      style={{ width: `${row.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#DED8CC] pt-4 text-xs text-[#57534E] sm:grid-cols-2">
              <p>
                <span className="font-medium text-[#1C1917]">Nearest Hospital: </span>
                {destination.safety.nearestHospital}
              </p>
              <p className="flex items-start gap-1.5">
                <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1C1917]" />
                <span>{destination.safety.emergencyContact}</span>
              </p>
            </div>
          </section>

          <section className="mt-8 border-t border-[#E6E0D5] pt-8">
            <h3 className="font-serif text-xl font-medium text-[#1C1917]">
              Community Field Notes
            </h3>
            <div className="mt-4 space-y-4">
              {destination.fieldNotes.map((note) => (
                <article key={note.id} className="border-b border-[#E6E0D5] pb-4 last:border-b-0">
                  <div className="flex items-center justify-between text-xs text-[#57534E]">
                    <span>
                      <strong className="font-medium text-[#1C1917]">{note.author}</strong> · {note.date}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <ThumbsUp className="h-3 w-3" />
                      {note.helpful}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#292524]">{note.text}</p>
                </article>
              ))}
            </div>

            <form onSubmit={handleSubmitNote} className="mt-6 rounded-lg bg-[#F2EFE9] p-5">
              <p className="text-sm font-medium text-[#1C1917]">Add a traveller field note</p>
              <p className="mt-1 text-xs text-[#57534E]">
                Share trail timing, road condition, or local heritage tips (+15 XP).
              </p>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Your name (optional)"
                className="mt-3 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#1E3A5F] focus:outline-none"
              />
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="What should the next traveller know before visiting?"
                required
                className="mt-2.5 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#1E3A5F] focus:outline-none"
              />
              <div className="mt-3 flex items-center justify-between gap-3">
                <button
                  type="submit"
                  className="rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47]"
                >
                  Post note
                </button>
                {noteSubmitted && (
                  <span className="text-xs font-medium text-[#1B4D3E]">
                    Field note added. Thank you for contributing.
                  </span>
                )}
              </div>
            </form>
          </section>

          <p className="mt-8 text-xs text-[#78716C]">
            Catalog entry contributed by {destination.contributor}
            {destination.isCommunityAdded ? ' · Community submission' : ' · Curated archive'}
          </p>
        </div>
      </div>
    </div>
  );
}
