import { useEffect, useState } from 'react'
import { API_BASE, safeUrl, sanitize } from './utils'
import { useAppSelector } from './store'
import ZipLookup from "./components/ZipLookup.tsx";

interface Candidate {
  name: string
  party: string | null
  url: string | null
}

interface Measure {
  title: string
  description: string | null
}

interface Contest {
  office: string
  level: string | null
  candidates: Candidate[]
  measures: Measure[]
}

interface Election {
  id: string | null
  name: string | null
  electionDay: string | null
  contests: Contest[]
}

interface ElectionsResponse {
  zip: string
  elections: Election[]
}

function formatDate(d: string | null) {
  if (!d) return ''
  return new Date(d + 'T00:00:00').toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export default function ElectionsPage() {
  const zip = useAppSelector((s) => s.app.zip)
  const [data, setData] = useState<ElectionsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [componentZip, setComponentZip] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (zip.length !== 5) {
      setData(null)
      setError(null)
      return
    }
    if (zip !== componentZip) {
      getElectionsAction(zip)
      setComponentZip(zip)
    }
  }, [zip])

  function getElectionsAction(zip: string) {
    setLoading(true)
    setError(null)
    setData(null)
    fetch(`${API_BASE}/elections?zip=${encodeURIComponent(zip)}`)
      .then(async (res) => {
        const json = await res.json()
        if (!res.ok) throw new Error(json.detail || 'Failed to load elections')
        setData(json)
      })
      .catch((e) => setError(e.message || 'Could not reach the server.'))
      .finally(() => setLoading(false))
  }

  return (
    <section>
      <h1>Upcoming Elections</h1>
      <p className="subtitle">Enter a ZIP code to see your upcoming elections.</p>

      <ZipLookup loading={loading}  />

      {error && <p className="error">{sanitize(error)}</p>}
      <p className="subtitle">
        Elections scheduled for ZIP code {sanitize(zip) || '—'}.
      </p>

      {loading && <p className="muted">Loading elections…</p>}
      {error && <p className="error">{sanitize(error)}</p>}

      {data && data.elections.length === 0 && (
        <p className="muted">None — no elections are currently scheduled.</p>
      )}

      {data?.elections.map((election, ei) => (
        <article key={election.id ?? ei} className="card election-card">
          <h2 className="election-name">{sanitize(election.name) || 'Election'}</h2>
          <p className="muted election-date">{sanitize(formatDate(election.electionDay))}</p>

          {election.contests.map((contest, ci) => (
            <div key={ci} className="contest">
              <h3 className="contest-office">{sanitize(contest.office)}</h3>
              {contest.candidates.length > 0 && (
                <ul className="candidate-list">
                  {contest.candidates.map((c, ki) => (
                    <li key={ki}>
                      {safeUrl(c.url) ? (
                        <a href={safeUrl(c.url)!} target="_blank" rel="noreferrer">
                          {sanitize(c.name)}
                        </a>
                      ) : (
                        sanitize(c.name)
                      )}
                      {c.party && <span className="muted"> — {sanitize(c.party)}</span>}
                    </li>
                  ))}
                </ul>
              )}
              {contest.measures.length > 0 && (
                <div className="measures">
                  <h4>Ballot questions</h4>
                  <ul className="candidate-list">
                    {contest.measures.map((m, mi) => (
                      <li key={mi}>
                        {sanitize(m.title)}
                        {m.description && (
                          <span className="muted"> — {sanitize(m.description)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </article>
      ))}
    </section>
  )
}
