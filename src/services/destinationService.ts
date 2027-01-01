import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { INITIAL_DESTINATIONS } from '../data/destinations';
import type { Category, Destination, Region } from '../types';

export interface DbDestinationRow {
  id: number;
  name: string;
  state: string | null;
  district: string | null;
  category: string | null;
  terrain: string | null;
  description: string | null;
  history: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  nearest_transit: string | null;
  image_url: string | null;
  verification_status?: string | null;
  safety_status?: string | null;
  status?: string | null;
}

export interface DestinationsFetchResult {
  destinations: Destination[];
  source: 'supabase' | 'fallback';
  error: string | null;
}

const STATE_TO_REGION: Record<string, Region> = {
  'andhra pradesh': 'South',
  karnataka: 'South',
  kerala: 'South',
  'tamil nadu': 'South',
  telangana: 'South',
  puducherry: 'South',
  rajasthan: 'North',
  delhi: 'North',
  haryana: 'North',
  'himachal pradesh': 'North',
  'jammu and kashmir': 'North',
  ladakh: 'North',
  punjab: 'North',
  'uttar pradesh': 'North',
  uttarakhand: 'North',
  chandigarh: 'North',
  maharashtra: 'West',
  gujarat: 'West',
  goa: 'West',
  'madhya pradesh': 'West',
  'dadra and nagar haveli and daman and diu': 'West',
  'west bengal': 'East',
  odisha: 'East',
  bihar: 'East',
  jharkhand: 'East',
  chhattisgarh: 'East',
  'andaman and nicobar islands': 'East',
  assam: 'Northeast',
  'arunachal pradesh': 'Northeast',
  manipur: 'Northeast',
  meghalaya: 'Northeast',
  mizoram: 'Northeast',
  nagaland: 'Northeast',
  sikkim: 'Northeast',
  tripura: 'Northeast',
};

const VALID_CATEGORIES: readonly Category[] = [
  'Stepwells & Architecture',
  'Natural Wonders',
  'Living Heritage',
  'Sacred & Coastal',
];

function parseNumericCoord(val: number | string | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(num) ? num : null;
}

/**
 * Validates that a latitude/longitude pair is finite, non-zero, and within geographic bounds.
 * Returns false for missing, null, NaN, or (0, 0) coordinates so misleading markers are never plotted.
 */
