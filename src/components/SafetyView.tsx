import { useMemo, useState } from 'react';
import { Shield, AlertTriangle, CheckCircle2, Phone, Info, Lock } from 'lucide-react';
import type { Destination, SafetyAlert } from '../types';
import type { UserAccount } from '../types/rbac';
import { EmergencyHelpSection } from './EmergencyHelpSection';
import {
  createEntityId,
  formatDisplayTimestamp,
  hasAuthorityImpersonation,
  isAlertExpired,
  isAlertPubliclyVisible,
  isMeaningfulText,
  nowIso,
  validateAlertExpiry,
} from '../utils/permissions';

interface SafetyViewProps {
  currentUser: UserAccount | null;
  destinations: Destination[];
  alerts: SafetyAlert[];
  onAddAlert: (alert: SafetyAlert) => void;
  onRequestSignIn: () => void;
  onRunSafetyCheck: (destinationId: string) => void;
  onOpenDestination: (id: string) => void;
}

type TravelStyle = 'solo' | 'group' | 'family';
type TimeOfDay = 'daylight' | 'dusk';

export function SafetyView({
  currentUser,
  destinations,
  alerts,
  onAddAlert,
  onRequestSignIn,
  onRunSafetyCheck,
  onOpenDestination,
}: SafetyViewProps) {
  const [selectedDestId, setSelectedDestId] = useState(destinations[0]?.id ?? '');
  const [style, setStyle] = useState<TravelStyle>('solo');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('daylight');
  const [assessmentResult, setAssessmentResult] = useState<{
    destId: string;
    label: string;
    verified: boolean;
    items: string[];
  } | null>(null);

  // Alert reporting form state (authenticated users only; enters moderation queue)
  const [alertDestId, setAlertDestId] = useState(destinations[0]?.id ?? '');
  const [severity, setSeverity] = useState<SafetyAlert['severity']>('Advisory');
  const [expiryDays, setExpiryDays] = useState<string>('30');
  const [alertTitle, setAlertTitle] = useState('');
  const [alertDetail, setAlertDetail] = useState('');
  const [alertError, setAlertError] = useState('');
  const [alertSaved, setAlertSaved] = useState(false);

  const selectedDest = useMemo(
    () => destinations.find((d) => d.id === selectedDestId) ?? destinations[0],
    [destinations, selectedDestId],
  );

  // Publicly visible alerts MUST be Approved AND not expired
  const publicAlerts = useMemo(
    () => alerts.filter((a) => isAlertPubliclyVisible(a)),
    [alerts],
  );

  const expiredApprovedCount = useMemo(
    () => alerts.filter((a) => a.status === 'Approved' && isAlertExpired(a)).length,
    [alerts],
  );

  // Signed-in user's own pending/rejected submissions for transparent status feedback
  const myPendingAlerts = useMemo(
    () =>
      currentUser
        ? alerts.filter((a) => a.submittedById === currentUser.id && a.status !== 'Approved')
        : [],
    [alerts, currentUser],
  );

  const handleSelectDest = (id: string) => {
    setSelectedDestId(id);
    setAssessmentResult(null);
  };
  const handleStyleChange = (next: TravelStyle) => {
    setStyle(next);
    setAssessmentResult(null);
  };
  const handleTimeChange = (next: TimeOfDay) => {
    setTimeOfDay(next);
    setAssessmentResult(null);
  };

  const handleAssess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDest) return;

    const items: string[] = [...selectedDest.safety.advisories];

    if (style === 'solo') {
      items.push('Share your planned route and expected return time with a trusted contact.');
    } else if (style === 'family') {
      items.push(`Terrain note: ${selectedDest.safety.terrain}. Confirm accessibility locally before arriving.`);
      items.push(`Nearest medical facility: ${selectedDest.safety.nearestHospital}.`);
    } else {
      items.push('Keep a designated meeting point in case cellular signal drops on rural approaches.');
    }

    if (timeOfDay === 'dusk') {
      items.push('Remote heritage sites often have limited lighting after sunset — pre-arrange return transport.');
    }

    if (selectedDest.safety.permitRequired) {
      items.push(`Permit reminder: ${selectedDest.safety.permitRequired}`);
    }

    items.push('Save national emergency numbers (112 Emergency, 1363 Tourist Helpline) offline.');

    setAssessmentResult({
      destId: selectedDest.id,
      verified: selectedDest.safety.safetyVerified,
      label: selectedDest.safety.safetyVerified
        ? 'Verified Safety Checklist'
        : 'General Preparedness Checklist (Safety Not Yet Verified)',
      items,
    });
    onRunSafetyCheck(selectedDest.id);
  };

  const handleSubmitAlert = (e: React.FormEvent) => {
    e.preventDefault();
    setAlertError('');
    setAlertSaved(false);

    if (!currentUser) {
      setAlertError('Sign in to submit a safety advisory for moderator review.');
      return;
    }
    const titleCheck = isMeaningfulText(alertTitle, 8, 'Headline');
    if (!titleCheck.valid) {
      return setAlertError(titleCheck.error ?? 'Provide a clear headline (at least 8 characters).');
    }
    const detailCheck = isMeaningfulText(alertDetail, 15, 'Advisory details');
    if (!detailCheck.valid) {
      return setAlertError(detailCheck.error ?? 'Provide clear details (at least 15 characters).');
    }
    // Block impersonation claims using centralized permission helper
    if (hasAuthorityImpersonation(`${alertTitle} ${alertDetail}`)) {
      return setAlertError(
        'Community reports cannot impersonate official police, district, government, or emergency authorities.',
      );
    }

    const target = destinations.find((d) => d.id === alertDestId);
    if (!target) return setAlertError('Select a valid destination.');

    const expiryCheck = validateAlertExpiry(expiryDays);
    if (!expiryCheck.valid || !expiryCheck.expiresAt) {
      return setAlertError(
        expiryCheck.error ?? 'Select a valid future expiry duration between 1 and 180 days.',
      );
    }

    const isDemoOfficial = currentUser.roles.admin === 'super_admin' || currentUser.roles.admin === 'govt_admin';
    onAddAlert({
      id: createEntityId('al'),
      destinationId: target.id,
      destinationName: target.name,
      state: target.state,
      severity,
      title: alertTitle.trim(),
      detail: alertDetail.trim(),
      // Bound strictly to authenticated session identity — no free-text impersonation field
      reportedBy: isDemoOfficial
        ? `${currentUser.name} (Demo Moderator)`
        : `${currentUser.name} (Community Member)`,
      submittedById: currentUser.id,
      sourceType: isDemoOfficial ? 'official_demo' : 'community',
      status: 'Pending Review',
      reportedAt: nowIso(),
      expiresAt: expiryCheck.expiresAt,
      moderationHistory: [],
    });

    setAlertTitle('');
    setAlertDetail('');
    setAlertSaved(true);
    setTimeout(() => setAlertSaved(false), 4500);
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8 lg:py-12">
      <div className="border-b border-[#E6E0D5] pb-6">
        <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">
          Field Safety Status · No Invented Scores
        </p>
        <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
          Travel Safety Assessment
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#57534E]">
          Real-time safety scores, local hospitals, and police contacts are intentionally shown as{' '}
          <strong>Information unavailable</strong> or <strong>Not yet verified</strong> until
          connected to verified data sources. Only national helplines (112 / 1363) are listed.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleAssess}
          className="rounded-lg border border-[#E6E0D5] bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#1E3A5F]" />
            <h2 className="font-serif text-xl font-medium text-[#1C1917]">
              Trip Preparedness Check
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#57534E]">
            Updates immediately when you change destination or travel conditions. First check per
            destination awards +15 XP.
          </p>

          <label className="mt-5 block text-sm">
            <span className="font-medium text-[#1C1917]">Destination</span>
            <select
              value={selectedDestId}
              onChange={(e) => handleSelectDest(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.district}, {d.state})
                </option>
              ))}
            </select>
          </label>

          <div className="mt-4">
            <p className="text-sm font-medium text-[#1C1917]">Traveller Profile</p>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-[#F2EFE9] p-1">
              {(
                [
                  { id: 'solo', label: 'Solo' },
                  { id: 'group', label: 'Small Group' },
                  { id: 'family', label: 'Family' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleStyleChange(opt.id)}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    style === opt.id ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <p className="text-sm font-medium text-[#1C1917]">Planned Timing</p>
            <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-[#F2EFE9] p-1">
              <button
                type="button"
                onClick={() => handleTimeChange('daylight')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  timeOfDay === 'daylight' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                }`}
              >
                Morning / Daylight
              </button>
              <button
                type="button"
                onClick={() => handleTimeChange('dusk')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  timeOfDay === 'dusk' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                }`}
              >
                Late Afternoon / Dusk
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="mt-6 w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47]"
          >
            Generate Preparedness Checklist
          </button>
        </form>

        <div className="flex flex-col justify-between rounded-lg bg-[#F2EFE9] p-6 lg:col-span-7">
          {assessmentResult && selectedDest && assessmentResult.destId === selectedDest.id ? (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#DED8CC] pb-4">
                <div>
                  <p className="text-xs text-[#57534E]">
                    {selectedDest.name} · {style} · {timeOfDay === 'daylight' ? 'Daylight' : 'Dusk'}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
                    {assessmentResult.label}
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#8A5A18]">
                  {assessmentResult.verified ? 'Verified' : 'Not yet verified'}
                </span>
              </div>

              <ul className="mt-5 space-y-3 text-sm leading-relaxed text-[#292524]">
                {assessmentResult.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4D3E]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#DED8CC] pt-4 text-xs text-[#57534E]">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[#1C1917]" />
                  {selectedDest.safety.emergencyContact}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenDestination(selectedDest.id)}
                  className="font-medium text-[#1E3A5F] hover:underline"
                >
                  Open full dossier
                </button>
              </div>
            </div>
          ) : (
            <div className="my-auto py-8">
              <div className="flex items-center gap-2 text-xs text-[#57534E]">
                <Info className="h-4 w-4 text-[#1E3A5F]" />
                <span>National emergency reference only</span>
              </div>
              <p className="mt-2 font-serif text-2xl font-medium text-[#1C1917]">
                Select a destination and conditions to generate a checklist.
              </p>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#57534E]">
                Local hospital names, police contacts, and live safety scores are withheld until
                verified external data feeds are integrated.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#DED8CC] pt-5 text-xs text-[#57534E]">
                <div>
                  <p className="font-mono text-base font-medium text-[#1C1917] tabular-nums">112</p>
                  <p className="mt-0.5">India Unified Emergency</p>
                </div>
                <div>
                  <p className="font-mono text-base font-medium text-[#1C1917] tabular-nums">1363</p>
                  <p className="mt-0.5">National Tourist Helpline</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Site-by-Site Safety Status Matrix */}
      <div className="mt-14">
        <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
          Destination Safety Verification Matrix
        </h2>
        <div className="mt-4 overflow-x-auto border-y border-[#E6E0D5]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E6E0D5] text-xs text-[#57534E]">
                <th className="py-3 pr-4 font-medium">Destination</th>
                <th className="py-3 px-4 font-medium">District / State</th>
                <th className="py-3 px-4 font-medium">Terrain</th>
                <th className="py-3 px-4 font-medium">Medical Info</th>
                <th className="py-3 px-4 font-medium">Connectivity</th>
                <th className="py-3 pl-4 font-medium text-right">Safety Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E0D5]">
              {destinations.map((dest) => (
                <tr
                  key={dest.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`Open safety dossier for ${dest.name}`}
                  onClick={() => onOpenDestination(dest.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenDestination(dest.id);
                    }
                  }}
                  className="cursor-pointer transition-colors hover:bg-[#F2EFE9]/70"
                >
                  <td className="py-3.5 pr-4 font-medium text-[#1C1917]">{dest.name}</td>
                  <td className="py-3.5 px-4 text-xs text-[#57534E]">
                    {dest.district}, {dest.state}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#57534E]">{dest.safety.terrain}</td>
                  <td className="py-3.5 px-4 text-xs text-[#78716C]">
                    {dest.safety.safetyVerified ? dest.safety.nearestHospital : 'Information unavailable'}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-[#78716C] tabular-nums">
                    {dest.safety.connectivity !== null
                      ? `${dest.safety.connectivity}%`
                      : 'Unavailable'}
                  </td>
                  <td className="py-3.5 pl-4 text-right font-mono text-xs text-[#8A5A18]">
                    {dest.safety.safetyVerified && dest.safety.overall !== null
                      ? `${dest.safety.overall}/100`
                      : 'Not yet verified'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Moderated Advisories */}
      <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
            Approved Community & Sample Advisories
          </h2>
          <p className="mt-1 text-xs text-[#57534E]">
            Pending, rejected, and expired advisories never appear publicly. These are not official
            government or police emergency broadcasts.
            {expiredApprovedCount > 0
              ? ` (${expiredApprovedCount} expired advisor${expiredApprovedCount === 1 ? 'y' : 'ies'} archived.)`
              : ''}
          </p>
          <div className="mt-5 divide-y divide-[#E6E0D5]">
            {publicAlerts.length === 0 ? (
              <p className="py-6 text-sm text-[#57534E]">No active approved advisories currently listed.</p>
            ) : (
              publicAlerts.map((alert) => (
                <article key={alert.id} className="py-5 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#8A5A18]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {alert.severity}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#1E3A5F]">
                      {alert.sourceType === 'sample'
                        ? 'Sample Demo Advisory'
                        : alert.sourceType === 'official_demo'
                          ? 'Moderator Notice (Demo — Not Official Govt)'
                          : 'Community Report (Approved — Not Official Govt)'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onOpenDestination(alert.destinationId)}
                      className="hover:text-[#1E3A5F] hover:underline"
                    >
                      {alert.destinationName}
                    </button>
                    <span aria-hidden="true">·</span>
                    <span>{formatDisplayTimestamp(alert.reportedAt)}</span>
                  </div>
                  <h3 className="mt-1.5 font-serif text-lg font-medium text-[#1C1917]">
                    {alert.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#57534E]">{alert.detail}</p>
                  <p className="mt-2 text-xs text-[#78716C]">
                    Source: {alert.reportedBy}
                    {alert.expiresAt
                      ? ` · Active until ${formatDisplayTimestamp(alert.expiresAt)}`
                      : ''}
                  </p>
                </article>
              ))
            )}
          </div>

          {myPendingAlerts.length > 0 && (
            <div className="mt-8 rounded-lg border border-[#D6CEBE] bg-[#FAF8F4] p-4">
              <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-[#57534E]">
                My Unverified / Pending / Rejected Submissions ({myPendingAlerts.length})
              </h3>
              <ul className="mt-2 space-y-2 text-xs text-[#57534E]">
                {myPendingAlerts.map((a) => (
                  <li key={a.id}>
                    <strong className="text-[#1C1917]">{a.title}</strong> ({a.destinationName}) —{' '}
                    <span className="font-mono text-[#8A5A18]">
                      {a.status === 'Pending Review'
                        ? 'Unverified — Pending Moderation'
                        : a.status}
                    </span>
                    {a.moderatorNote ? ` · Note: ${a.moderatorNote}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="h-fit rounded-lg bg-[#F2EFE9] p-6 lg:col-span-5">
          <h3 className="font-serif text-xl font-medium text-[#1C1917]">Submit a Field Advisory</h3>
          {!currentUser ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#57534E]">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A18]" />
                <p>
                  Guests cannot submit or publish safety alerts. Sign in with an account to send a
                  report into the moderator review queue.
                </p>
              </div>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="w-full rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
              >
                Sign In to Report an Advisory
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitAlert} className="mt-2 space-y-3">
              <p className="text-xs text-[#57534E]">
                Submitting as <strong>{currentUser.name}</strong>. Reports enter{' '}
                <strong>Pending Review</strong> and are hidden from the public until approved by an
                authorized moderator for that state.
              </p>

              {alertError && (
                <p role="alert" className="rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">
                  {alertError}
                </p>
              )}

              <select
                aria-label="Destination for advisory"
                value={alertDestId}
                onChange={(e) => setAlertDestId(e.target.value)}
                className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              >
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.state})
                  </option>
                ))}
              </select>

              <select
                aria-label="Advisory type"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SafetyAlert['severity'])}
                className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="Advisory">General Advisory</option>
                <option value="Seasonal">Seasonal Condition</option>
                <option value="Weather">Weather Notice</option>
              </select>

              <select
                aria-label="Advisory expiry duration"
                value={expiryDays}
                onChange={(e) => setExpiryDays(e.target.value)}
                className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="7">Expires in 7 days</option>
                <option value="14">Expires in 14 days</option>
                <option value="30">Expires in 30 days</option>
                <option value="60">Expires in 60 days</option>
                <option value="90">Expires in 90 days</option>
                <option value="180">Expires in 180 days (max)</option>
              </select>

              <input
                type="text"
                required
                value={alertTitle}
                onChange={(e) => setAlertTitle(e.target.value)}
                placeholder="Short headline (8+ chars)"
                aria-label="Advisory headline"
                className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
              <textarea
                rows={3}
                required
                value={alertDetail}
                onChange={(e) => setAlertDetail(e.target.value)}
                placeholder="Observed condition and practical guidance (15+ chars)..."
                aria-label="Advisory details"
                className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />

              <button
                type="submit"
                className="w-full rounded-md bg-[#1C1917] px-4 py-2 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#292524]"
              >
                Submit for Moderation (Unpublished)
              </button>
              {alertSaved && (
                <p role="status" className="text-xs font-medium text-[#1B4D3E]">
                  Advisory queued as Pending Review. It will not appear publicly until approved.
                </p>
              )}
            </form>
          )}
        </div>
      </div>

      <EmergencyHelpSection />
    </section>
  );
}
