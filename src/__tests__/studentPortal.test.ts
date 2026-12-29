import { describe, expect, it } from 'vitest';
import { HERITAGE_FLASHCARDS, QUIZ_QUESTIONS } from '../data/learning';
import { evaluateExplorerBadges, getNextAchievement } from '../data/badges';
import type { ExplorerProgress } from '../types';

const EMPTY_PROGRESS: ExplorerProgress = {
  xp: 0,
  streak: 0,
  firstAttemptCorrectIds: [],
  firstAttemptWrongIds: [],
  answeredQuizIds: [],
  completedQuizIds: [],
  bookmarks: [],
  rewardedBookmarkIds: [],
  verifiedIds: [],
  safetyChecksRun: 0,
  rewardedSafetyCheckDestIds: [],
  rewardedNoteDestIds: [],
  rewardedReviewDestIds: [],
  rewardedSubmissionIds: [],
  contributionsCount: 0,
  reviewedFlashcardIds: [],
};

describe('Student Portal quiz, flashcards, and badges', () => {
  it('provides at least 20 unique quiz questions with valid options and explanations', () => {
    expect(QUIZ_QUESTIONS.length).toBeGreaterThanOrEqual(20);
    const ids = new Set(QUIZ_QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(QUIZ_QUESTIONS.length);

    for (const q of QUIZ_QUESTIONS) {
      expect(q.options.length).toBe(4);
      expect(q.correctIndex).not.toBeNull();
      expect(q.explanation?.trim().length).toBeGreaterThan(10);
    }
  });

  it('provides at least 10 unique flashcards with clear front and back text', () => {
    expect(HERITAGE_FLASHCARDS.length).toBeGreaterThanOrEqual(10);
    const ids = new Set(HERITAGE_FLASHCARDS.map((c) => c.id));
    expect(ids.size).toBe(HERITAGE_FLASHCARDS.length);

    for (const c of HERITAGE_FLASHCARDS) {
      expect(c.term.trim().length).toBeGreaterThan(1);
      expect(c.meaning.trim().length).toBeGreaterThan(10);
    }
  });

  it('uses simplified badge names and never marks badges earned before criteria are met', () => {
    const emptyBadges = evaluateExplorerBadges(EMPTY_PROGRESS);
    const titles = emptyBadges.map((b) => b.title);

    expect(titles).toContain('Student Supporter');
    expect(titles).toContain('Safety Ready');
    expect(titles).not.toContain('Peer Endorser');
    expect(titles).not.toContain('Safety Prepared');
    expect(emptyBadges.every((b) => b.unlocked === false)).toBe(true);

    const partialProgress: ExplorerProgress = {
      ...EMPTY_PROGRESS,
      bookmarks: ['gandikota-gorge'],
      completedQuizIds: ['q-chand-baori', 'q-lonar'],
    };
    const evaluated = evaluateExplorerBadges(partialProgress);
    const collector = evaluated.find((b) => b.id === 'heritage-collector')!;
    const scholar = evaluated.find((b) => b.id === 'heritage-scholar')!;

    expect(collector.unlocked).toBe(true);
    expect(collector.remainingCount).toBe(0);
    expect(scholar.unlocked).toBe(false);
    expect(scholar.currentCount).toBe(2);
    expect(scholar.remainingCount).toBe(1);

    const next = getNextAchievement(evaluated);
    expect(next?.id).toBe('student-supporter');
  });
});
