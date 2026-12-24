import { useMemo } from 'react';

interface SnowfallProps {
  count?: number;
  variant?: 'light' | 'dark';
  className?: string;
}

/**
 * Lightweight, compositor-only drifting snowfall overlay.
 * Respects prefers-reduced-motion via CSS and never blocks pointer events.
 */
export function Snowfall({ count = 24, variant = 'light', className = '' }: SnowfallProps) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, idx) => {
        const seed = (idx * 73 + 17) % 100;
        const left = ((idx * 37 + 11) % 98) + 1;
        const size = 3 + (idx % 4) * 1.5;
        const duration = 11 + (seed % 11);
        const delay = -((idx * 2.3) % 16);
        const drift = ((idx % 5) - 2) * 16;
        const opacity = variant === 'dark' ? 0.35 + (idx % 4) * 0.14 : 0.45 + (idx % 3) * 0.15;
        return { id: idx, left, size, duration, delay, drift, opacity };
      }),
    [count, variant],
  );

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden select-none ${className}`}
    >
      {flakes.map((f) => (
        <span
          key={f.id}
          className="christmas-flake absolute -top-4 rounded-full"
          style={{
            left: `${f.left}%`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            backgroundColor: variant === 'dark' ? 'rgba(255,255,255,0.9)' : 'rgba(176,204,193,0.72)',
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--flake-drift' as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Delicate single-row string of warm fairy lights beneath a header bar.
 * Pure SVG with subtle opacity twinkle; strictly decorative and non-interactive.
 */
export function HolidayLightsBar({ className = '' }: { className?: string }) {
  const palette = ['#d8af58', '#b42336', '#1f5947', '#e2be6e'];
  const scallopWidth = 120;
  const scallopCount = 12; // 12 * 120 = 1440

  const pathParts = ['M0,2'];
  const bulbs: { x: number; wireY: number; bulbY: number; color: string; delay: string }[] = [];

  for (let i = 0; i < scallopCount; i++) {
    const startX = i * scallopWidth;
    const midX = startX + scallopWidth / 2;
    const endX = startX + scallopWidth;
    // Quadratic bezier from (startX, 2) via control (midX, 14) to (endX, 2)
    pathParts.push(`Q${midX},14 ${endX},2`);

    // Bulb positions at t=0.25 and t=0.75 (x = startX+30, startX+90) plus t=0.5 (midX)
    const samples = [
      { t: 0.25, colorIdx: (i * 3) % palette.length, delay: `${((i * 0.45) % 1.8).toFixed(2)}s` },
      { t: 0.5, colorIdx: (i * 3 + 1) % palette.length, delay: `${((i * 0.45 + 0.6) % 1.8).toFixed(2)}s` },
      { t: 0.75, colorIdx: (i * 3 + 2) % palette.length, delay: `${((i * 0.45 + 1.15) % 1.8).toFixed(2)}s` },
    ];

    for (const s of samples) {
      const omt = 1 - s.t;
      const x = omt * omt * startX + 2 * omt * s.t * midX + s.t * s.t * endX;
      const wireY = omt * omt * 2 + 2 * omt * s.t * 14 + s.t * s.t * 2;
      bulbs.push({
        x,
        wireY,
        bulbY: wireY + 2.4,
        color: palette[s.colorIdx],
        delay: s.delay,
      });
    }
  }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none w-full h-4 overflow-hidden select-none ${className}`}
    >
      <svg
        viewBox="0 0 1440 16"
        preserveAspectRatio="xMidYMin slice"
        className="w-full h-full block"
      >
        <path
          d={pathParts.join(' ')}
          fill="none"
          stroke="#2c5344"
          strokeWidth="1"
          strokeOpacity="0.4"
        />
        {bulbs.map((b, i) => (
          <g key={i}>
            <line
              x1={b.x}
              y1={b.wireY}
              x2={b.x}
              y2={b.bulbY - 1.5}
              stroke="#2c5344"
              strokeWidth="0.9"
              strokeOpacity="0.5"
            />
            <circle
              cx={b.x}
              cy={b.bulbY}
              r="3.2"
              fill={b.color}
              opacity="0.24"
              className="christmas-twinkle"
              style={{ animationDelay: b.delay }}
            />
            <circle
              cx={b.x}
              cy={b.bulbY}
              r="1.9"
              fill={b.color}
              className="christmas-twinkle"
              style={{ animationDelay: b.delay }}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
