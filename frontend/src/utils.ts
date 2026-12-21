import DOMPurify from 'dompurify'

export const API_BASE: string = import.meta.env.VITE_API_URL ?? '/api'

export const WEALTH_SPLIT = [
  { key: 'Top1', label: 'Top 1%', color: 'var(--color-secondary-dark)', keys: ['TopPt1', 'RemainingTop1'] },
  { key: 'Next9', label: 'Next 9% (rest of top 10%)', color: 'var(--color-secondary)', keys: ['Next9'] },
  { key: 'Next40', label: '50th–90th pct', color: 'var(--color-info)', keys: ['Next40'] },
  { key: 'Bottom50', label: 'Bottom 50%', color: 'var(--color-success)', keys: ['Bottom50'] },
] as const

export function sumShares(
  shares: Record<string, number | null>,
  keys: readonly string[]
): number | null {
  let sum = 0
  let seen = false
  for (const k of keys) {
    const v = shares[k]
    if (v != null) {
      sum += v
      seen = true
    }
  }
  return seen ? sum : null
}

export interface WealthPointLike {
  start: string
  shares: Record<string, number | null>
}

export interface DecadeAverage {
  decade: number
  values: Record<string, number | null>
}

export function decadeAverages(
  points: WealthPointLike[],
  series: readonly { key: string; keys: readonly string[] }[]
): DecadeAverage[] {
  const buckets = new Map<
    number,
    { sums: Record<string, number>; counts: Record<string, number> }
  >()
  for (const p of points) {
    const year = Number.parseInt(p.start.slice(0, 4), 10)
    if (Number.isNaN(year)) continue
    const decade = Math.floor(year / 10) * 10
    const bucket = buckets.get(decade) ?? { sums: {}, counts: {} }
    for (const s of series) {
      const v = sumShares(p.shares, s.keys)
      if (v == null) continue
      bucket.sums[s.key] = (bucket.sums[s.key] ?? 0) + v
      bucket.counts[s.key] = (bucket.counts[s.key] ?? 0) + 1
    }
    buckets.set(decade, bucket)
  }
  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([decade, b]) => ({
      decade,
      values: Object.fromEntries(
        series.map((s) => [
          s.key,
          b.counts[s.key] ? b.sums[s.key] / b.counts[s.key] : null,
        ])
      ),
    }))
}

export function sanitize(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const clean = DOMPurify.sanitize(String(value))
  return new DOMParser().parseFromString(clean, 'text/html').body.textContent ?? ''
}

export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url, window.location.origin)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? url
      : null
  } catch {
    return null
  }
}

export function isNil(value: string | null | undefined): boolean {
  return !value || value === '';
}
