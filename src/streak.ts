// Streak rules:
// - A day counts when she logged at least one bowel movement, or tapped "Nothing today".
// - One missed day is forgiven (a "rest day"), and rest days are at least a week apart.
// - It counts check-ins only. It never looks at how often she goes or what type it was.
// Keys are YYYY-MM-DD strings. Everything here is plain arithmetic on whole days.

const num = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 864e5)
}
export const keyOfDay = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10)

export interface Streak {
  current: number
  best: number
  /** Rest days that kept a streak alive, as keys. */
  rest: Set<string>
}

export function computeStreak(checked: Set<string>, todayKey: string): Streak {
  if (checked.size === 0) return { current: 0, best: 0, rest: new Set() }
  const days = new Set([...checked].map(num))
  const today = num(todayKey)
  const first = Math.min(...days)

  let run = 0
  let best = 0
  let lastRest = -Infinity
  const rest: number[] = []

  for (let d = first; d <= today; d++) {
    if (days.has(d)) {
      run++
      best = Math.max(best, run)
    } else if (d === today) {
      // Today is still open, so it can't break anything yet.
    } else if (run > 0 && d - lastRest >= 7) {
      lastRest = d
      rest.push(d)
    } else {
      run = 0
      lastRest = -Infinity
    }
  }

  // Only show a rest day if the streak really carried on past it (or it was yesterday and today is still open).
  const kept = rest.filter((d) => days.has(d + 1) || (d === today - 1 && run > 0))
  return { current: run, best, rest: new Set(kept.map(keyOfDay)) }
}

export type DayState = 'logged' | 'nothing' | 'rest' | 'missed' | 'empty' | 'future'

export interface WeekDay {
  key: string
  label: string
  state: DayState
  today: boolean
}

/** Monday to Sunday of the week that contains today. */
export function weekDays(todayKey: string, logged: Set<string>, checkins: Set<string>, streak: Streak): WeekDay[] {
  const today = num(todayKey)
  const monday = today - ((new Date(today * 864e5).getUTCDay() + 6) % 7)
  return Array.from({ length: 7 }, (_, i) => {
    const n = monday + i
    const key = keyOfDay(n)
    let state: DayState
    if (n > today) state = 'future'
    else if (logged.has(key)) state = 'logged'
    else if (checkins.has(key)) state = 'nothing'
    else if (streak.rest.has(key)) state = 'rest'
    else state = n === today ? 'empty' : 'missed'
    return { key, label: 'MTWTFSS'[i], state, today: n === today }
  })
}
