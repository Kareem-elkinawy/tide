import { useLayoutEffect, useRef } from 'react'
import { Pebble } from './Pebbles'
import { XIcon } from './Icons'
import { TopBar, type ProfilePrefs } from './Avatar'
import { StreakCard } from './StreakCard'
import { TYPES, type Log } from './types'
import { ago, dayKey, greeting, longDay, timeStr } from './dates'
import type { Streak, WeekDay } from './streak'
import { SPRING, haptic, play } from './motion'
import { usePref } from './prefs'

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
  const today = dayKey(Date.now())
  const todays = logs.filter((l) => dayKey(l.at) === today).sort((a, b) => a.at - b.at)
  const last = logs[0]
  const [nudgeOff, setNudgeOff] = usePref('reminderNudgeOff', '')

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

      {reminderNudge && !nudgeOff && (
        <div className="remind">
          <button className="remind-text" onClick={onProfile}>
            <b>Want a daily reminder?</b> Set it up in your profile.
          </button>
          <button className="remind-x" onClick={() => setNudgeOff('1')} aria-label="Dismiss reminder suggestion">
            <span aria-hidden="true"><XIcon /></span>
          </button>
        </div>
      )}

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
        <div className="card-head">
          <h2>Today</h2>
          {last && <span className="last-line">Last log {ago(last.at)}</span>}
        </div>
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
    </div>
  )
}
