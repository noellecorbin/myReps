export default function ZipLookup({
  zip,
  onZipChange,
  loading,
  onSubmit,
}: Readonly<{
  zip: string
  onZipChange: (zip: string) => void
  loading: boolean
  onSubmit: (e: React.SubmitEvent) => void
}>) {
  return (
    <form onSubmit={onSubmit} className="search-form">
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]{5}"
        maxLength={5}
        placeholder="ZIP code"
        value={zip}
        onChange={(e) => onZipChange(e.target.value.replace(/\D/g, '').slice(0, 5))}
        required
      />
      <button type="submit" disabled={loading || zip.length !== 5}>
        {loading ? 'Searching…' : 'Look up'}
      </button>
    </form>
  )
}
