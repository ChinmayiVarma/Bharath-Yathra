import { afterEach, describe, expect, it, vi } from 'vitest';
import { mapFlashcardRow, mapQuizQuestionRow } from '../services/learningService';
import { HERITAGE_FLASHCARDS, QUIZ_QUESTIONS } from '../data/learning';

describe('learningService (src/services/learningService.ts)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('falls back to local learning data when Supabase is not configured', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.resetModules();

    const { fetchLearningContent } = await import('../services/learningService');
    const result = await fetchLearningContent();

    expect(result.source).toBe('fallback');
    expect(result.error).toBeNull();
    expect(result.questions).toEqual(QUIZ_QUESTIONS);
    expect(result.flashcards).toEqual(HERITAGE_FLASHCARDS);
  });

  it('maps quiz_questions rows without exposing correct answers or explanations', () => {
    const mapped = mapQuizQuestionRow(
      {
        id: '11111111-1111-1111-1111-111111111111',
        destination_id: 1,
        question: 'Which river flows through Gandikota Gorge?',
        option_a: 'Krishna',
        option_b: 'Penna (Pennar)',
        option_c: 'Godavari',
        option_d: 'Tungabhadra',
        difficulty: 'easy',
        points: 10,
      },
      'Andhra Pradesh',
    );

    expect(mapped).toEqual({
      id: '11111111-1111-1111-1111-111111111111',
      prompt: 'Which river flows through Gandikota Gorge?',
      region: 'South',
      options: ['Krishna', 'Penna (Pennar)', 'Godavari', 'Tungabhadra'],
      correctIndex: null,
      explanation: null,
      xp: 10,
      destinationId: 1,
      difficulty: 'easy',
    });
  });

  it('maps flashcards rows to UI Flashcard type', () => {
    const mapped = mapFlashcardRow(
      {
        id: '22222222-2222-2222-2222-222222222222',
        destination_id: 2,
        front_text: 'Where is Chand Baori?',
        back_text: 'Abhaneri village, Dausa district, Rajasthan',
        category: 'Location',
        points: 2,
      },
      'Chand Baori Stepwell',
    );

    expect(mapped).toEqual({
      id: '22222222-2222-2222-2222-222222222222',
      term: 'Where is Chand Baori?',
      origin: 'Location',
      meaning: 'Abhaneri village, Dausa district, Rajasthan',
      xp: 2,
      destinationId: 2,
    });
  });
});
