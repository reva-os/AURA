export interface MasteryState {
  confidence: number;
  evidenceCount: number;
  score: number | null;
}

export interface MasteryEvidence {
  correctnessRatio: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  previous: MasteryState;
}

export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export interface DifficultyEvidence {
  currentDifficulty: number;
  scorePercent: number;
}

export type RecommendationAction =
  'continue' | 'review_summary' | 'review_prerequisite' | 'take_quiz';

export interface Recommendation {
  action: RecommendationAction;
  reason: string;
}

const difficultyWeights = {
  1: 0.85,
  2: 0.95,
  3: 1,
  4: 1.08,
  5: 1.15,
} as const;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const round = (value: number) => Math.round(value * 1_000) / 1_000;
const clampDifficulty = (value: number): DifficultyLevel =>
  Math.min(5, Math.max(1, Math.round(value))) as DifficultyLevel;

export function adaptDifficultyFromScore(evidence: DifficultyEvidence): DifficultyLevel {
  const current = clampDifficulty(evidence.currentDifficulty);
  if (evidence.scorePercent < 50) return clampDifficulty(current - 1);
  if (evidence.scorePercent > 50) return clampDifficulty(current + 1);
  return current;
}

export function updateMastery(evidence: MasteryEvidence): MasteryState {
  const evidenceScore = clamp(
    clamp(evidence.correctnessRatio) * difficultyWeights[evidence.difficulty],
  );
  const score =
    evidence.previous.score === null
      ? evidenceScore
      : evidence.previous.score * 0.7 + evidenceScore * 0.3;

  return {
    confidence: round(clamp(evidence.previous.confidence + 0.12)),
    evidenceCount: evidence.previous.evidenceCount + 1,
    score: round(score),
  };
}

export function recommendNextAction(mastery: MasteryState): Recommendation {
  if (mastery.score === null || mastery.evidenceCount === 0) {
    return { action: 'take_quiz', reason: 'This topic has not been assessed yet.' };
  }
  if (mastery.score >= 0.85 && mastery.confidence >= 0.5) {
    return {
      action: 'continue',
      reason: 'Your recent evidence shows strong, consistent understanding.',
    };
  }
  if (mastery.score >= 0.6) {
    return {
      action: 'review_summary',
      reason: 'A short review or practice quiz can make this understanding more reliable.',
    };
  }
  return {
    action: 'review_prerequisite',
    reason: 'Recent answers suggest that a prerequisite review will help before continuing.',
  };
}
