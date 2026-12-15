import { useMemo } from 'react';

interface SnowflakeSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  opacity: number;
  driftPx: number;
}

/**
 * Lightweight, pointer-transparent snowfall overlay for the Home tab
 * when the Christmas theme is active.
 */
export default function SnowfallOverlay() {
  const flakes = useMemo<SnowflakeSpec[]>(() => {
    return Array.from({ length: 28 }, (_, i) => {
      // Deterministic pseudo-random spread so re-renders never jump flakes
      const seed = (i * 37 + 13) % 100;
      const seed2 = (i * 53 + 7) % 100;
      return {
        id: i,
        leftPct: (i * 3.6 + (seed % 4)) % 100,
        sizePx: 3 + (seed % 5), // 3px – 7px
        durationSec: 7 + (seed2 % 7), // 7s – 13s
        delaySec: -((seed % 12) + 0.5),
        opacity: 0.35 + ((seed2 % 5) * 0.1), // 0.35 – 0.75
        driftPx: ((seed % 2 === 0 ? 1 : -1) * (12 + (seed2 % 22))),
      };
    });
  }, []);

  return (
    <div
      aria-hidden="true"
      data-testid="christmas-snowfall"
      className="pointer-events-none fixed inset-0 overflow-hidden z-30"
    >
      {flakes.map(f => (
        <span
          key={f.id}
          className="snowflake-particle"
          style={
            {
              left: `${f.leftPct}%`,
              width: `${f.sizePx}px`,
              height: `${f.sizePx}px`,
              opacity: f.opacity,
              animationDuration: `${f.durationSec}s`,
              animationDelay: `${f.delaySec}s`,
              '--snow-drift': `${f.driftPx}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
