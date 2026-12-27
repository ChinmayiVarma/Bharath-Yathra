import { useMemo, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, ArrowUpRight, Shield, Navigation, Search, Bookmark } from 'lucide-react';
import type { Category, Destination, Region } from '../types';
import {
  INDIA_PATH_D,
  MAP_WIDTH,
  MAP_HEIGHT,
  LAT_GRID,
  LON_GRID,
  ANDAMAN_NICOBAR,
  LAKSHADWEEP,
  projectCoord,
} from '../data/indiaOutline';
import { DestinationMedia } from './DestinationMedia';
import { deduplicateById } from '../utils/storage';

interface AtlasMapViewProps {
  destinations: Destination[];
  bookmarks: string[];
  selectedId: string | null;
  query: string;
  regionFilter: 'All' | Region;
  categoryFilter: 'All' | Category;
  savedOnly: boolean;
  onQueryChange: (q: string) => void;
  onRegionChange: (r: 'All' | Region) => void;
  onCategoryChange: (c: 'All' | Category) => void;
  onSavedOnlyChange: (val: boolean) => void;
  onResetFilters: () => void;
  onSelectPin: (id: string) => void;
  onOpenDrawer: (id: string) => void;
}

const REGIONS: ('All' | Region)[] = ['All', 'North', 'South', 'West', 'Northeast', 'East'];
const CATEGORIES: ('All' | Category)[] = [
  'All',
  'Stepwells & Architecture',
  'Natural Wonders',
  'Living Heritage',
  'Sacred & Coastal',
];

