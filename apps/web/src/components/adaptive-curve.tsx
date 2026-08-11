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

const difficultyColors = ['#167c78', '#2f8b75', '#769654', '#b7953c', '#d89b35'];

interface AdaptiveCurveProps {
  ariaLabel: string;
  emptyMessage: string;
  history: AdaptiveAttempt[];
}

export function AdaptiveCurve({ ariaLabel, emptyMessage, history }: AdaptiveCurveProps) {
  const width = Math.max(840, 250 + history.length * 96);
  const height = 410;
  const xStart = 100;
  const xEnd = width - 240;
  const yTop = 112;
  const yBottom = 310;
  const zStepX = 28;
  const zStepY = -14;
  const barWidth = 30;
  const barDepthX = 18;
  const barDepthY = -10;
  const chartHeight = yBottom - yTop;
  const chartWidth = xEnd - xStart;
  const pointX = (index: number) =>
    xStart + (history.length <= 1 ? chartWidth / 2 : (index / (history.length - 1)) * chartWidth);
  const scoreHeight = (score: number) => (Math.min(100, Math.max(0, score)) / 100) * chartHeight;
  const zOffset = (difficulty: number) => {
    const bounded = Math.min(5, Math.max(1, difficulty));
    return {
      x: (bounded - 1) * zStepX,
      y: (bounded - 1) * zStepY,
    };
  };
  const basePoint = (index: number, difficulty: number) => {
    const depth = zOffset(difficulty);
    return {
      x: pointX(index) + depth.x,
      y: yBottom + depth.y,
    };
  };
  const topPoint = (item: AdaptiveAttempt, index: number) => {
    const base = basePoint(index, item.difficulty);
    const topY = base.y - scoreHeight(item.scorePercent);
    return {
      x: base.x + barDepthX / 2,
      y: topY + barDepthY / 2,
    };
  };
  const topPath = history
    .map((item, index) => {
      const point = topPoint(item, index);
      return `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`;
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
          <defs>
            <filter id="adaptive-bar-shadow" x="-20%" y="-20%" width="150%" height="150%">
              <feDropShadow
                dx="0"
                dy="5"
                floodColor="#1b243c"
                floodOpacity="0.12"
                stdDeviation="4"
              />
            </filter>
          </defs>

          {[1, 2, 3, 4, 5].map((difficulty) => {
            const depth = zOffset(difficulty);
            return (
              <g key={difficulty}>
                <polygon
                  fill={difficulty % 2 === 0 ? '#f6f9f8' : '#ffffff'}
                  points={`${xStart + depth.x},${yBottom + depth.y} ${xEnd + depth.x},${
                    yBottom + depth.y
                  } ${xEnd + depth.x + barDepthX},${yBottom + depth.y + barDepthY} ${
                    xStart + depth.x + barDepthX
                  },${yBottom + depth.y + barDepthY}`}
                  stroke="#d9dfdc"
                  strokeWidth="1"
                />
                <line
                  x1={xStart + depth.x}
                  x2={xStart + depth.x}
                  y1={yTop + depth.y}
                  y2={yBottom + depth.y}
                  stroke="#e3e8e5"
                  strokeDasharray="4 5"
                />
                <line
                  x1={xEnd + depth.x}
                  x2={xEnd + depth.x}
                  y1={yTop + depth.y}
                  y2={yBottom + depth.y}
                  stroke="#e3e8e5"
                  strokeDasharray="4 5"
                />
                <text
                  x={xEnd + depth.x + 34}
                  y={yBottom + depth.y - 2}
                  fontSize="12"
                  fontWeight="700"
                  fill="#d89b35"
                >
                  {difficulty}/5
                </text>
              </g>
            );
          })}

          {[0, 25, 50, 75, 100].map((tick) => {
            const y = yBottom - scoreHeight(tick);
            const front = zOffset(1);
            const back = zOffset(5);
            return (
              <g key={tick}>
                <polyline
                  fill="none"
                  points={`${xStart + front.x},${y + front.y} ${xEnd + front.x},${y + front.y} ${
                    xEnd + back.x
                  },${y + back.y}`}
                  stroke="#cfd8d4"
                  strokeDasharray="5 6"
                />
                <text x={18} y={y + 4} fontSize="12" fill="#667085">
                  {tick}%
                </text>
              </g>
            );
          })}

          <line x1={xStart} x2={xStart} y1={yTop} y2={yBottom} stroke="#8a948f" strokeWidth="1.5" />
          <line
            x1={xStart}
            x2={xEnd}
            y1={yBottom}
            y2={yBottom}
            stroke="#8a948f"
            strokeWidth="1.5"
          />
          <line
            x1={xEnd}
            x2={xEnd + zOffset(5).x}
            y1={yBottom}
            y2={yBottom + zOffset(5).y}
            stroke="#8a948f"
            strokeWidth="1.5"
          />

          <text x={xStart} y={34} fontSize="13" fontWeight="700" fill="#167c78">
            Y: score percent
          </text>
          <text x={(xStart + xEnd) / 2 - 48} y={382} fontSize="13" fontWeight="700" fill="#1b243c">
            X: quiz attempts
          </text>
          <text
            x={xEnd + zOffset(5).x + 94}
            y={yBottom + zOffset(5).y - 24}
            textAnchor="end"
            fontSize="13"
            fontWeight="700"
            fill="#d89b35"
          >
            Z: difficulty level
          </text>

          {history.length > 1 ? (
            <path
              d={topPath}
              fill="none"
              stroke="#1b243c"
              strokeDasharray="6 5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
            />
          ) : null}

          {history.map((item, index) => {
            const base = basePoint(index, item.difficulty);
            const heightValue = Math.max(2, scoreHeight(item.scorePercent));
            const topY = base.y - heightValue;
            const left = base.x - barWidth / 2;
            const right = base.x + barWidth / 2;
            const color = difficultyColors[item.difficulty - 1] ?? difficultyColors[0];
            const labelPoint = topPoint(item, index);
            return (
              <g key={item.attemptId}>
                <line
                  x2={base.x}
                  x1={base.x}
                  y2={base.y}
                  y1={yTop + zOffset(item.difficulty).y}
                  stroke="#167c78"
                  strokeDasharray="3 6"
                  strokeWidth="1.5"
                />
                <g filter="url(#adaptive-bar-shadow)">
                  <rect
                    fill={color}
                    height={heightValue}
                    rx="1"
                    width={barWidth}
                    x={left}
                    y={topY}
                  />
                  <polygon
                    fill="#f3f7f5"
                    fillOpacity="0.58"
                    points={`${left},${topY} ${left + barDepthX},${topY + barDepthY} ${
                      right + barDepthX
                    },${topY + barDepthY} ${right},${topY}`}
                    stroke="#ffffff"
                    strokeOpacity="0.7"
                  />
                  <polygon
                    fill="#1b243c"
                    fillOpacity="0.18"
                    points={`${right},${topY} ${right + barDepthX},${topY + barDepthY} ${
                      right + barDepthX
                    },${base.y + barDepthY} ${right},${base.y}`}
                  />
                </g>
                <circle
                  cx={labelPoint.x}
                  cy={labelPoint.y}
                  r="4.5"
                  fill="#ffffff"
                  stroke={color}
                  strokeWidth="3"
                />
                <text
                  x={base.x + barDepthX / 2}
                  y={yBottom + 34}
                  textAnchor="middle"
                  fontSize="12"
                  fill="#667085"
                >
                  Q{index + 1}
                </text>
                {item.scorePercent > 0 ? (
                  <text
                    x={labelPoint.x}
                    y={labelPoint.y - 10}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#1b243c"
                  >
                    {formatPercent(item.scorePercent)}%
                  </text>
                ) : null}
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
