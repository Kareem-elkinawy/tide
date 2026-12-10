import { dayKey, fromInput } from './dates'
import { COLORS, LEGACY_SYMPTOMS, SYMPTOMS, TYPES, VOLUMES, type Log } from './types'
import { symptomLabel, type SymptomPrefs } from './symptoms'
import { foodLabel, type ContextPrefs, type DayContext } from './context'

const CARE = new Set([...SYMPTOMS, ...LEGACY_SYMPTOMS].filter((s) => s.care).map((s) => s.key))
const dm = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const dmy = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
const dayLong = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
const hm = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
const dates = (ts: number[]) => ts.slice(-4).map(dm).join(', ') + (ts.length > 4 ? ' and earlier' : '')

export interface ReportInput {
  logs: Log[] // already limited to the range
  days: Map<string, DayContext>
  start: number
  end: number
  name: string
  includeName: boolean
  listAll: boolean
  sp: SymptomPrefs
  cp: ContextPrefs
}

/** Everything the report says, worked out once for the preview and the printout. */
export function reportData({ logs, days, start, end, sp, cp }: ReportInput) {
  const sorted = [...logs].sort((a, b) => a.at - b.at)
  const span = Math.max(1, Math.round((new Date(end).setHours(0, 0, 0, 0) - new Date(start).setHours(0, 0, 0, 0)) / 864e5) + 1)
  const perDay = new Map<string, number>()
  sorted.forEach((l) => perDay.set(dayKey(l.at), (perDay.get(dayKey(l.at)) ?? 0) + 1))
  const types = new Array(8).fill(0)
  sorted.forEach((l) => types[l.type]++)
  const maxType = Math.max(1, ...types)
  const common = sorted.length ? types.indexOf(Math.max(...types)) : 0

  const sym = new Map<string, number[]>()
  sorted.forEach((l) => l.symptoms?.forEach((s) => sym.set(s, [...(sym.get(s) ?? []), l.at])))
  const symRows = [...sym.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, ts]) => ({ key: k, label: symptomLabel(k, sp), count: ts.length, last: ts[ts.length - 1], care: CARE.has(k) }))

  // "Worth discussing": blood, a red or black colour, and pain of 4 or 5, each with dates.
  const flags: { label: string; detail: string }[] = []
  for (const r of symRows) if (r.care) flags.push({ label: r.label, detail: `${r.count === 1 ? 'once' : `${r.count} times`}: ${dates(sym.get(r.key)!)}` })
  for (const c of ['red', 'black'] as const) {
    const ts = sorted.filter((l) => l.color === c).map((l) => l.at)
    if (ts.length) flags.push({ label: `${COLORS[c].label} colour`, detail: `${ts.length === 1 ? 'once' : `${ts.length} times`}: ${dates(ts)}` })
  }
  const hurt = sorted.filter((l) => (l.pain ?? 0) >= 4).map((l) => l.at)
  if (hurt.length) flags.push({ label: 'Pain 4 or 5 out of 5', detail: `${hurt.length === 1 ? 'once' : `${hurt.length} times`}: ${dates(hurt)}` })

  // Weeks from the Monday on or before the start, newest at the bottom. At most 26 weeks are shown.
  const first = new Date(start)
  first.setHours(12, 0, 0, 0)
  first.setDate(first.getDate() - ((first.getDay() + 6) % 7))
  const weeks: { label: string; cells: { day: number; count: number; out: boolean; period: boolean }[] }[] = []
  for (let w = new Date(first); w.getTime() <= end; w.setDate(w.getDate() + 7)) {
    const cells = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(w)
      d.setDate(d.getDate() + i)
      const k = dayKey(d)
      const t = d.getTime()
      return { day: d.getDate(), count: perDay.get(k) ?? 0, out: t < new Date(start).setHours(0, 0, 0, 0) || t > end, period: cp.cycle && (days.get(k)?.period ?? 0) > 0 }
    })
    weeks.push({ label: dm(w.getTime()), cells })
  }
  const shownWeeks = weeks.slice(-26)

  const pained = sorted.filter((l) => l.pain)
  const timed = sorted.filter((l) => l.minutes)
  const most = <T extends string>(vals: (T | undefined)[]) => {
    const m = new Map<T, number>()
    vals.forEach((v) => v && m.set(v, (m.get(v) ?? 0) + 1))
    return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  }
  const colour = most(sorted.map((l) => l.color))
  const size = most(sorted.map((l) => l.volume))

  const ctx = [...days.values()].filter((c) => {
    const t = fromInput(`${c.day}T12:00`)
    return t >= start && t <= end
  })
  const foodCount = new Map<string, number>()
  ctx.forEach((c) => c.foods?.forEach((f) => foodCount.set(f, (foodCount.get(f) ?? 0) + 1)))
  const foods = [...foodCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)

  return {
    sorted,
    span,
    daysWithLogs: perDay.size,
    types,
    maxType,
    common,
    symRows,
    flags,
    weeks: shownWeeks,
    weeksCut: weeks.length - shownWeeks.length,
    pain: pained.length ? `Logged ${plural(pained.length, 'time')}. Highest ${Math.max(...pained.map((l) => l.pain!))} out of 5.` : 'None logged.',
    time: timed.length ? `About ${Math.round(timed.reduce((n, l) => n + l.minutes!, 0) / timed.length)} minutes on average, longest ${Math.max(...timed.map((l) => l.minutes!))}.` : 'Not logged.',
    colour: colour ? `Mostly ${COLORS[colour].label.toLowerCase()}.` : 'Not logged.',
    size: size ? `Mostly ${VOLUMES.find((v) => v.key === size)!.label.toLowerCase()}.` : 'Not logged.',
    ctxDays: ctx.length,
    poorSleep: ctx.filter((c) => c.sleep === 0).length,
    highStress: ctx.filter((c) => c.stress === 2).length,
    periodDays: ctx.filter((c) => (c.period ?? 0) > 0).length,
    foods: foods.map(([f, n]) => `${foodLabel(f, cp).toLowerCase()} (${plural(n, 'day')})`),
    notes: sorted.filter((l) => l.note).reverse(),
  }
}

