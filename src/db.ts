import { useEffect, useState } from 'react'
import { Dexie, liveQuery, type EntityTable } from 'dexie'
import type { Log } from './types'
import type { DayContext } from './context'

export const db = new Dexie('tide') as Dexie & {
  logs: EntityTable<Log, 'id'>
  days: EntityTable<DayContext, 'day'>
}
db.version(1).stores({ logs: '++id, at' })
// Version 2 added "Nothing today" check-ins for the streak.
db.version(2).stores({ logs: '++id, at', checkins: 'day' })
// Version 3 moved pain from a 0 to 10 slider to a 0 to 5 scale. Any pain she logged is kept, as 1 to 5.
db.version(3).stores({ logs: '++id, at', checkins: 'day' }).upgrade((tx) =>
  tx.table('logs').toCollection().modify((l: { pain?: number }) => {
    if (typeof l.pain === 'number') l.pain = l.pain > 0 ? Math.min(5, Math.ceil(l.pain / 2)) : 0
  }),
)
// Version 4 drops streaks and their check-ins, and folds blood, floating and smelly into the symptom list.
db.version(4).stores({ logs: '++id, at', checkins: null }).upgrade((tx) =>
  tx.table('logs').toCollection().modify((l: Log & { blood?: boolean; floating?: boolean; smelly?: boolean }) => {
    const s = new Set(l.symptoms ?? [])
    if (l.blood) s.add('blood')
    if (l.floating) s.add('floating')
    if (l.smelly) s.add('smelly')
    delete l.blood
    delete l.floating
    delete l.smelly
    if (s.size) l.symptoms = [...s]
  }),
)

// Version 5 adds a little daily context: sleep, stress, water, food, meds and period.
db.version(5).stores({ logs: '++id, at', days: 'day' })

function useLive<T>(query: () => Promise<T>): T | null {
  const [value, setValue] = useState<T | null>(null)
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: (e) => console.error(e) })
    return () => sub.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return value
}

/** All logs, newest first. Returns null until the first read finishes. */
export const useLogs = () => useLive(() => db.logs.orderBy('at').reverse().toArray())

/** Daily context by day key. Returns null until the first read finishes. */
export const useDays = () => useLive(async () => new Map((await db.days.toArray()).map((d) => [d.day, d])))
