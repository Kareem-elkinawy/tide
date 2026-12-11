import { db } from './db'
import { dayKey } from './dates'
import { COLORS, MAX_MINUTES, type ColorKey, type Log, type Volume } from './types'
import { readSymptomPrefs, writeSymptomPrefs } from './symptoms'
import { timer } from './timer'
import { readContextPrefs, writeContextPrefs, saveDay, type DayContext } from './context'

/** When she last saved a backup (ms), or 0 if never. Kept so the profile can remind her. */
export const LAST_BACKUP_KEY = 'tide.lastBackup'
export const lastBackup = () => Number(localStorage.getItem(LAST_BACKUP_KEY) || 0)
const markBackedUp = () => {
  localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()))
  window.dispatchEvent(new StorageEvent('storage', { key: LAST_BACKUP_KEY }))
}

/** Saves everything as a file. Returns false if she cancelled the share sheet. */
export async function exportBackup(): Promise<boolean> {
  const logs = await db.logs.toArray()
  const days = await db.days.toArray()
  const body = JSON.stringify({ app: 'tide', version: 5, exportedAt: new Date().toISOString(), logs, days, symptoms: readSymptomPrefs(), context: readContextPrefs() }, null, 2)
  const name = `tide-backup-${dayKey(Date.now())}.json`
  const file = new File([body], name, { type: 'application/json' })

  // On iPhone the share sheet lets her save to Files or send to herself.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      markBackedUp()
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  markBackedUp()
  return true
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
  let data: { app?: string; version?: number; logs?: unknown[]; days?: unknown[]; symptoms?: { custom?: unknown[] }; context?: { custom?: unknown[]; cycle?: unknown } }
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
  // Her own foods, and daily context for days not already filled in on this phone.
  const ctx = readContextPrefs()
  const foods = (Array.isArray(data.context?.custom) ? data.context.custom : [])
    .filter((c): c is { key: string; label: string } => !!c && typeof (c as { key?: unknown }).key === 'string' && /^c-[a-z0-9]+$/.test((c as { key: string }).key) && typeof (c as { label?: unknown }).label === 'string')
    .filter((c) => !ctx.custom.some((m) => m.key === c.key))
    .map((c) => ({ key: c.key, label: c.label.slice(0, 40) }))
  if (foods.length || (data.context?.cycle === true && !ctx.cycle)) writeContextPrefs({ ...ctx, custom: [...ctx.custom, ...foods], cycle: ctx.cycle || data.context?.cycle === true })
  const have = new Set((await db.days.toArray()).map((d) => d.day))
  for (const raw of Array.isArray(data.days) ? data.days : []) {
    const c = cleanDay(raw)
    if (c && !have.has(c.day)) await saveDay(c)
  }
  return fresh.length
}

const lvl = <T extends number>(v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? (v as T) : undefined)

function cleanDay(raw: unknown): DayContext | null {
  const r = raw as Record<string, unknown>
  if (!r || typeof r.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.day)) return null
  return {
    day: r.day,
    sleep: lvl<0 | 1 | 2>(r.sleep, 2),
    stress: lvl<0 | 1 | 2>(r.stress, 2),
    water: lvl<0 | 1 | 2>(r.water, 2),
    period: lvl<0 | 1 | 2 | 3>(r.period, 3),
    foods: Array.isArray(r.foods) ? r.foods.filter((f): f is string => typeof f === 'string' && /^[a-z_]+$|^c-[a-z0-9]+$/.test(f)) : undefined,
    meds: typeof r.meds === 'boolean' ? r.meds : undefined,
    medsNote: typeof r.medsNote === 'string' ? r.medsNote.slice(0, 300) : undefined,
  }
}

/** Every log as a spreadsheet, one row per log, with that day's context. */
export async function exportCsv(from: number, to: number) {
  const { symptomLabel } = await import('./symptoms')
  const { contextTags } = await import('./context')
  const { TYPES, COLORS: C, VOLUMES } = await import('./types')
  const logs = (await db.logs.toArray()).filter((l) => l.at >= from && l.at <= to).sort((a, b) => a.at - b.at)
  const days = new Map((await db.days.toArray()).map((d) => [d.day, d]))
  const q = (v: unknown) => {
    const s = v === undefined || v === null ? '' : String(v)
    // Quote every field, and stop spreadsheet apps from treating text as a formula.
    return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'
  }
  const head = ['Date', 'Time', 'Type', 'Description', 'Colour', 'Size', 'Pain (0-5)', 'Minutes', 'Symptoms', 'Note', 'Day context']
  const rows = logs.map((l) => {
    const d = new Date(l.at)
    return [
      dayKey(d),
      `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      l.type,
      TYPES[l.type - 1]?.name,
      l.color ? C[l.color].label : '',
      l.volume ? VOLUMES.find((v) => v.key === l.volume)?.label : '',
      l.pain ?? '',
      l.minutes ?? '',
      (l.symptoms ?? []).map((k) => symptomLabel(k)).join('; '),
      l.note ?? '',
      contextTags(days.get(dayKey(d))).join('; '),
    ].map(q).join(',')
  })
  const body = '\ufeff' + [head.map(q).join(','), ...rows].join('\r\n')
  await shareFile(new File([body], `tide-logs-${dayKey(from)}-to-${dayKey(to)}.csv`, { type: 'text/csv' }))
}

export async function shareFile(file: File) {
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
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** Removes every log, all daily context and her own lists. Settings like the lock and theme stay. */
export async function deleteAllData() {
  await db.logs.clear()
  await db.days.clear()
  writeSymptomPrefs({ custom: [], hidden: [] })
  writeContextPrefs({ custom: [], hidden: [], rowsOff: [], cycle: readContextPrefs().cycle })
  timer.reset()
}
