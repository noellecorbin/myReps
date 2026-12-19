import {useEffect, useState} from 'react'
import OfficialDetail from './OfficialDetail'
import ZipLookup from './components/ZipLookup'
import { API_BASE, safeUrl, sanitize } from './utils'
import { useAppSelector } from './store'

interface Official {
  bioguide: string | null
  name: string
  role: string
  party: string | null
  state: string
  district: number | null
  officialWebsite: string | null
  contactUrl: string | null
  photoUrl: string | null
}

interface OfficialsResponse {
  zip: string
  location: {
    city: string | null
    stateAbbr: string
    stateName: string
    county: string | null
    congressionalDistrict: string | null
  }
  officials: Official[]
}

function RepsPage() {
  const zip = useAppSelector((s) => s.app.zip)
  const [result, setResult] = useState<OfficialsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [componentZip, setComponentZip] = useState<string | null>(null)

  useEffect(() => {
    if (zip.length !== 5) {
      setLoading(false)
      setError(null)
      setResult(null)
      setSelected(null)
      return
    }
    if (zip !== componentZip) {
      getRepsAction().
      catch((e) => setError(e.message || 'Could not reach the server.'))
        .finally(() => setLoading(false))
      setComponentZip(zip)
    }
  }, [zip])

  async function getRepsAction() {
    try {
      const res = await fetch(`${API_BASE}/officials?zip=${encodeURIComponent(zip)}`)
      const data = await res.json()
      if (!res.ok) {
        setError(data.detail || 'Something went wrong')
      } else {
        setResult({
          ...data,
          officials: data.officials.map((o: Official) => ({
            ...o,
            photoUrl: safeUrl(o.photoUrl),
            officialWebsite: safeUrl(o.officialWebsite),
            contactUrl: safeUrl(o.contactUrl),
          })),
        })
      }
    } catch {
      setError('Could not reach the server. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  const { location } = result ?? {}

  if (selected) {
    return <OfficialDetail bioguide={selected} onBack={() => setSelected(null)} />
  }

  return (
    <>
      <h1>Find Your Elected Officials</h1>
      <p className="subtitle">Enter a ZIP code to see your members of Congress.</p>

      <ZipLookup loading={loading} />

      {error && <p className="error">{sanitize(error)}</p>}

      {result && location && (
        <section>
          <h2 className="location">
            {[sanitize(location.city), sanitize(location.stateAbbr)]
              .filter(Boolean)
              .join(', ')}
            {location.county ? ` — ${sanitize(location.county)}` : ''}
          </h2>
          <div className="cards">
            {result.officials.map((o) => (
              <article
                key={`${o.name}-${o.role}`}
                className={`card clickable${o.bioguide ? '' : ' disabled'}`}
                onClick={() => o.bioguide && setSelected(o.bioguide)}
                role={o.bioguide ? 'button' : undefined}
                tabIndex={o.bioguide ? 0 : undefined}
                onKeyDown={(e) => {
                  if (o.bioguide && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    setSelected(o.bioguide)
                  }
                }}
              >
                {o.photoUrl && (
                  <img src={sanitize(o.photoUrl)} alt={sanitize(o.name)} className="photo" loading="lazy" />
                )}
                <div className="info">
                  <h3>{sanitize(o.name)}</h3>
                  <p className="role">
                    {sanitize(o.role)}
                    {o.district === 0
                      && ' (At-Large)'}
                    {o.district !== null && o.district !== undefined
                        && `, District ${sanitize(o.district)}`}
                  </p>
                  {o.party && <p className="party">{sanitize(o.party)}</p>}
                  <div className="links">
                    {o.officialWebsite && (
                      <a
                        href={sanitize(o.officialWebsite)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Website
                      </a>
                    )}
                    {o.contactUrl && (
                      <a
                        href={sanitize(o.contactUrl)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Contact
                      </a>
                    )}
                  </div>
                  {o.bioguide && <span className="view-profile">View profile →</span>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

export default RepsPage
