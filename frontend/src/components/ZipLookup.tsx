import { useState } from 'react'
import { setZip, useAppDispatch, useAppSelector } from '../store'

export default function ZipLookup({
  loading,
  onSubmit,
}: Readonly<{
  loading: boolean
  onSubmit: (e: React.SubmitEvent) => void
}>) {
  const storedZip = useAppSelector((s) => s.app.zip)
  const dispatch = useAppDispatch()
  const [zip, setZipLocal] = useState(storedZip)

  function handleChange(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 5)
    setZipLocal(digits)
    if (digits.length >= 5) dispatch(setZip(digits))
  }

  return (
    <form onSubmit={onSubmit} className="search-form">
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]{5}"
        maxLength={5}
        placeholder="ZIP code"
        value={zip}
        onChange={(e) => handleChange(e.target.value)}
        required
      />
      <button type="submit" disabled={loading || zip.length !== 5}>
        {loading ? 'Searching…' : 'Look up'}
      </button>
    </form>
  )
}
