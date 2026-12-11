import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Pebble } from './Pebbles'
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from './Icons'
import { symptomLabel } from './symptoms'
import { contextTags, useContextPrefs, type DayContext } from './context'
import { TopBar, type ProfilePrefs } from './Avatar'
import { dayKey, longDay, timeStr } from './dates'
import { COLORS, VOLUMES, needsCare, typeName, type Log } from './types'
import { SOFT, SPRING, haptic, play } from './motion'

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const WEEK_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** A log's details as one plain sentence, for example "Bloating, pain 2 of 5, 6 minutes, brown, medium size". */
function details(l: Log) {
  const bits = [
    ...(l.symptoms ?? []).map((k) => symptomLabel(k)),
    l.pain ? `pain ${l.pain} of 5` : '',
    l.minutes ? `${l.minutes} minute${l.minutes === 1 ? '' : 's'}` : '',
    l.color ? COLORS[l.color].label.toLowerCase() : '',
    l.volume ? `${VOLUMES.find((v) => v.key === l.volume)?.label.toLowerCase()} size` : '',
  ].filter(Boolean)
  const t = bits.join(', ')
  return t ? t[0].toUpperCase() + t.slice(1) : ''
}

interface Props {
  logs: Log[]
  profile: ProfilePrefs
  onProfile: () => void
  onEdit: (l: Log) => void
  onAdd: (date: Date) => void
  days: Map<string, DayContext>
  onContext: (day: string) => void
}

