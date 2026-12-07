import { useState } from 'react'

/** A small setting kept on this phone. */
export function usePref(key: string, initial: string): [string, (v: string) => void] {
  const k = 'tide.' + key
  const [value, setValue] = useState(() => {
    try {
      return localStorage.getItem(k) ?? initial
    } catch {
      return initial
    }
  })
  const set = (v: string) => {
    try {
      localStorage.setItem(k, v)
    } catch {
      /* private mode: keep it for this visit only */
    }
    setValue(v)
  }
  return [value, set]
}
