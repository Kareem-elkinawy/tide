import { useLayoutEffect, useRef, useState } from 'react'
import { daysAgoStart, dayKey } from './dates'
import { TopBar, type ProfilePrefs } from './Avatar'
import { type Log } from './types'
import { Pebble, typeRange } from './Pebbles'
import { Seg } from './Seg'
import { CountUp } from './CountUp'
import { SOFT, play } from './motion'
import { ChevronRightIcon } from './Icons'
import { symptomLabel, useSymptomPrefs } from './symptoms'
import { useContextPrefs, type DayContext } from './context'
import { observations } from './patterns'

const RANGES = { week: { days: 7, label: 'Week' }, month: { days: 30, label: 'Month' }, quarter: { days: 90, label: '90 days' }, all: { days: 0, label: 'All time' } } as const
type Range = keyof typeof RANGES

/** Whole-number steps for the chart's scale: 0, 1, 2 for small counts, then 0, 5, 10 and so on. */
function scale(max: number) {
  if (max <= 4) return { top: Math.max(1, max), step: 1 }
  const raw = max / 2
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((v) => v >= raw)!
  return { top: Math.ceil(max / step) * step, step }
}

const WORDS = ['none', 'one', 'two', 'three', 'four', 'five']
/** "about one a day", "about 1.5 a day", "fewer than one a day". */
function perDay(n: number, days: number) {
  const r = n / days
  if (r < 0.75) return 'fewer than one a day'
  const k = Math.round(r)
  return Math.abs(r - k) <= 0.2 && k < WORDS.length ? `about ${WORDS[k]} a day` : `about ${r.toFixed(1)} a day`
}

const short = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

interface Props {
  logs: Log[]
  days: Map<string, DayContext>
  profile: ProfilePrefs
  onProfile: () => void
  onReport: () => void
  active: boolean
}

