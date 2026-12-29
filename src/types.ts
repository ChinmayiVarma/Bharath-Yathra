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

export type FieldNoteAuthorKind = 'account' | 'guest' | 'legacy' | 'sample';

export interface FieldNote {
  id: string;
  authorId: string | null;
  author: string;
  authorKind: FieldNoteAuthorKind;
  date: string;
  editedAt?: string;
  text: string;
  helpful: number;
}

export interface AlertModerationHistoryEntry {
  id: string;
  moderatorId: string;
  moderatorName: string;
  moderatorRole: 'super_admin' | 'govt_admin';
  previousStatus: 'Pending Review' | 'Approved' | 'Rejected';
  newStatus: 'Pending Review' | 'Approved' | 'Rejected';
  note: string;
  timestamp: string;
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
  isGeneratedIllustration?: boolean;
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
  state: string;
  severity: 'Advisory' | 'Seasonal' | 'Weather';
  title: string;
  detail: string;
  reportedBy: string;
  submittedById: string;
  sourceType: 'sample' | 'community' | 'official_demo';
  status: 'Pending Review' | 'Approved' | 'Rejected';
  moderatorNote?: string;
  moderatedBy?: string;
  reportedAt: string;
  expiresAt?: string; // ISO timestamp after which the alert stops appearing publicly
  moderationHistory: AlertModerationHistoryEntry[];
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  region: Region | string;
  options: string[];
  correctIndex: number | null;
  explanation: string | null;
  xp: number;
  destinationId?: number;
  difficulty?: string;
}

export interface Flashcard {
  id: string;
  term: string;
  origin: string;
  meaning: string;
  tip?: string;
  xp?: number;
  destinationId?: number;
}

export interface ExplorerProgress {
  xp: number;
  streak: number;
  firstAttemptCorrectIds: string[];
  firstAttemptWrongIds: string[];
  answeredQuizIds: string[];
  completedQuizIds: string[];
  bookmarks: string[];
  rewardedBookmarkIds: string[];
  verifiedIds: string[];
  safetyChecksRun: number;
  rewardedSafetyCheckDestIds: string[];
  rewardedNoteDestIds: string[];
  rewardedReviewDestIds: string[];
  rewardedSubmissionIds: string[];
  contributionsCount: number;
  reviewedFlashcardIds: string[];
}

export type ActiveView = 'explore' | 'map' | 'safety' | 'learn';
