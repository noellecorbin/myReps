import { useEffect, useState } from 'react'
import { API_BASE, safeUrl, sanitize } from './utils'
import ExecutiveWealthChart from './ExecutiveWealthChart'

interface ExecutiveOfficial {
  role: string
  name: string
  party: string | null
  term: string
  photoUrl: string | null
  officialWebsite: string | null
  wikipediaUrl: string | null
}

export default function ExecutivePage() {
  const [officials, setOfficials] = useState<ExecutiveOfficial[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`${API_BASE}/executive`)
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.detail || 'Failed to load')
        setOfficials(
          data.officials.map((o: ExecutiveOfficial) => ({
            ...o,
            photoUrl: safeUrl(o.photoUrl),
            officialWebsite: safeUrl(o.officialWebsite),
            wikipediaUrl: safeUrl(o.wikipediaUrl),
          }))
        )
      })
      .catch((e) => setError(e.message))
  }, [])

  return (
    <section>
      <h2>Executive Branch</h2>
      <p className="subtitle">
        The President and Vice President of the United States.
      </p>
      {error && <p className="error">{sanitize(error)}</p>}
      {!officials && !error && <p className="muted">Loading…</p>}
      {officials && (
        <div className="cards">
          {officials.map((o) => (
            <article key={sanitize(o.name)} className="card">
              {sanitize(o.photoUrl) && (
                <img src={sanitize(o.photoUrl)} alt={sanitize(o.name)} className="photo" loading="lazy" />
              )}
              <div className="info">
                <h3>{sanitize(o.name)}</h3>
                <p className="role">{sanitize(o.role)}</p>
                <p className="party">
                  {sanitize(o.party)} · Term {sanitize(o.term)}
                </p>
                <div className="links">
                  {sanitize(o.officialWebsite) && (
                    <a href={sanitize(o.officialWebsite)} target="_blank" rel="noreferrer">
                      WhiteHouse.gov
                    </a>
                  )}
                  {sanitize(o.wikipediaUrl) && (
                    <a href={sanitize(o.wikipediaUrl)} target="_blank" rel="noreferrer">
                      Wikipedia
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <h3>Division of wealth, 1989–present</h3>
      <ExecutiveWealthChart />
    </section>
  )
}
