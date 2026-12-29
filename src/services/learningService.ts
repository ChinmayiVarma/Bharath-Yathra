import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { HERITAGE_FLASHCARDS, QUIZ_QUESTIONS } from '../data/learning';
import type { Flashcard, QuizQuestion, Region } from '../types';

export interface DbQuizQuestionRow {
  id: string;
  destination_id: number;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  difficulty: string | null;
  points: number | null;
}

export interface DbFlashcardRow {
  id: string;
  destination_id: number;
  front_text: string;
  back_text: string;
  category: string | null;
  points: number | null;
}

export interface LearningDataResult {
  questions: QuizQuestion[];
  flashcards: Flashcard[];
  source: 'supabase' | 'fallback';
  error: string | null;
}

const STATE_TO_REGION: Record<string, Region> = {
  'andhra pradesh': 'South',
  karnataka: 'South',
  kerala: 'South',
  'tamil nadu': 'South',
  telangana: 'South',
  puducherry: 'South',
  rajasthan: 'North',
  delhi: 'North',
  haryana: 'North',
  'himachal pradesh': 'North',
  'jammu and kashmir': 'North',
  ladakh: 'North',
  punjab: 'North',
  'uttar pradesh': 'North',
  uttarakhand: 'North',
  chandigarh: 'North',
  maharashtra: 'West',
  gujarat: 'West',
  goa: 'West',
  'madhya pradesh': 'West',
  'dadra and nagar haveli and daman and diu': 'West',
  'west bengal': 'East',
  odisha: 'East',
  bihar: 'East',
  jharkhand: 'East',
  chhattisgarh: 'East',
  'andaman and nicobar islands': 'East',
  assam: 'Northeast',
  'arunachal pradesh': 'Northeast',
  manipur: 'Northeast',
  meghalaya: 'Northeast',
  mizoram: 'Northeast',
  nagaland: 'Northeast',
  sikkim: 'Northeast',
  tripura: 'Northeast',
};

function resolveRegionFromState(state: string | null | undefined): string {
  if (!state) return 'Heritage';
  const normalized = state.trim().toLowerCase();
  return STATE_TO_REGION[normalized] ?? state.trim();
}

/**
 * Maps a `public.quiz_questions` row to the UI `QuizQuestion` type.
 * Deliberately leaves `correctIndex` and `explanation` as `null` so
 * answer keys are never read or inferred client-side when restricted.
 */
export function mapQuizQuestionRow(
  row: DbQuizQuestionRow,
  destinationState?: string | null,
): QuizQuestion {
  return {
    id: String(row.id),
    prompt: row.question,
    region: resolveRegionFromState(destinationState),
    options: [row.option_a, row.option_b, row.option_c, row.option_d],
    correctIndex: null,
    explanation: null,
    xp: typeof row.points === 'number' && row.points >= 0 ? row.points : 10,
    destinationId: row.destination_id,
    difficulty: row.difficulty ?? undefined,
  };
}

/**
 * Maps a `public.flashcards` row to the UI `Flashcard` type.
 */
export function mapFlashcardRow(
  row: DbFlashcardRow,
  destinationName?: string | null,
): Flashcard {
  const category = row.category?.trim();
  return {
    id: String(row.id),
    term: row.front_text,
    origin: category || destinationName?.trim() || 'Heritage',
    meaning: row.back_text,
    xp: typeof row.points === 'number' && row.points >= 0 ? row.points : 2,
    destinationId: row.destination_id,
  };
}

/**
 * Fetches quiz questions and flashcards from Supabase when configured,
 * or falls back to `src/data/learning.ts` for the local prototype.
 *
 * Only safe public columns are selected from `quiz_questions`
 * (`correct_option` and `explanation` are excluded).
 */
export async function fetchLearningContent(): Promise<LearningDataResult> {
  if (!isSupabaseConfigured() || !supabase) {
    return {
      questions: QUIZ_QUESTIONS,
      flashcards: HERITAGE_FLASHCARDS,
      source: 'fallback',
      error: null,
    };
  }

  try {
    const [quizRes, flashcardRes, destRes] = await Promise.all([
      supabase
        .from('quiz_questions')
        .select('id, destination_id, question, option_a, option_b, option_c, option_d, difficulty, points')
        .order('created_at', { ascending: true }),
      supabase
        .from('flashcards')
        .select('id, destination_id, front_text, back_text, category, points')
        .order('created_at', { ascending: true }),
      supabase.from('destinations').select('id, name, state'),
    ]);

    if (quizRes.error) {
      return {
        questions: [],
        flashcards: [],
        source: 'supabase',
        error: `Failed to load quiz questions: ${quizRes.error.message}`,
      };
    }

    if (flashcardRes.error) {
      return {
        questions: [],
        flashcards: [],
        source: 'supabase',
        error: `Failed to load flashcards: ${flashcardRes.error.message}`,
      };
    }

    const destById = new Map<number, { name: string | null; state: string | null }>();
    if (!destRes.error && Array.isArray(destRes.data)) {
      for (const d of destRes.data) {
        if (typeof d.id === 'number') {
          destById.set(d.id, { name: d.name ?? null, state: d.state ?? null });
        }
      }
    }

    const questions = (quizRes.data ?? []).map((row) =>
      mapQuizQuestionRow(row as DbQuizQuestionRow, destById.get(row.destination_id)?.state),
    );
    const flashcards = (flashcardRes.data ?? []).map((row) =>
      mapFlashcardRow(row as DbFlashcardRow, destById.get(row.destination_id)?.name),
    );

    return {
      questions,
      flashcards,
      source: 'supabase',
      error: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error loading learning content.';
    return {
      questions: [],
      flashcards: [],
      source: 'supabase',
      error: message,
    };
  }
}
