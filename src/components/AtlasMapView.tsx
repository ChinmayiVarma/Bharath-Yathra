import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  RotateCcw,
  ArrowUpRight,
  Shield,
  Navigation,
  Search,
  Bookmark,
  LocateFixed,
  Loader2,
  AlertCircle,
  Calendar,
  Landmark,
} from 'lucide-react';
import type { Category, Destination, Region } from '../types';
import { DestinationMedia } from './DestinationMedia';
import { deduplicateById } from '../utils/storage';
import { toLngLat } from '../services/destinationService';

interface AtlasMapViewProps {
  destinations: Destination[];
  bookmarks: string[];
  selectedId: string | null;
  query: string;
  regionFilter: 'All' | Region;
  categoryFilter: 'All' | Category;
  savedOnly: boolean;
  isLoadingDestinations?: boolean;
  destinationsError?: string | null;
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

const INDIA_CENTER: [number, number] = [78.9629, 21.5937];
const INDIA_DEFAULT_ZOOM = 4.1;
const MONUMENT_FOCUS_ZOOM = 10.5;

function resolveMapStyleUrl(): string {
  const customStyle = import.meta.env?.VITE_MAP_STYLE_URL?.trim();
  if (customStyle) return customStyle;

  const maptilerKey = import.meta.env?.VITE_MAPTILER_KEY?.trim();
  if (maptilerKey) {
    return `https://api.maptiler.com/maps/streets-v2/style.json?key=${encodeURIComponent(maptilerKey)}`;
  }

  return 'https://tiles.openfreemap.org/styles/liberty';
}

export function AtlasMapView({
  destinations,
  bookmarks,
  selectedId,
  query,
  regionFilter,
  categoryFilter,
  savedOnly,
  isLoadingDestinations = false,
  destinationsError = null,
  onQueryChange,
  onRegionChange,
  onCategoryChange,
  onSavedOnlyChange,
  onResetFilters,
  onSelectPin,
  onOpenDrawer,
}: AtlasMapViewProps) {
  const [stateFilter, setStateFilter] = useState<string>('All');
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const onSelectPinRef = useRef(onSelectPin);
  onSelectPinRef.current = onSelectPin;

  const availableStates = useMemo(() => {
    const states = new Set<string>();
    for (const d of destinations) {
      if (d.state?.trim()) states.add(d.state.trim());
    }
    return ['All', ...Array.from(states).sort((a, b) => a.localeCompare(b))];
  }, [destinations]);

  const visibleDestinations = useMemo(() => {
    const q = query.trim().toLowerCase();
    const deduped = deduplicateById(destinations);
    return deduped.filter((d) => {
      if (savedOnly && !bookmarks.includes(d.id)) return false;
      if (regionFilter !== 'All' && d.region !== regionFilter) return false;
      if (categoryFilter !== 'All' && d.category !== categoryFilter) return false;
      if (stateFilter !== 'All' && d.state.trim() !== stateFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q) ||
        d.district.toLowerCase().includes(q)
      );
    });
  }, [destinations, bookmarks, savedOnly, query, regionFilter, categoryFilter, stateFilter]);

  const mappedDestinations = useMemo(
    () =>
      visibleDestinations
        .map((dest) => ({ dest, lngLat: toLngLat(dest) }))
        .filter((item): item is { dest: Destination; lngLat: [number, number] } => item.lngLat !== null),
    [visibleDestinations],
  );

  const missingCoordCount = visibleDestinations.length - mappedDestinations.length;

  // Never show a stale marker that was filtered out
  const activeDestination = useMemo(() => {
    if (visibleDestinations.length === 0) return null;
    return visibleDestinations.find((d) => d.id === selectedId) ?? visibleDestinations[0];
  }, [visibleDestinations, selectedId]);

