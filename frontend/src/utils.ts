import DOMPurify from 'dompurify'

export const API_BASE: string = import.meta.env.VITE_API_URL ?? '/api'

export const GROUPS = [
  { key: 'TopPt1', label: 'Top 0.1%', color: '#7f1d1d' },
  { key: 'RemainingTop1', label: 'Next 0.9% (rest of top 1%)', color: '#dc2626' },
  { key: 'Next9', label: 'Next 9% (90th–99th pct)', color: '#d97706' },
  { key: 'Next40', label: 'Next 40% (50th–90th pct)', color: '#2563eb' },
  { key: 'Bottom50', label: 'Bottom 50%', color: '#16a34a' },
] as const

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
