interface Source {
  name: string
  url: string
  description: string
}

interface SourceGroup {
  title: string
  sources: Source[]
}

const SOURCE_GROUPS: SourceGroup[] = [
  {
    title: 'Member profiles & voting records',
    sources: [
      {
        name: 'Congress.gov',
        url: 'https://www.congress.gov/',
        description: 'Official member pages and bill texts linked from official profiles and vote records.',
      },
      {
        name: 'Congress Legislators dataset (unitedstates.github.io)',
        url: 'https://github.com/unitedstates/congress-legislators',
        description: 'Biographical data, terms of office, party, and official/district contact links for current members of Congress.',
      },
      {
        name: 'Congress legislator photos (unitedstates.github.io)',
        url: 'https://unitedstates.github.io/images/congress/225x275/',
        description: 'Official House/Senate photographic portraits used as member photos.',
      },
      {
        name: 'BallotWatch API',
        url: 'https://www.ballotwatch.io/',
        description: 'Per-member voting statistics (yea/nay/present counts, party loyalty) and recent roll-call votes for the current Congress.',
      },
      {
        name: 'Bioguide member photos (bioguide.congress.gov)',
        url: 'https://bioguide.congress.gov/biosearch/biosearch.asp',
        description: 'Official congressional photos provided via the BallotWatch member profile.',
      },
      {
        name: 'Senate roll-call votes (senate.gov)',
        url: 'https://www.senate.gov/legislative/LIS/roll_call_lists.htm',
        description: 'Official roll-call vote pages linked from voting records.',
      },
      {
        name: 'House roll-call votes (clerk.house.gov)',
        url: 'https://clerk.house.gov/Votes',
        description: 'Official House roll-call vote pages linked from voting records.',
      },
    ],
  },
  {
    title: 'Location lookup',
    sources: [
      {
        name: 'Zippopotam.us',
        url: 'https://zippopotam.us/',
        description: 'Free ZIP-code-to-city/state lookup used to geocode the entered ZIP code.',
      },
      {
        name: 'U.S. Census Bureau Geocoder',
        url: 'https://geocoding.geo.census.gov/geocoder/',
        description: 'Resolves a ZIP code\u2019s coordinates to its state and congressional district.',
      },
    ],
  },
  {
    title: 'Wealth distribution',
    sources: [
      {
        name: 'Federal Reserve — Distributional Financial Accounts',
        url: 'https://www.federalreserve.gov/releases/z1/dataviz/dfa/',
        description: 'Quarterly share of U.S. household net worth by wealth group, used for the "division of wealth" charts.',
      },
    ],
  },
  {
    title: 'Reference links',
    sources: [
      {
        name: 'WhiteHouse.gov',
        url: 'https://www.whitehouse.gov/',
        description: 'Official White House pages for the President and Vice President.',
      },
      {
        name: 'Wikimedia Commons',
        url: 'https://commons.wikimedia.org/',
        description: 'Official presidential and vice-presidential portraits for the Executive branch page.',
      },
      {
        name: 'Wikipedia',
        url: 'https://www.wikipedia.org/',
        description: 'Biographical reference articles linked from official profiles.',
      },
    ],
  },
]

export default function SourcesPage() {
  return (
    <section>
      <h1>Data sources</h1>
      <p className="subtitle">
        This app aggregates public data from the sources below. All external
        links open in a new tab.
      </p>
      {SOURCE_GROUPS.map((group) => (
        <div key={group.title} className="source-group">
          <h3>{group.title}</h3>
          <ul className="source-list">
            {group.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.name}
                </a>
                <span className="source-desc"> — {s.description}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
