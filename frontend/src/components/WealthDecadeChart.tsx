import { WEALTH_SPLIT, decadeAverages, sanitize } from '../utils'

export interface WealthPoint {
  label: string
  start: string
  end: string
  shares: Record<string, number | null>
}

const W = 640
const H = 230
const PAD_L = 42
const PAD_R = 12
const PAD_T = 14
const PAD_B = 30

export default function WealthDecadeChart({ points }: { points: WealthPoint[] }) {
  const decades = decadeAverages(points, WEALTH_SPLIT)
  if (decades.length === 0) return null

  const allValues = decades.flatMap((d) =>
    WEALTH_SPLIT.map((s) => d.values[s.key]).filter((v): v is number => v != null)
  )
  const yMax = Math.max(10, Math.ceil((Math.max(...allValues) * 1.1) / 10) * 10)

  const y = (v: number) => PAD_T + (1 - v / yMax) * (H - PAD_T - PAD_B)
  const y0 = y(0)
  const clusterW = (W - PAD_L - PAD_R) / decades.length
  const slot = clusterW / WEALTH_SPLIT.length
  const barW = slot * 0.7

  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="wealth-chart"
        role="img"
        aria-label="Share of U.S. household net worth by wealth group, averaged by decade"
      >
        {Array.from({ length: yMax / 10 + 1 }, (_, i) => i * 10).map((v) => (
          <g key={v}>
            <line
              x1={PAD_L}
              x2={W - PAD_R}
              y1={y(v)}
              y2={y(v)}
              className="wealth-grid"
            />
            <text x={PAD_L - 6} y={y(v) + 3} className="wealth-axis" textAnchor="end">
              {v}%
            </text>
          </g>
        ))}
        {decades.map((d, i) =>
          WEALTH_SPLIT.map((s, j) => {
            const v = d.values[s.key]
            if (v == null) return null
            const bx = PAD_L + i * clusterW + j * slot + (slot - barW) / 2
            return (
              <rect
                key={s.key}
                x={bx}
                y={y(v)}
                width={barW}
                height={y0 - y(v)}
                style={{ fill: s.color }}
              >
                <title>{`${s.label}: ${v.toFixed(1)}% (${d.decade}s)`}</title>
              </rect>
            )
          })
        )}
        {decades.map((d, i) => (
          <text
            key={d.decade}
            x={PAD_L + i * clusterW + clusterW / 2}
            y={H - 8}
            className="wealth-axis"
            textAnchor="middle"
          >
            {sanitize(`${d.decade}s`)}
          </text>
        ))}
      </svg>

      <div className="wealth-legend">
        {WEALTH_SPLIT.map((s) => (
          <span key={s.key} className="wealth-legend-item">
            <span className="wealth-swatch" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </>
  )
}
