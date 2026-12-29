import { useMemo } from 'react';
import { Search, Bookmark, ArrowUpRight, MapPin, ArrowLeft } from 'lucide-react';
import type { Category, Destination, Region } from '../types';
import { HERO_IMAGE } from '../data/destinations';
import { DestinationMedia } from './DestinationMedia';

interface ExploreViewProps {
  destinations: Destination[];
  bookmarks: string[];
  query: string;
  selectedRegion: 'All' | Region;
  selectedCategory: 'All' | Category;
  savedOnly: boolean;
  onQueryChange: (q: string) => void;
  onRegionChange: (r: 'All' | Region) => void;
  onCategoryChange: (c: 'All' | Category) => void;
  onSavedOnlyChange: (val: boolean) => void;
  onResetFilters: () => void;
  onSelectDestination: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onOpenMap: () => void;
  onOpenLearn: () => void;
  onGoHome?: () => void;
}

const REGIONS: ('All' | Region)[] = ['All', 'South', 'North', 'West', 'Northeast', 'East'];
const CATEGORIES: ('All' | Category)[] = [
  'All',
  'Stepwells & Architecture',
  'Natural Wonders',
  'Living Heritage',
  'Sacred & Coastal',
];

export function ExploreView({
  destinations,
  bookmarks,
  query,
  selectedRegion,
  selectedCategory,
  savedOnly,
  onQueryChange,
  onRegionChange,
  onCategoryChange,
  onSavedOnlyChange,
  onResetFilters,
  onSelectDestination,
  onToggleBookmark,
  onOpenMap,
  onOpenLearn,
  onGoHome,
}: ExploreViewProps) {
  const totalEndorsements = useMemo(
    () => destinations.reduce((acc, d) => acc + d.verifications, 0),
    [destinations],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return destinations.filter((d) => {
      if (savedOnly && !bookmarks.includes(d.id)) return false;
      if (selectedRegion !== 'All' && d.region !== selectedRegion) return false;
      if (selectedCategory !== 'All' && d.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q) ||
        d.district.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [destinations, bookmarks, savedOnly, selectedRegion, selectedCategory, query]);

  const leadDestination = filtered[0];
  const secondaryDestinations = filtered.slice(1, 4);
  const archiveDestinations = filtered.slice(4);

  return (
    <div className="w-full">
      <section className="mx-auto max-w-6xl px-6 pt-10 pb-12 sm:px-8 lg:pt-14">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              {onGoHome && (
                <button
                  type="button"
                  onClick={onGoHome}
                  className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] transition-colors hover:text-[#1E3A5F]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Homepage
                </button>
              )}
              <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">
                Sample Heritage Catalog · Prototype
              </p>
              <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.08] tracking-tight text-[#1C1917] sm:text-5xl lg:text-[3.4rem]">
                India’s hidden places, curated for responsible travel.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#57534E]">
                Explore stepwells, river islands, canyon forts, and living craft villages. Sample
                catalog entries are labelled honestly—live safety ratings are marked not yet
                verified until connected to official sources.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onOpenMap}
                className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] whitespace-nowrap shrink-0"
              >
                <MapPin className="h-4 w-4" />
                Open India Atlas
              </button>
              <button
                type="button"
                onClick={onOpenLearn}
                className="inline-flex items-center gap-1.5 border-b border-[#1C1917]/40 pb-1 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#1E3A5F] hover:text-[#1E3A5F] whitespace-nowrap shrink-0"
              >
                Start Heritage Quiz
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-lg bg-[#ECE7DD]">
              <img
                src={HERO_IMAGE}
                alt="AI-generated illustration inspired by Gandikota sandstone gorge along the Pennar River (not an actual photograph)"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <span className="pointer-events-none absolute left-3 top-3 rounded bg-[#1C1917]/75 px-2 py-0.5 text-[10px] font-medium tracking-wide text-[#FAF8F4]">
                AI illustration
              </span>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-5">
                <p className="font-serif text-sm italic text-[#FAF8F4]">
                  AI-generated illustration inspired by Gandikota Gorge &amp; Fort, Andhra Pradesh
                  (not an actual photograph)
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-6 border-y border-[#E6E0D5] py-5 sm:grid-cols-4">
          <div>
            <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
              {destinations.length}
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">Catalog destinations (sample)</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
              {totalEndorsements}
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">Session peer endorsements</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
              {filtered.length}
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">Matching current filters</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
              112 / 1363
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">National helplines</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20 sm:px-8">
        <div className="flex flex-col gap-4 border-b border-[#E6E0D5] pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="search"
              aria-label="Search destinations by name, district, or state"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search place, district, state..."
              className="w-full rounded-md border border-[#D6CEBE] bg-white py-2 pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F2EFE9] p-1">
              {REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => onRegionChange(region)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedRegion === region
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {region}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onSavedOnlyChange(!savedOnly)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                savedOnly
                  ? 'border-[#1E3A5F] bg-[#1E3A5F] text-[#FAF8F4]'
                  : 'border-[#D6CEBE] bg-transparent text-[#1C1917] hover:bg-[#F2EFE9]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" fill={savedOnly ? 'currentColor' : 'none'} />
              Saved ({bookmarks.length})
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => onCategoryChange(category)}
              className={`border-b pb-1 transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === category
                  ? 'border-[#1E3A5F] font-medium text-[#1E3A5F]'
                  : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-16 rounded-lg border border-dashed border-[#D6CEBE] py-16 text-center">
            <h2 className="font-serif text-2xl font-medium text-[#1C1917]">No matching destinations</h2>
            <p className="mt-2 text-sm text-[#57534E]">
              Try clearing your search term, region, category, or saved filter.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-5 rounded-md border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F2EFE9]"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="mt-10 space-y-14">
            {leadDestination && (
              <article
                role="button"
                tabIndex={0}
                aria-label={`Open dossier for ${leadDestination.name}, ${leadDestination.state}`}
                className="group grid cursor-pointer grid-cols-1 items-center gap-8 border-b border-[#E6E0D5] pb-12 lg:grid-cols-12"
                onClick={() => onSelectDestination(leadDestination.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDestination(leadDestination.id);
                  }
                }}
              >
                <div className="lg:col-span-7">
                  <DestinationMedia
                    destination={leadDestination}
                    aspectClass="aspect-[16/10]"
                    className="rounded-lg"
                  />
                </div>
                <div className="lg:col-span-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                    <span>{leadDestination.region} India</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadDestination.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Safety: {leadDestination.safety.safetyVerified ? leadDestination.safety.tier : 'Not yet verified'}
                    </span>
                  </div>
                  <h2 className="mt-3 font-serif text-3xl font-medium tracking-tight text-[#1C1917] group-hover:text-[#1E3A5F]">
                    {leadDestination.name}
                  </h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
                    {leadDestination.summary}
                  </p>
                  <p className="mt-5 font-mono text-xs text-[#57534E] tabular-nums">
                    {leadDestination.district}, {leadDestination.state} · {leadDestination.bestSeason}
                  </p>
                  <div className="mt-6 flex items-center gap-5">
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-[#1E3A5F]">
                      Read dossier
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleBookmark(leadDestination.id);
                      }}
                      className="inline-flex items-center gap-1.5 text-sm text-[#57534E] hover:text-[#1C1917]"
                    >
                      <Bookmark
                        className="h-4 w-4"
                        fill={bookmarks.includes(leadDestination.id) ? 'currentColor' : 'none'}
                      />
                      {bookmarks.includes(leadDestination.id) ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>
              </article>
            )}

            {secondaryDestinations.length > 0 && (
              <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-3">
                {secondaryDestinations.map((dest) => {
                  const isSaved = bookmarks.includes(dest.id);
                  return (
                    <article
                      key={dest.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Open dossier for ${dest.name}, ${dest.state}`}
                      onClick={() => onSelectDestination(dest.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectDestination(dest.id);
                        }
                      }}
                      className="group flex cursor-pointer flex-col"
                    >
                      <DestinationMedia destination={dest} className="rounded-lg" />
                      <div className="mt-4 flex items-center justify-between gap-2 text-xs text-[#57534E]">
                        <span className="truncate">
                          {dest.district}, {dest.state}
                        </span>
                        <button
                          type="button"
                          aria-label={isSaved ? `Remove ${dest.name} from saved` : `Save ${dest.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleBookmark(dest.id);
                          }}
                          className="shrink-0 text-[#57534E] hover:text-[#1E3A5F]"
                        >
                          <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                      <h3 className="mt-2 font-serif text-xl font-medium text-[#1C1917] group-hover:text-[#1E3A5F]">
                        {dest.name}
                      </h3>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#57534E]">
                        {dest.summary}
                      </p>
                      <p className="mt-auto pt-4 font-mono text-xs text-[#57534E] tabular-nums">
                        {dest.safety.overall !== null
                          ? `Safety ${dest.safety.overall}/100`
                          : 'Safety: Not yet verified'}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}

            {archiveDestinations.length > 0 && (
              <section className="border-t border-[#E6E0D5] pt-12">
                <h2 className="font-serif text-2xl font-medium text-[#1C1917]">
                  More from the Archive
                </h2>
                <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                  {archiveDestinations.map((dest) => (
                    <article
                      key={dest.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Open dossier for ${dest.name}, ${dest.state}`}
                      onClick={() => onSelectDestination(dest.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectDestination(dest.id);
                        }
                      }}
                      className="group flex cursor-pointer flex-col border-b border-[#E6E0D5] pb-6"
                    >
                      <DestinationMedia destination={dest} className="rounded-md" />
                      <p className="mt-3 text-xs text-[#57534E]">
                        {dest.district}, {dest.state}
                      </p>
                      <h3 className="mt-1 font-serif text-lg font-medium text-[#1C1917] group-hover:text-[#1E3A5F]">
                        {dest.name}
                      </h3>
                      <p className="mt-1.5 font-mono text-xs text-[#57534E] tabular-nums">
                        {dest.safety.safetyVerified ? `Safety: ${dest.safety.tier}` : 'Safety: Unverified'}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
