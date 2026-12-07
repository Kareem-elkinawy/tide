import { useMemo, useState } from 'react'
import { TopBar, type ProfilePrefs } from './Avatar'
import { dayKey, monthName } from './dates'
import { isMiddle, typeName, type Log } from './types'

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

interface Props {
  logs: Log[]
  openDay: string | null
  onDay: (key: string, date: Date) => void
  profile: ProfilePrefs
  onProfile: () => void
}

export function History({ logs, openDay, onDay, profile, onProfile }: Props) {
  const now = new Date()
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() })

  const byDay = useMemo(() => {
    const map = new Map<string, Log[]>()
    for (const l of logs) {
      const k = dayKey(l.at)
      map.set(k, [...(map.get(k) ?? []), l])
    }
    return map
  }, [logs])

  const first = new Date(ym.y, ym.m, 1)
  const offset = (first.getDay() + 6) % 7 // weeks start on Monday
  const daysIn = new Date(ym.y, ym.m + 1, 0).getDate()
  const todayKey = dayKey(now)
  const atCurrentMonth = ym.y === now.getFullYear() && ym.m === now.getMonth()

  const prefix = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}-`
  const monthLogs = logs.filter((l) => dayKey(l.at).startsWith(prefix))
  const monthDays = new Set(monthLogs.map((l) => dayKey(l.at))).size
  const counts = new Array(8).fill(0)
  monthLogs.forEach((l) => counts[l.type]++)
  const common = counts.indexOf(Math.max(...counts))

  const go = (delta: number) => {
    const d = new Date(ym.y, ym.m + delta, 1)
    setYm({ y: d.getFullYear(), m: d.getMonth() })
  }

  return (
    <div className="screen">
      <TopBar profile={profile} onProfile={onProfile}>
        <h1 className="title">History</h1>
      </TopBar>

      <div className="mhead">
        <button onClick={() => go(-1)} aria-label="Previous month">‹</button>
        <b>{monthName(ym.y, ym.m)}</b>
        <button onClick={() => go(1)} disabled={atCurrentMonth} aria-label="Next month">›</button>
      </div>

      <div className="cal">
        {WEEK.map((d, i) => (
          <div key={i} className="dw" aria-hidden="true">{d}</div>
        ))}
        {Array.from({ length: offset }, (_, i) => <div key={'e' + i} />)}
        {Array.from({ length: daysIn }, (_, i) => {
          const d = i + 1
          const date = new Date(ym.y, ym.m, d)
          const key = dayKey(date)
          const list = byDay.get(key) ?? []
          const future = key > todayKey
          const cls = ['d', key === todayKey ? 'today' : '', openDay === key ? 'sel' : '', future ? 'future' : ''].join(' ')
          return (
            <button
              key={key}
              className={cls}
              disabled={future}
              onClick={() => onDay(key, date)}
              aria-label={`${d} ${monthName(ym.y, ym.m)}, ${list.length} log${list.length === 1 ? '' : 's'}`}
            >
              {d}
              <span className="dots">
                {list.slice(0, 3).map((l, j) => (
                  <i key={j} className={isMiddle(l.type) ? 'g' : 'y'} />
                ))}
              </span>
            </button>
          )
        })}
      </div>

      <div className="legend">
        <span><i className="g" />Types 3 to 5</span>
        <span><i className="y" />Other types</span>
      </div>

      <div className="sumcard">
        {monthLogs.length === 0 ? (
          'Nothing logged this month.'
        ) : (
          <>
            <b>{monthLogs.length} log{monthLogs.length === 1 ? '' : 's'}</b> on {monthDays} day{monthDays === 1 ? '' : 's'}. Most common: type {common}, {typeName(common).toLowerCase()}.
          </>
        )}
      </div>
    </div>
  )
}
