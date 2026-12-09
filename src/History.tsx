import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Pebble } from './Pebbles'
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from './Icons'
import { TopBar, type ProfilePrefs } from './Avatar'
import { dayKey, longDay, timeStr } from './dates'
import { COLORS, SYMPTOMS, VOLUMES, isMiddle, needsCare, typeName, type Log } from './types'
import { SOFT, SPRING, haptic, play } from './motion'

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface Props {
  logs: Log[]
  checkins: Set<string>
  profile: ProfilePrefs
  onProfile: () => void
  onEdit: (l: Log) => void
  onAdd: (date: Date) => void
  onToggleCheckin: (key: string) => void
}

export function History({ logs, checkins, profile, onProfile, onEdit, onAdd, onToggleCheckin }: Props) {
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

  const prefix = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}-`
  const monthLogs = logs.filter((l) => dayKey(l.at).startsWith(prefix))
  const monthDays = new Set(monthLogs.map((l) => dayKey(l.at))).size
  const counts = new Array(8).fill(0)
  monthLogs.forEach((l) => counts[l.type]++)
  const common = counts.indexOf(Math.max(...counts))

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
  const selChecked = checkins.has(sel)

  return (
    <div className="screen">
      <TopBar profile={profile} onProfile={onProfile}>
        <h1 className="title">History</h1>
      </TopBar>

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
          {WEEK.map((d) => (
            <div key={d}>{d}</div>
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
          const cls = ['cell', list.length ? 'has' : '', !list.length && checkins.has(key) ? 'nothing' : '', key === todayKey ? 'today' : '', sel === key ? 'sel' : '', future ? 'future' : ''].join(' ')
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
              aria-label={`${d} ${monthLabel}, ${list.length} log${list.length === 1 ? '' : 's'}${!list.length && checkins.has(key) ? ', nothing that day' : ''}`}
            >
              <span className="num">{d}</span>
              <span className="dots" aria-hidden="true">
                {list.slice(0, 3).map((l, j) => (
                  <i key={j} className={isMiddle(l.type) ? 'g' : 'y'} />
                ))}
              </span>
            </button>
          )
        })}
        </div>
      </div>

      <div className="legend">
        <span><i className="g" />Types 3 to 5</span>
        <span><i className="y" />Other types</span>
        <span><i className="dash" />Nothing that day</span>
      </div>

      <p className="monthline">
        {monthLogs.length === 0 ? (
          'Nothing logged this month.'
        ) : (
          <>
            <b>{monthLogs.length} log{monthLogs.length === 1 ? '' : 's'}</b> on {monthDays} day{monthDays === 1 ? '' : 's'}. Most common: type {common}, {typeName(common).toLowerCase()}.
          </>
        )}
      </p>

      <section className="daypanel" key={sel} aria-label={longDay(selDate)} aria-live="polite">
        <h2>{longDay(selDate)}</h2>
        <p className="hint">
          {selLogs.length === 0 ? (selChecked ? 'Marked as nothing that day.' : 'Nothing logged.') : `${selLogs.length} log${selLogs.length === 1 ? '' : 's'}`}
        </p>

        {selLogs.map((l) => (
          <button key={l.id} className="entry" onClick={() => onEdit(l)} aria-label={`Edit log at ${timeStr(l.at)}`}>
            <div className="top">
              <Pebble n={l.type} size={44} />
              <div className="t">Type {l.type}, {typeName(l.type).toLowerCase()}</div>
              <div className="tm">{timeStr(l.at)}</div>
            </div>
            {(l.color || l.volume || l.minutes || l.pain || l.symptoms?.length || l.blood || l.floating || l.smelly) && (
              <div className="chips">
                {l.color && <span className="chip small">{COLORS[l.color].label}</span>}
                {l.volume && <span className="chip small">{VOLUMES.find((v) => v.key === l.volume)?.label} volume</span>}
                {l.minutes && <span className="chip small">{l.minutes} min</span>}
                {!!l.pain && <span className="chip small">Pain {l.pain}/5</span>}
                {l.symptoms?.map((k) => <span key={k} className="chip small">{SYMPTOMS.find((x) => x.key === k)?.label}</span>)}
                {l.blood && <span className="chip small on-berry">Blood</span>}
                {l.floating && <span className="chip small">Floating</span>}
                {l.smelly && <span className="chip small">Smelly</span>}
              </div>
            )}
            {l.note && <div className="entry-note">“{l.note}”</div>}
            {needsCare(l) && <div className="entry-care">Worth mentioning to a doctor.</div>}
          </button>
        ))}

        {!selFuture && (
          <div className="day-actions">
            <button className="save yellow" onClick={() => onAdd(selDate)}><PlusIcon /> Add a log for this day</button>
            {selLogs.length === 0 && (
              <button className="ghost" onClick={() => onToggleCheckin(sel)}>
                {selChecked ? 'Undo "nothing that day"' : 'Mark as nothing that day'}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
