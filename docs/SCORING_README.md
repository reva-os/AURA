# AURA Scoring README

This document describes the current learner scoring rules used by AURA.

## Quiz Score

Quizzes are currently scored as simple multiple-choice checks.

- Each question is worth `1` point.
- A correct answer receives `1` point.
- An incorrect answer receives `0` points.
- There is no partial credit.
- Time spent does not affect the score.
- Lesson completion does not directly affect mastery.

The raw quiz result is:

```txt
score = number of correct answers
maxScore = number of questions
correctnessRatio = score / maxScore
```

Example:

```txt
2 correct answers out of 3 questions

score = 2
maxScore = 3
correctnessRatio = 0.667
```

Submissions are rejected if a question is missing an answer or if a question is answered more than once.

## Difficulty Weighting

Quiz correctness is adjusted by quiz difficulty before it updates topic mastery.

```txt
evidenceScore = correctnessRatio * difficultyWeight
```

Difficulty weights:

| Difficulty | Weight |
| --- | ---: |
| 1 | `0.85` |
| 2 | `0.95` |
| 3 | `1.00` |
| 4 | `1.08` |
| 5 | `1.15` |

`evidenceScore` is clamped between `0` and `1`.

## Topic Mastery

Mastery is stored per learner and topic.

For the first quiz evidence on a topic:

```txt
masteryScore = evidenceScore
```

For later quiz evidence on the same topic:

```txt
masteryScore = previousScore * 0.7 + evidenceScore * 0.3
```

The score is rounded to three decimals.

Example:

```txt
previousScore = 0.70
new correctnessRatio = 0.80
difficulty = 4
difficultyWeight = 1.08

evidenceScore = 0.80 * 1.08 = 0.864
masteryScore = 0.70 * 0.7 + 0.864 * 0.3
masteryScore = 0.749
```

## Confidence

Confidence tracks how much evidence AURA has for a topic.

Each submitted quiz for a topic increases confidence by `0.12`.

```txt
confidence = previousConfidence + 0.12
```

Confidence is clamped between `0` and `1` and rounded to three decimals.

Evidence count increases by `1` for each submitted quiz that updates the topic.

## Recommendations

AURA recommends the next action from the current topic mastery state.

| Condition | Recommendation |
| --- | --- |
| No score or no evidence | `take_quiz` |
| `score >= 0.85` and `confidence >= 0.5` | `continue` |
| `score >= 0.6` | `review_summary` |
| Otherwise | `review_prerequisite` |

## Current Limitations

- All questions have equal weight.
- Only multiple-choice questions are scored.
- There is no partial credit.
- Time spent does not change quiz score or mastery.
- Lesson completion affects progress completion, not mastery.
- Mastery updates only when a quiz is submitted for a topic.