  const flyToIndiaView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: INDIA_CENTER,
      zoom: INDIA_DEFAULT_ZOOM,
      duration: 750,
      essential: true,
    });
  };

  const flyToDestination = (dest: Destination) => {
    const map = mapRef.current;
    const lngLat = toLngLat(dest);
    if (!map || !lngLat) return;
    map.flyTo({
      center: lngLat,
      zoom: MONUMENT_FOCUS_ZOOM,
      duration: 850,
      essential: true,
    });
  };

  const handleResetAll = () => {
    setStateFilter('All');
    onResetFilters();
    flyToIndiaView();
  };

  // Initialize MapLibre GL JS instance once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    let map: maplibregl.Map;
    try {
      maplibregl.setWorkerUrl(maplibreWorkerUrl);
      map = new maplibregl.Map({
        container,
        style: resolveMapStyleUrl(),
        center: INDIA_CENTER,
        zoom: INDIA_DEFAULT_ZOOM,
        minZoom: 3,
        maxZoom: 16,
        attributionControl: { compact: true },
      });
    } catch (err) {
      setMapLoading(false);
      setMapError(
        err instanceof Error ? err.message : 'WebGL map initialization failed in this browser.',
      );
      return;
    }

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-left');

    map.on('load', () => {
      setMapLoading(false);
      setMapError(null);
    });

    map.on('error', (e: { error?: unknown }) => {
      setMapLoading(false);
      if (!map.loaded()) {
        const msg =
          e?.error instanceof Error
            ? e.error.message
            : 'Unable to load map tiles. Please check your network connection.';
        setMapError(msg);
      }
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync MapLibre markers with filtered destinations using exact [lon, lat] coordinates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current.clear();

    for (const { dest, lngLat } of mappedDestinations) {
      const isActive = activeDestination?.id === dest.id;
      const pinColor = isActive
        ? '#1E3A5F'
        : !dest.safety.safetyVerified
          ? '#57534E'
          : dest.safety.tier === 'High'
            ? '#1B4D3E'
            : '#8A5A18';

      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', `${dest.name}, ${dest.district}, ${dest.state}`);
      el.title = `${dest.name} (${dest.state})`;
      el.className =
        'group relative flex items-center justify-center focus:outline-none cursor-pointer';
      el.style.width = isActive ? '26px' : '20px';
      el.style.height = isActive ? '26px' : '20px';

      const dot = document.createElement('span');
      dot.style.display = 'block';
      dot.style.width = isActive ? '16px' : '13px';
      dot.style.height = isActive ? '16px' : '13px';
      dot.style.borderRadius = '9999px';
      dot.style.backgroundColor = pinColor;
      dot.style.border = '2.5px solid #FAF8F4';
      dot.style.boxShadow = isActive
        ? '0 0 0 4px rgba(30, 58, 95, 0.28), 0 2px 6px rgba(0,0,0,0.28)'
        : '0 2px 5px rgba(0,0,0,0.26)';
      dot.style.transition = 'transform 150ms ease';
      el.appendChild(dot);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectPinRef.current(dest.id);
        map.flyTo({
          center: lngLat,
          zoom: Math.max(map.getZoom(), 7.5),
          duration: 650,
          essential: true,
        });
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(lngLat)
        .addTo(map);

      markersRef.current.set(dest.id, marker);
    }
  }, [mappedDestinations, activeDestination?.id]);

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8 lg:py-12">
      <div className="flex flex-col gap-4 border-b border-[#E6E0D5] pb-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">
              Interactive Geographical Map · Synced Filters
            </p>
            <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
              Indian Heritage Atlas
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#57534E]">
              Explore India’s heritage monuments plotted at their recorded coordinates across states,
              rivers, and regions. Click any marker or directory entry to inspect details.
            </p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search monuments, states..."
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
            <select
              aria-label="Filter by state"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="rounded-md border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
            >
              {availableStates.map((st) => (
                <option key={st} value={st}>
                  {st === 'All' ? 'All States / UTs' : st}
                </option>
              ))}
            </select>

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

      {destinationsError && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-md border border-[#8A5A18]/30 bg-[#F7EFE4] px-4 py-2.5 text-xs text-[#6B421C]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{destinationsError} Showing local fallback coordinates.</span>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="relative flex flex-col justify-between overflow-hidden rounded-lg border border-[#E6E0D5] bg-[#F2EFE9] p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
              {isLoadingDestinations
                ? 'Loading monuments...'
                : `${mappedDestinations.length} mapped monument${mappedDestinations.length === 1 ? '' : 's'}`}
              {missingCoordCount > 0 ? ` · ${missingCoordCount} missing coordinates` : ''}
            </span>
            <button
              type="button"
              onClick={flyToIndiaView}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-2.5 py-1 text-xs font-medium text-[#1C1917] transition-colors hover:bg-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset India View
            </button>
          </div>

          <div className="relative h-[420px] w-full overflow-hidden rounded-md border border-[#DED8CC] bg-[#ECE7DD] sm:h-[520px]">
            <div
              ref={mapContainerRef}
              aria-label="Interactive geographical map of India showing heritage monuments"
              className="h-full w-full"
            />

            {mapLoading && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#FAF8F4]/80 text-xs text-[#57534E]">
                <Loader2 className="h-5 w-5 animate-spin text-[#1E3A5F]" />
                <span>Loading geographical map of India...</span>
              </div>
            )}

            {mapError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#FAF8F4]/95 p-6 text-center">
                <AlertCircle className="h-6 w-6 text-[#8C2D2D]" />
                <p className="mt-2 font-serif text-lg font-medium text-[#1C1917]">
                  Map tiles unavailable
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#57534E]">{mapError}</p>
                <p className="mt-2 text-xs text-[#78716C]">
                  You can still browse and inspect all {visibleDestinations.length} monuments in the
                  directory.
                </p>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#DED8CC] pt-3 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1E3A5F]" aria-hidden="true" />
              Selected monument
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1B4D3E]" aria-hidden="true" />
              Verified safety
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#57534E]" aria-hidden="true" />
              Safety not yet verified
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
                  {toLngLat(activeDestination)
                    ? `${activeDestination.coordinates.lat.toFixed(4)}°N, ${activeDestination.coordinates.lon.toFixed(4)}°E`
                    : 'Coordinates unavailable'}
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
                    <Landmark className="h-3.5 w-3.5" />
                    Era &amp; Category
                  </dt>
                  <dd className="mt-1 font-medium text-[#1C1917]">
                    {activeDestination.era} · {activeDestination.category}
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-[#78716C]">
                    <Calendar className="h-3.5 w-3.5" />
                    Best Season
                  </dt>
                  <dd className="mt-1 font-medium text-[#1C1917]">
                    {activeDestination.bestSeason}
                  </dd>
                </div>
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

              <div className="mt-5 flex flex-wrap gap-2.5">
                {toLngLat(activeDestination) && (
                  <button
                    type="button"
                    onClick={() => flyToDestination(activeDestination)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F2EFE9]"
                  >
                    <LocateFixed className="h-4 w-4" />
                    Zoom to monument
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenDrawer(activeDestination.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
                >
                  Open full heritage dossier
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[#D6CEBE] bg-white p-8 text-center">
              <h2 className="font-serif text-xl font-medium text-[#1C1917]">
                No destinations match these filters
              </h2>
              <p className="mt-2 text-sm text-[#57534E]">
                Reset region, state, category, or search filters to view pins on the atlas.
              </p>
              <button
                type="button"
                onClick={handleResetAll}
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
              <ul className="mt-3 max-h-64 divide-y divide-[#DED8CC] overflow-y-auto pr-1">
                {visibleDestinations.map((dest) => {
                  const isActive = activeDestination?.id === dest.id;
                  const hasCoords = toLngLat(dest) !== null;
                  return (
                    <li key={dest.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPin(dest.id);
                          flyToDestination(dest);
                        }}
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
                            {!hasCoords ? ' · Missing coordinates' : ''}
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
