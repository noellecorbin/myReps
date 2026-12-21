"use client"

import { useState } from 'react'
import { Field, Input } from "@chakra-ui/react"
import { setZip, useAppDispatch, useAppSelector } from '../store'

export default function ZipLookup({
  loading,
}: Readonly<{
  loading: boolean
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
    <form className="search-form">
      <Field.Root invalid={false}>
        <Field.Label>Zip Code</Field.Label>
        <Input
          placeholder="xxxxx"
          type="text"
          inputMode="numeric"
          pattern="[0-9]{5}"
          maxLength={5}
          value={zip}
          onChange={(e) => handleChange(e.target.value)}
          required
          disabled={loading}
        />
        <Field.ErrorText width="full">
          <Field.ErrorIcon />
          Invalid Zip Code
        </Field.ErrorText>
      </Field.Root>
    </form>
  )
}
