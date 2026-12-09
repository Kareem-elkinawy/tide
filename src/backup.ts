import { db } from './db'
import { dayKey } from './dates'
import { COLORS, MAX_MINUTES, SYMPTOMS, type ColorKey, type Log, type Symptom, type Volume } from './types'

export async function exportBackup() {
  const logs = await db.logs.toArray()
  const checkins = await db.checkins.toArray()
  const body = JSON.stringify({ app: 'tide', version: 3, exportedAt: new Date().toISOString(), logs, checkins }, null, 2)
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

/** Backups made before version 3 stored pain from 0 to 10. */
function clean(raw: unknown, oldPain: boolean): Log | null {
  const r = raw as Record<string, unknown>
  if (!r || typeof r.at !== 'number' || !Number.isFinite(r.at)) return null
  if (typeof r.type !== 'number' || !Number.isInteger(r.type) || r.type < 1 || r.type > 7) return null
  const log: Log = { at: r.at, type: r.type }
  if (typeof r.color === 'string' && r.color in COLORS) log.color = r.color as ColorKey
  if (r.volume === 'small' || r.volume === 'medium' || r.volume === 'large') log.volume = r.volume as Volume
  if (typeof r.pain === 'number') {
    const p = Math.max(0, Math.round(r.pain))
    log.pain = Math.min(5, oldPain ? Math.ceil(p / 2) : p)
  }
  if (Array.isArray(r.symptoms)) {
    const keys = SYMPTOMS.map((s) => s.key)
    const list = r.symptoms.filter((x): x is Symptom => keys.includes(x as Symptom))
    if (list.length) log.symptoms = [...new Set(list)]
  }
  if (typeof r.minutes === 'number' && Number.isFinite(r.minutes) && r.minutes >= 1) log.minutes = Math.min(MAX_MINUTES, Math.round(r.minutes))
  if (r.floating === true) log.floating = true
  if (r.smelly === true) log.smelly = true
  if (r.urgency === 0 || r.urgency === 1 || r.urgency === 2) log.urgency = r.urgency
  if (r.blood === true) log.blood = true
  if (typeof r.note === 'string' && r.note.trim()) log.note = r.note.slice(0, 1000)
  return log
}

/** Adds logs from a backup file. Logs already on the phone are kept, and duplicates are skipped. */
export async function importBackup(file: File): Promise<number> {
  let data: { app?: string; version?: number; logs?: unknown[]; checkins?: unknown[] }
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('That file could not be read.')
  }
  if (data?.app !== 'tide' || !Array.isArray(data.logs)) throw new Error('That is not a Tide backup file.')
  const seen = new Set((await db.logs.toArray()).map((l) => `${l.at}-${l.type}`))
  const fresh: Log[] = []
  for (const raw of data.logs) {
    const l = clean(raw, (data.version ?? 1) < 3)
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
