import { progressDashboardResponseSchema } from '@aura/shared';
import type { z } from 'zod';

type ProgressDashboard = z.infer<typeof progressDashboardResponseSchema>;
type AdaptiveAttempt = ProgressDashboard['adaptiveHistory'][number];

const formatPercent = (value: number) =>
  Number.isInteger(value) ? value.toString() : value.toFixed(1);

const difficultyMovement = (history: AdaptiveAttempt[], index: number) => {
  const current = history[index]?.difficulty ?? 0;
  if (index === 0) return `Started at difficulty ${current}/5`;
  const previous = history[index - 1]?.difficulty ?? current;
  if (current > previous) return `Difficulty increased from ${previous}/5 to ${current}/5`;
  if (current < previous) return `Difficulty decreased from ${previous}/5 to ${current}/5`;
  return `Difficulty stayed at ${current}/5`;
};

const difficultyColors = ['#167c78', '#3b8a7b', '#7b9850', '#b7953c', '#d89b35'];
const scoreLineColor = '#167c78';

interface AdaptiveCurveProps {
  ariaLabel: string;
  emptyMessage: string;
  history: AdaptiveAttempt[];
}

export function AdaptiveCurve({ ariaLabel, emptyMessage, history }: AdaptiveCurveProps) {
  const width = Math.max(780, 180 + history.length * 92);
  const height = 490;
  const left = 78;
  const right = width - 70;
  const scoreTop = 86;
  const scoreBottom = 248;
  const difficultyTop = 358;
  const difficultyBottom = 430;
  const plotWidth = right - left;
  const x = (index: number) =>
    left + (history.length <= 1 ? plotWidth / 2 : (index / (history.length - 1)) * plotWidth);
  const scoreY = (score: number) =>
    scoreBottom - (Math.min(100, Math.max(0, score)) / 100) * (scoreBottom - scoreTop);
  const difficultyY = (difficulty: number) =>
    difficultyBottom -
    ((Math.min(5, Math.max(1, difficulty)) - 1) / 4) * (difficultyBottom - difficultyTop);
  const difficultyPath = history
    .map((item, index) => {
      const currentX = x(index);
      const currentY = difficultyY(item.difficulty);
      if (index === 0) return `M ${currentX} ${currentY}`;
      const previousY = difficultyY(history[index - 1]?.difficulty ?? item.difficulty);
      return `L ${currentX} ${previousY} L ${currentX} ${currentY}`;
    })
    .join(' ');
  const scorePath = history
    .map((item, index) => {
      const currentX = x(index);
      const currentY = scoreY(item.scorePercent);
      return `${index === 0 ? 'M' : 'L'} ${currentX} ${currentY}`;
    })
    .join(' ');

  if (!history.length) {
    return (
      <p className="rounded-[var(--radius-sm)] border border-dashed border-[var(--line)] p-5 text-sm text-[var(--muted)]">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="min-w-[42rem]"
          role="img"
          aria-label={ariaLabel}
        >
          <text x={left} y={24} fontSize="13" fontWeight="700" fill="#167c78">
            Score percent
          </text>
          <text x={left} y={336} fontSize="13" fontWeight="700" fill="#d89b35">
            Difficulty level 1-5
          </text>

          {[0, 25, 50, 75].map((tick, index) =>
            index % 2 === 0 ? (
              <rect
                key={`score-band-${tick}`}
                x={left}
                y={scoreY(tick + 25)}
                width={plotWidth}
                height={scoreY(tick) - scoreY(tick + 25)}
                fill="#f7faf8"
              />
            ) : null,
          )}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = scoreY(tick);
            return (
              <g key={tick}>
                <line x1={left} x2={right} y1={y} y2={y} stroke="#d9dfdc" strokeDasharray="4 8" />
                <text x={18} y={y + 4} fontSize="12" fill="#667085">
                  {tick}%
                </text>
              </g>
            );
          })}

          <line x1={left} x2={left} y1={scoreTop} y2={scoreBottom} stroke="#8a948f" />
          <line x1={left} x2={right} y1={scoreBottom} y2={scoreBottom} stroke="#8a948f" />

          <g aria-hidden="true">
            <line
              x1={left}
              x2={left + 28}
              y1={42}
              y2={42}
              stroke={scoreLineColor}
              strokeWidth="4"
            />
            <circle
              cx={left + 14}
              cy={42}
              r="5"
              fill="#ffffff"
              stroke={scoreLineColor}
              strokeWidth="3"
            />
            <text x={left + 38} y={46} fontSize="11" fill="#667085">
              Score line
            </text>
            <line
              x1={left + 136}
              x2={left + 164}
              y1={42}
              y2={42}
              stroke="#d89b35"
              strokeWidth="3"
            />
            <circle cx={left + 150} cy={42} r="5" fill="#ffffff" stroke="#d89b35" strokeWidth="3" />
            <text x={left + 174} y={46} fontSize="11" fill="#667085">
              Difficulty step line
            </text>
          </g>

          {history.length > 1 ? (
            <path
              d={scorePath}
              fill="none"
              stroke={scoreLineColor}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="4"
            />
          ) : null}
          {history.map((item, index) => {
            const center = x(index);
            const color = difficultyColors[item.difficulty - 1] ?? difficultyColors[0];
            const top = scoreY(item.scorePercent);
            const scoreLabel = `${formatPercent(item.scorePercent)}%`;
            const scoreLabelWidth = Math.max(34, scoreLabel.length * 7 + 14);
            const scoreBadgeY = Math.max(48, top - 29);
            return (
              <g key={item.attemptId}>
                <line
                  x1={center}
                  x2={center}
                  y1={top}
                  y2={scoreBottom}
                  stroke="#cfd8d4"
                  strokeDasharray="3 6"
                />
                <circle
                  cx={center}
                  cy={top}
                  r="6"
                  fill="#ffffff"
                  stroke={scoreLineColor}
                  strokeWidth="4"
                />
                <rect
                  x={center - scoreLabelWidth / 2}
                  y={scoreBadgeY}
                  width={scoreLabelWidth}
                  height="20"
                  rx="10"
                  fill="#ffffff"
                  stroke="#d9dfdc"
                />
                <text
                  x={center}
                  y={scoreBadgeY + 14}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#1b243c"
                >
                  {scoreLabel}
                </text>
                <text
                  x={center}
                  y={scoreBottom + 24}
                  textAnchor="middle"
                  fontSize="12"
                  fill="#667085"
                >
                  Q{index + 1}
                </text>
                <rect
                  x={center - 28}
                  y={scoreBottom + 30}
                  width="56"
                  height="18"
                  rx="9"
                  fill={color}
                  fillOpacity="0.12"
                />
                <text
                  x={center}
                  y={scoreBottom + 43}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill={color}
                >
                  Diff {item.difficulty}/5
                </text>
              </g>
            );
          })}

          {[1, 2, 3, 4, 5].map((difficulty) => {
            const y = difficultyY(difficulty);
            return (
              <g key={difficulty}>
                <line x1={left} x2={right} y1={y} y2={y} stroke="#e2e8e4" strokeDasharray="4 8" />
                <text x={right + 12} y={y + 4} fontSize="12" fontWeight="700" fill="#d89b35">
                  {difficulty}/5
                </text>
              </g>
            );
          })}
          <line x1={left} x2={left} y1={difficultyTop} y2={difficultyBottom} stroke="#8a948f" />
          <line x1={left} x2={right} y1={difficultyBottom} y2={difficultyBottom} stroke="#8a948f" />
          {history.length > 1 ? (
            <path
              d={difficultyPath}
              fill="none"
              stroke="#d89b35"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="3"
            />
          ) : null}
          {history.map((item, index) => {
            const center = x(index);
            const y = difficultyY(item.difficulty);
            const color = difficultyColors[item.difficulty - 1] ?? difficultyColors[0];
            return (
              <g key={`${item.attemptId}-difficulty`}>
                <circle cx={center} cy={y} r="5" fill="#ffffff" stroke={color} strokeWidth="3" />
                <rect
                  x={center - 19}
                  y={y - 29}
                  width="38"
                  height="18"
                  rx="9"
                  fill="#ffffff"
                  stroke="#e2e8e4"
                />
                <text
                  x={center}
                  y={y - 16}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill={color}
                >
                  {item.difficulty}/5
                </text>
                <text
                  x={center}
                  y={difficultyBottom + 24}
                  textAnchor="middle"
                  fontSize="12"
                  fill="#667085"
                >
                  Q{index + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {history.map((item, index) => (
          <article
            key={item.attemptId}
            className="rounded-[var(--radius-sm)] bg-[var(--cloud)] p-4"
          >
            <h3 className="text-sm font-semibold">
              Quiz attempt {index + 1}: {item.quizTitle}
            </h3>
            <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
              {item.moduleTitle ?? 'Module'} · {item.lessonTitle ?? 'Lesson'}
            </p>
            <p className="mt-2 text-sm">
              Score {formatPercent(item.scorePercent)}% · Difficulty {item.difficulty}/5
            </p>
            <p className="mt-1 text-xs font-semibold text-[var(--teal)]">
              {difficultyMovement(history, index)}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
