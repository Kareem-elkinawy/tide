import { useLayoutEffect, useRef, useState } from 'react'
import { Pebble } from './Pebbles'
import { ChevronRightIcon } from './Icons'
import { TopBar, type ProfilePrefs } from './Avatar'
import { StreakCard } from './StreakCard'
import { TypesGuide } from './TypesGuide'
import { TYPES, typeName, type Log } from './types'
import { ago, daysAgoStart, dayKey, greeting, longDay, timeStr } from './dates'
import type { Streak, WeekDay } from './streak'
import { SPRING, haptic, play } from './motion'

interface Props {
  logs: Log[]
  profile: ProfilePrefs
  onProfile: () => void
  onEdit: (l: Log) => void
  onQuick: (type: number) => void
  showStreak: boolean
  streak: Streak
  week: WeekDay[]
  checkedToday: boolean
  onToggleCheckin: () => void
  reminderNudge: boolean
}

export function Home({ logs, profile, onProfile, onEdit, onQuick, showStreak, streak, week, checkedToday, onToggleCheckin, reminderNudge }: Props) {
  const [guide, setGuide] = useState(false)
  const today = dayKey(Date.now())
  const todays = logs.filter((l) => dayKey(l.at) === today).sort((a, b) => a.at - b.at)
  const last = logs[0]

  // A log she has just added drops into the row and settles with a bounce.
  const shore = useRef<HTMLDivElement>(null)
  const seen = useRef<Set<number> | null>(null)
  useLayoutEffect(() => {
    const ids = new Set(todays.map((l) => l.id!))
    if (seen.current) {
      todays.forEach((l) => {
        if (!seen.current!.has(l.id!)) {
          const el = shore.current?.querySelector(`[data-id="${l.id}"]`)
          play(el, [{ transform: 'translateY(-70px) scale(1.5)', opacity: 0 }, { transform: 'translateY(6px) scale(.96)', opacity: 1, offset: 0.6 }, { transform: 'none' }], 700, SPRING)
        }
      })
    }
    seen.current = ids
  })

  // One line of pattern from the past week.
  const recent = logs.filter((l) => l.at >= daysAgoStart(6))
  const counts = new Array(8).fill(0)
  recent.forEach((l) => counts[l.type]++)
  const common = counts.indexOf(Math.max(...counts))
  const firstLog = logs.length ? Math.min(...logs.map((l) => l.at)) : Date.now()
  const spanDays = Math.max(1, Math.min(7, Math.floor((daysAgoStart(0) - new Date(firstLog).setHours(0, 0, 0, 0)) / 864e5) + 1))

  return (
    <div className="screen">
      <TopBar profile={profile} onProfile={onProfile}>
        <h1 className="greet">
          {greeting()}
          {profile.name ? `,` : ''}
          {profile.name ? <><br />{profile.name}</> : ''}
        </h1>
        <p className="hint">{longDay(Date.now())}</p>
      </TopBar>

      {showStreak && (
        <StreakCard
          streak={streak}
          week={week}
          todayKey={today}
          loggedToday={todays.length > 0}
          checkedToday={checkedToday}
          onToggleCheckin={onToggleCheckin}
        />
      )}

      <section className="card quick">
        <h2>How's your gut today?</h2>
        <p className="hint">Tap a pebble to start a log.</p>
        <div className="quick-row">
          {TYPES.map((t) => (
            <button key={t.n} onClick={() => { haptic(); onQuick(t.n) }} aria-label={`Log type ${t.n}, ${t.name}`}>
              <Pebble n={t.n} size={34} />
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Today</h2>
        {todays.length > 0 ? (
          <>
            <div className="shore" ref={shore}>
              {todays.map((l) => (
                <button key={l.id} data-id={l.id} className="p" onClick={() => onEdit(l)} aria-label={`Edit log at ${timeStr(l.at)}`}>
                  <Pebble n={l.type} size={46} />
                  <span>{timeStr(l.at)}</span>
                </button>
              ))}
            </div>
            <p className="hint">{todays.length} log{todays.length === 1 ? '' : 's'} so far.</p>
          </>
        ) : (
          <p className="hint">Nothing logged today.</p>
        )}
      </section>

      {last && (
        <section className="card row-card">
          <Pebble n={last.type} size={40} />
          <span>
            <b>Last log: {ago(last.at)}</b>
            <br />
            Type {last.type}, {typeName(last.type).toLowerCase()}
          </span>
        </section>
      )}

      {recent.length > 0 && (
        <section className="card row-card">
          <Pebble n={common} size={40} />
          <span>
            <b>Mostly type {common} this week</b>
            <br />
            <span className="hint">{(recent.length / spanDays).toFixed(1)} logs a day on average.</span>
          </span>
        </section>
      )}

      <button className="card link-card" onClick={() => setGuide(true)}>
        <span>
          <b>What do the 7 types mean?</b>
          <br />
          <span className="hint">A quick guide, with pictures.</span>
        </span>
        <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
      </button>

      {reminderNudge && (
        <button className="card link-card" onClick={onProfile}>
          <span>
            <b>Remind me every day</b>
            <br />
            <span className="hint">The reminder is off. Open your profile to set it up.</span>
          </span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
      )}

      {guide && <TypesGuide onClose={() => setGuide(false)} />}
    </div>
  )
}
