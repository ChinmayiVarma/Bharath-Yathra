import type { Flashcard, QuizQuestion } from '../types';

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q-chand-baori',
    prompt: 'What primary civic function did the 3,500 symmetrical steps of Chand Baori in Rajasthan serve?',
    region: 'North',
    options: [
      'Royal amphitheatre for seasonal court performances',
      'Rainwater harvesting and passive desert cooling sanctuary',
      'Defensive subterranean moat around Abhaneri citadel',
      'Astronomical observatory measuring solstice shadows',
    ],
    correctIndex: 1,
    explanation:
      'Stepwells (baoris) captured scarce monsoon water while their deep stone geometry dropped ambient temperatures by several degrees at the lower landing levels.',
    xp: 40,
  },
  {
    id: 'q-lonar',
    prompt: 'Why is Lonar Crater Lake in Maharashtra considered geologically rare worldwide?',
    region: 'West',
    options: [
      'It is the highest freshwater glacier lake in the Western Ghats',
      'It is one of only four known meteor impact craters in basalt rock',
      'It connects directly to an underground volcanic magma chamber',
      'It completely dries and refills during each lunar tide cycle',
    ],
    correctIndex: 1,
    explanation:
      'Formed roughly 52,000 years ago inside the basaltic Deccan Plateau, Lonar is both saline and alkaline—preserving an unusual microbial ecosystem.',
    xp: 40,
  },
  {
    id: 'q-ziro',
    prompt: 'Which sustainable practice defines the traditional Apatani farming landscape of Ziro Valley?',
    region: 'Northeast',
    options: [
      'Slash-and-burn shifting hillside cultivation',
      'Zero-machinery paddy-cum-fish terraced wetlands',
      'Subsurface drip pipelines fed by snowmelt',
      'Hydroponic floating platforms across mountain lakes',
    ],
    correctIndex: 1,
    explanation:
      'Apatani farmers integrate irrigated rice paddies with fish channels and community-managed bamboo groves without relying on draft animals or heavy machinery.',
    xp: 50,
  },
  {
    id: 'q-lepakshi',
    prompt: 'Which empire commissioned the 16th-century granite colonnade and hanging pillar at Lepakshi?',
    region: 'South',
    options: [
      'Chola Dynasty',
      'Vijayanagara Empire',
      'Maurya Empire',
      'Pallava Dynasty',
    ],
    correctIndex: 1,
    explanation:
      'Built in 1538 under Virupanna and Veeranna during the Vijayanagara era, Lepakshi preserves vibrant natural-pigment ceiling frescoes alongside masterwork stone masonry.',
    xp: 40,
  },
  {
    id: 'q-majuli',
    prompt: 'What craft is famously practiced inside Samaguri Satra on Majuli Island in Assam?',
    region: 'Northeast',
    options: [
      'Hand-forged bidriware silver inlay',
      'Sculpted bamboo and river-clay Mukha masks',
      'Block-printed indigo cotton kalamkari',
      'Translucent alabaster lattice carving',
    ],
    correctIndex: 1,
    explanation:
      'Monastic artisans at Samaguri craft expressive Mukha masks from bamboo strips, cow dung, and natural river clays for traditional Bhaona dance-dramas.',
    xp: 50,
  },
  {
    id: 'q-ilp',
    prompt: 'Which document should domestic Indian travellers obtain before entering Ziro Valley in Arunachal Pradesh?',
    region: 'Northeast',
    options: [
      'Coastal Zone Verification Stamp',
      'Inner Line Permit (ILP)',
      'Forest Reserve Driving Licence',
      'National Archive Reading Pass',
    ],
    correctIndex: 1,
    explanation:
      'An Inner Line Permit (ILP) is an official travel pass required for domestic visitors entering Arunachal Pradesh and certain other protected Northeast states.',
    xp: 40,
  },
];

export const HERITAGE_FLASHCARDS: Flashcard[] = [
  {
    id: 'fc-1',
    term: 'Baori / Vav',
    origin: 'North & West India',
    meaning: 'Subterranean stepwell built to store rainwater and provide shaded community gathering galleries.',
    tip: 'Pronounced bow-ree. Often features inverted-temple carving beneath ground level.',
  },
  {
    id: 'fc-2',
    term: 'Satra',
    origin: 'Assam (Majuli)',
    meaning: 'A neo-Vaishnavite monastic centre preserving classical music, manuscript painting, and Bhaona theatre.',
    tip: 'Visitors are warmly welcomed; dress modestly and speak softly near prayer courtyards.',
  },
  {
    id: 'fc-3',
    term: 'Mandapa',
    origin: 'Temple Architecture',
    meaning: 'A pillared porch or assembly hall leading toward the inner sanctum, designed for dance, music, and shade.',
    tip: 'Look upward at Lepakshi’s Mukha Mandapa ceiling to spot surviving 16th-century frescoes.',
  },
  {
    id: 'fc-4',
    term: 'Apatani',
    origin: 'Ziro Valley, Arunachal Pradesh',
    meaning: 'An indigenous Himalayan community celebrated for sustainable wet-rice farming and cooperative forestry.',
    tip: 'Ask permission before taking close-up portraits and support locally hosted stays.',
  },
  {
    id: 'fc-5',
    term: 'Hemadpanthi',
    origin: 'Maharashtra (Deccan)',
    meaning: 'Dry-masonry black basalt temple style assembled with interlocking joints without mortar.',
    tip: 'Spot star-shaped floor plans around Lonar Crater’s Daitya Sudan Temple.',
  },
  {
    id: 'fc-6',
    term: '1363 / 112',
    origin: 'National Travel Safety',
    meaning: 'India’s multilingual Tourist Helpline (1363) and unified nationwide emergency number (112).',
    tip: 'Save offline regional hospital numbers before venturing into low-connectivity hill or canyon routes.',
  },
];

export function getExplorerRank(xp: number): { title: string; nextXp: number; level: number } {
  if (xp >= 400) return { title: 'Bharat Chronicler', nextXp: 600, level: 4 };
  if (xp >= 240) return { title: 'Heritage Steward', nextXp: 400, level: 3 };
  if (xp >= 110) return { title: 'Trail Archivist', nextXp: 240, level: 2 };
  return { title: 'Curious Nomad', nextXp: 110, level: 1 };
}
