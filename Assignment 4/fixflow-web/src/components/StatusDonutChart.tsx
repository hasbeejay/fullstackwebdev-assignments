import { useState } from 'react';
import type { RequestStatus, StatusCounts } from '../types/fixflow';
import { formatStatusLabel } from '../utils/format';

const STATUS_COLORS: Record<RequestStatus, string> = {
  OPEN: '#f59e0b',
  ASSIGNED: '#6366f1',
  IN_PROGRESS: '#06b6d4',
  RESOLVED: '#10b981',
  CLOSED: '#64748b',
  CANCELLED: '#f43f5e',
};

const ORDER: RequestStatus[] = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'CANCELLED',
];

export function StatusDonutChart({ counts }: { counts: StatusCounts }) {
  const [hovered, setHovered] = useState<RequestStatus | null>(null);

  const total = ORDER.reduce((sum, st) => sum + (counts[st] ?? 0), 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const segments = ORDER.map((status) => {
    const value = counts[status] ?? 0;
    const fraction = total > 0 ? value / total : 0;
    const dashLength = fraction * circumference;
    const dashOffset = -cumulative * circumference;
    cumulative += fraction;
    return {
      status,
      value,
      fraction,
      dashLength,
      dashOffset,
      color: STATUS_COLORS[status],
    };
  });

  const activeSeg = hovered
    ? segments.find((s) => s.status === hovered)
    : undefined;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '164px 1fr',
        gap: 22,
        alignItems: 'center',
      }}
    >
      <div style={{ position: 'relative', width: 156, height: 156, margin: '0 auto' }}>
        <svg viewBox="0 0 150 150" width="156" height="156">
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="16"
          />
          {total > 0 &&
            segments.map((seg) => {
              if (seg.value === 0) return null;
              const isHovered = hovered === seg.status;
              return (
                <circle
                  key={seg.status}
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHovered ? 20 : 16}
                  strokeDasharray={`${seg.dashLength} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  transform="rotate(-90 75 75)"
                  style={{
                    transition: 'stroke-width 180ms ease, opacity 180ms ease',
                    opacity: hovered && !isHovered ? 0.35 : 1,
                    cursor: 'pointer',
                  }}
                  onMouseEnter={() => setHovered(seg.status)}
                  onMouseLeave={() => setHovered(null)}
                />
              );
            })}
        </svg>

        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <span
            className="mono"
            style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1 }}
          >
            {activeSeg ? activeSeg.value : total}
          </span>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--text-muted)',
              marginTop: 2,
            }}
          >
            {activeSeg ? formatStatusLabel(activeSeg.status) : 'Total'}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round(seg.fraction * 100) : 0;
          const isHovered = hovered === seg.status;
          return (
            <div
              key={seg.status}
              onMouseEnter={() => setHovered(seg.status)}
              onMouseLeave={() => setHovered(null)}
              className="flex-between"
              style={{
                padding: '5px 8px',
                borderRadius: 'var(--radius-sm)',
                background: isHovered ? 'var(--bg-subtle)' : 'transparent',
                cursor: 'pointer',
                transition: 'background 150ms ease',
              }}
            >
              <div className="flex-row" style={{ gap: 8 }}>
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 99,
                    background: seg.color,
                    display: 'inline-block',
                  }}
                />
                <span style={{ fontSize: 12, fontWeight: 600 }}>
                  {formatStatusLabel(seg.status)}
                </span>
              </div>
              <span className="mono muted" style={{ fontSize: 12 }}>
                {seg.value} · {pct}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