export function History({ logs, profile, onProfile, onEdit, onAdd, days, onContext }: Props) {
  const cprefs = useContextPrefs()
  const now = new Date()
  const todayKey = dayKey(now)
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const [sel, setSel] = useState(todayKey)

  // The chosen-day highlight slides from day to day, and the grid slides sideways when the month changes.
  const cells = useRef<HTMLDivElement>(null)
  const hl = useRef<HTMLSpanElement>(null)
  const hlPos = useRef<{ x: number; y: number; month: string } | null>(null)
  const slide = useRef(0)
  const month = `${ym.y}-${ym.m}`
  const placeHighlight = (animate: boolean) => {
    const grid = cells.current
    const bar = hl.current
    if (!grid || !bar) return
    const b = grid.querySelector<HTMLElement>('button[aria-pressed="true"]')
    if (!b || !b.offsetWidth) {
      bar.style.opacity = '0'
      hlPos.current = null
      return
    }
    const x = b.offsetLeft
    const y = b.offsetTop
    bar.style.opacity = '1'
    bar.style.width = `${b.offsetWidth}px`
    bar.style.height = `${b.offsetHeight}px`
    bar.style.transform = `translate(${x}px, ${y}px)`
    const from = hlPos.current
    if (animate && from && from.month === month && (from.x !== x || from.y !== y)) {
      play(
        bar,
        [
          { transform: `translate(${from.x}px, ${from.y}px) scale(1)` },
          { transform: `translate(${(from.x + x) / 2}px, ${(from.y + y) / 2}px) scale(1.18, .92)`, offset: 0.5 },
          { transform: `translate(${x}px, ${y}px) scale(1)` },
        ],
        460,
        SPRING,
      )
    }
    hlPos.current = { x, y, month }
  }
  useLayoutEffect(() => placeHighlight(true), [sel, month])
  // The tab keeps this screen mounted but hidden, so measure again when it is shown or resized.
  useLayoutEffect(() => {
    const grid = cells.current
    if (!grid) return
    const ro = new ResizeObserver(() => placeHighlight(false))
    ro.observe(grid)
    return () => ro.disconnect()
  })
  const firstMonth = useRef(true)
  useLayoutEffect(() => {
    if (firstMonth.current) {
      firstMonth.current = false
      return
    }
    if (slide.current) play(cells.current, [{ transform: `translateX(${slide.current * 44}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 420, SOFT)
  }, [month])

  const byDay = useMemo(() => {
    const map = new Map<string, Log[]>()
    for (const l of logs) {
      const k = dayKey(l.at)
      map.set(k, [...(map.get(k) ?? []), l])
    }
    return map
  }, [logs])

  const offset = (new Date(ym.y, ym.m, 1).getDay() + 6) % 7 // weeks start on Monday
  const daysIn = new Date(ym.y, ym.m + 1, 0).getDate()
  const atCurrentMonth = ym.y === now.getFullYear() && ym.m === now.getMonth()
  const monthLabel = new Date(ym.y, ym.m, 1).toLocaleDateString(undefined, { month: 'long' })

  const go = (delta: number) => {
    const d = new Date(ym.y, ym.m + delta, 1)
    slide.current = delta
    haptic()
    setYm({ y: d.getFullYear(), m: d.getMonth() })
    setSel(d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() ? todayKey : dayKey(d))
  }
  const jumpToday = () => {
    slide.current = ym.y * 12 + ym.m < now.getFullYear() * 12 + now.getMonth() ? 1 : -1
    setYm({ y: now.getFullYear(), m: now.getMonth() })
    setSel(todayKey)
  }

  const [sy, sm, sd] = sel.split('-').map(Number)
  const selDate = new Date(sy, sm - 1, sd)
  const selLogs = (byDay.get(sel) ?? []).slice().sort((a, b) => a.at - b.at)
  const selFuture = sel > todayKey

  return (
    <div className="screen">
      <TopBar profile={profile} onProfile={onProfile}>
        <h1 className="title">Journal</h1>
        <p className="lede">The details, when you need them.</p>
      </TopBar>

      {/* Month, year, Today (only away from this month) and the arrows, all on one line. */}
      <div className="mhead">
        <h2>
          {monthLabel} <small>{ym.y}</small>
        </h2>
        {!atCurrentMonth && (
          <button className="today-chip" onClick={jumpToday}>
            Today
          </button>
        )}
        <div className="mnav">
          <button onClick={() => go(-1)} aria-label="Previous month"><ChevronLeftIcon /></button>
          <button onClick={() => go(1)} disabled={atCurrentMonth} aria-label="Next month"><ChevronRightIcon /></button>
        </div>
      </div>

      <div className="cal">
        <div className="cal-head" aria-hidden="true">
          {WEEK.map((d, i) => (
            <div key={i} title={WEEK_LONG[i]}>{d}</div>
          ))}
        </div>
        <div className="cal-cells" ref={cells}>
        <span className="hl" ref={hl} aria-hidden="true" />
        {Array.from({ length: offset }, (_, i) => <div key={'e' + i} />)}
        {Array.from({ length: daysIn }, (_, i) => {
          const d = i + 1
          const date = new Date(ym.y, ym.m, d)
          const key = dayKey(date)
          const list = byDay.get(key) ?? []
          const future = key > todayKey
          const period = cprefs.cycle && (days.get(key)?.period ?? 0) > 0
          const cls = ['cell', list.length ? 'has' : '', period ? 'period' : '', key === todayKey ? 'today' : '', sel === key ? 'sel' : '', future ? 'future' : ''].join(' ')
          return (
            <button
              key={key}
              className={cls}
              disabled={future}
              onClick={() => {
                if (key !== sel) haptic()
                setSel(key)
              }}
              aria-pressed={sel === key}
              aria-label={`${d} ${monthLabel}, ${list.length} log${list.length === 1 ? '' : 's'}${period ? ', period' : ''}`}
            >
              <span className="num">{d}</span>
              <span className="dots" aria-hidden="true">{list.slice(0, 2).map((_, j) => <i key={j} />)}</span>
            </button>
          )
        })}
        </div>
      </div>

      <section className="daypanel" key={sel} aria-label={longDay(selDate)} aria-live="polite">
        <div className="day-head">
          <h2>{longDay(selDate)}</h2>
          <span>{selLogs.length === 0 ? 'Nothing logged' : `${selLogs.length} log${selLogs.length === 1 ? '' : 's'}`}</span>
        </div>

        {!selFuture && (
          <button className="ctx-line" onClick={() => onContext(sel)}>
            <span className="ctx-dot" aria-hidden="true"><MoonIcon /></span>
            {contextTags(days.get(sel), cprefs).length ? (
              <span>{contextTags(days.get(sel), cprefs).map((t, i) => (i ? t.toLowerCase() : t)).join(', ')}</span>
            ) : (
              <span className="muted">Add a little context</span>
            )}
            <span className="sr">. Change context</span>
          </button>
        )}

        {selLogs.map((l) => (
          <button key={l.id} className="entry" onClick={() => onEdit(l)} aria-label={`Type ${l.type} at ${timeStr(l.at)}. Edit`}>
            <span className="ent-ic"><Pebble n={l.type} size={40} /></span>
            <span className="ent-m">
              <span className="ent-r"><b>Type {l.type}, {typeName(l.type).toLowerCase()}</b><time>{timeStr(l.at)}</time></span>
              {details(l) && <span className="ent-d">{details(l)}</span>}
              {l.note && <span className="entry-note">“{l.note}”</span>}
              {needsCare(l) && <span className="entry-care">Worth mentioning to a doctor.</span>}
            </span>
          </button>
        ))}

        {!selFuture && (
          <button className="add-day" onClick={() => onAdd(selDate)}><PlusIcon /> Add a log for this day</button>
        )}
      </section>
    </div>
  )
}

const MoonIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
  </svg>
)
