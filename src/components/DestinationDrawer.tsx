import { useState } from 'react';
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
  Pencil,
  Trash2,
} from 'lucide-react';
import type { Destination } from '../types';
import type { ReviewSubmission, UserAccount } from '../types/rbac';
import { DestinationMedia } from './DestinationMedia';
import {
  canManageFieldNote,
  formatDisplayTimestamp,
  isMeaningfulText,
} from '../utils/permissions';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface DestinationDrawerProps {
  destination: Destination | null;
  currentUser: UserAccount | null;
  reviews: ReviewSubmission[];
  onClose: () => void;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  isVerified: boolean;
  onVerify: (id: string) => void;
  onAddFieldNote: (id: string, text: string) => boolean;
  onEditFieldNote: (destId: string, noteId: string, text: string) => boolean;
  onDeleteFieldNote: (destId: string, noteId: string) => void;
  onViewOnMap: (id: string) => void;
}

export function DestinationDrawer({
  destination,
  currentUser,
  reviews,
  onClose,
  isBookmarked,
  onToggleBookmark,
  isVerified,
  onVerify,
  onAddFieldNote,
  onEditFieldNote,
  onDeleteFieldNote,
  onViewOnMap,
}: DestinationDrawerProps) {
  useModalBehavior(Boolean(destination), onClose);

  const [noteText, setNoteText] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [noteError, setNoteError] = useState('');
  const [noteSubmitted, setNoteSubmitted] = useState(false);

  if (!destination) return null;

  const approvedReviews = reviews.filter(
    (r) => r.destinationId === destination.id && r.status === 'Approved',
  );
  const averageRating =
    approvedReviews.length > 0
      ? (
          approvedReviews.reduce((sum, r) => sum + r.rating, 0) / approvedReviews.length
        ).toFixed(1)
      : null;

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    setNoteError('');
    const check = isMeaningfulText(noteText, 10, 'Field note');
    if (!check.valid) {
      setNoteError(check.error ?? 'Write a helpful field note (at least 10 characters).');
      return;
    }
    const ok = onAddFieldNote(destination.id, noteText.trim());
    if (!ok) return;
    setNoteText('');
    setNoteSubmitted(true);
    setTimeout(() => setNoteSubmitted(false), 3000);
  };

  const handleSaveEditedNote = (noteId: string) => {
    setNoteError('');
    const check = isMeaningfulText(editingNoteText, 10, 'Field note');
    if (!check.valid) {
      setNoteError(check.error ?? 'Write a helpful field note (at least 10 characters).');
      return;
    }
    const ok = onEditFieldNote(destination.id, noteId, editingNoteText.trim());
    if (ok) {
      setEditingNoteId(null);
      setEditingNoteText('');
    }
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
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
            <span>{destination.region} India</span>
            <span aria-hidden="true">·</span>
            <span>{destination.category}</span>
            {destination.isSampleData && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#8A5A18]">Sample Catalog Data</span>
              </>
            )}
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
              <span>
                {destination.district}, {destination.state}
              </span>
              <span aria-hidden="true">·</span>
              <span>{destination.era}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs tabular-nums">
                {destination.verifications} peer endorsements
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
              {isVerified ? 'Endorsed by you' : 'Endorse entry'}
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
                Safety Status
              </dt>
              <dd className="mt-1 font-mono text-sm text-[#1C1917] tabular-nums">
                {destination.safety.overall !== null
                  ? `${destination.safety.overall}/100 (${destination.safety.tier})`
                  : 'Not yet verified'}{' '}
                · {destination.safety.terrain}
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
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-serif text-lg font-medium text-[#1C1917]">Safety Information</h3>
              <span className="font-mono text-xs text-[#8A5A18] tabular-nums">
                {destination.safety.safetyVerified && destination.safety.overall !== null
                  ? `Verified · ${destination.safety.overall}/100`
                  : 'Not yet verified'}
              </span>
            </div>

            {!destination.safety.safetyVerified && (
              <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                Content approval does not verify on-ground safety. Live safety metrics, medical
                facilities, and local police details are not yet connected to verified sources.
              </p>
            )}

            {destination.safety.permitRequired && (
              <p className="mt-3 border-b border-[#DED8CC] pb-3 text-xs text-[#8A5A18]">
                Permit note: {destination.safety.permitRequired}
              </p>
            )}

            <div className="mt-4 space-y-2.5">
              {safetyRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between text-xs text-[#292524]">
                  <span>{row.label}</span>
                  <span className="font-mono text-[#57534E] tabular-nums">
                    {row.value !== null ? `${row.value}%` : 'Information unavailable'}
                  </span>
                </div>
              ))}
            </div>

            {destination.safety.advisories.length > 0 && (
              <ul className="mt-4 space-y-1.5 border-t border-[#DED8CC] pt-3 text-xs text-[#292524]">
                {destination.safety.advisories.map((adv) => (
                  <li key={adv}>• {adv}</li>
                ))}
              </ul>
            )}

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
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-serif text-xl font-medium text-[#1C1917]">
                Approved Reviews ({approvedReviews.length})
              </h3>
              <span className="font-mono text-xs text-[#1E3A5F] tabular-nums">
                {averageRating !== null
                  ? `Average: ${averageRating} / 5`
                  : 'No approved ratings yet'}
              </span>
            </div>
            {approvedReviews.length === 0 ? (
              <p className="mt-3 text-xs text-[#57534E]">
                No moderated reviews have been approved for this destination yet. Pending and
                rejected submissions are excluded from ratings.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {approvedReviews.map((rev) => (
                  <article key={rev.id} className="rounded-md border border-[#E6E0D5] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                      <span>
                        <strong className="text-[#1C1917]">{rev.authorName}</strong> ·{' '}
                        {rev.tier === 'verified' ? 'Verified Reviewer (Sim)' : 'Basic Reviewer'}
                      </span>
                      <span className="font-mono font-medium text-[#1E3A5F] tabular-nums">
                        {rev.rating} / 5
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#292524]">{rev.comment}</p>
                    <p className="mt-1.5 text-[11px] text-[#78716C]">
                      Self-reported visit date: {rev.visitDate} (not independently verified)
                      {rev.evidenceAuthenticated
                        ? ' · Evidence independently authenticated'
                        : rev.evidenceStatus === 'moderator_reviewed'
                          ? ' · Evidence reviewed by moderator – authenticity not independently verified'
                          : rev.evidenceSummary
                            ? ' · Evidence submitted – authenticity not independently verified'
                            : ''}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="mt-8 border-t border-[#E6E0D5] pt-8">
            <h3 className="font-serif text-xl font-medium text-[#1C1917]">
              Community Field Notes
            </h3>
            <div className="mt-4 space-y-4">
              {destination.fieldNotes.map((note) => {
                const canManage = canManageFieldNote(currentUser, note);
                const isEditingThis = editingNoteId === note.id;
                const badgeLabel =
                  note.authorKind === 'guest'
                    ? 'Guest contribution'
                    : note.authorKind === 'legacy'
                      ? 'Legacy / unknown author'
                      : note.authorKind === 'sample'
                        ? 'Sample entry'
                        : 'Account member';
                return (
                  <article key={note.id} className="border-b border-[#E6E0D5] pb-4 last:border-b-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                      <span>
                        <strong className="font-medium text-[#1C1917]">{note.author}</strong>{' '}
                        <span className="text-[11px] text-[#78716C]">({badgeLabel})</span> ·{' '}
                        {formatDisplayTimestamp(note.date)}
                      </span>
                      <div className="flex items-center gap-3">
                        {canManage && !isEditingThis && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(note.id);
                                setEditingNoteText(note.text);
                                setNoteError('');
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] hover:underline"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteFieldNote(destination.id, note.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8C2D2D] hover:underline"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </>
                        )}
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <ThumbsUp className="h-3 w-3" />
                          {note.helpful}
                        </span>
                      </div>
                    </div>

                    {isEditingThis ? (
                      <div className="mt-2 space-y-2">
                        <textarea
                          rows={2}
                          value={editingNoteText}
                          onChange={(e) => setEditingNoteText(e.target.value)}
                          aria-label="Edit your field note"
                          className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveEditedNote(note.id)}
                            className="rounded-md bg-[#1E3A5F] px-3 py-1 text-xs font-medium text-[#FAF8F4]"
                          >
                            Save changes
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(null);
                              setEditingNoteText('');
                            }}
                            className="rounded-md border border-[#D6CEBE] px-3 py-1 text-xs font-medium text-[#57534E]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-sm leading-relaxed text-[#292524]">{note.text}</p>
                    )}
                  </article>
                );
              })}
            </div>

            <form onSubmit={handleSubmitNote} className="mt-6 rounded-lg bg-[#F2EFE9] p-5">
              <p className="text-sm font-medium text-[#1C1917]">Add a traveller field note</p>
              <p className="mt-1 text-xs text-[#57534E]">
                {currentUser ? (
                  <>
                    Posting as <strong className="text-[#1C1917]">{currentUser.name}</strong>{' '}
                    (bound to your account ID — you can edit or delete only your own notes).
                  </>
                ) : (
                  <>
                    Posting as <strong className="text-[#1C1917]">Guest Contribution</strong>{' '}
                    (guests cannot impersonate registered members).
                  </>
                )}
              </p>
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                minLength={10}
                placeholder="What should the next traveller know before visiting? (min. 10 characters)"
                aria-label="Field note text"
                required
                className="mt-3 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#1E3A5F] focus:outline-none"
              />
              {noteError && (
                <p role="alert" className="mt-2 text-xs text-[#8C2D2D]">
                  {noteError}
                </p>
              )}
              <div className="mt-3 flex items-center justify-between gap-3">
                <button
                  type="submit"
                  className="rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47]"
                >
                  Post note
                </button>
                {noteSubmitted && (
                  <span className="text-xs font-medium text-[#1B4D3E]">
                    Field note saved locally.
                  </span>
                )}
              </div>
            </form>
          </section>

          <p className="mt-8 text-xs text-[#78716C]">
            Catalog entry contributed by {destination.contributor}
            {destination.isSampleData ? ' · Sample prototype data' : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
