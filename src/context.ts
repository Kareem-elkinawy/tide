import { useSyncExternalStore } from 'react'
import { db } from './db'

/** "A little context" for one day. Every field is optional. */
export interface DayContext {
  day: string // YYYY-MM-DD
  sleep?: 0 | 1 | 2 // poor, okay, good
  stress?: 0 | 1 | 2 // low, medium, high
  water?: 0 | 1 | 2 // less, usual, more
  foods?: string[] // built-in keys and her own, which start with "c-"
  meds?: boolean // took her usual meds
  medsNote?: string
  period?: 0 | 1 | 2 | 3 // none, light, medium, heavy
}

export const SLEEP = ['Poor', 'Okay', 'Good'] as const
export const STRESS = ['Low', 'Medium', 'High'] as const
export const WATER = ['Less', 'Usual', 'More'] as const
export const PERIOD = ['None', 'Light', 'Medium', 'Heavy'] as const

export const FOODS = [
  { key: 'dairy', label: 'Dairy' },
  { key: 'spicy', label: 'Spicy' },
  { key: 'fried', label: 'Fried' },
  { key: 'coffee', label: 'Coffee' },
  { key: 'alcohol', label: 'Alcohol' },
  { key: 'bigmeal', label: 'Big meal' },
  { key: 'gluten', label: 'Gluten' },
  { key: 'sugary', label: 'Sugary' },
]

export const ROWS = [
  { key: 'sleep', label: 'Sleep' },
  { key: 'stress', label: 'Stress' },
  { key: 'water', label: 'Water' },
  { key: 'food', label: 'Food' },
  { key: 'meds', label: 'Meds' },
] as const

// Her own foods, foods she has turned off, rows she has turned off, and whether cycle tracking is on.
export interface ContextPrefs {
  custom: { key: string; label: string }[]
  hidden: string[] // food keys
  rowsOff: string[]
  cycle: boolean
}

const KEY = 'tide.context'
const listeners = new Set<() => void>()
let cache: ContextPrefs | null = null

export function readContextPrefs(): ContextPrefs {
  if (cache) return cache
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    cache = {
      custom: Array.isArray(v.custom) ? v.custom : [],
      hidden: Array.isArray(v.hidden) ? v.hidden : [],
      rowsOff: Array.isArray(v.rowsOff) ? v.rowsOff : [],
      cycle: v.cycle === true,
    }
  } catch {
    cache = { custom: [], hidden: [], rowsOff: [], cycle: false }
  }
  return cache
}

export function writeContextPrefs(p: ContextPrefs) {
  cache = p
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* private mode */
  }
  listeners.forEach((f) => f())
}

export const useContextPrefs = () => useSyncExternalStore((f) => (listeners.add(f), () => listeners.delete(f)), readContextPrefs)

export const offeredFoods = (p: ContextPrefs) => [...FOODS.filter((f) => !p.hidden.includes(f.key)), ...p.custom.filter((c) => !p.hidden.includes(c.key))]
export const foodLabel = (key: string, p: ContextPrefs = readContextPrefs()) => FOODS.find((f) => f.key === key)?.label ?? p.custom.find((c) => c.key === key)?.label ?? 'Removed food'

/** Adds one of her own foods. Returns false when that name is already in the list. */
export function addFood(label: string) {
  const p = readContextPrefs()
  const clean = label.trim().slice(0, 40)
  if (!clean) return false
  if ([...FOODS, ...p.custom].some((f) => f.label.toLowerCase() === clean.toLowerCase())) return false
  writeContextPrefs({ ...p, custom: [...p.custom, { key: `c-${Date.now().toString(36)}`, label: clean }] })
  return true
}
export function toggleFood(key: string) {
  const p = readContextPrefs()
  writeContextPrefs({ ...p, hidden: p.hidden.includes(key) ? p.hidden.filter((k) => k !== key) : [...p.hidden, key] })
}
export function removeFood(key: string) {
  const p = readContextPrefs()
  writeContextPrefs({ ...p, custom: p.custom.filter((c) => c.key !== key), hidden: p.hidden.filter((k) => k !== key) })
}
export function toggleRow(key: string) {
  const p = readContextPrefs()
  writeContextPrefs({ ...p, rowsOff: p.rowsOff.includes(key) ? p.rowsOff.filter((k) => k !== key) : [...p.rowsOff, key] })
}
export function setCycle(on: boolean) {
  writeContextPrefs({ ...readContextPrefs(), cycle: on })
}

/** True when nothing was filled in, so the day can be removed instead of stored empty. */
export const isEmpty = (c: Partial<DayContext>) =>
  c.sleep === undefined && c.stress === undefined && c.water === undefined && !c.foods?.length && c.meds === undefined && !c.medsNote?.trim() && (c.period === undefined || c.period === 0)

export async function saveDay(c: DayContext) {
  const clean: DayContext = { day: c.day }
  for (const k of ['sleep', 'stress', 'water', 'meds', 'period'] as const) if (c[k] !== undefined) (clean as unknown as Record<string, unknown>)[k] = c[k]
  if (c.foods?.length) clean.foods = [...new Set(c.foods)]
  if (c.medsNote?.trim()) clean.medsNote = c.medsNote.trim().slice(0, 300)
  if (isEmpty(clean)) await db.days.delete(c.day)
  else await db.days.put(clean)
}

/** Short tags for a day, in the order they appear in the sheet. */
export function contextTags(c: DayContext | undefined, p: ContextPrefs = readContextPrefs()) {
  if (!c) return []
  const t: string[] = []
  if (c.sleep !== undefined) t.push(`Slept ${SLEEP[c.sleep].toLowerCase()}`)
  if (c.stress !== undefined) t.push(`Stress ${STRESS[c.stress].toLowerCase()}`)
  if (c.water !== undefined && c.water !== 1) t.push(c.water === 0 ? 'Less water' : 'More water')
  c.foods?.forEach((f) => t.push(foodLabel(f, p)))
  if (c.meds === true) t.push('Meds taken')
  if (c.meds === false) t.push('No meds')
  if (c.period) t.push(`Period, ${PERIOD[c.period].toLowerCase()}`)
  return t
}
