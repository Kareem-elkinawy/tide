import { db } from './db'
import { dayKey } from './dates'
import { COLORS, MAX_MINUTES, type ColorKey, type Log, type Volume } from './types'
import { readSymptomPrefs, writeSymptomPrefs } from './symptoms'

export async function exportBackup() {
  const logs = await db.logs.toArray()
  const body = JSON.stringify({ app: 'tide', version: 4, exportedAt: new Date().toISOString(), logs, symptoms: readSymptomPrefs() }, null, 2)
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
  const sym = new Set<string>()
  if (Array.isArray(r.symptoms)) r.symptoms.forEach((x) => typeof x === 'string' && /^[a-z_]+$|^c-[a-z0-9]+$/.test(x) && sym.add(x))
  // Older backups kept these as separate yes or no fields.
  if (r.blood === true) sym.add('blood')
  if (r.floating === true) sym.add('floating')
  if (r.smelly === true) sym.add('smelly')
  if (sym.size) log.symptoms = [...sym]
  if (typeof r.minutes === 'number' && Number.isFinite(r.minutes) && r.minutes >= 1) log.minutes = Math.min(MAX_MINUTES, Math.round(r.minutes))
  if (r.urgency === 0 || r.urgency === 1 || r.urgency === 2) log.urgency = r.urgency
  if (typeof r.note === 'string' && r.note.trim()) log.note = r.note.slice(0, 1000)
  return log
}

/** Adds logs from a backup file. Logs already on the phone are kept, and duplicates are skipped. */
export async function importBackup(file: File): Promise<number> {
  let data: { app?: string; version?: number; logs?: unknown[]; symptoms?: { custom?: unknown[] } }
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
  // Bring over her own symptoms, so the logs that use them keep their names.
  const mine = readSymptomPrefs()
  const extra = (Array.isArray(data.symptoms?.custom) ? data.symptoms.custom : [])
    .filter((c): c is { key: string; label: string } => !!c && typeof (c as { key?: unknown }).key === 'string' && /^c-[a-z0-9]+$/.test((c as { key: string }).key) && typeof (c as { label?: unknown }).label === 'string')
    .filter((c) => !mine.custom.some((m) => m.key === c.key))
    .map((c) => ({ key: c.key, label: c.label.slice(0, 40) }))
  if (extra.length) writeSymptomPrefs({ ...mine, custom: [...mine.custom, ...extra] })
  return fresh.length
}
