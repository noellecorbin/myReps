import { useEffect, useState } from 'react'
import { API_BASE } from './utils'
import WealthDecadeChart from './components/WealthDecadeChart'
import type { WealthPoint } from './components/WealthDecadeChart'

interface WealthResponse {
  points: WealthPoint[]
}

export default function WealthChart() {
  const [data, setData] = useState<WealthResponse | null>(null)
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10)
    fetch(`${API_BASE}/wealth-division?start=1981-01-01&end=${today}`)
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

  return (
    <div className="wealth">
      <WealthDecadeChart points={data.points} />

      <p className="muted wealth-note">
        Share of U.S. household net worth by wealth group, averaged by decade from
        quarterly observations. Source:{' '}
        <a href="https://www.federalreserve.gov/releases/z1/dataviz/dfa/" target="_blank" rel="noreferrer">
          Federal Reserve Distributional Financial Accounts
        </a>
      </p>
    </div>
  )
}
