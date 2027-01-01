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

  it('falls back to local quiz questions and flashcards when Supabase tables are empty or error', async () => {
    const order = vi.fn().mockResolvedValue({ data: [], error: null });
    const select = vi.fn((cols?: string) => {
      if (cols === 'id, name, state') {
        return Promise.resolve({ data: [], error: null });
      }
      return { order };
    });
    const from = vi.fn(() => ({ select }));

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { from },
    }));
    vi.resetModules();

    const { fetchLearningContent } = await import('../services/learningService');
    const result = await fetchLearningContent();

    expect(result.source).toBe('fallback');
    expect(result.error).toBeNull();
    expect(result.questions.length).toBeGreaterThan(0);
    expect(result.flashcards.length).toBeGreaterThan(0);
  });

  it('falls back to local quiz questions and flashcards when Supabase query errors and never selects answer columns', async () => {
    const selectedColumns: string[] = [];
    const order = vi.fn().mockResolvedValue({ data: null, error: { message: '401 Unauthorized' } });
    const select = vi.fn((cols: string) => {
      selectedColumns.push(cols);
      if (cols === 'id, name, state') {
        return Promise.resolve({ data: [], error: null });
      }
      return { order };
    });
    const from = vi.fn(() => ({ select }));

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { from },
    }));
    vi.resetModules();

    const { fetchLearningContent } = await import('../services/learningService');
    const result = await fetchLearningContent();

    expect(result.source).toBe('fallback');
    expect(result.error).toBeNull();
    expect(result.questions.length).toBeGreaterThan(0);
    expect(result.flashcards.length).toBeGreaterThan(0);
    for (const cols of selectedColumns) {
      expect(cols).not.toContain('correct_option');
      expect(cols).not.toContain('explanation');
    }
  });
});
