import { useEffect, useState } from 'react'
import { Dexie, liveQuery, type EntityTable } from 'dexie'
import type { Checkin, Log } from './types'

export const db = new Dexie('tide') as Dexie & {
  logs: EntityTable<Log, 'id'>
  checkins: EntityTable<Checkin, 'day'>
}
db.version(1).stores({ logs: '++id, at' })
// Version 2 adds "Nothing today" check-ins for the streak.
db.version(2).stores({ logs: '++id, at', checkins: 'day' })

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

/** The days she tapped "Nothing today". */
export const useCheckins = () => useLive(async () => new Set((await db.checkins.toArray()).map((c) => c.day)))
