export type ColorKey = 'brown' | 'dark' | 'light' | 'green' | 'red' | 'black'

export interface Log {
  id?: number
  at: number // milliseconds since epoch
  type: number // Bristol type, 1 to 7
  color?: ColorKey
  pain?: number // 0 to 10
  urgency?: 0 | 1 | 2 // no longer asked for; kept so older logs and backups stay intact
  blood?: boolean
  note?: string
}

/** A day she checked in without a bowel movement ("Nothing today"). */
export interface Checkin {
  day: string // YYYY-MM-DD
}

export const COLORS: Record<ColorKey, { label: string; hex: string }> = {
  brown: { label: 'Brown', hex: '#8a6a45' },
  dark: { label: 'Dark brown', hex: '#5e3f24' },
  light: { label: 'Light or yellow', hex: '#c9a96a' },
  green: { label: 'Green', hex: '#6e7f4a' },
  red: { label: 'Red', hex: '#b23a3a' },
  black: { label: 'Black', hex: '#2b2b2b' },
}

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
