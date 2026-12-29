import { useMemo } from 'react';
import { formatEvaluation, winProbability } from '../lib/analysis.js';

const WIDTH = 420;
const HEIGHT = 120;
const PAD_X = 8;
const PAD_Y = 10;

/**
 * Clickable evaluation chart, drawn as a white strip with a graphite area curve
 * like the reference Game Review panel. The curve shows White's win probability,
 * with 50% in the middle. Clicking anywhere jumps to the nearest position.
 */
export function EvalGraph({ evaluations, moves, currentPly, onSelectPly }) {
  const isPlaceholder = !evaluations || evaluations.length === 0;

  const points = useMemo(() => {
    if (isPlaceholder) return [];
    const lastIndex = Math.max(1, evaluations.length - 1);
    return evaluations.map((evaluation, index) => ({
      x: PAD_X + (index / lastIndex) * (WIDTH - PAD_X * 2),
      y: PAD_Y + (1 - winProbability(evaluation) / 100) * (HEIGHT - PAD_Y * 2),
    }));
  }, [evaluations, isPlaceholder]);

  const baselineY = PAD_Y + 0.5 * (HEIGHT - PAD_Y * 2);

  if (isPlaceholder) {
    return (
      <section aria-label="Evaluation graph" className="px-4">
        <h2 className="sr-only">Evaluation graph</h2>
        <div className="overflow-hidden rounded-md bg-white p-1.5">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="block h-auto w-full select-none"
            role="img"
            aria-label="Evaluation graph placeholder. Load and review a game to see it."
          >
            <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="#ffffff" />
            {[0.25, 0.75].map((ratio) => {
              const y = PAD_Y + ratio * (HEIGHT - PAD_Y * 2);
              return (
                <line
                  key={ratio}
                  x1={PAD_X}
                  x2={WIDTH - PAD_X}
                  y1={y}
                  y2={y}
                  stroke="#efede9"
                  strokeWidth="1"
                />
              );
            })}
            <line
              x1={PAD_X}
              x2={WIDTH - PAD_X}
              y1={baselineY}
              y2={baselineY}
              stroke="#c9c7c2"
              strokeWidth="1.6"
              strokeDasharray="4 5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </section>
    );
  }

  const selectedIndex = Math.max(0, Math.min(points.length - 1, currentPly));
  const currentPoint = points[selectedIndex];
  const currentEvaluation = evaluations[selectedIndex];
  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');
  const areaBottom = HEIGHT - PAD_Y;
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${areaBottom} L ${points[0].x.toFixed(2)} ${areaBottom} Z`;
  const currentEvalLabel = formatEvaluation(currentEvaluation);

  const handleClick = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;

    const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
    const ratio = Math.max(0, Math.min(1, (x - PAD_X) / (WIDTH - PAD_X * 2)));
    onSelectPly(Math.round(ratio * (points.length - 1)));
  };

  return (
    <section aria-label="Evaluation graph" className="px-4">
      <h2 className="sr-only">Evaluation graph</h2>
      <div className="overflow-hidden rounded-md bg-white p-1.5">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="block h-auto w-full cursor-pointer touch-manipulation select-none"
          onClick={handleClick}
          role="img"
          aria-label={`Evaluation graph across ${moves.length} moves. Current evaluation ${currentEvalLabel}. Click to jump to a move.`}
        >
          <defs>
            <linearGradient id="evalAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b3936" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#55514c" stopOpacity="0.66" />
              <stop offset="100%" stopColor="#76726b" stopOpacity="0.38" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="#ffffff" />

          {[0.25, 0.75].map((ratio) => {
            const y = PAD_Y + ratio * (HEIGHT - PAD_Y * 2);
            return (
              <line
                key={ratio}
                x1={PAD_X}
                x2={WIDTH - PAD_X}
                y1={y}
                y2={y}
                stroke="#efede9"
                strokeWidth="1"
              />
            );
          })}

          <line
            x1={PAD_X}
            x2={WIDTH - PAD_X}
            y1={baselineY}
            y2={baselineY}
            stroke="#d5d3ce"
            strokeWidth="1"
          />

          <path d={areaPath} fill="url(#evalAreaGradient)" />
          <path
            d={linePath}
            fill="none"
            stroke="#2f2d2a"
            strokeWidth="1.7"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          <circle
            cx={currentPoint.x}
            cy={currentPoint.y}
            r="4.4"
            fill="#ffffff"
            stroke="#33312e"
            strokeWidth="1.8"
          />
          <circle cx={currentPoint.x} cy={currentPoint.y} r="1.8" fill="#81b64c" />
        </svg>
      </div>
    </section>
  );
}
