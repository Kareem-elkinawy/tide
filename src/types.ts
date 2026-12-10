export type ColorKey = 'light' | 'brown' | 'dark' | 'green' | 'red' | 'black'
export type Volume = 'small' | 'medium' | 'large'

export interface Log {
  id?: number
  at: number // milliseconds since epoch
  type: number // Bristol type, 1 to 7
  color?: ColorKey
  volume?: Volume // shown as "Size"
  minutes?: number // time taken, 1 to 180
  pain?: number // 0 (none) to 5. Logs saved before the 5-point scale were converted once.
  /** Built-in symptom keys (see SYMPTOMS) and her own, which start with "c-". */
  symptoms?: string[]
  urgency?: 0 | 1 | 2 // no longer asked for; kept so older logs and backups stay intact
  note?: string
}

/** Usual colours first, light to dark. Green, red and black come after. */
export const COLORS: Record<ColorKey, { label: string; hex: string }> = {
  light: { label: 'Light or yellow', hex: '#c9a96a' },
  brown: { label: 'Brown', hex: '#8a6a45' },
  dark: { label: 'Dark brown', hex: '#5e3f24' },
  green: { label: 'Green', hex: '#6e7f4a' },
  red: { label: 'Red', hex: '#b23a3a' },
  black: { label: 'Black', hex: '#2b2b2b' },
}

export const VOLUMES: { key: Volume; label: string }[] = [
  { key: 'small', label: 'Small' },
  { key: 'medium', label: 'Medium' },
  { key: 'large', label: 'Large' },
]

export interface SymptomDef {
  key: string
  label: string
  desc: string
  /** Worth mentioning to a doctor. */
  care?: boolean
}

export const SYMPTOMS: SymptomDef[] = [
  { key: 'bloating', label: 'Bloating', desc: 'Your belly feels full, tight or swollen.' },
  { key: 'cramping', label: 'Cramping', desc: 'Squeezing pain that comes and goes.' },
  { key: 'burning', label: 'Burning', desc: 'A burning feeling while going or after.' },
  { key: 'blood_paper', label: 'Blood on the paper', desc: 'Bright red, on the paper or in the water, not mixed in.', care: true },
  { key: 'blood_stool', label: 'Blood in the stool', desc: 'Mixed in. It can look dark or like tar.', care: true },
  { key: 'mucus', label: 'Mucus', desc: 'A clear or white slimy coating.' },
  { key: 'straining', label: 'Straining', desc: 'You had to push hard to go.' },
  { key: 'unfinished', label: 'Not finished', desc: 'It feels like you still need to go.' },
  { key: 'urgent', label: 'Urgent', desc: 'You had to rush to get there.' },
  { key: 'floating', label: 'Floating', desc: 'It floats instead of sinking.' },
  { key: 'smelly', label: 'Very smelly', desc: 'A stronger smell than usual.' },
]

/** Logs saved before symptoms had two kinds of blood. Shown, but not offered for new logs. */
export const LEGACY_SYMPTOMS: SymptomDef[] = [{ key: 'blood', label: 'Blood seen', desc: 'Saved before the two kinds of blood were separate.', care: true }]

export const MAX_MINUTES = 180

export const TYPES = [
  { n: 1, name: 'Hard lumps', desc: 'Separate hard lumps. Often a sign of constipation.' },
  { n: 2, name: 'Lumpy', desc: 'Sausage-shaped but lumpy.' },
  { n: 3, name: 'A bit cracked', desc: 'Sausage with cracks on the surface.' },
  { n: 4, name: 'Smooth and soft', desc: 'Like a smooth snake. Often the easiest kind.' },
  { n: 5, name: 'Soft blobs', desc: 'Soft pieces with clear edges.' },
  { n: 6, name: 'Mushy', desc: 'Fluffy, ragged pieces.' },
  { n: 7, name: 'Liquid', desc: 'No solid pieces. Entirely liquid.' },
]

export const typeName = (n: number) => TYPES[n - 1]?.name ?? ''

/** Types 3 to 5 are the usual middle range. */
export const isMiddle = (n: number) => n >= 3 && n <= 5

const CARE_KEYS = new Set([...SYMPTOMS, ...LEGACY_SYMPTOMS].filter((s) => s.care).map((s) => s.key))
export const needsCare = (l: Partial<Log>) => !!l.symptoms?.some((k) => CARE_KEYS.has(k)) || l.color === 'red' || l.color === 'black'