export function Insights({ logs, days, profile, onProfile, onReport, active }: Props) {
  const [range, setRange] = useState<Range>('month')
  const sp = useSymptomPrefs()
  const cp = useContextPrefs()
  const box = useRef<HTMLDivElement>(null)

  const firstLog = logs.length ? Math.min(...logs.map((l) => l.at)) : Date.now()
  const sinceFirst = Math.floor((daysAgoStart(0) - new Date(firstLog).setHours(0, 0, 0, 0)) / 864e5) + 1
  const span = range === 'all' ? Math.max(1, sinceFirst) : RANGES[range].days
  const start = daysAgoStart(span - 1)
  const inRange = logs.filter((l) => l.at >= start)
  const dayCount = new Map<string, number>()
  inRange.forEach((l) => dayCount.set(dayKey(l.at), (dayCount.get(dayKey(l.at)) ?? 0) + 1))

  // Per day for up to a month, per week beyond that.
  const weekly = span > 31
  const bins: { from: number; count: number }[] = []
  if (weekly) {
    for (let i = span - 1; i >= 0; i -= 7) {
      let c = 0
      for (let j = i; j > i - 7 && j >= 0; j--) c += dayCount.get(dayKey(daysAgoStart(j))) ?? 0
      bins.push({ from: daysAgoStart(i), count: c })
    }
  } else {
    for (let i = span - 1; i >= 0; i--) bins.push({ from: daysAgoStart(i), count: dayCount.get(dayKey(daysAgoStart(i))) ?? 0 })
  }
  const sc = scale(Math.max(1, ...bins.map((b) => b.count)))
  const ticks = Array.from({ length: sc.top / sc.step + 1 }, (_, i) => i * sc.step)

  const counts = new Array(8).fill(0)
  inRange.forEach((l) => counts[l.type]++)
  const maxType = Math.max(1, ...counts)
  const common = counts.indexOf(Math.max(...counts))

  const sym = new Map<string, number>()
  inRange.forEach((l) => l.symptoms?.forEach((s) => sym.set(s, (sym.get(s) ?? 0) + 1)))
  const symList = [...sym.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)

  const notes = observations(inRange, days, sp, cp)

  // The bars grow when she arrives or changes the range.
  useLayoutEffect(() => {
    if (!active) return
    box.current?.querySelectorAll<HTMLElement>('.vbars i').forEach((el, i) => play(el, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], 520, SOFT, { delay: Math.min(i * 12, 300), fill: 'backwards' }))
    box.current?.querySelectorAll<HTMLElement>('.tcols .b').forEach((el, i) => play(el, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], 560, SOFT, { delay: 120 + i * 40, fill: 'backwards' }))
  }, [active, range])

  return (
    <div className="screen" ref={box}>
      <TopBar profile={profile} onProfile={onProfile}>
        <h1 className="title">Patterns</h1>
        <p className="lede">Observations, not a score.</p>
      </TopBar>

      <Seg
        className="wide four"
        label="Time range"
        value={range}
        onChange={setRange}
        options={(Object.keys(RANGES) as Range[]).map((r): [Range, string] => [r, RANGES[r].label])}
      />

      {logs.length === 0 ? (
        <div className="card">
          <h2>Nothing to show yet</h2>
          <p className="hint">Your patterns will show up as you log. No guesses in the meantime.</p>
        </div>
      ) : (
        <>
          <div className="p-hero">
            <p className="p-big"><b><CountUp value={dayCount.size} /></b> <span>of {span} day{span === 1 ? '' : 's'} with a log</span></p>
            <p className="p-line">
              {inRange.length === 0
                ? 'Nothing logged in this time.'
                : `${inRange.length} log${inRange.length === 1 ? '' : 's'}, ${perDay(inRange.length, span)}. Most were type ${common}, ${typeRange(common).key === 'ok' ? 'in the usual range' : typeRange(common).label.toLowerCase()}.`}
            </p>
          </div>

          <section className="p-sec">
            <div className="p-head"><h2>Logs per {weekly ? 'week' : 'day'}</h2><span>{range === 'all' ? `since ${short(start)}` : weekly ? `last ${bins.length} weeks` : `last ${span} days`}</span></div>
            <div className="card p-chart">
              <div className="plot" role="img" aria-label={`Logs per ${weekly ? 'week' : 'day'}, oldest first: ${bins.map((b) => b.count).join(', ')}`}>
                {ticks.map((t) => (
                  <span key={t} className="gl" style={{ bottom: `${(t / sc.top) * 100}%` }} aria-hidden="true"><em>{t}</em></span>
                ))}
                <div className="vbars">
                  {bins.map((b, i) => (
                    <i key={i} className={b.count ? '' : 'z'} style={b.count ? { height: `${(b.count / sc.top) * 100}%` } : undefined} />
                  ))}
                </div>
              </div>
              <div className="axis" aria-hidden="true">
                <span>{short(bins[0].from)}</span>
                <span>{short(bins[Math.floor(bins.length / 2)].from)}</span>
                <span>{short(Date.now())}</span>
              </div>
            </div>
          </section>

          {inRange.length > 0 && (
            <section className="p-sec">
              <div className="p-head"><h2>Types</h2><span>most common: {common}</span></div>
              <div className="card">
                <div className="tcols" role="img" aria-label={counts.slice(1).map((c, i) => `type ${i + 1}: ${c}`).join(', ')}>
                  {counts.slice(1).map((c, i) => (
                    <div key={i} className="tcol">
                      <span className="n">{c}</span>
                      <span className={'b' + (i >= 2 && i <= 4 ? ' u' : '') + (c ? '' : ' z')} style={c ? { height: `${(c / maxType) * 100}%` } : undefined} />
                    </div>
                  ))}
                </div>
                <div className="tico" aria-hidden="true">{[1, 2, 3, 4, 5, 6, 7].map((n) => <span key={n}><Pebble n={n} size={34} /></span>)}</div>
                <div className="tband" aria-hidden="true"><span>hard</span><span className="u">usual range</span><span>loose</span></div>
              </div>
            </section>
          )}

          {symList.length > 0 && (
            <section className="p-sec">
              <div className="p-head"><h2>Symptoms</h2><span>times logged</span></div>
              <ul className="card p-list">
                {symList.map(([k, c]) => (
                  <li key={k}><span>{symptomLabel(k, sp)}</span><b>{c}</b></li>
                ))}
              </ul>
            </section>
          )}

          {/* Only once her own logs show something worth a look. */}
          {notes.length > 0 && (
            <section className="p-sec">
              <div className="p-head"><h2>Worth noticing</h2><span>from your own logs</span></div>
              {notes.map((t) => (
                <p key={t} className="card p-obs">{t}</p>
              ))}
              <p className="foot">Patterns in your own logs, not a diagnosis.</p>
            </section>
          )}

          <button className="link-card2 p-doc" onClick={onReport}>
            <span className="ctx-ic" aria-hidden="true"><DocIcon /></span>
            <span className="ctx-t"><b>Take it to your doctor</b><small>A PDF summary, or every log as a spreadsheet</small></span>
            <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
          </button>
        </>
      )}
    </div>
  )
}

const DocIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M7 3h7l4 4v14H7z" />
    <path d="M14 3v4h4M10 12h5M10 16h5" />
  </svg>
)
