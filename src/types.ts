export type ColorKey = 'light' | 'brown' | 'dark' | 'green' | 'red' | 'black'
export type Volume = 'small' | 'medium' | 'large'
export type Symptom = 'bloating' | 'cramping' | 'burning'

export interface Log {
  id?: number
  at: number // milliseconds since epoch
  type: number // Bristol type, 1 to 7
  color?: ColorKey
  volume?: Volume
  minutes?: number // time taken, 1 to 180
  pain?: number // 0 (none) to 5. Logs saved before the 5-point scale were converted once.
  symptoms?: Symptom[]
  floating?: boolean
  smelly?: boolean
  urgency?: 0 | 1 | 2 // no longer asked for; kept so older logs and backups stay intact
  blood?: boolean
  note?: string
}

/** A day she checked in without a bowel movement ("Nothing today"). */
export interface Checkin {
  day: string // YYYY-MM-DD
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

export const SYMPTOMS: { key: Symptom; label: string }[] = [
  { key: 'bloating', label: 'Bloating' },
  { key: 'cramping', label: 'Cramping' },
  { key: 'burning', label: 'Burning' },
]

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

/** Types 3 to 5 are the usual middle range. Used only to colour the dots. */
export const isMiddle = (n: number) => n >= 3 && n <= 5

export const needsCare = (l: Partial<Log>) => !!l.blood || l.color === 'red' || l.color === 'black'
