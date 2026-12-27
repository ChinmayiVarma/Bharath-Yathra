export type Region = 'South' | 'North' | 'West' | 'East' | 'Northeast';

export type Category =
  | 'Stepwells & Architecture'
  | 'Natural Wonders'
  | 'Living Heritage'
  | 'Sacred & Coastal';

export type SafetyTier = 'High' | 'Moderate' | 'Caution' | 'Unverified';

export interface SafetyMetrics {
  safetyVerified: boolean;
  overall: number | null;
  tier: SafetyTier;
  daylight: number | null;
  soloComfort: number | null;
  connectivity: number | null;
  medicalAccess: number | null;
  terrain: 'Easy' | 'Moderate' | 'Steep' | 'Unverified';
  permitRequired?: string;
  advisories: string[];
  nearestHospital: string;
  emergencyContact: string;
}

export interface FieldNote {
  id: string;
  author: string;
  date: string;
  text: string;
  helpful: number;
}

export interface Destination {
  id: string;
  name: string;
  state: string;
  district: string;
  region: Region;
  category: Category;
  era: string;
  coordinates: {
    lat: number;
    lon: number;
  };
  elevation: string;
  bestSeason: string;
  nearestTransit: string;
  summary: string;
  narrative: string;
  highlights: string[];
  etiquette: string[];
  image?: string;
  svgMotif?: 'caves' | 'river' | 'monastery' | 'forest';
  imageCaption: string;
  verifications: number;
  contributor: string;
  isCommunityAdded?: boolean;
  isSampleData?: boolean;
  safety: SafetyMetrics;
  fieldNotes: FieldNote[];
}

export interface SafetyAlert {
  id: string;
  destinationId: string;
  destinationName: string;
  severity: 'Advisory' | 'Seasonal' | 'Weather';
  title: string;
  detail: string;
  reportedBy: string;
  reportedAt: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  region: Region;
  options: string[];
  correctIndex: number;
  explanation: string;
  xp: number;
}

export interface Flashcard {
  id: string;
  term: string;
  origin: string;
  meaning: string;
  tip: string;
}

export interface ExplorerProgress {
  xp: number;
  streak: number;
  answeredQuizIds: string[];
  completedQuizIds: string[];
  bookmarks: string[];
  rewardedBookmarkIds: string[];
  verifiedIds: string[];
  safetyChecksRun: number;
  rewardedSafetyCheckDestIds: string[];
  contributionsCount: number;
  reviewedFlashcardIds: string[];
}

export type ActiveView = 'explore' | 'map' | 'safety' | 'learn';
