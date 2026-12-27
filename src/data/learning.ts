import type { Flashcard, QuizQuestion } from '../types';

// Correct answer indices deliberately distributed across 0, 1, 2, and 3:
// [2, 0, 3, 1, 2, 0]
export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q-chand-baori',
    prompt: 'What primary civic function did the symmetrical stepped geometry of Chand Baori in Rajasthan serve?',
    region: 'North',
    options: [
      'Royal amphitheatre for seasonal court performances',
      'Defensive subterranean moat around Abhaneri citadel',
      'Rainwater harvesting and passive desert cooling sanctuary',
      'Astronomical observatory measuring solstice shadows',
    ],
    correctIndex: 2,
    explanation:
      'Stepwells (baoris) captured scarce monsoon rainwater while their deep stone geometry lowered ambient temperatures at the lower landing levels.',
    xp: 40,
  },
  {
    id: 'q-lonar',
    prompt: 'Why is Lonar Crater Lake in Maharashtra considered geologically rare worldwide?',
    region: 'West',
    options: [
      'It is one of the few known meteor impact craters formed in basalt rock',
      'It is the highest freshwater glacier lake in the Western Ghats',
      'It connects directly to an active volcanic magma chamber',
      'It completely dries and refills during each lunar tide cycle',
    ],
    correctIndex: 0,
    explanation:
      'Formed tens of thousands of years ago inside the basaltic Deccan Plateau, Lonar holds saline-alkaline water that supports a distinctive microbial ecosystem.',
    xp: 40,
  },
  {
    id: 'q-ziro',
    prompt: 'Which sustainable practice characterizes the traditional Apatani farming landscape of Ziro Valley?',
    region: 'Northeast',
    options: [
      'Slash-and-burn shifting hillside cultivation',
      'Subsurface drip pipelines fed by snowmelt',
      'Hydroponic floating platforms across mountain lakes',
      'Low-impact paddy-cum-fish terraced wetlands',
    ],
    correctIndex: 3,
    explanation:
      'Apatani farmers integrate irrigated rice paddies with fish channels and community-managed bamboo groves without relying on heavy machinery.',
    xp: 50,
  },
  {
    id: 'q-lepakshi',
    prompt: 'Which empire patronized the 16th-century granite colonnade and hanging pillar at Lepakshi?',
    region: 'South',
    options: [
      'Chola Dynasty',
      'Vijayanagara Empire',
      'Maurya Empire',
      'Pallava Dynasty',
    ],
    correctIndex: 1,
    explanation:
      'Built in the 16th century under Vijayanagara patronage, Lepakshi preserves natural-pigment ceiling murals alongside intricately carved granite pillars.',
    xp: 40,
  },
  {
    id: 'q-majuli',
    prompt: 'What craft is famously practiced at Samaguri Satra on Majuli Island in Assam?',
    region: 'Northeast',
    options: [
      'Hand-forged bidriware silver inlay',
      'Block-printed indigo cotton kalamkari',
      'Sculpted bamboo and river-clay Mukha masks',
      'Translucent alabaster lattice carving',
    ],
    correctIndex: 2,
    explanation:
      'Monastic artisans at Samaguri craft expressive Mukha masks from bamboo strips and natural river clays for traditional Bhaona dance-dramas.',
    xp: 50,
  },
  {
    id: 'q-ilp',
    prompt: 'Which travel document should domestic Indian visitors check before entering Arunachal Pradesh?',
    region: 'Northeast',
    options: [
      'Inner Line Permit (ILP)',
      'Coastal Zone Verification Stamp',
      'Forest Reserve Driving Licence',
      'National Archive Reading Pass',
    ],
    correctIndex: 0,
    explanation:
      'An Inner Line Permit (ILP) is an official travel pass required for domestic visitors entering Arunachal Pradesh; foreign visitors should check Protected Area Permit rules.',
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
    tip: 'Dress modestly and speak softly near active prayer courtyards.',
  },
  {
    id: 'fc-3',
    term: 'Mandapa',
    origin: 'Temple Architecture',
    meaning: 'A pillared porch or assembly hall leading toward the inner sanctum, designed for dance, music, and shade.',
    tip: 'Look upward at Lepakshi’s Mukha Mandapa ceiling for surviving 16th-century frescoes.',
  },
  {
    id: 'fc-4',
    term: 'Apatani',
    origin: 'Ziro Valley, Arunachal Pradesh',
    meaning: 'An indigenous Himalayan community recognized for wet-rice farming and cooperative forestry.',
    tip: 'Ask permission before taking close-up portraits and support locally hosted stays.',
  },
  {
    id: 'fc-5',
    term: 'Hemadpanthi',
    origin: 'Maharashtra (Deccan)',
    meaning: 'Dry-masonry black basalt temple style assembled with interlocking joints without mortar.',
    tip: 'Spot star-shaped floor plans in Deccan shrines such as Daitya Sudan near Lonar.',
  },
  {
    id: 'fc-6',
    term: '112 / 1363',
    origin: 'National Travel Safety',
    meaning: 'India’s unified emergency number (112) and multilingual Tourist Helpline (1363).',
    tip: 'Verify district emergency numbers from official state tourism portals before travelling.',
  },
];

export function getExplorerRank(xp: number): { title: string; nextXp: number; level: number } {
  if (xp >= 400) return { title: 'Bharat Chronicler', nextXp: 600, level: 4 };
  if (xp >= 240) return { title: 'Heritage Steward', nextXp: 400, level: 3 };
  if (xp >= 110) return { title: 'Trail Archivist', nextXp: 240, level: 2 };
  return { title: 'Curious Nomad', nextXp: 110, level: 1 };
}
