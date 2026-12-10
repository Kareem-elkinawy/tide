import { useState } from 'react'
import { Sheet } from './Sheet'
import { Seg } from './Seg'
import { WarnIcon } from './Icons'
import { daysAgoStart, dayKey, fromInput, toInput } from './dates'
import { COLORS, LEGACY_SYMPTOMS, SYMPTOMS, type Log } from './types'
import { symptomLabel, useSymptomPrefs } from './symptoms'
import { useContextPrefs, type DayContext } from './context'
import { exportCsv } from './backup'

type R = '30' | '90' | 'custom'
const CARE = new Set([...SYMPTOMS, ...LEGACY_SYMPTOMS].filter((s) => s.care).map((s) => s.key))
const dm = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const dmy = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const list = (parts: string[]) => (parts.length ? parts.join(', ') : 'None logged')
const days_ = (k: number) => `${k} day${k === 1 ? '' : 's'}`

/** A one-page summary for a doctor, made on the phone. She can print it, save it as a PDF, or export a spreadsheet. */
export function ReportSheet({ logs, days, name, onClose }: { logs: Log[]; days: Map<string, DayContext>; name: string; onClose: () => void }) {
  const sp = useSymptomPrefs()
  const cp = useContextPrefs()
  const [range, setRange] = useState<R>('30')
  const [from, setFrom] = useState(() => dayKey(daysAgoStart(29)))
  const [to, setTo] = useState(() => dayKey(Date.now()))
  const [msg, setMsg] = useState('')

  const start = range === 'custom' ? fromInput(`${from}T00:00`) : daysAgoStart(Number(range) - 1)
  const end = range === 'custom' ? fromInput(`${to}T23:59`) + 59999 : Date.now()
  const bad = range === 'custom' && !(start <= end)
  const inRange = bad ? [] : logs.filter((l) => l.at >= start && l.at <= end).sort((a, b) => a.at - b.at)
  const spanDays = Math.max(1, Math.round((new Date(end).setHours(0, 0, 0, 0) - new Date(start).setHours(0, 0, 0, 0)) / 864e5) + 1)

  const types = new Array(8).fill(0)
  inRange.forEach((l) => types[l.type]++)
  const common = inRange.length ? types.indexOf(Math.max(...types)) : 0

  const sym = new Map<string, number[]>()
  inRange.forEach((l) => l.symptoms?.forEach((s) => sym.set(s, [...(sym.get(s) ?? []), l.at])))
  const symParts = [...sym.entries()].sort((a, b) => b[1].length - a[1].length)
  const flagged = inRange.filter((l) => l.color === 'red' || l.color === 'black')
  const pained = inRange.filter((l) => l.pain)
  const timed = inRange.filter((l) => l.minutes)
  const noted = inRange.filter((l) => l.note).slice(-10).reverse()
  const ctx = [...days.values()].filter((c) => {
    const t = fromInput(`${c.day}T12:00`)
    return t >= start && t <= end
  })
  const ctxBits = [
    ctx.filter((c) => c.sleep === 0).length && `poor sleep on ${days_(ctx.filter((c) => c.sleep === 0).length)}`,
    ctx.filter((c) => c.stress === 2).length && `high stress on ${days_(ctx.filter((c) => c.stress === 2).length)}`,
    cp.cycle && ctx.filter((c) => (c.period ?? 0) > 0).length && `period on ${days_(ctx.filter((c) => (c.period ?? 0) > 0).length)}`,
  ].filter(Boolean) as string[]

  const print = () => {
    setMsg('')
    try {
      window.print()
    } catch {
      setMsg('Printing is not available here. Try Export CSV instead.')
    }
  }

  return (
    <Sheet label="Doctor report" onClose={onClose}>
      <div className="sheet-body">
        <h2>Doctor report</h2>
        <Seg className="wide" label="Report range" value={range} onChange={setRange} options={[['30', '30 days'], ['90', '90 days'], ['custom', 'Custom']]} />
        {range === 'custom' && (
          <div className="pills">
            <label className="pill-in"><span className="sr">From</span><input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
            <span className="muted" aria-hidden="true">to</span>
            <label className="pill-in"><span className="sr">To</span><input type="date" value={to} max={toInput(Date.now()).slice(0, 10)} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
          </div>
        )}
        {bad && <div className="err" role="alert"><WarnIcon />The start date is after the end date.</div>}

        <article className="report-page" aria-label="Report preview">
          <h3>Bowel diary, {dm(start)} to {dmy(end)}</h3>
          <p className="rp-meta">Made with Tide on this phone{name ? ` for ${name}` : ''}. Types follow the Bristol stool scale.</p>
          <div className="rp-grid">
            <div><b>{inRange.length}</b>logs</div>
            <div><b>{(inRange.length / spanDays).toFixed(1)}</b>per day</div>
            <div><b>{common || 'None'}</b>most common type</div>
          </div>
          <h4>Types</h4>
          <p>{inRange.length ? types.slice(1).map((c, i) => `type ${i + 1}: ${c}`).join(', ') : 'None logged'}</p>
          <h4>Symptoms</h4>
          <p>
            {symParts.length
              ? symParts.map(([k, ts], i) => (
                  <span key={k} className={CARE.has(k) ? 'flag' : ''}>
                    {i ? ', ' : ''}
                    {symptomLabel(k, sp)} {ts.length}
                    {CARE.has(k) ? ` (${ts.slice(-4).map(dm).join(', ')})` : ''}
                  </span>
                ))
              : 'None logged'}
          </p>
          {flagged.length > 0 && (
            <>
              <h4>Colour worth noting</h4>
              <p className="flag">{flagged.map((l) => `${COLORS[l.color!].label} on ${dm(l.at)}`).join(', ')}</p>
            </>
          )}
          <h4>Pain</h4>
          <p>{pained.length ? `Logged ${pained.length} times. Highest ${Math.max(...pained.map((l) => l.pain!))} out of 5.` : 'None logged'}</p>
          {timed.length > 0 && (
            <>
              <h4>Time taken</h4>
              <p>About {Math.round(timed.reduce((n, l) => n + l.minutes!, 0) / timed.length)} minutes on average, longest {Math.max(...timed.map((l) => l.minutes!))}.</p>
            </>
          )}
          {ctxBits.length > 0 && (
            <>
              <h4>Context</h4>
              <p>{list(ctxBits).replace(/^./, (c) => c.toUpperCase())}.</p>
            </>
          )}
          {noted.length > 0 && (
            <>
              <h4>Notes</h4>
              <table>
                <tbody>
                  {noted.map((l) => (
                    <tr key={l.id}><td>{dm(l.at)}</td><td>{l.note}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </article>
        <p className="helper">Made on this phone. Nothing is uploaded.</p>
        {msg && <p className="err" role="alert">{msg}</p>}
      </div>
      <div className="savebar two">
        <button className="ghost" onClick={() => void exportCsv(start, end)} disabled={bad}>Export CSV</button>
        <button className="save" onClick={print} disabled={bad}>Print or PDF</button>
      </div>
    </Sheet>
  )
}