export function AtlasMapView({
  destinations,
  bookmarks,
  selectedId,
  query,
  regionFilter,
  categoryFilter,
  savedOnly,
  onQueryChange,
  onRegionChange,
  onCategoryChange,
  onSavedOnlyChange,
  onResetFilters,
  onSelectPin,
  onOpenDrawer,
}: AtlasMapViewProps) {
  const [zoom, setZoom] = useState(1);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const visibleDestinations = useMemo(() => {
    const q = query.trim().toLowerCase();
    const deduped = deduplicateById(destinations);
    return deduped.filter((d) => {
      if (savedOnly && !bookmarks.includes(d.id)) return false;
      if (regionFilter !== 'All' && d.region !== regionFilter) return false;
      if (categoryFilter !== 'All' && d.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q) ||
        d.district.toLowerCase().includes(q)
      );
    });
  }, [destinations, bookmarks, savedOnly, query, regionFilter, categoryFilter]);

  // Never show a stale marker that was filtered out
  const activeDestination = useMemo(() => {
    if (visibleDestinations.length === 0) return null;
    return (
      visibleDestinations.find((d) => d.id === selectedId) ?? visibleDestinations[0]
    );
  }, [visibleDestinations, selectedId]);

  const activePoint = activeDestination
    ? projectCoord(activeDestination.coordinates.lat, activeDestination.coordinates.lon)
    : null;

  const viewBox = useMemo(() => {
    const w = MAP_WIDTH / zoom;
    const h = MAP_HEIGHT / zoom;
    const cx = zoom > 1 && activePoint ? activePoint.x : MAP_WIDTH / 2;
    const cy = zoom > 1 && activePoint ? activePoint.y : MAP_HEIGHT / 2;
    const minX = Math.max(0, Math.min(MAP_WIDTH - w, cx - w / 2));
    const minY = Math.max(0, Math.min(MAP_HEIGHT - h, cy - h / 2));
    return `${minX.toFixed(1)} ${minY.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
  }, [zoom, activePoint]);

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8 lg:py-12">
      <div className="flex flex-col gap-4 border-b border-[#E6E0D5] pb-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">
              Illustrative Reference Map · Synced Filters
            </p>
            <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
              Subcontinent Heritage Atlas
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#57534E]">
              Simplified <strong>illustrative vector outline</strong> (not an official Survey of
              India boundary map). Pins reflect destination coordinates and stay fully synchronized
              with Explore filters, including Saved Only.
            </p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Filter map pins..."
              className="w-full rounded-md border border-[#D6CEBE] bg-white py-2 pl-9 pr-3 text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F2EFE9] p-1">
            {REGIONS.map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => onRegionChange(region)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  regionFilter === region
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {region}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSavedOnlyChange(!savedOnly)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                savedOnly
                  ? 'border-[#1E3A5F] bg-[#1E3A5F] text-[#FAF8F4]'
                  : 'border-[#D6CEBE] bg-white text-[#1C1917] hover:bg-[#F2EFE9]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" fill={savedOnly ? 'currentColor' : 'none'} />
              Saved Only ({bookmarks.length})
            </button>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => onCategoryChange(e.target.value as 'All' | Category)}
              className="rounded-md border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Categories' : c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="relative flex flex-col justify-between overflow-hidden rounded-lg border border-[#E6E0D5] bg-[#F2EFE9] p-4 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
              {visibleDestinations.length} unique pin{visibleDestinations.length === 1 ? '' : 's'} ·{' '}
              {zoom.toFixed(1)}× scale
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Zoom in map"
                onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.4).toFixed(1))))}
                className="flex h-8 w-8 items-center justify-center rounded border border-[#D6CEBE] bg-[#FAF8F4] text-[#1C1917] hover:bg-white"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out map"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.4).toFixed(1))))}
                className="flex h-8 w-8 items-center justify-center rounded border border-[#D6CEBE] bg-[#FAF8F4] text-[#1C1917] hover:bg-white"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Reset map zoom and filters"
                onClick={() => {
                  setZoom(1);
                  onResetFilters();
                }}
                className="flex h-8 w-8 items-center justify-center rounded border border-[#D6CEBE] bg-[#FAF8F4] text-[#1C1917] hover:bg-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center">
            <svg
              viewBox={viewBox}
              role="img"
              aria-label="Interactive vector map of India showing filtered heritage destinations"
              className="h-auto max-h-[540px] w-full select-none transition-all duration-300"
            >
              <g stroke="#DCD5C8" strokeWidth="0.7" strokeDasharray="3 4">
                {LAT_GRID.map((lat) => {
                  const p1 = projectCoord(lat, 67.2);
                  const p2 = projectCoord(lat, 98.2);
                  return (
                    <g key={`lat-${lat}`}>
                      <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} />
                      <text x={28} y={p1.y - 4} fill="#78716C" fontSize="9" fontFamily="JetBrains Mono, monospace">
                        {lat}°N
                      </text>
                    </g>
                  );
                })}
                {LON_GRID.map((lon) => {
                  const p1 = projectCoord(37.8, lon);
                  const p2 = projectCoord(6.2, lon);
                  return (
                    <g key={`lon-${lon}`}>
                      <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} />
                      <text x={p1.x + 3} y={MAP_HEIGHT - 10} fill="#78716C" fontSize="9" fontFamily="JetBrains Mono, monospace">
                        {lon}°E
                      </text>
                    </g>
                  );
                })}
              </g>

              <path
                d={INDIA_PATH_D}
                fill="#FAF8F4"
                stroke="#B8AE9E"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />

              <g fill="#FAF8F4" stroke="#B8AE9E" strokeWidth="1.1">
                {ANDAMAN_NICOBAR.map(([lon, lat], i) => {
                  const p = projectCoord(lat, lon);
                  return <circle key={`an-${i}`} cx={p.x} cy={p.y} r="2.8" />;
                })}
                {LAKSHADWEEP.map(([lon, lat], i) => {
                  const p = projectCoord(lat, lon);
                  return <circle key={`lk-${i}`} cx={p.x} cy={p.y} r="2.1" />;
                })}
              </g>

              <text x="110" y="490" fill="#9A9184" fontSize="10" fontStyle="italic" fontFamily="Fraunces, Georgia, serif" letterSpacing="1.6">
                Arabian Sea
              </text>
              <text x="355" y="475" fill="#9A9184" fontSize="10" fontStyle="italic" fontFamily="Fraunces, Georgia, serif" letterSpacing="1.6">
                Bay of Bengal
              </text>

              {visibleDestinations.map((dest) => {
                const { x, y } = projectCoord(dest.coordinates.lat, dest.coordinates.lon);
                const isActive = activeDestination?.id === dest.id;
                const isHovered = hoveredId === dest.id;
                const pinFill = !dest.safety.safetyVerified
                  ? '#57534E'
                  : dest.safety.tier === 'High'
                    ? '#1B4D3E'
                    : '#8A5A18';

                return (
                  <g
                    key={dest.id}
                    transform={`translate(${x}, ${y})`}
                    className="cursor-pointer"
                    onClick={() => onSelectPin(dest.id)}
                    onMouseEnter={() => setHoveredId(dest.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    role="button"
                    tabIndex={0}
                    aria-label={`${dest.name}, ${dest.district}, ${dest.state}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectPin(dest.id);
                      }
                    }}
                  >
                    {isActive && (
                      <circle
                        r={14 / Math.sqrt(zoom)}
                        fill="#1E3A5F"
                        fillOpacity="0.16"
                        stroke="#1E3A5F"
                        strokeWidth={1.2 / Math.sqrt(zoom)}
                      />
                    )}
                    <circle
                      r={(isActive ? 6.8 : isHovered ? 6 : 5) / Math.sqrt(zoom)}
                      fill={isActive ? '#1E3A5F' : pinFill}
                      stroke="#FAF8F4"
                      strokeWidth={1.6 / Math.sqrt(zoom)}
                    />
                    {(isActive || isHovered) && (
                      <g transform={`translate(0, ${-14 / Math.sqrt(zoom)})`}>
                        <text
                          textAnchor="middle"
                          fill="#1C1917"
                          fontSize={10.5 / Math.sqrt(zoom)}
                          fontWeight="600"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          paintOrder="stroke"
                          stroke="#FAF8F4"
                          strokeWidth={3.2 / Math.sqrt(zoom)}
                        >
                          {dest.name}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#DED8CC] pt-3 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1E3A5F]" aria-hidden="true" />
              Selected pin
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#57534E]" aria-hidden="true" />
              Safety not yet verified
            </span>
            <span className="ml-auto text-[11px] text-[#78716C]">
              Illustrative outline · Not an official Survey of India boundary map
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-5">
          {activeDestination ? (
            <div className="rounded-lg border border-[#E6E0D5] bg-white p-6">
              <DestinationMedia
                destination={activeDestination}
                aspectClass="aspect-[16/10]"
                className="rounded-md"
              />
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                <span>
                  {activeDestination.district}, {activeDestination.state}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {activeDestination.coordinates.lat.toFixed(4)}°N,{' '}
                  {activeDestination.coordinates.lon.toFixed(4)}°E
                </span>
              </div>
              <h2 className="mt-2 font-serif text-2xl font-medium text-[#1C1917]">
                {activeDestination.name}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                {activeDestination.summary}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-[#E6E0D5] py-4 text-xs">
                <div>
                  <dt className="flex items-center gap-1 text-[#78716C]">
                    <Shield className="h-3.5 w-3.5" />
                    Safety Status
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-[#1C1917] tabular-nums">
                    {activeDestination.safety.safetyVerified && activeDestination.safety.overall !== null
                      ? `${activeDestination.safety.overall}/100`
                      : 'Not yet verified'}
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-[#78716C]">
                    <Navigation className="h-3.5 w-3.5" />
                    Nearest Transit
                  </dt>
                  <dd className="mt-1 font-medium text-[#1C1917]">
                    {activeDestination.nearestTransit}
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => onOpenDrawer(activeDestination.id)}
                className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
              >
                Open full heritage dossier
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[#D6CEBE] bg-white p-8 text-center">
              <h2 className="font-serif text-xl font-medium text-[#1C1917]">
                No destinations match these filters
              </h2>
              <p className="mt-2 text-sm text-[#57534E]">
                Reset region, category, or search filters to view pins on the atlas.
              </p>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  onResetFilters();
                }}
                className="mt-4 rounded-md border border-[#D6CEBE] px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F2EFE9]"
              >
                Reset filters
              </button>
            </div>
          )}

          <div className="flex-1 rounded-lg bg-[#F2EFE9] p-5">
            <h3 className="text-xs font-medium uppercase tracking-[0.12em] text-[#57534E]">
              Mapped Directory ({visibleDestinations.length})
            </h3>
            {visibleDestinations.length === 0 ? (
              <p className="mt-3 text-xs text-[#78716C]">No matching destinations.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#DED8CC]">
                {visibleDestinations.map((dest) => {
                  const isActive = activeDestination?.id === dest.id;
                  return (
                    <li key={dest.id}>
                      <button
                        type="button"
                        onClick={() => onSelectPin(dest.id)}
                        className={`flex w-full items-center justify-between py-2.5 text-left transition-colors ${
                          isActive ? 'text-[#1E3A5F]' : 'text-[#1C1917] hover:text-[#1E3A5F]'
                        }`}
                      >
                        <div className="min-w-0 pr-3">
                          <p className={`truncate text-sm ${isActive ? 'font-semibold' : 'font-medium'}`}>
                            {dest.name}
                          </p>
                          <p className="text-xs text-[#57534E]">
                            {dest.district}, {dest.state}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-[#57534E]">
                          {dest.safety.safetyVerified ? dest.safety.tier : 'Unverified'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
