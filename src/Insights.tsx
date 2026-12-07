import { useState } from 'react'
import { daysAgoStart, dayKey } from './dates'
import { Pebble } from './Pebbles'
import { TopBar, type ProfilePrefs } from './Avatar'
import { typeName, type Log } from './types'

const RANGES = { week: { days: 7, label: 'Week' }, month: { days: 30, label: 'Month' }, quarter: { days: 90, label: '3 months' } } as const
type Range = keyof typeof RANGES

export function Insights({ logs, profile, onProfile }: { logs: Log[]; profile: ProfilePrefs; onProfile: () => void }) {
  const [range, setRange] = useState<Range>('month')
  const [asList, setAsList] = useState(false)
  // Don't dilute the average with days from before she started logging.
  const firstLog = logs.length ? Math.min(...logs.map((l) => l.at)) : Date.now()
  const sinceFirst = Math.floor((daysAgoStart(0) - new Date(firstLog).setHours(0, 0, 0, 0)) / 864e5) + 1
  const days = Math.max(1, Math.min(RANGES[range].days, sinceFirst))
  const inRange = logs.filter((l) => l.at >= daysAgoStart(days - 1))

  const counts = new Array(8).fill(0)
  inRange.forEach((l) => counts[l.type]++)
  const max = Math.max(1, ...counts)
  const common = counts.indexOf(Math.max(...counts))
  const summary = `Type ${common}, ${typeName(common).toLowerCase()}, is the most common: ${counts[common]} of ${inRange.length} log${inRange.length === 1 ? '' : 's'}.`
  const spoken = `Logs by type. ${counts.slice(1).map((c, i) => `Type ${i + 1}: ${c}`).join('. ')}. ${summary}`

  const perDay = new Map<string, number>()
  logs.forEach((l) => perDay.set(dayKey(l.at), (perDay.get(dayKey(l.at)) ?? 0) + 1))
  const strip = Array.from({ length: 14 }, (_, i) => perDay.get(dayKey(daysAgoStart(13 - i))) ?? 0)

  return (
    <div className="screen">
      <TopBar profile={profile} onProfile={onProfile}>
        <h1 className="title">Insights</h1>
      </TopBar>

      <div className="seg wide" role="radiogroup" aria-label="Time range">
        {(Object.keys(RANGES) as Range[]).map((r) => (
          <button key={r} role="radio" aria-checked={range === r} className={range === r ? 'on' : ''} onClick={() => setRange(r)}>
            {RANGES[r].label}
          </button>
        ))}
      </div>

      {logs.length === 0 ? (
        <div className="card">
          <h2>Nothing to show yet</h2>
          <p className="hint">Log a few days and your patterns will show up here.</p>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="hint">Average per day</div>
            <div className="big">{(inRange.length / days).toFixed(1)}</div>
            <div className="hint">{inRange.length} log{inRange.length === 1 ? '' : 's'} in the last {days} days</div>
          </div>

          {inRange.length > 0 && (
            <div className="card">
              <h2>Which types</h2>
              {asList ? (
                <ul className="tlist">
                  {counts.slice(1).map((c, i) => (
                    <li key={i} className={i + 1 === common ? 'top' : ''}>
                      <span>{i + 1}</span>
                      <span>{typeName(i + 1)}</span>
                      <b>{c}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="bars" role="img" aria-label={spoken}>
                  {counts.slice(1).map((c, i) => (
                    <div key={i} className={i + 1 === common ? 'hi' : ''}>
                      <b>{c}</b>
                      <i style={{ height: `${Math.max(c ? 8 : 3, (c / max) * 78)}%` }} />
                      <span>{i + 1}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="common">
                <Pebble n={common} size={34} />
                <span>{summary}</span>
              </div>
              <button className="link" onClick={() => setAsList((v) => !v)} aria-pressed={asList}>
                {asList ? 'Show as chart' : 'Show as list'}
              </button>
            </div>
          )}

          <div className="card">
            <h2>Last 14 days</h2>
            <div className="strip" role="img" aria-label={`Logs per day over the last 14 days: ${strip.join(', ')}`}>
              {strip.map((c, i) => (
                <i key={i} className={c >= 2 ? 'a' : c === 1 ? 'b' : ''} />
              ))}
            </div>
            <p className="hint">Darker means more logs that day.</p>
          </div>
        </>
      )}

      <div className="card soon">
        <h2>Food patterns</h2>
        <p className="hint">Coming later. Once you log meals, you will see what tends to come before rough days.</p>
      </div>
    </div>
  )
}
