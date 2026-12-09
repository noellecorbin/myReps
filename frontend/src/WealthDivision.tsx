import { useEffect, useState } from 'react'
import { API_BASE, GROUPS, safeUrl, sanitize } from './utils'

interface WealthPoint {
  label: string
  start: string
  end: string
  shares: Record<string, number | null>
}

interface WealthSummaryRow {
  group: string
  start: number
  end: number
  change: number
}

interface WealthResponse {
  start?: string
  end?: string
  points: WealthPoint[]
  summary: WealthSummaryRow[]
  source: string | null
}

const TOP_10_KEYS = ['TopPt1', 'RemainingTop1', 'Next9'] as const

const W = 640
const H = 230
const PAD_L = 42
const PAD_R = 12
const PAD_T = 14
const PAD_B = 30

function shareAt(point: WealthPoint, keys: readonly string[]): number | null {
  let sum = 0
  let seen = false
  for (const k of keys) {
    const v = point.shares[k]
    if (v != null) {
      sum += v
      seen = true
    }
  }
  return seen ? sum : null
}

function fmtPct(v: number | null | undefined) {
  return v == null ? '—' : `${v.toFixed(1)}%`
}

function fmtChange(v: number) {
  const sign = v > 0 ? '+' : ''
  return `${sign}${v.toFixed(1)} pp`
}

function yearOf(point: WealthPoint) {
  return point.start.slice(0, 4)
}

export default function WealthDivision({
  start,
  end,
}: {
  start: string
  end: string
}) {
  const [data, setData] = useState<WealthResponse | null>(null)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    setError(false)
    setData(null)
    fetch(
      `${API_BASE}/wealth-division?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`
    )
      .then(async (res) => {
        const json = await res.json()
        if (!res.ok) throw new Error(json.detail || 'Failed to load')
        setData(json)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [start, end])

  if (loading) return <p className="muted">Loading wealth data…</p>
  if (error) return <p className="muted">Wealth division data is unavailable right now.</p>
  if (!data || data.points.length === 0) {
    return (
      <p className="muted">
        No wealth distribution data is available for this period (the Federal Reserve
        series begins in 1989).
      </p>
    )
  }

  const points = data.points
  const n = points.length

  const allValues = points.flatMap((p) =>
    GROUPS.map((g) => p.shares[g.key]).filter((v): v is number => v != null)
  )
  const yMax = Math.max(10, Math.ceil((Math.max(...allValues) * 1.15) / 10) * 10)

  const x = (i: number) => PAD_L + (i * (W - PAD_L - PAD_R)) / Math.max(n - 1, 1)
  const y = (v: number) => PAD_T + (1 - v / yMax) * (H - PAD_T - PAD_B)

  const paths = GROUPS.map((g) => {
    const coords = points
      .map((p, i) => {
        const v = p.shares[g.key]
        return v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`
      })
      .filter(Boolean)
      .join(' ')
    return { ...g, coords }
  }).filter((p) => p.coords.length > 0)

  const yearTicks = Array.from({ length: Math.min(n, 6) }, (_, i) =>
    Math.round((i * (n - 1)) / Math.max(Math.min(n, 6) - 1, 1))
  )

  const first = points[0]
  const last = points[n - 1]
  const top10Start = shareAt(first, TOP_10_KEYS)
  const top10End = shareAt(last, TOP_10_KEYS)
  const bot50Row = data.summary.find((r) => r.group === 'Bottom50')

  return (
    <div className="wealth">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="wealth-chart"
        role="img"
        aria-label="Share of U.S. household net worth by wealth group over time"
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
        {yearTicks.map((i) => (
          <text
            key={i}
            x={x(i)}
            y={H - 8}
            className="wealth-axis"
            textAnchor="middle"
          >
            {sanitize(yearOf(points[i]))}
          </text>
        ))}
        {paths.map((p) => (
          <polyline
            key={p.key}
            points={p.coords}
            fill="none"
            stroke={p.color}
            strokeWidth="1.8"
          />
        ))}
      </svg>

      <div className="wealth-legend">
        {GROUPS.map((g) => (
          <span key={g.key} className="wealth-legend-item">
            <span className="wealth-swatch" style={{ background: g.color }} />
            {g.label}
          </span>
        ))}
      </div>

      <table className="terms wealth-table">
        <thead>
          <tr>
            <th>Wealth group</th>
            <th>Share at start</th>
            <th>Share at end</th>
            <th>Change</th>
          </tr>
        </thead>
        <tbody>
          {data.summary.map((r) => {
            const g = GROUPS.find((gr) => gr.key === r.group)
            return (
              <tr key={r.group}>
                <td>
                  <span className="wealth-legend-item">
                    <span
                      className="wealth-swatch"
                      style={{ background: g?.color ?? '#888' }}
                    />
                    {sanitize(g?.label ?? r.group)}
                  </span>
                </td>
                <td>{fmtPct(r.start)}</td>
                <td>{fmtPct(r.end)}</td>
                <td className={r.change >= 0 ? 'delta-up' : 'delta-down'}>
                  {fmtChange(r.change)}
                </td>
              </tr>
            )
          })}
          {top10Start != null && top10End != null && (
            <tr>
              <td>
                <span className="wealth-legend-item">
                  <span className="wealth-swatch" style={{ background: '#111827' }} />
                  Top 10% combined
                </span>
              </td>
              <td>{fmtPct(top10Start)}</td>
              <td>{fmtPct(top10End)}</td>
              <td className={top10End - top10Start >= 0 ? 'delta-up' : 'delta-down'}>
                {fmtChange(top10End - top10Start)}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <p className="muted wealth-note">
        Share of U.S. household net worth, quarterly,{' '}
        {sanitize(yearOf(first))}–{sanitize(yearOf(last))}. Source:{' '}
        {safeUrl(data.source) ? (
          <a href={safeUrl(data.source)!} target="_blank" rel="noreferrer">
            Federal Reserve Distributional Financial Accounts
          </a>
        ) : (
          'Federal Reserve Distributional Financial Accounts'
        )}
        {bot50Row && bot50Row.change < 0
          ? ` — the bottom half's share fell ${Math.abs(bot50Row.change).toFixed(1)} pp.`
          : ''}
      </p>
    </div>
  )
}
