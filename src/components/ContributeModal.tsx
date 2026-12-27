import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { Category, Destination, Region } from '../types';

interface ContributeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (destination: Destination) => void;
}

const REGIONS: Region[] = ['North', 'South', 'West', 'East', 'Northeast'];
const CATEGORIES: Category[] = [
  'Stepwells & Architecture',
  'Natural Wonders',
  'Living Heritage',
  'Sacred & Coastal',
];

export function ContributeModal({ isOpen, onClose, onSubmit }: ContributeModalProps) {
  const [name, setName] = useState('');
  const [state, setState] = useState('');
  const [region, setRegion] = useState<Region>('South');
  const [category, setCategory] = useState<Category>('Living Heritage');
  const [era, setEra] = useState('');
  const [bestSeason, setBestSeason] = useState('October – March');
  const [nearestTransit, setNearestTransit] = useState('');
  const [lat, setLat] = useState('17.3850');
  const [lon, setLon] = useState('78.4867');
  const [summary, setSummary] = useState('');
  const [safetyTip, setSafetyTip] = useState('');
  const [contributor, setContributor] = useState('');
  const [terrain, setTerrain] = useState<'Easy' | 'Moderate' | 'Steep'>('Easy');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !state.trim() || !summary.trim()) return;

    const parsedLat = Math.min(36.5, Math.max(8.1, Number.parseFloat(lat) || 20.59));
    const parsedLon = Math.min(96.8, Math.max(68.5, Number.parseFloat(lon) || 78.96));

    const newDestination: Destination = {
      id: `comm-${Date.now()}`,
      name: name.trim(),
      state: state.trim(),
      region,
      category,
      era: era.trim() || 'Regional Heritage',
      coordinates: { lat: parsedLat, lon: parsedLon },
      elevation: 'Estimated locally',
      bestSeason: bestSeason.trim() || 'October – February',
      nearestTransit: nearestTransit.trim() || 'Nearest district station',
      summary: summary.trim(),
      narrative: `${summary.trim()} Contributed directly through Bharath-Yathra’s community archive to help travellers discover lesser-known cultural landscapes responsibly.`,
      highlights: [
        'Community-documented heritage landmark',
        `Recommended visit window: ${bestSeason.trim() || 'October – February'}`,
      ],
      etiquette: [
        'Respect local residents, active worship spaces, and wildlife habitats.',
        'Pack out waste and support locally owned guides and eateries.',
      ],
      svgMotif: category === 'Natural Wonders' ? 'forest' : category === 'Sacred & Coastal' ? 'river' : 'caves',
      imageCaption: `Community Atlas Plate — ${name.trim()}, ${state.trim()}.`,
      verifications: 1,
      contributor: contributor.trim() || 'Community Explorer',
      isCommunityAdded: true,
      safety: {
        overall: terrain === 'Easy' ? 84 : terrain === 'Moderate' ? 76 : 68,
        tier: terrain === 'Steep' ? 'Moderate' : 'High',
        daylight: 88,
        soloComfort: terrain === 'Steep' ? 68 : 78,
        connectivity: 70,
        medicalAccess: 68,
        terrain,
        advisories: [
          safetyTip.trim() || 'Visit during daylight hours and confirm local transport in advance.',
        ],
        nearestHospital: `District Health Centre, ${state.trim()}`,
        emergencyContact: '112 / National Tourist Helpline: 1363',
      },
      fieldNotes: [
        {
          id: `fn-${Date.now()}`,
          author: contributor.trim() || 'Community Explorer',
          date: 'Just contributed',
          text: safetyTip.trim() || summary.trim(),
          helpful: 1,
        },
      ],
    };

    onSubmit(newDestination);
    setName('');
    setState('');
    setEra('');
    setNearestTransit('');
    setSummary('');
    setSafetyTip('');
    setContributor('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Contribute a hidden destination"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg bg-[#FAF8F4] p-6 text-[#1C1917] shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E0D5] pb-4">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#1C1917]">Contribute a Place</h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Document a hidden destination, heritage site, or natural landmark (+60 XP).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#57534E] hover:bg-[#F2EFE9] hover:text-[#1C1917]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Place Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Belum Caves"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">State / UT *</span>
              <input
                type="text"
                required
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g., Andhra Pradesh"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Region</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as Region)}
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r} India
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Latitude</span>
              <input
                type="number"
                step="0.0001"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm tabular-nums focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Longitude</span>
              <input
                type="number"
                step="0.0001"
                value={lon}
                onChange={(e) => setLon(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm tabular-nums focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Terrain</span>
              <select
                value={terrain}
                onChange={(e) => setTerrain(e.target.value as 'Easy' | 'Moderate' | 'Steep')}
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="Easy">Easy</option>
                <option value="Moderate">Moderate</option>
                <option value="Steep">Steep</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Historical Era</span>
              <input
                type="text"
                value={era}
                onChange={(e) => setEra(e.target.value)}
                placeholder="e.g., 11th Century CE"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Nearest Transit</span>
              <input
                type="text"
                value={nearestTransit}
                onChange={(e) => setNearestTransit(e.target.value)}
                placeholder="e.g., Tadipatri Railway (30 km)"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="font-medium text-[#1C1917]">Why does this place matter? *</span>
            <textarea
              required
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Briefly describe its architecture, ecology, local culture, or story..."
              className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Practical Safety Note</span>
              <input
                type="text"
                value={safetyTip}
                onChange={(e) => setSafetyTip(e.target.value)}
                placeholder="e.g., Best visited before 4 PM"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Your Name</span>
              <input
                type="text"
                value={contributor}
                onChange={(e) => setContributor(e.target.value)}
                placeholder="Displayed as contributor"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="font-medium text-[#1C1917]">Best Season</span>
            <input
              type="text"
              value={bestSeason}
              onChange={(e) => setBestSeason(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-[#E6E0D5] pt-5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F2EFE9] hover:text-[#1C1917]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#1E3A5F] px-5 py-2 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47]"
            >
              Publish to Archive
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
