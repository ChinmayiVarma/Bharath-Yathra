import { useState } from 'react';
import { X } from 'lucide-react';
import type { Category, Destination, Region } from '../types';
import type { DestinationSubmission } from '../types/rbac';
import { hasDuplicateDestination, validateIndianCoordinates } from '../utils/permissions';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface ContributeModalProps {
  isOpen: boolean;
  destinations: Destination[];
  submissions: DestinationSubmission[];
  defaultAuthor?: string;
  onClose: () => void;
  onSubmit: (submission: DestinationSubmission) => void;
}

const REGIONS: Region[] = ['North', 'South', 'West', 'East', 'Northeast'];
const CATEGORIES: Category[] = [
  'Stepwells & Architecture',
  'Natural Wonders',
  'Living Heritage',
  'Sacred & Coastal',
];

export function ContributeModal({
  isOpen,
  destinations,
  submissions,
  defaultAuthor = '',
  onClose,
  onSubmit,
}: ContributeModalProps) {
  useModalBehavior(isOpen, onClose);

  const [name, setName] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [region, setRegion] = useState<Region>('South');
  const [category, setCategory] = useState<Category>('Living Heritage');
  const [era, setEra] = useState('');
  const [bestSeason, setBestSeason] = useState('October – March');
  const [nearestTransit, setNearestTransit] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [summary, setSummary] = useState('');
  const [references, setReferences] = useState('');
  const [safetyTip, setSafetyTip] = useState('');
  const [contributor, setContributor] = useState(defaultAuthor);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 3 || state.trim().length < 2 || district.trim().length < 2) {
      return setError('Place name, State/UT, and District are required.');
    }
    const coords = validateIndianCoordinates(lat, lon);
    if (!coords.valid || coords.lat === undefined || coords.lon === undefined) {
      return setError(coords.error ?? 'Enter valid GPS coordinates within India.');
    }
    if (summary.trim().length < 30) {
      return setError('Provide at least 30 characters describing why this place matters.');
    }
    if (references.trim().length < 6) {
      return setError('Include at least one supporting reference or source.');
    }
    if (hasDuplicateDestination(name, state, destinations, submissions)) {
      return setError('A destination with this name and state already exists or is pending review.');
    }

    const nowLabel = new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const submission: DestinationSubmission = {
      id: `sub-${Date.now()}`,
      name: name.trim(),
      state: state.trim(),
      district: district.trim(),
      region,
      category,
      era: era.trim() || 'Not specified',
      description: summary.trim(),
      historicalContext: summary.trim(),
      lat: coords.lat,
      lon: coords.lon,
      bestSeason: bestSeason.trim() || 'Not verified',
      nearestTransit: nearestTransit.trim() || 'Information unavailable',
      photoLabel: 'Metadata pending attachment (not auto-authenticated)',
      photoCount: 1,
      references: references.trim(),
      safetyNotes: safetyTip.trim() || 'Safety not yet verified locally.',
      submittedById: 'modal-contributor',
      submittedByName: contributor.trim() || defaultAuthor || 'Community Contributor',
      submittedAt: nowLabel,
      status: 'Pending Review',
      mediaAuthenticated: false,
      history: [
        {
          id: `h-${Date.now()}`,
          status: 'Pending Review',
          note: 'Submitted to moderation queue from quick modal.',
          actor: contributor.trim() || defaultAuthor || 'Community Contributor',
          timestamp: nowLabel,
        },
      ],
    };

    onSubmit(submission);
    setName('');
    setState('');
    setDistrict('');
    setEra('');
    setLat('');
    setLon('');
    setNearestTransit('');
    setSummary('');
    setReferences('');
    setSafetyTip('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Submit a destination for moderation"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg bg-[#FAF8F4] p-6 text-[#1C1917] shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E0D5] pb-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
              Submit for Moderation
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Every new entry enters <strong>Pending Review</strong>. Safety information remains
              marked <strong>Not yet verified</strong> until reviewed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#57534E] hover:bg-[#F2EFE9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-[#1C1917]">Place Name *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Belum Karst Caves"
              className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">State / UT *</span>
              <input
                type="text"
                required
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g., Andhra Pradesh"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">District *</span>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="e.g., Nandyal"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Region</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as Region)}
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>{r} India</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Latitude (6.5–37.6) *</span>
              <input
                type="number"
                step="0.0001"
                required
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="15.1024"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm tabular-nums"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Longitude (68–97.5) *</span>
              <input
                type="number"
                step="0.0001"
                required
                value={lon}
                onChange={(e) => setLon(e.target.value)}
                placeholder="78.1112"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm tabular-nums"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-[#1C1917]">Why does this place matter? (30+ chars) *</span>
            <textarea
              required
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe its architecture, ecology, local culture, or history..."
              className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-[#1C1917]">Supporting References / Sources *</span>
            <input
              type="text"
              required
              value={references}
              onChange={(e) => setReferences(e.target.value)}
              placeholder="e.g., ASI record, district gazetteer, tourism board report"
              className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Observed Safety Note</span>
              <input
                type="text"
                value={safetyTip}
                onChange={(e) => setSafetyTip(e.target.value)}
                placeholder="e.g., Check local hours before dusk"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Your Name</span>
              <input
                type="text"
                value={contributor}
                onChange={(e) => setContributor(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Historical Era</span>
              <input
                type="text"
                value={era}
                onChange={(e) => setEra(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Nearest Transit</span>
              <input
                type="text"
                value={nearestTransit}
                onChange={(e) => setNearestTransit(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-[#1C1917]">Best Season</span>
            <input
              type="text"
              value={bestSeason}
              onChange={(e) => setBestSeason(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
            />
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-[#E6E0D5] pt-5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F2EFE9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#1E3A5F] px-5 py-2 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
            >
              Submit to Moderation Queue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
