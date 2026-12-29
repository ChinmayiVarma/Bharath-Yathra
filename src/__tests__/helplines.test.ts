import { describe, expect, it } from 'vitest';
import {
  NATIONAL_HELPLINES,
  TOURIST_HELP_CENTRES,
  buildDirectionsUrl,
  haversineKm,
} from '../data/helplines';

describe('Indian Emergency Helplines & Tourist Assistance Centres (src/data/helplines.ts)', () => {
  it('includes verified national helplines 112 and 1363 and excludes unverified 122/163', () => {
    const numbers = NATIONAL_HELPLINES.map((h) => h.number);
    expect(numbers).toContain('112');
    expect(numbers.some((n) => n.includes('1363'))).toBe(true);
    expect(numbers.some((n) => n.includes('122') || n.includes('163'))).toBe(false);
  });

  it('includes only verified physical centres with non-empty addresses, phones, and sources', () => {
    expect(TOURIST_HELP_CENTRES.length).toBeGreaterThanOrEqual(3);
    for (const c of TOURIST_HELP_CENTRES) {
      expect(c.name.trim().length).toBeGreaterThan(3);
      expect(c.address.trim().length).toBeGreaterThan(10);
      expect(c.phone.trim().length).toBeGreaterThan(5);
      expect(c.sourceUrl).toMatch(/^https:\/\//);
    }
  });

  it('computes accurate haversine distance and address-based directions URLs', () => {
    // Delhi (28.6139, 77.2090) to Agra (27.1767, 78.0081) is ~178 km
    const dist = haversineKm(28.6139, 77.209, 27.1767, 78.0081);
    expect(dist).toBeGreaterThan(165);
    expect(dist).toBeLessThan(195);

    const delhiOffice = TOURIST_HELP_CENTRES[0];
    const url = buildDirectionsUrl(delhiOffice);
    expect(url).toContain('openstreetmap.org/search?query=');
    expect(url).toContain('Janpath');
  });
});
