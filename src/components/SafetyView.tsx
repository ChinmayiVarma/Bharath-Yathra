import { useMemo, useState } from 'react';
import { Shield, AlertTriangle, CheckCircle2, Phone } from 'lucide-react';
import type { Destination, SafetyAlert } from '../types';

interface SafetyViewProps {
  destinations: Destination[];
  alerts: SafetyAlert[];
  onAddAlert: (alert: SafetyAlert) => void;
  onRunSafetyCheck: () => void;
  onOpenDestination: (id: string) => void;
}

type TravelStyle = 'solo' | 'group' | 'family';
type TimeOfDay = 'daylight' | 'dusk';

export function SafetyView({
  destinations,
  alerts,
  onAddAlert,
  onRunSafetyCheck,
  onOpenDestination,
}: SafetyViewProps) {
  const [selectedDestId, setSelectedDestId] = useState(destinations[0]?.id ?? '');
  const [style, setStyle] = useState<TravelStyle>('solo');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('daylight');
  const [assessmentResult, setAssessmentResult] = useState<{
    score: number;
    label: string;
    items: string[];
  } | null>(null);

  // Alert reporting form state
  const [alertDestId, setAlertDestId] = useState(destinations[0]?.id ?? '');
  const [severity, setSeverity] = useState<SafetyAlert['severity']>('Advisory');
  const [alertTitle, setAlertTitle] = useState('');
  const [alertDetail, setAlertDetail] = useState('');
  const [alertAuthor, setAlertAuthor] = useState('');
  const [alertSaved, setAlertSaved] = useState(false);

  const selectedDest = useMemo(
    () => destinations.find((d) => d.id === selectedDestId) ?? destinations[0],
    [destinations, selectedDestId],
  );

  const handleAssess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDest) return;

    let score = selectedDest.safety.overall;
    const items: string[] = [...selectedDest.safety.advisories];

    if (style === 'solo') {
      score = Math.round(score * 0.6 + selectedDest.safety.soloComfort * 0.4);
      items.push('Share your live route itinerary and expected return time with a trusted contact.');
    } else if (style === 'family') {
      if (selectedDest.safety.terrain === 'Steep' || selectedDest.safety.terrain === 'Moderate') {
        score -= 4;
        items.push(`Terrain is rated ${selectedDest.safety.terrain}; schedule extra rest stops and carry hydration.`);
      }
      items.push(`Nearest medical facility: ${selectedDest.safety.nearestHospital}.`);
    }

    if (timeOfDay === 'dusk') {
      score -= 14;
      items.push('Rural heritage sites reduce lighting after sunset—pre-arrange return transport before dusk.');
    }

    if (selectedDest.safety.permitRequired) {
      items.push(`Permit requirement: ${selectedDest.safety.permitRequired}`);
    }

    score = Math.max(40, Math.min(98, score));
    const label =
      score >= 82
        ? 'Well-Prepared for Visit'
        : score >= 68
          ? 'Proceed with Precautions'
          : 'Plan Daytime Group Alternative';

    setAssessmentResult({ score, label, items });
    onRunSafetyCheck();
  };

  const handleSubmitAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertTitle.trim() || !alertDetail.trim()) return;
    const target = destinations.find((d) => d.id === alertDestId);
    if (!target) return;

    onAddAlert({
      id: `al-${Date.now()}`,
      destinationId: target.id,
      destinationName: target.name,
      severity,
      title: alertTitle.trim(),
      detail: alertDetail.trim(),
      reportedBy: alertAuthor.trim() || 'Community Scout',
      reportedAt: 'Just now',
    });

    setAlertTitle('');
    setAlertDetail('');
    setAlertAuthor('');
    setAlertSaved(true);
    setTimeout(() => setAlertSaved(false), 3000);
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8 lg:py-12">
      <div className="border-b border-[#E6E0D5] pb-6">
        <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">Field Safety Index</p>
        <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
          Travel Safety Assessment
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#57534E]">
          Review multi-factor safety scores across visibility, solo comfort, connectivity, and
          nearest medical access—or run a practical readiness check before departing.
        </p>
      </div>

      {/* Interactive Readiness Checker */}
      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleAssess}
          className="rounded-lg border border-[#E6E0D5] bg-white p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#1E3A5F]" />
            <h2 className="font-serif text-xl font-medium text-[#1C1917]">
              Trip Readiness Check
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#57534E]">
            Tailors advisories by site terrain, group profile, and arrival timing (+20 XP).
          </p>

          <label className="mt-5 block text-sm">
            <span className="font-medium text-[#1C1917]">Destination</span>
            <select
              value={selectedDestId}
              onChange={(e) => {
                setSelectedDestId(e.target.value);
                setAssessmentResult(null);
              }}
              className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.state})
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
                  onClick={() => setStyle(opt.id)}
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
                onClick={() => setTimeOfDay('daylight')}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  timeOfDay === 'daylight' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                }`}
              >
                Morning / Daylight
              </button>
              <button
                type="button"
                onClick={() => setTimeOfDay('dusk')}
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
            Generate readiness checklist
          </button>
        </form>

        <div className="flex flex-col justify-between rounded-lg bg-[#F2EFE9] p-6 lg:col-span-7">
          {assessmentResult && selectedDest ? (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#DED8CC] pb-4">
                <div>
                  <p className="text-xs text-[#57534E]">Assessment for {selectedDest.name}</p>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
                    {assessmentResult.label}
                  </h3>
                </div>
                <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
                  {assessmentResult.score}/100
                </p>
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
              <p className="font-serif text-2xl font-medium text-[#1C1917]">
                Select a destination to build your safety checklist.
              </p>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#57534E]">
                Every site combines terrain difficulty, cellular reachability, permit status,
                hospital distance, and community field advisories into a single practical brief.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#DED8CC] pt-5 text-xs text-[#57534E] sm:grid-cols-3">
                <div>
                  <p className="font-mono text-base font-medium text-[#1C1917] tabular-nums">112</p>
                  <p className="mt-0.5">Unified Emergency</p>
                </div>
                <div>
                  <p className="font-mono text-base font-medium text-[#1C1917] tabular-nums">1363</p>
                  <p className="mt-0.5">Tourist Helpline</p>
                </div>
                <div>
                  <p className="font-mono text-base font-medium text-[#1C1917] tabular-nums">108</p>
                  <p className="mt-0.5">Medical Ambulance</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Site-by-Site Safety Index Table */}
      <div className="mt-14">
        <h2 className="font-serif text-2xl font-medium text-[#1C1917]">Destination Safety Matrix</h2>
        <div className="mt-4 overflow-x-auto border-y border-[#E6E0D5]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E6E0D5] text-xs text-[#57534E]">
                <th className="py-3 pr-4 font-medium">Destination</th>
                <th className="py-3 px-4 font-medium">Region</th>
                <th className="py-3 px-4 font-medium">Terrain</th>
                <th className="py-3 px-4 font-medium text-right">Daylight</th>
                <th className="py-3 px-4 font-medium text-right">Connectivity</th>
                <th className="py-3 px-4 font-medium text-right">Medical</th>
                <th className="py-3 pl-4 font-medium text-right">Overall</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E0D5]">
              {destinations.map((dest) => (
                <tr
                  key={dest.id}
                  onClick={() => onOpenDestination(dest.id)}
                  className="cursor-pointer transition-colors hover:bg-[#F2EFE9]/70"
                >
                  <td className="py-3.5 pr-4">
                    <p className="font-medium text-[#1C1917]">{dest.name}</p>
                    <p className="text-xs text-[#57534E]">{dest.state}</p>
                  </td>
                  <td className="py-3.5 px-4 text-[#57534E]">{dest.region}</td>
                  <td className="py-3.5 px-4 text-[#57534E]">{dest.safety.terrain}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                    {dest.safety.daylight}%
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                    {dest.safety.connectivity}%
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                    {dest.safety.medicalAccess}%
                  </td>
                  <td className="py-3.5 pl-4 text-right">
                    <span
                      className={`font-mono text-xs font-medium tabular-nums ${
                        dest.safety.tier === 'High' ? 'text-[#1B4D3E]' : 'text-[#8A5A18]'
                      }`}
                    >
                      {dest.safety.overall}/100 · {dest.safety.tier}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Community Safety Alerts & Report Form */}
      <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
            Recent Community Advisories
          </h2>
          <div className="mt-5 divide-y divide-[#E6E0D5]">
            {alerts.map((alert) => (
              <article key={alert.id} className="py-5 first:pt-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                  <span className="inline-flex items-center gap-1 font-medium text-[#8A5A18]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {alert.severity}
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
                  <span>{alert.reportedAt}</span>
                </div>
                <h3 className="mt-1.5 font-serif text-lg font-medium text-[#1C1917]">
                  {alert.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#57534E]">{alert.detail}</p>
                <p className="mt-2 text-xs text-[#78716C]">Reported by {alert.reportedBy}</p>
              </article>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmitAlert}
          className="h-fit rounded-lg bg-[#F2EFE9] p-6 lg:col-span-5"
        >
          <h3 className="font-serif text-xl font-medium text-[#1C1917]">Report a Field Update</h3>
          <p className="mt-1 text-xs text-[#57534E]">
            Flag trail closures, weather changes, or road conditions for other travellers.
          </p>

          <div className="mt-4 space-y-3">
            <select
              value={alertDestId}
              onChange={(e) => setAlertDestId(e.target.value)}
              className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as SafetyAlert['severity'])}
              className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            >
              <option value="Advisory">General Advisory</option>
              <option value="Seasonal">Seasonal Condition</option>
              <option value="Weather">Weather Notice</option>
            </select>

            <input
              type="text"
              required
              value={alertTitle}
              onChange={(e) => setAlertTitle(e.target.value)}
              placeholder="Short headline (e.g., Slippery steps near cave 2)"
              className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
            <textarea
              rows={3}
              required
              value={alertDetail}
              onChange={(e) => setAlertDetail(e.target.value)}
              placeholder="Practical guidance and timing..."
              className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
            <input
              type="text"
              value={alertAuthor}
              onChange={(e) => setAlertAuthor(e.target.value)}
              placeholder="Your name (optional)"
              className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="mt-4 w-full rounded-md bg-[#1C1917] px-4 py-2 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#292524]"
          >
            Publish advisory
          </button>
          {alertSaved && (
            <p className="mt-2 text-xs font-medium text-[#1B4D3E]">
              Advisory added to the live board.
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
