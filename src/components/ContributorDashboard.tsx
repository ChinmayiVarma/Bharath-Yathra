import { useState } from 'react';
import { CheckCircle2, Clock, AlertCircle, MapPinPlus, Info } from 'lucide-react';
import type { Category, Region } from '../types';
import type { DestinationSubmission, UserAccount, VerificationFlowKind } from '../types/rbac';

interface ContributorDashboardProps {
  user: UserAccount;
  submissions: DestinationSubmission[];
  onStartVerification: (flow: VerificationFlowKind) => void;
  onSubmitDestination: (submission: DestinationSubmission) => void;
}

const REGIONS: Region[] = ['South', 'North', 'West', 'Northeast', 'East'];
const CATEGORIES: Category[] = [
  'Stepwells & Architecture',
  'Natural Wonders',
  'Living Heritage',
  'Sacred & Coastal',
];

export function ContributorDashboard({
  user,
  submissions,
  onStartVerification,
  onSubmitDestination,
}: ContributorDashboardProps) {
  const [name, setName] = useState('');
  const [state, setState] = useState('');
  const [region, setRegion] = useState<Region>('South');
  const [category, setCategory] = useState<Category>('Living Heritage');
  const [era, setEra] = useState('');
  const [lat, setLat] = useState('15.1024');
  const [lon, setLon] = useState('78.1112');
  const [bestSeason, setBestSeason] = useState('October – March');
  const [nearestTransit, setNearestTransit] = useState('');
  const [description, setDescription] = useState('');
  const [historicalContext, setHistoricalContext] = useState('');
  const [photoLabel, setPhotoLabel] = useState('');
  const [photoCount, setPhotoCount] = useState('3');
  const [references, setReferences] = useState('');
  const [safetyNotes, setSafetyNotes] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const isVerifiedContributor = user.roles.contributor;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !state.trim() || !description.trim() || !references.trim()) return;

    const newSub: DestinationSubmission = {
      id: `sub-${Date.now()}`,
      name: name.trim(),
      state: state.trim(),
      region,
      category,
      era: era.trim() || 'Regional Heritage',
      description: description.trim(),
      historicalContext: historicalContext.trim() || description.trim(),
      lat: Math.min(36.5, Math.max(8.1, Number.parseFloat(lat) || 17.38)),
      lon: Math.min(96.8, Math.max(68.5, Number.parseFloat(lon) || 78.48)),
      bestSeason: bestSeason.trim() || 'October – February',
      nearestTransit: nearestTransit.trim() || 'Nearest district railway / town',
      photoLabel: photoLabel.trim() || 'Original field photographs attached (prototype metadata)',
      photoCount: Math.max(1, Number.parseInt(photoCount, 10) || 1),
      references: references.trim(),
      safetyNotes: safetyNotes.trim() || 'Visit during daylight hours and follow local etiquette.',
      submittedById: user.id,
      submittedByName: user.name,
      submittedAt: 'Just now',
      status: 'Pending Review',
    };

    onSubmitDestination(newSub);
    setName('');
    setState('');
    setEra('');
    setNearestTransit('');
    setDescription('');
    setHistoricalContext('');
    setPhotoLabel('');
    setReferences('');
    setSafetyNotes('');
    setSubmittedSuccess(true);
    setTimeout(() => setSubmittedSuccess(false), 4500);
  };

  if (!isVerifiedContributor) {
    return (
      <section className="mx-auto max-w-4xl px-6 py-12 sm:px-8">
        <div className="rounded-lg border border-[#E6E0D5] bg-white p-8">
          <p className="text-xs uppercase tracking-[0.14em] text-[#8A5A18]">
            Verification Required · Auto-Unlocks Role
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917]">
            Destination Contributor Access
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
            Contributor identity verification unlocks submitting rights automatically—without manual
            admin approval for the role itself. Every newly submitted destination still goes through
            admin moderation before appearing publicly.
          </p>

          <ul className="mt-6 space-y-2 border-y border-[#E6E0D5] py-5 text-sm">
            <li className={user.verifications.emailVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
              {user.verifications.emailVerified ? '✓' : '○'} Verified email address
            </li>
            <li className={user.verifications.phoneVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
              {user.verifications.phoneVerified ? '✓' : '○'} Verified phone number
            </li>
            <li className={user.verifications.identityVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
              {user.verifications.identityVerified ? '✓' : '○'} Identity verification (simulated Aadhaar / Passport)
            </li>
            <li className={user.verifications.faceAuthVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
              {user.verifications.faceAuthVerified ? '✓' : '○'} Authorized UIDAI Aadhaar Face Auth (planned / simulated)
            </li>
          </ul>

          <button
            type="button"
            onClick={() => onStartVerification('contributor_face_auth')}
            className="mt-6 rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
          >
            Start Simulated Contributor Verification
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8">
      <div className="border-b border-[#E6E0D5] pb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#1B4D3E]">
          <CheckCircle2 className="h-4 w-4" />
          <span className="font-medium">Verified Destination Contributor</span>
          <span aria-hidden="true" className="text-[#A8A29E]">·</span>
          <span className="font-mono text-[#57534E]">
            Face Auth Ref: {user.verifications.faceAuthRef ?? 'SIM-VERIFIED'} (Prototype)
          </span>
        </div>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917] sm:text-4xl">
          Contributor Dashboard
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
          Submit lesser-known destinations with exact coordinates, original photography metadata,
          cultural history, and supporting sources.
        </p>
      </div>

      <div className="mt-6 flex items-start gap-2.5 rounded-md bg-[#F2EFE9] p-3.5 text-xs text-[#57534E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
        <p>
          <strong>Identity verification vs. destination moderation:</strong> Your contributor role
          is unlocked automatically after verification. Each destination you submit enters{' '}
          <strong>Pending Review</strong> and publishes publicly only after admin approval.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Submission Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-[#E6E0D5] bg-white p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-2">
            <MapPinPlus className="h-5 w-5 text-[#1E3A5F]" />
            <h2 className="font-serif text-xl font-medium text-[#1C1917]">
              Submit a New Destination
            </h2>
          </div>

          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Destination Name *</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Belum Karst Caves"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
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
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Region</span>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value as Region)}
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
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
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Exact Latitude *</span>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Exact Longitude *</span>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={lon}
                  onChange={(e) => setLon(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Era / Period</span>
                <input
                  type="text"
                  value={era}
                  onChange={(e) => setEra(e.target.value)}
                  placeholder="e.g., 12th Century"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Description *</span>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Clear overview of what makes this destination significant..."
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">
                Historical, Cultural or Geographical Information
              </span>
              <textarea
                rows={2}
                value={historicalContext}
                onChange={(e) => setHistoricalContext(e.target.value)}
                placeholder="Dynasty, geology, indigenous practices, or ecological notes..."
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block text-sm sm:col-span-2">
                <span className="font-medium text-[#1C1917]">Original Photograph Metadata *</span>
                <input
                  type="text"
                  required
                  value={photoLabel}
                  onChange={(e) => setPhotoLabel(e.target.value)}
                  placeholder="e.g., Morning canyon vista & east entrance (originals)"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Photo Count</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={photoCount}
                  onChange={(e) => setPhotoCount(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 font-mono text-sm"
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Supporting References / Sources *</span>
              <input
                type="text"
                required
                value={references}
                onChange={(e) => setReferences(e.target.value)}
                placeholder="e.g., ASI report, district gazetteer, state tourism archive"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Best Season</span>
                <input
                  type="text"
                  value={bestSeason}
                  onChange={(e) => setBestSeason(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Nearest Transit</span>
                <input
                  type="text"
                  value={nearestTransit}
                  onChange={(e) => setNearestTransit(e.target.value)}
                  placeholder="Railway station / bus hub"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Field Safety Notes</span>
              <input
                type="text"
                value={safetyNotes}
                onChange={(e) => setSafetyNotes(e.target.value)}
                placeholder="Trail footing, lighting, connectivity, or permit advisories..."
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="submit"
              className="rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
            >
              Submit for Moderation
            </button>
            {submittedSuccess && (
              <span className="text-xs font-medium text-[#1B4D3E]">
                Submitted with status “Pending Review”. Admins can now inspect and approve it.
              </span>
            )}
          </div>
        </form>

        {/* Submission Status Queue */}
        <div className="lg:col-span-5">
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">
            Submission Pipeline ({submissions.length})
          </h2>
          <p className="mt-1 text-xs text-[#57534E]">
            Track moderation status across Pending Review, Approved, Changes Requested, and Rejected.
          </p>

          <div className="mt-4 divide-y divide-[#E6E0D5] border-y border-[#E6E0D5]">
            {submissions.map((sub) => {
              const statusColor =
                sub.status === 'Approved'
                  ? 'text-[#1B4D3E]'
                  : sub.status === 'Rejected'
                    ? 'text-[#8C2D2D]'
                    : 'text-[#8A5A18]';
              return (
                <article key={sub.id} className="py-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`inline-flex items-center gap-1 font-medium ${statusColor}`}>
                      {sub.status === 'Approved' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : sub.status === 'Pending Review' ? (
                        <Clock className="h-3.5 w-3.5" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5" />
                      )}
                      {sub.status}
                    </span>
                    <span className="font-mono text-[#78716C] tabular-nums">{sub.submittedAt}</span>
                  </div>
                  <h3 className="mt-1 font-serif text-lg font-medium text-[#1C1917]">{sub.name}</h3>
                  <p className="text-xs text-[#57534E]">
                    {sub.state} · {sub.region} · {sub.lat.toFixed(2)}°N, {sub.lon.toFixed(2)}°E
                  </p>
                  <p className="mt-1.5 text-xs text-[#78716C]">
                    Photos: {sub.photoCount} · Source: {sub.references}
                  </p>
                  {sub.moderatorNote && (
                    <p className="mt-2 rounded bg-[#F2EFE9] p-2.5 text-xs text-[#292524]">
                      <strong>Moderator note:</strong> {sub.moderatorNote}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
