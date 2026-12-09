import { useEffect, useState } from 'react'
import { API_BASE, GROUPS, sanitize } from './utils'

interface WealthPoint {
  label: string
  start: string
  end: string
  shares: Record<string, number | null>
}

interface President {
  name: string
  party: string
  start: string
  end: string | null
}

interface WealthResponse {
  points: WealthPoint[]
  presidents: President[]
}

const W = 720
const H = 260
const PAD_L = 46
const PAD_R = 14
const PAD_T = 30
const PAD_B = 34

// Bottom-to-top stacking order.
const STACK = [...GROUPS].reverse()

function lastName(name: string) {
  return name.split(' ').pop() ?? name
}

export default function ExecutiveWealthChart() {
  const [data, setData] = useState<WealthResponse | null>(null)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10)
    fetch(`${API_BASE}/wealth-division?start=1989-01-01&end=${today}`)
      .then(async (res) => {
        const json = await res.json()
        if (!res.ok) throw new Error(json.detail || 'Failed to load')
        setData(json)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p className="muted">Loading wealth data…</p>
  if (error || !data || data.points.length === 0) {
    return <p className="muted">Wealth division data is unavailable right now.</p>
  }

  const points = data.points
  const presidents = data.presidents ?? []

  // X axis is real time (each quarter's midpoint), so presidential bands align.
  const t0 = Date.parse(points[0].start)
  const t1 = Date.parse(points[points.length - 1].end)
  const span = Math.max(t1 - t0, 1)
  const mid = (p: WealthPoint) =>
    (Date.parse(p.start) + Date.parse(p.end)) / 2
  const x = (t: number) => PAD_L + ((t - t0) / span) * (W - PAD_L - PAD_R)
  const y = (v: number) => PAD_T + (1 - v / 100) * (H - PAD_T - PAD_B)

  // Cumulative share boundaries for each stack layer.
  const layers = STACK.map((g, li) => {
    const lower = STACK.slice(0, li)
    const top = points.map((p) => {
      let cum = 0
      for (const lg of lower) cum += p.shares[lg.key] ?? 0
      return cum + (p.shares[g.key] ?? 0)
    })
    const bottom = points.map((p) => {
      let cum = 0
      for (const lg of lower) cum += p.shares[lg.key] ?? 0
      return cum
    })
    const coords = points
      .map((p, i) => `${x(mid(p)).toFixed(1)},${y(top[i]).toFixed(1)}`)
      .concat(points.map((p, i) => `${x(mid(p)).toFixed(1)},${y(bottom[i]).toFixed(1)}`).reverse())
      .join(' ')
    return { ...g, coords }
  })

  // Disambiguate repeated surnames (e.g. two Trump terms).
  const surnameCounts = presidents.reduce<Record<string, number>>((acc, p) => {
    const ln = lastName(p.name)
    acc[ln] = (acc[ln] ?? 0) + 1
    return acc
  }, {})
  const yearTicks = Array.from({ length: 7 }, (_, i) => t0 + (span * i) / 6)

  return (
    <div className="wealth">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="wealth-chart"
        role="img"
        aria-label="Share of U.S. household net worth by wealth group over time, with presidential terms"
      >
        {presidents.map((p, i) => {
          const a = Math.max(Date.parse(p.start), t0)
          const b = Math.min(Date.parse(p.end ?? points[points.length - 1].end), t1)
          if (b <= a) return null
          const ln = lastName(p.name)
          const label =
            surnameCounts[ln] > 1
              ? `${ln} ’${p.start.slice(2, 4)}`
              : ln
          return (
            <g key={i}>
              <rect
                x={x(a)}
                y={PAD_T}
                width={x(b) - x(a)}
                height={H - PAD_T - PAD_B}
                fill={i % 2 === 0 ? '#f4f4f8' : '#ececf2'}
              >
                <title>{sanitize(`${p.name} (${p.party}), ${p.start} – ${p.end ?? 'present'}`)}</title>
              </rect>
              <text
                x={(x(a) + x(b)) / 2}
                y={PAD_T - 10}
                className="wealth-axis"
                textAnchor="middle"
              >
                {sanitize(label)}
              </text>
            </g>
          )
        })}
        {[0, 25, 50, 75, 100].map((v) => (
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
        {yearTicks.map((t, i) => (
          <text
            key={i}
            x={x(t)}
            y={H - 10}
            className="wealth-axis"
            textAnchor="middle"
          >
            {new Date(t).getUTCFullYear()}
          </text>
        ))}
        {layers.map((l) => (
          <polygon key={l.key} points={l.coords} fill={l.color} fillOpacity="0.85" />
        ))}
      </svg>

      <div className="wealth-legend">
        {[...GROUPS].reverse().map((g) => (
          <span key={g.key} className="wealth-legend-item">
            <span className="wealth-swatch" style={{ background: g.color }} />
            {g.label}
          </span>
        ))}
      </div>

      <p className="muted wealth-note">
        Share of U.S. household net worth, quarterly, stacked by wealth group.
        Shaded bands show which president was in office (terms begin on
        Inauguration Day). Source:{' '}
        <a href="https://www.federalreserve.gov/releases/z1/dataviz/dfa/" target="_blank" rel="noreferrer">
          Federal Reserve Distributional Financial Accounts
        </a>
      </p>
    </div>
  )
}
