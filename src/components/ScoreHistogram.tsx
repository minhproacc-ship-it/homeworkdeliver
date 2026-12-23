import { buildScoreDistribution } from '../utils/grading';

interface ScoreHistogramProps {
  scores: number[];
  maxScore?: number;
  title?: string;
}

export function ScoreHistogram({ scores, maxScore = 10, title = 'Phổ điểm bài làm' }: ScoreHistogramProps) {
  const bins = buildScoreDistribution(scores, maxScore);
  const maxCount = Math.max(1, ...bins.map((b) => b.count));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-baseline justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <span className="text-xs text-slate-500 tabular-nums">{scores.length} bài nộp</span>
      </div>

      <div className="grid grid-cols-5 gap-3 items-end h-36 pt-4 border-b border-slate-200">
        {bins.map((bin) => {
          const heightPct = bin.count === 0 ? 4 : Math.max(12, Math.round((bin.count / maxCount) * 100));
          return (
            <div key={bin.label} className="flex flex-col items-center justify-end h-full gap-1.5">
              <span className="text-xs font-mono font-medium text-slate-700 tabular-nums">
                {bin.count}
              </span>
              <div
                className={`w-full max-w-[44px] rounded-t-md transition-all duration-200 ${
                  bin.count > 0 ? 'bg-blue-600' : 'bg-slate-100'
                }`}
                style={{ height: `${heightPct}%` }}
                aria-label={`Khoảng điểm ${bin.label}: ${bin.count} bài`}
              />
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-5 gap-3 pt-2">
        {bins.map((bin) => (
          <div key={bin.label} className="text-center text-[11px] font-mono text-slate-500 tabular-nums">
            {bin.label}
          </div>
        ))}
      </div>
    </div>
  );
}
