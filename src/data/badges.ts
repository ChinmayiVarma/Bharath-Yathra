import type { ExplorerProgress } from '../types';

export interface ExplorerBadgeDefinition {
  id: string;
  title: string;
  previousTerm?: string;
  shortRequirement: string;
  meaning: string;
  whyUseful: string;
  howToEarn: string;
  example: string;
  targetCount: number;
  getCurrentCount: (progress: ExplorerProgress) => number;
  persistenceNote: string;
}

export interface EvaluatedBadge extends ExplorerBadgeDefinition {
  currentCount: number;
  remainingCount: number;
  unlocked: boolean;
}

export const EXPLORER_BADGES: ExplorerBadgeDefinition[] = [
  {
    id: 'heritage-collector',
    title: 'Heritage Collector',
    previousTerm: 'Field Archivist',
    shortRequirement: 'Bookmark at least 1 destination',
    meaning:
      'You saved a heritage site to your personal reading and travel list so you can revisit it anytime.',
    whyUseful:
      'Helps you organize places you want to study or visit and keeps track of your +5 XP bookmark reward.',
    howToEarn:
      'Open Explore or Indian Atlas and click the Save / Bookmark button on at least 1 destination.',
    example:
      'Click "Save" on Chand Baori Stepwell in Explore to unlock this badge.',
    targetCount: 1,
    getCurrentCount: (p) => p.bookmarks.length,
    persistenceNote:
      'Tracked in local prototype storage; connects to public.bookmarks when Supabase Auth is active.',
  },
  {
    id: 'student-supporter',
    title: 'Student Supporter',
    previousTerm: 'Peer Endorser',
    shortRequirement: 'Support (endorse) at least 1 destination entry',
    meaning:
      'In simple words, endorsing means confirming that a heritage entry is helpful and worth recommending to other learners.',
    whyUseful:
      'Encourages students to review destination dossiers carefully and highlight accurate cultural entries.',
    howToEarn:
      'Open any destination dossier and click the Endorse / Verify entry button once.',
    example:
      'Open Gandikota Gorge & Fort and click "Endorse Entry" after reading its historical summary.',
    targetCount: 1,
    getCurrentCount: (p) => p.verifiedIds.length,
    persistenceNote: 'Tracked in local browser storage in the current prototype.',
  },
  {
    id: 'safety-ready',
    title: 'Safety Ready',
    previousTerm: 'Safety Prepared',
    shortRequirement: 'Run at least 1 travel safety check',
    meaning:
      'You reviewed travel conditions, terrain notes, and official emergency numbers (112 / 1363) before a trip.',
    whyUseful:
      'Builds responsible travel habits and awards +15 XP on your first check per destination.',
    howToEarn:
      'Go to the Safety page, choose a destination and travel profile, and click "Generate Preparedness Checklist".',
    example:
      'Select Ziro Valley as a Solo traveller in Safety and generate your checklist.',
    targetCount: 1,
    getCurrentCount: (p) => p.safetyChecksRun,
    persistenceNote: 'Tracked in local browser storage in the current prototype.',
  },
  {
    id: 'heritage-scholar',
    title: 'Heritage Scholar',
    shortRequirement: 'Answer 3 unique quiz questions correctly',
    meaning:
      'Demonstrates steady knowledge across India’s architecture, geology, and living traditions.',
    whyUseful:
      'Tracks genuine learning—repeating the same question does not count twice or duplicate XP.',
    howToEarn:
      'Answer at least 3 different quiz questions correctly in the Heritage Discovery quiz.',
    example:
      'Complete 3 unique questions across North, South, or Northeast India topics.',
    targetCount: 3,
    getCurrentCount: (p) => p.completedQuizIds.length,
    persistenceNote:
      'Tracked locally; designed to sync with public.user_progress (one_quiz_points_per_user).',
  },
  {
    id: 'place-contributor',
    title: 'Place Contributor',
    previousTerm: 'Atlas Contributor',
    shortRequirement: 'Submit at least 1 destination for review',
    meaning:
      'You shared a lesser-known heritage site with coordinates and references for moderator verification.',
    whyUseful:
      'Helps expand India’s heritage catalog responsibly with community-sourced knowledge.',
    howToEarn:
      'Complete Contributor verification on your account and submit at least 1 destination.',
    example:
      'Submit a local stepwell or heritage monument with GPS coordinates and a cited source.',
    targetCount: 1,
    getCurrentCount: (p) => p.contributionsCount,
    persistenceNote:
      'Tracked locally; maps to public.destination_submissions when Supabase Auth is active.',
  },
  {
    id: 'flashcard-explorer',
    title: 'Flashcard Explorer',
    previousTerm: 'Cultural Reader',
    shortRequirement: 'Review 3 unique heritage flashcards',
    meaning:
      'You flipped and studied at least 3 cultural terms and field tips from the flashcard deck.',
    whyUseful:
      'Builds quick familiarity with Indian architectural, ecological, and travel safety terms.',
    howToEarn:
      'Tap to reveal the meaning on at least 3 different flashcards in the Field Deck.',
    example:
      'Flip "Baori / Vav", "Satra", and "Mandapa" to learn their meanings and earn +10 XP each.',
    targetCount: 3,
    getCurrentCount: (p) => p.reviewedFlashcardIds.length,
    persistenceNote:
      'Tracked locally; maps to public.user_progress (one_flashcard_points_per_user).',
  },
];

export function evaluateExplorerBadges(progress: ExplorerProgress): EvaluatedBadge[] {
  return EXPLORER_BADGES.map((badge) => {
    const rawCount = Math.max(0, badge.getCurrentCount(progress));
    const currentCount = Math.min(rawCount, badge.targetCount);
    const remainingCount = Math.max(0, badge.targetCount - rawCount);
    return {
      ...badge,
      currentCount,
      remainingCount,
      unlocked: rawCount >= badge.targetCount,
    };
  });
}

export function getNextAchievement(badges: EvaluatedBadge[]): EvaluatedBadge | null {
  return badges.find((b) => !b.unlocked) ?? null;
}