function details(l: Log, sp: SymptomPrefs) {
  return [
    ...(l.symptoms ?? []).map((k) => ({ t: symptomLabel(k, sp), care: CARE.has(k) })),
    ...(l.color ? [{ t: COLORS[l.color].label, care: l.color === 'red' || l.color === 'black' }] : []),
    ...(l.volume ? [{ t: `${VOLUMES.find((v) => v.key === l.volume)!.label} size`, care: false }] : []),
    ...(l.pain ? [{ t: `pain ${l.pain}/5`, care: l.pain >= 4 }] : []),
    ...(l.minutes ? [{ t: `${l.minutes} min`, care: false }] : []),
    ...(l.note ? [{ t: 'note', care: false }] : []),
  ]
}

function Head({ title, sub, side }: { title: string; sub: string; side: string }) {
  return (
    <header className="rd-head">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      <p className="rd-side">{side}</p>
    </header>
  )
}

/** The A4 report. Page 1 is the summary; the next pages hold notes and every log. */
export function ReportDoc(props: ReportInput & { onlyFirst?: boolean }) {
  const { start, end, name, includeName, listAll, sp, cp, onlyFirst } = props
  const d = reportData(props)
  const who = (includeName && name ? `${name}  |  ` : '') + `${dmy(start)} to ${dmy(end)} (${plural(d.span, 'day')})`
  const made = `Made with Tide on ${dmy(Date.now())}. Kept by the patient on her phone.`

  return (
    <div className="rdoc">
      <section className="rd-page">
        <Head title="Bowel diary" sub={who} side={made} />

        <div className="rd-sum">
          <div><b>{d.sorted.length}</b><span>bowel movements logged</span></div>
          <div><b>{(d.sorted.length / d.span).toFixed(1)}</b><span>per day on average</span></div>
          <div><b>{d.daysWithLogs}<small> / {d.span}</small></b><span>days with at least one log</span></div>
          <div><b>{d.common ? `Type ${d.common}` : 'None'}</b><span>{d.common ? `most common (${d.types[d.common]} of ${d.sorted.length})` : 'most common type'}</span></div>
        </div>

        {d.flags.length > 0 && (
          <div className="rd-flag">
            <h2>Worth discussing</h2>
            <ul>
              {d.flags.map((f) => (
                <li key={f.label}><b>{f.label}</b> {f.detail}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="rd-cols">
          <div>
            <h2 className="rd-s">Stool types <small>Bristol scale</small></h2>
            {d.types.slice(1).map((c, i) => (
              <div key={i} className={'rd-bar' + (i >= 2 && i <= 4 ? ' mid' : '')}>
                <span>Type {i + 1}</span>
                <span className="tr"><i style={{ width: `${(c / d.maxType) * 100}%` }} /></span>
                <em>{c}</em>
              </div>
            ))}
            <p className="rd-key">1 to 2: hard. 3 to 5: in the usual range. 6 to 7: loose.</p>
          </div>
          <div>
            <h2 className="rd-s">Symptoms <small>times logged, last seen</small></h2>
            {d.symRows.length ? (
              <table>
                <thead><tr><th>Symptom</th><th className="n">Times</th><th>Last</th></tr></thead>
                <tbody>
                  {d.symRows.slice(0, 8).map((r) => (
                    <tr key={r.key} className={r.care ? 'flag' : ''}><td>{r.label}</td><td className="n">{r.count}</td><td>{dm(r.last)}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="rd-none">None logged.</p>
            )}
          </div>
        </div>

        <h2 className="rd-s">Logs per day <small>{d.weeksCut ? `last ${d.weeks.length} weeks shown` : 'week by week'}, newest at the bottom</small></h2>
        <div className="rd-cal">
          <span />
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <span key={i} className="h">{x}</span>)}
          {d.weeks.map((w) => (
            <Week key={w.label} label={w.label} cells={w.cells} />
          ))}
        </div>
        <div className="rd-legend">
          <span><i className="c0" />none logged</span><span><i className="c1" />1</span><span><i className="c2" />2</span><span><i className="c3" />3 or more</span>
          {cp.cycle && <span><i className="cp" />period</span>}
        </div>

        <div className="rd-cols">
          <div>
            <h2 className="rd-s">Other details</h2>
            <table className="rd-kv">
              <tbody>
                <tr><td>Pain</td><td>{d.pain}</td></tr>
                <tr><td>Time taken</td><td>{d.time}</td></tr>
                <tr><td>Colour</td><td>{d.colour}</td></tr>
                <tr><td>Size</td><td>{d.size}</td></tr>
              </tbody>
            </table>
          </div>
          <div>
            <h2 className="rd-s">Daily context <small>{plural(d.ctxDays, 'day')} filled in</small></h2>
            <div className="rd-ctx">
              <div><b>{d.poorSleep}</b><span>nights of poor sleep</span></div>
              <div><b>{d.highStress}</b><span>high-stress days</span></div>
              {cp.cycle && <div><b>{d.periodDays}</b><span>period days</span></div>}
            </div>
            {d.foods.length > 0 && <p className="rd-key">Most logged foods: {d.foods.join(', ')}.</p>}
          </div>
        </div>

        <footer className="rd-foot">A record kept by the patient, not a diagnosis. Types follow the Bristol stool scale.</footer>
      </section>

      {!onlyFirst && (listAll || d.notes.length > 0) && (
        <section className="rd-page rd-more">
          <Head title={listAll ? 'Notes and every log' : 'Notes'} sub={who} side="Newest first" />
          {d.notes.length > 0 && (
            <>
              <h2 className="rd-s">Notes</h2>
              <table className="rd-notes">
                <tbody>
                  {d.notes.map((l) => (
                    <tr key={l.id}><td>{dm(l.at)}</td><td>{l.note}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {listAll && (
            <>
              <h2 className="rd-s">All logs <small>{plural(d.sorted.length, 'log')} in this period</small></h2>
              <table className="rd-log">
                <thead><tr><th>Date</th><th>Time</th><th>Type</th><th>Details</th></tr></thead>
                <tbody>
                  {[...d.sorted].reverse().map((l) => (
                    <tr key={l.id}>
                      <td>{dayLong(l.at)}</td>
                      <td>{hm(l.at)}</td>
                      <td>{l.type}</td>
                      <td>
                        {details(l, sp).map((x, i) => (
                          <span key={i} className={x.care ? 'flag' : ''}>{i ? ', ' : ''}{x.t}</span>
                        ))}
                        {!details(l, sp).length && <span className="rd-none">{TYPES[l.type - 1].name}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          <footer className="rd-foot">A record kept by the patient, not a diagnosis.</footer>
        </section>
      )}
    </div>
  )
}

function Week({ label, cells }: { label: string; cells: { day: number; count: number; out: boolean; period: boolean }[] }) {
  return (
    <>
      <span className="wk">{label}</span>
      {cells.map((c, i) => (
        <span key={i} className={`d c${Math.min(3, c.count)}${c.out ? ' out' : ''}${c.period ? ' p' : ''}`}>{c.out ? '' : c.day}</span>
      ))}
    </>
  )
}
