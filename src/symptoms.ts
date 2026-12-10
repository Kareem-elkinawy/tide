import { useSyncExternalStore } from 'react'
import { LEGACY_SYMPTOMS, SYMPTOMS, type SymptomDef } from './types'

// Her own symptoms, and which built-in ones she has turned off. Kept on this phone and in backups.
export interface SymptomPrefs {
  custom: { key: string; label: string }[]
  hidden: string[]
}

const KEY = 'tide.symptoms'
const listeners = new Set<() => void>()
let cache: SymptomPrefs | null = null

export function readSymptomPrefs(): SymptomPrefs {
  if (cache) return cache
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    cache = { custom: Array.isArray(v.custom) ? v.custom : [], hidden: Array.isArray(v.hidden) ? v.hidden : [] }
  } catch {
    cache = { custom: [], hidden: [] }
  }
  return cache
}

export function writeSymptomPrefs(p: SymptomPrefs) {
  cache = p
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* private mode */
  }
  listeners.forEach((f) => f())
}

export const useSymptomPrefs = () =>
  useSyncExternalStore(
    (f) => (listeners.add(f), () => listeners.delete(f)),
    readSymptomPrefs,
  )

/** Every symptom she can pick now: built-in ones she kept on, then her own. */
export function offered(p: SymptomPrefs): SymptomDef[] {
  return [...SYMPTOMS.filter((s) => !p.hidden.includes(s.key)), ...p.custom.filter((c) => !p.hidden.includes(c.key)).map((c) => ({ key: c.key, label: c.label, desc: '' }))]
}

/** The name to show for any symptom key, including ones that have since been turned off. */
export function symptomLabel(key: string, p: SymptomPrefs = readSymptomPrefs()) {
  return [...SYMPTOMS, ...LEGACY_SYMPTOMS].find((s) => s.key === key)?.label ?? p.custom.find((c) => c.key === key)?.label ?? 'Removed symptom'
}

/** Adds one of her own. Returns false when that name is already in the list. */
export function addCustom(label: string) {
  const p = readSymptomPrefs()
  const clean = label.trim().slice(0, 40)
  if (!clean) return false
  const names = [...SYMPTOMS, ...p.custom].map((s) => s.label.toLowerCase())
  if (names.includes(clean.toLowerCase())) return false
  writeSymptomPrefs({ ...p, custom: [...p.custom, { key: `c-${Date.now().toString(36)}`, label: clean }] })
  return true
}

export function toggleHidden(key: string) {
  const p = readSymptomPrefs()
  writeSymptomPrefs({ ...p, hidden: p.hidden.includes(key) ? p.hidden.filter((k) => k !== key) : [...p.hidden, key] })
}

export function removeCustom(key: string) {
  const p = readSymptomPrefs()
  writeSymptomPrefs({ custom: p.custom.filter((c) => c.key !== key), hidden: p.hidden.filter((k) => k !== key) })
}
