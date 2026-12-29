export type HelplineCategory =
  | 'Universal Emergency'
  | 'Tourist Assistance'
  | 'Police'
  | 'Fire'
  | 'Medical / Ambulance'
  | 'Women Safety'
  | 'Child Protection';

export interface NationalHelpline {
  id: string;
  number: string;
  dialNumber: string;
  name: string;
  category: HelplineCategory;
  availability: string;
  description: string;
  sourceLabel: string;
  sourceUrl: string;
  lastVerified: string;
}

export type HelpCentreCategory =
  | 'Government Tourist Information Centre'
  | 'Tourist Police Station'
  | 'Official Emergency Response Centre';

export interface PhysicalHelpCentre {
  id: string;
  name: string;
  category: HelpCentreCategory;
  address: string;
  city: string;
  state: string;
  phone: string;
  dialPhone: string;
  email?: string;
  sourceLabel: string;
  sourceUrl: string;
  lastVerified: string;
  latitude: number | null;
  longitude: number | null;
}

export const HELPLINE_LAST_VERIFIED = '2026-12-29';

export const NATIONAL_HELPLINES: NationalHelpline[] = [
  {
    id: 'erss-112',
    number: '112',
    dialNumber: '112',
    name: 'National Emergency Response Support System (ERSS)',
    category: 'Universal Emergency',
    availability: '24×7 · Pan-India',
    description:
      'Single nationwide emergency number connecting callers to Police, Fire, Ambulance, and distress response services across India.',
    sourceLabel: '112.gov.in (Ministry of Home Affairs)',
    sourceUrl: 'https://112.gov.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
  },
  {
    id: 'tourism-1363',
    number: '1800-11-1363 / 1363',
    dialNumber: '1800111363',
    name: 'National Tourist Helpline (24×7 Multi-Lingual)',
    category: 'Tourist Assistance',
    availability: '24×7 · 365 days · 12 languages',
    description:
      'Ministry of Tourism toll-free helpline for domestic and international travellers needing travel guidance or distress assistance.',
    sourceLabel: 'tourism.gov.in (Ministry of Tourism)',
    sourceUrl: 'https://tourism.gov.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
  },
  {
    id: 'police-100',
    number: '100',
    dialNumber: '100',
    name: 'Police Emergency Control Room',
    category: 'Police',
    availability: '24×7 · Pan-India (integrated with 112)',
    description: 'Direct police emergency line across Indian states and union territories.',
    sourceLabel: '112.gov.in (MHA)',
    sourceUrl: 'https://112.gov.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
  },
  {
    id: 'ambulance-108',
    number: '108 / 102',
    dialNumber: '108',
    name: 'Medical & Ambulance Emergency',
    category: 'Medical / Ambulance',
    availability: '24×7 · State EMS',
    description:
      'Emergency ambulance and medical response (108 for emergency response, 102 for maternal/patient transport; also reachable via 112).',
    sourceLabel: 'nhm.gov.in (National Health Mission)',
    sourceUrl: 'https://nhm.gov.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
  },
  {
    id: 'fire-101',
    number: '101',
    dialNumber: '101',
    name: 'Fire & Rescue Services',
    category: 'Fire',
    availability: '24×7 · Pan-India (integrated with 112)',
    description: 'Direct fire and rescue emergency helpline.',
    sourceLabel: '112.gov.in (MHA)',
    sourceUrl: 'https://112.gov.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
  },
  {
    id: 'women-181',
    number: '181 / 1091',
    dialNumber: '181',
    name: 'Women Helpline',
    category: 'Women Safety',
    availability: '24×7 · Toll-free',
    description:
      '24-hour toll-free telecom support for women in distress (181) and police women helpline (1091).',
    sourceLabel: 'wcd.nic.in (Ministry of Women & Child Development)',
    sourceUrl: 'https://wcd.nic.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
  },
  {
    id: 'child-1098',
    number: '1098',
    dialNumber: '1098',
    name: 'Child Helpline (CHILDLINE)',
    category: 'Child Protection',
    availability: '24×7 · Toll-free',
    description: 'Emergency phone outreach service for children in need of care and protection.',
    sourceLabel: 'wcd.nic.in (Ministry of Women & Child Development)',
    sourceUrl: 'https://wcd.nic.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
  },
];

export const TOURIST_HELP_CENTRES: PhysicalHelpCentre[] = [
  {
    id: 'it-delhi',
    name: 'Indiatourism Delhi (Regional Office)',
    category: 'Government Tourist Information Centre',
    address: '88, Janpath Rd, Atul Grove Road, Janpath, Connaught Place, New Delhi – 110001',
    city: 'New Delhi',
    state: 'Delhi',
    phone: '+91-11-23320342',
    dialPhone: '+911123320342',
    email: 'goitodelhi@nic.in',
    sourceLabel: 'tourism.gov.in (Ministry of Tourism)',
    sourceUrl: 'https://tourism.gov.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
    latitude: null,
    longitude: null,
  },
  {
    id: 'it-jaipur',
    name: 'Indiatourism Jaipur',
    category: 'Government Tourist Information Centre',
    address: 'State Hotel, Khasa Kothi, Jaipur – 302001',
    city: 'Jaipur',
    state: 'Rajasthan',
    phone: '+91-141-2372200',
    dialPhone: '+911412372200',
    email: 'indtourjpr-rj@nic.in',
    sourceLabel: 'tourism.gov.in (Ministry of Tourism)',
    sourceUrl: 'https://tourism.gov.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
    latitude: null,
    longitude: null,
  },
  {
    id: 'it-mumbai',
    name: 'Indiatourism Mumbai (Regional Office)',
    category: 'Government Tourist Information Centre',
    address:
      '3rd Floor, Pratishtha Bhavan (Old CGO Building), 101 Maharshi Karve Road, Opp. Churchgate Station, Mumbai – 400020',
    city: 'Mumbai',
    state: 'Maharashtra',
    phone: '+91-22-22033144',
    dialPhone: '+912222033144',
    email: 'indiatourism.mum@nic.in',
    sourceLabel: 'tourism.gov.in (Ministry of Tourism)',
    sourceUrl: 'https://tourism.gov.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
    latitude: null,
    longitude: null,
  },
  {
    id: 'it-agra',
    name: 'Indiatourism Agra',
    category: 'Government Tourist Information Centre',
    address: '191, The Mall, Agra – 282001',
    city: 'Agra',
    state: 'Uttar Pradesh',
    phone: '+91-562-2226378',
    dialPhone: '+915622226378',
    sourceLabel: 'tourism.gov.in (Ministry of Tourism)',
    sourceUrl: 'https://tourism.gov.in',
    lastVerified: HELPLINE_LAST_VERIFIED,
    latitude: null,
    longitude: null,
  },
];

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildDirectionsUrl(centre: PhysicalHelpCentre): string {
  if (
    typeof centre.latitude === 'number' &&
    typeof centre.longitude === 'number' &&
    Number.isFinite(centre.latitude) &&
    Number.isFinite(centre.longitude)
  ) {
    return `https://www.openstreetmap.org/?mlat=${centre.latitude}&mlon=${centre.longitude}#map=16/${centre.latitude}/${centre.longitude}`;
  }
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(
    `${centre.name}, ${centre.address}, ${centre.city}, ${centre.state}`,
  )}`;
}