export function hasValidCoordinates(lat: number | null | undefined, lon: number | null | undefined): boolean {
  if (typeof lat !== 'number' || typeof lon !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (lat === 0 && lon === 0) return false;
  return lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

/**
 * Converts a Destination's coordinates to MapLibre GL JS `[longitude, latitude]` order.
 */
export function toLngLat(dest: Destination): [number, number] | null {
  const lat = dest.coordinates?.lat;
  const lon = dest.coordinates?.lon;
  if (!hasValidCoordinates(lat, lon)) return null;
  return [lon, lat];
}

function resolveRegion(state: string | null | undefined, fallback?: Region): Region {
  if (state) {
    const mapped = STATE_TO_REGION[state.trim().toLowerCase()];
    if (mapped) return mapped;
  }
  return fallback ?? 'South';
}

function resolveCategory(raw: string | null | undefined, fallback?: Category): Category {
  if (raw) {
    const matched = VALID_CATEGORIES.find((c) => c.toLowerCase() === raw.trim().toLowerCase());
    if (matched) return matched;
  }
  return fallback ?? 'Living Heritage';
}

function resolveTerrain(raw: string | null | undefined): Destination['safety']['terrain'] {
  if (raw === 'Easy' || raw === 'Moderate' || raw === 'Steep') return raw;
  return 'Unverified';
}

/**
 * Maps a `public.destinations` database row to the UI `Destination` type,
 * preserving any matching local seed metadata when DB fields are sparse.
 */
export function mapDestinationRow(row: DbDestinationRow): Destination {
  const normalizedName = row.name.trim().toLowerCase();
  const seed = INITIAL_DESTINATIONS.find(
    (d) =>
      d.name.trim().toLowerCase() === normalizedName ||
      d.name.trim().toLowerCase().startsWith(normalizedName),
  );

  const dbLat = parseNumericCoord(row.latitude);
  const dbLon = parseNumericCoord(row.longitude);
  const hasDbCoords = hasValidCoordinates(dbLat, dbLon);

  const lat = hasDbCoords ? (dbLat as number) : Number.NaN;
  const lon = hasDbCoords ? (dbLon as number) : Number.NaN;

  const rawVerification = (row.verification_status ?? row.status ?? '').trim().toLowerCase();
  const isSampleRecord = rawVerification === 'sample' || (seed?.isSampleData ?? false);
  const isSafetyVerified = (row.safety_status ?? '').trim().toLowerCase() === 'verified';

  return {
    id: seed?.id ?? `db-${row.id}`,
    name: row.name,
    state: row.state?.trim() || seed?.state || 'India',
    district: row.district?.trim() || seed?.district || 'Not specified',
    region: resolveRegion(row.state, seed?.region),
    category: resolveCategory(row.category, seed?.category),
    era: seed?.era ?? 'Not specified',
    coordinates: { lat, lon },
    elevation: seed?.elevation ?? 'Not specified',
    bestSeason: seed?.bestSeason ?? 'October – March',
    nearestTransit: row.nearest_transit?.trim() || seed?.nearestTransit || 'Information unavailable',
    summary: row.description?.trim() || seed?.summary || 'Heritage destination record.',
    narrative: row.history?.trim() || row.description?.trim() || seed?.narrative || '',
    highlights: seed?.highlights ?? [],
    etiquette: seed?.etiquette ?? [],
    image: row.image_url?.trim() || seed?.image,
    isGeneratedIllustration: row.image_url ? false : seed?.isGeneratedIllustration,
    svgMotif: seed?.svgMotif,
    imageCaption: seed?.imageCaption ?? row.name,
    verifications: seed?.verifications ?? 0,
    contributor: seed?.contributor ?? 'Bharat Yathra Catalog',
    isSampleData: isSampleRecord,
    safety: seed?.safety ?? {
      safetyVerified: isSafetyVerified,
      overall: null,
      tier: 'Unverified',
      daylight: null,
      soloComfort: null,
      connectivity: null,
      medicalAccess: null,
      terrain: resolveTerrain(row.terrain),
      advisories: [],
      nearestHospital: 'Information unavailable — not yet verified',
      emergencyContact: '112 (National Emergency) · 1363 (Tourist Helpline)',
    },
    fieldNotes: seed?.fieldNotes ?? [],
  };
}

/**
 * Fetches approved destinations from Supabase when configured,
 * falling back to `INITIAL_DESTINATIONS` when Supabase is unavailable.
 */
export async function fetchApprovedDestinations(): Promise<DestinationsFetchResult> {
  if (!isSupabaseConfigured() || !supabase) {
    return {
      destinations: INITIAL_DESTINATIONS,
      source: 'fallback',
      error: null,
    };
  }

  try {
    const { data, error } = await supabase
      .from('destinations')
      .select(
        'id, name, state, district, category, terrain, description, history, latitude, longitude, nearest_transit, image_url, verification_status, safety_status',
      )
      .in('verification_status', ['approved', 'sample'])
      .order('id', { ascending: true });

    if (error) {
      return {
        destinations: INITIAL_DESTINATIONS,
        source: 'fallback',
        error: `Failed to load destinations from database: ${error.message}`,
      };
    }

    if (!data || data.length === 0) {
      return {
        destinations: INITIAL_DESTINATIONS,
        source: 'fallback',
        error: null,
      };
    }

    const mapped = (data as DbDestinationRow[]).map((row) => {
      const dest = mapDestinationRow(row);
      if (!hasValidCoordinates(dest.coordinates.lat, dest.coordinates.lon)) {
        const seedMatch = INITIAL_DESTINATIONS.find((s) => s.id === dest.id);
        if (seedMatch) {
          return { ...dest, coordinates: seedMatch.coordinates };
        }
      }
      return dest;
    });

    const existingIds = new Set(mapped.map((d) => d.id));
    for (const seed of INITIAL_DESTINATIONS) {
      if (!existingIds.has(seed.id)) {
        mapped.push(seed);
      }
    }

    return {
      destinations: mapped,
      source: 'supabase',
      error: null,
    };
  } catch (err) {
    return {
      destinations: INITIAL_DESTINATIONS,
      source: 'fallback',
      error: err instanceof Error ? err.message : 'Unexpected error loading destinations.',
    };
  }
}
