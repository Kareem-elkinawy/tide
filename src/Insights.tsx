import { useLayoutEffect, useRef, useState } from 'react'
import { daysAgoStart, dayKey } from './dates'
import { TopBar, type ProfilePrefs } from './Avatar'
import { typeName, type Log } from './types'
import { Seg } from './Seg'
import { CountUp } from './CountUp'
import { SOFT, play } from './motion'
import { ChevronRightIcon } from './Icons'
import { symptomLabel, useSymptomPrefs } from './symptoms'
import { useContextPrefs, type DayContext } from './context'
import { observations } from './patterns'

const RANGES = { week: { days: 7, label: 'Week' }, month: { days: 30, label: 'Month' }, quarter: { days: 90, label: '90 days' }, all: { days: 0, label: 'All time' } } as const
type Range = keyof typeof RANGES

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
  const maxBin = Math.max(1, ...bins.map((b) => b.count))

  const counts = new Array(8).fill(0)
  inRange.forEach((l) => counts[l.type]++)
  const maxType = Math.max(1, ...counts)
  const common = counts.indexOf(Math.max(...counts))

  const sym = new Map<string, number>()
  inRange.forEach((l) => l.symptoms?.forEach((s) => sym.set(s, (sym.get(s) ?? 0) + 1)))
  const symList = [...sym.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  const maxSym = Math.max(1, ...symList.map((s) => s[1]))

  const notes = observations(inRange, days, sp, cp)

  // The bars grow when she arrives or changes the range.
  useLayoutEffect(() => {
    if (!active) return
    box.current?.querySelectorAll<HTMLElement>('.vbars i').forEach((el, i) => play(el, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], 520, SOFT, { delay: Math.min(i * 12, 300), fill: 'backwards' }))
    box.current?.querySelectorAll<HTMLElement>('.hbar i').forEach((el, i) => play(el, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 560, SOFT, { delay: 120 + i * 40, fill: 'backwards' }))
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
          <div className="tiles">
            <div><b><CountUp value={inRange.length} /></b><span>log{inRange.length === 1 ? '' : 's'}</span></div>
            <div><b><CountUp value={dayCount.size} /><small> / {span}</small></b><span>days with logs</span></div>
          </div>

          <section className="card">
            <h2>Logs per {weekly ? 'week' : 'day'}</h2>
            <div className="vbars" role="img" aria-label={`Logs per ${weekly ? 'week' : 'day'}, oldest first: ${bins.map((b) => b.count).join(', ')}`}>
              {bins.map((b, i) => (
                <i key={i} className={b.count ? '' : 'z'} style={b.count ? { height: `${(b.count / maxBin) * 100}%` } : undefined} />
              ))}
            </div>
            <div className="axis" aria-hidden="true">
              <span>{short(bins[0].from)}</span>
              <span>{short(bins[Math.floor(bins.length / 2)].from)}</span>
              <span>{short(Date.now())}</span>
            </div>
            <p className="foot">A day without a log is unknown, not a confirmed zero.</p>
          </section>

          {inRange.length > 0 && (
            <section className="card">
              <h2>Worth noticing</h2>
              {notes.length ? (
                notes.map((t) => (
                  <p key={t} className="obs"><InfoDot />{t}</p>
                ))
              ) : (
                <p className="hint">Nothing stands out yet. Patterns show up after a couple of weeks of logs, and more with a little context each day.</p>
              )}
              <p className="foot">Patterns in your own logs, not a diagnosis.</p>
            </section>
          )}

          {inRange.length > 0 && (
            <section className="card">
              <h2>Types</h2>
              <ul className="hbars">
                {counts.slice(1).map((c, i) => (
                  <li key={i} className="hbar">
                    <span>Type {i + 1}</span>
                    <span className="track"><i style={{ width: `${(c / maxType) * 100}%` }} /></span>
                    <b>{c}</b>
                  </li>
                ))}
              </ul>
              <p className="foot">Most common: type {common}, {typeName(common).toLowerCase()}. A description of your logs, not a health rating.</p>
            </section>
          )}

          {symList.length > 0 && (
            <section className="card">
              <h2>Symptoms</h2>
              <ul className="hbars wide">
                {symList.map(([k, c]) => (
                  <li key={k} className="hbar">
                    <span>{symptomLabel(k, sp)}</span>
                    <span className="track"><i style={{ width: `${(c / maxSym) * 100}%` }} /></span>
                    <b>{c}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <button className="link-card2" onClick={onReport}>
            <span className="ctx-ic" aria-hidden="true"><DocIcon /></span>
            <span className="ctx-t"><b>Take it to your doctor</b><small>A one-page report, or all logs as a spreadsheet</small></span>
            <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
          </button>
        </>
      )}
    </div>
  )
}

const InfoDot = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v5M12 16v.01" />
  </svg>
)
const DocIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M7 3h7l4 4v14H7z" />
    <path d="M14 3v4h4M10 12h5M10 16h5" />
  </svg>
)
