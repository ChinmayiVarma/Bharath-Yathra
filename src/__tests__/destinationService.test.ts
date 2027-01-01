import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  hasValidCoordinates,
  mapDestinationRow,
  toLngLat,
} from '../services/destinationService';
import { INITIAL_DESTINATIONS } from '../data/destinations';

describe('destinationService (src/services/destinationService.ts)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('validates coordinate pairs and rejects missing, NaN, or (0,0) coordinates', () => {
    expect(hasValidCoordinates(14.8152, 78.2856)).toBe(true);
    expect(hasValidCoordinates(null, 78.2856)).toBe(false);
    expect(hasValidCoordinates(Number.NaN, 78.2856)).toBe(false);
    expect(hasValidCoordinates(0, 0)).toBe(false);
    expect(hasValidCoordinates(95, 78)).toBe(false);
    expect(hasValidCoordinates(20, 190)).toBe(false);
  });

  it('converts Destination coordinates to MapLibre [longitude, latitude] order', () => {
    const gandikota = INITIAL_DESTINATIONS.find((d) => d.id === 'gandikota-gorge')!;
    expect(toLngLat(gandikota)).toEqual([78.2856, 14.8152]);

    const missingCoords = {
      ...gandikota,
      coordinates: { lat: Number.NaN, lon: Number.NaN },
    };
    expect(toLngLat(missingCoords)).toBeNull();
  });

  it('maps database destination rows with exact coordinates and avoids fabricating missing ones', () => {
    const withCoords = mapDestinationRow({
      id: 1,
      name: 'Gandikota',
      state: 'Andhra Pradesh',
      district: 'YSR Kadapa',
      category: 'Natural Wonders',
      terrain: 'Moderate',
      description: 'Red sandstone canyon along the Pennar River.',
      history: '13th-century fort.',
      latitude: '14.8152',
      longitude: '78.2856',
      nearest_transit: 'Muddanuru Railway',
      image_url: null,
      verification_status: 'approved',
    });

    expect(withCoords.coordinates).toEqual({ lat: 14.8152, lon: 78.2856 });
    expect(toLngLat(withCoords)).toEqual([78.2856, 14.8152]);
    expect(withCoords.region).toBe('South');

    const withoutCoords = mapDestinationRow({
      id: 2,
      name: 'Chand Baori Stepwell',
      state: 'Rajasthan',
      district: 'Dausa',
      category: null,
      terrain: null,
      description: null,
      history: null,
      latitude: null,
      longitude: null,
      nearest_transit: null,
      image_url: null,
      verification_status: 'sample',
    });

    expect(toLngLat(withoutCoords)).toBeNull();
  });

  it('falls back to INITIAL_DESTINATIONS when Supabase is not configured', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.resetModules();

    const { fetchApprovedDestinations } = await import('../services/destinationService');
    const result = await fetchApprovedDestinations();

    expect(result.source).toBe('fallback');
    expect(result.error).toBeNull();
    expect(result.destinations).toEqual(INITIAL_DESTINATIONS);
    expect(result.destinations).toHaveLength(8);
  });

  it('restores all eight heritage destinations with valid coordinates when Supabase returns empty or partial rows', async () => {
    const partialRows = [
      {
        id: 1,
        name: 'Gandikota',
        state: 'Andhra Pradesh',
        district: 'YSR Kadapa',
        category: null,
        terrain: null,
        description: null,
        history: null,
        latitude: null,
        longitude: null,
        nearest_transit: null,
        image_url: null,
        verification_status: 'sample',
        safety_status: null,
      },
    ];
    const order = vi.fn().mockResolvedValue({ data: partialRows, error: null });
    const inFn = vi.fn(() => ({ order }));
    const select = vi.fn(() => ({ in: inFn }));
    const from = vi.fn(() => ({ select }));

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { from },
    }));
    vi.resetModules();

    const { fetchApprovedDestinations } = await import('../services/destinationService');
    const result = await fetchApprovedDestinations();

    expect(result.error).toBeNull();
    expect(result.destinations).toHaveLength(8);
    expect(result.destinations.map((d) => d.id)).toEqual(
      expect.arrayContaining([
        'gandikota-gorge',
        'chand-baori',
        'ziro-valley',
        'lepakshi-temple',
        'lonar-crater',
        'dhanushkodi',
        'majuli-island',
        'badami-caves',
      ]),
    );
    for (const dest of result.destinations) {
      expect(toLngLat(dest)).not.toBeNull();
    }

    // Also verify empty Supabase response falls back to all 8 heritage destinations
    order.mockResolvedValueOnce({ data: [], error: null });
    const emptyResult = await fetchApprovedDestinations();
    expect(emptyResult.source).toBe('fallback');
    expect(emptyResult.destinations).toHaveLength(8);
    for (const dest of emptyResult.destinations) {
      expect(toLngLat(dest)).not.toBeNull();
    }
  });
});
