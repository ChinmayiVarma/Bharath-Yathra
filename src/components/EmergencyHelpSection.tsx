import { useMemo, useState } from 'react';
import {
  Phone,
  MapPin,
  Navigation,
  Search,
  ExternalLink,
  ShieldAlert,
  LocateFixed,
  List,
  Map as MapIcon,
} from 'lucide-react';
import {
  HELPLINE_LAST_VERIFIED,
  NATIONAL_HELPLINES,
  TOURIST_HELP_CENTRES,
  buildDirectionsUrl,
  haversineKm,
  type HelpCentreCategory,
} from '../data/helplines';

const CENTRE_CATEGORIES: ('All' | HelpCentreCategory)[] = [
  'All',
  'Government Tourist Information Centre',
  'Tourist Police Station',
  'Official Emergency Response Centre',
];

export function EmergencyHelpSection() {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | HelpCentreCategory>('All');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const handleRequestLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationStatus(
        'Geolocation is not supported by this browser. Use the national helplines (112 / 1363) or search by city/state below.',
      );
      return;
    }

    setLocating(true);
    setLocationStatus(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        setLocating(false);
        setLocationStatus(
          `Location detected (${pos.coords.latitude.toFixed(3)}°N, ${pos.coords.longitude.toFixed(3)}°E). Distances are shown only for centres with verified GPS coordinates.`,
        );
      },
      () => {
        setLocating(false);
        setLocationStatus(
          'Location access was denied or unavailable. Use national helplines (112 / 1363) or search centres by city or state.',
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };

  const filteredCentres = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = TOURIST_HELP_CENTRES.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
      );
    }).map((c) => {
      const distanceKm =
        userCoords &&
        typeof c.latitude === 'number' &&
        typeof c.longitude === 'number'
          ? haversineKm(userCoords.lat, userCoords.lon, c.latitude, c.longitude)
          : null;
      return { centre: c, distanceKm };
    });

    list.sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      if (a.distanceKm !== null) return -1;
      if (b.distanceKm !== null) return 1;
      return a.centre.city.localeCompare(b.centre.city);
    });

    return list;
  }, [query, categoryFilter, userCoords]);

  const centresWithCoords = useMemo(
    () =>
      filteredCentres.filter(
        ({ centre }) => typeof centre.latitude === 'number' && typeof centre.longitude === 'number',
      ),
    [filteredCentres],
  );

  return (
    <div className="mt-14 border-t border-[#E6E0D5] pt-10">
      {/* Header & Prominent 112 / 1363 Callout */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">
            Verified Official Helplines · Last Verified {HELPLINE_LAST_VERIFIED}
          </p>
          <h2 className="mt-2 font-serif text-2xl font-medium text-[#1C1917] sm:text-3xl">
            Indian Emergency Helplines &amp; Tourist Assistance Centres
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#57534E]">
            National emergency numbers work 24×7 across India. Physical centres below list only
            verified Government of India tourist offices with confirmed addresses and phone numbers.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="tel:112"
            className="inline-flex items-center gap-2 rounded-md bg-[#8C2D2D] px-4 py-2.5 text-sm font-semibold text-[#FAF8F4] transition-colors hover:bg-[#702222]"
          >
            <Phone className="h-4 w-4" />
            Call 112 (Emergency)
          </a>
          <a
            href="tel:1800111363"
            className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47]"
          >
            <Phone className="h-4 w-4" />
            Call 1363 (Tourist Help)
          </a>
        </div>
      </div>

      {/* National Helplines Grid */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {NATIONAL_HELPLINES.map((h) => {
          const isPrimary = h.id === 'erss-112';
          return (
            <article
              key={h.id}
              className={`flex flex-col justify-between rounded-lg border p-5 ${
                isPrimary
                  ? 'border-[#8C2D2D]/35 bg-[#8C2D2D]/5'
                  : 'border-[#E6E0D5] bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#1E3A5F]">{h.category}</span>
                  <span className="font-mono text-[11px] text-[#57534E]">{h.availability}</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
                  {h.number}
                </p>
                <h3 className="mt-1 font-serif text-base font-medium text-[#1C1917]">{h.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">{h.description}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D5] pt-3">
                <a
                  href={`tel:${h.dialNumber}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F2EFE9]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#1E3A5F]" />
                  Call {h.number.split('/')[0].trim()}
                </a>
                <a
                  href={h.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#57534E] hover:text-[#1E3A5F]"
                >
                  {h.sourceLabel}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </article>
          );
        })}
      </div>

      {/* Physical Tourist Assistance Centres */}
      <div className="mt-10 rounded-lg border border-[#E6E0D5] bg-white p-6">
        <div className="flex flex-col gap-4 border-b border-[#E6E0D5] pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h3 className="font-serif text-xl font-medium text-[#1C1917]">
              Verified Physical Tourist Assistance Centres
            </h3>
            <p className="mt-1 text-xs text-[#57534E]">
              Ministry of Tourism (Indiatourism) regional and field offices. Exact building GPS
              coordinates are omitted where unverified; use the address directions link for
              navigation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRequestLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1E3A5F] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#1E3A5F] transition-colors hover:bg-[#1E3A5F]/5 disabled:opacity-60"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              {locating ? 'Locating...' : 'Use My Location'}
            </button>

            <div className="flex items-center rounded-md bg-[#F2EFE9] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium ${
                  viewMode === 'list' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium ${
                  viewMode === 'map' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Map
              </button>
            </div>
          </div>
        </div>

        {locationStatus && (
          <div className="mt-4 flex items-start gap-2 rounded-md bg-[#F2EFE9] p-3 text-xs text-[#292524]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
            <div>
              <p>{locationStatus}</p>
              {userCoords && centresWithCoords.length === 0 && (
                <p className="mt-1 font-medium text-[#1C1917]">
                  No nearby physical centre currently has verified GPS coordinates—call{' '}
                  <a href="tel:112" className="underline">
                    112
                  </a>{' '}
                  for immediate emergency dispatch or{' '}
                  <a href="tel:1800111363" className="underline">
                    1800-11-1363
                  </a>{' '}
                  for 24×7 tourist assistance.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by city or state..."
              aria-label="Search tourist assistance centres by city or state"
              className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] py-2 pl-9 pr-3 text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by centre type"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | HelpCentreCategory)}
            className="rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
          >
            {CENTRE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Centre Types' : c}
              </option>
            ))}
          </select>
        </div>

        {viewMode === 'map' && centresWithCoords.length === 0 ? (
          <div className="mt-5 rounded-md border border-dashed border-[#D6CEBE] bg-[#FAF8F4] p-6 text-center">
            <p className="font-serif text-lg font-medium text-[#1C1917]">
              Verified GPS pins not yet available for physical centres
            </p>
            <p className="mt-1.5 text-xs text-[#57534E]">
              To avoid plotting approximate or misleading pins, map markers are shown only when
              building-level coordinates are officially verified. Use the verified street-address
              directions links in List view, or dial{' '}
              <a href="tel:112" className="font-semibold text-[#8C2D2D] underline">
                112
              </a>{' '}
              / <a href="tel:1800111363" className="font-semibold text-[#1E3A5F] underline">1363</a>.
            </p>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="mt-4 rounded-md border border-[#D6CEBE] bg-white px-4 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F2EFE9]"
            >
              Switch to List View
            </button>
          </div>
        ) : filteredCentres.length === 0 ? (
          <div className="mt-5 rounded-md border border-dashed border-[#D6CEBE] bg-[#FAF8F4] p-6 text-center text-xs text-[#57534E]">
            No verified physical centres match this city/state filter. Call{' '}
            <a href="tel:112" className="font-semibold text-[#8C2D2D] underline">
              112
            </a>{' '}
            (Emergency) or{' '}
            <a href="tel:1800111363" className="font-semibold text-[#1E3A5F] underline">
              1800-11-1363
            </a>{' '}
            (National Tourist Helpline) anywhere in India.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredCentres.map(({ centre, distanceKm }) => (
              <article
                key={centre.id}
                className="flex flex-col justify-between rounded-md border border-[#E6E0D5] bg-[#FAF8F4] p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E]">
                    <span className="font-medium text-[#1B4D3E]">{centre.category}</span>
                    {distanceKm !== null && (
                      <span className="font-mono text-[#1E3A5F]">
                        {distanceKm.toFixed(1)} km away
                      </span>
                    )}
                  </div>
                  <h4 className="mt-1.5 font-serif text-lg font-medium text-[#1C1917]">
                    {centre.name}
                  </h4>
                  <p className="mt-1 flex items-start gap-1.5 text-xs text-[#57534E]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#78716C]" />
                    <span>
                      {centre.address} ({centre.city}, {centre.state})
                    </span>
                  </p>
                  <p className="mt-2 font-mono text-xs text-[#1C1917]">{centre.phone}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D5] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`tel:${centre.dialPhone}`}
                      className="inline-flex items-center gap-1 rounded bg-[#1E3A5F] px-3 py-1.5 text-xs font-medium text-[#FAF8F4] hover:bg-[#152B47]"
                    >
                      <Phone className="h-3 w-3" />
                      Call
                    </a>
                    <a
                      href={buildDirectionsUrl(centre)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F2EFE9]"
                    >
                      <Navigation className="h-3 w-3" />
                      Directions
                    </a>
                  </div>
                  <a
                    href={centre.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#57534E] hover:text-[#1E3A5F]"
                  >
                    {centre.sourceLabel}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
