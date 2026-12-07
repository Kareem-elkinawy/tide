import { db } from './db'
import { dayKey } from './dates'
import { COLORS, type ColorKey, type Log } from './types'

export async function exportBackup() {
  const logs = await db.logs.toArray()
  const checkins = await db.checkins.toArray()
  const body = JSON.stringify({ app: 'tide', version: 2, exportedAt: new Date().toISOString(), logs, checkins }, null, 2)
  const name = `tide-backup-${dayKey(Date.now())}.json`
  const file = new File([body], name, { type: 'application/json' })

  // On iPhone the share sheet lets her save to Files or send to herself.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function clean(raw: unknown): Log | null {
  const r = raw as Record<string, unknown>
  if (!r || typeof r.at !== 'number' || !Number.isFinite(r.at)) return null
  if (typeof r.type !== 'number' || !Number.isInteger(r.type) || r.type < 1 || r.type > 7) return null
  const log: Log = { at: r.at, type: r.type }
  if (typeof r.color === 'string' && r.color in COLORS) log.color = r.color as ColorKey
  if (typeof r.pain === 'number') log.pain = Math.min(10, Math.max(0, Math.round(r.pain)))
  if (r.urgency === 0 || r.urgency === 1 || r.urgency === 2) log.urgency = r.urgency
  if (r.blood === true) log.blood = true
  if (typeof r.note === 'string' && r.note.trim()) log.note = r.note.slice(0, 1000)
  return log
}

/** Adds logs from a backup file. Logs already on the phone are kept, and duplicates are skipped. */
export async function importBackup(file: File): Promise<number> {
  let data: { app?: string; logs?: unknown[]; checkins?: unknown[] }
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('That file could not be read.')
  }
  if (data?.app !== 'tide' || !Array.isArray(data.logs)) throw new Error('That is not a Tide backup file.')
  const seen = new Set((await db.logs.toArray()).map((l) => `${l.at}-${l.type}`))
  const fresh: Log[] = []
  for (const raw of data.logs) {
    const l = clean(raw)
    if (l && !seen.has(`${l.at}-${l.type}`)) {
      seen.add(`${l.at}-${l.type}`)
      fresh.push(l)
    }
  }
  await db.logs.bulkAdd(fresh)
  // Older backups have no check-ins. Keep only well-formed dates.
  const days = (Array.isArray(data.checkins) ? data.checkins : [])
    .map((c) => (c as { day?: unknown })?.day)
    .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
  await db.checkins.bulkPut(days.map((day) => ({ day })))
  return fresh.length
}
