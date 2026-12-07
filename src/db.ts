import { useEffect, useState } from 'react'
import { Dexie, liveQuery, type EntityTable } from 'dexie'
import type { Log } from './types'

export const db = new Dexie('tide') as Dexie & { logs: EntityTable<Log, 'id'> }
db.version(1).stores({ logs: '++id, at' })

/** All logs, newest first. Returns null until the first read finishes. */
export function useLogs() {
  const [logs, setLogs] = useState<Log[] | null>(null)
  useEffect(() => {
    const sub = liveQuery(() => db.logs.orderBy('at').reverse().toArray()).subscribe({
      next: setLogs,
      error: (e) => console.error(e),
    })
    return () => sub.unsubscribe()
  }, [])
  return logs
}
