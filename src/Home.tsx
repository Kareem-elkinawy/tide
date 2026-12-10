import { Pebble } from './Pebbles'
import { ChevronRightIcon, PauseIcon, PlayIcon, PlusIcon, XIcon } from './Icons'
import type { ProfilePrefs } from './Avatar'
import { typeName, type Log } from './types'
import { dayKey, greeting, longDay, timeStr } from './dates'
import { haptic } from './motion'
import { usePref } from './prefs'
import { clockStr, timer, useTimer } from './timer'
import { symptomLabel } from './symptoms'
import { contextTags, useContextPrefs, type DayContext } from './context'
import { Avatar } from './Avatar'

interface Props {
  logs: Log[]
  profile: ProfilePrefs
  onProfile: () => void
  onEdit: (l: Log) => void
  onLog: (minutes?: number) => void
  reminderNudge: boolean
  todayContext?: DayContext
  onContext: () => void
}

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/** A short line under each log: its symptoms and time taken, if any. */
export function detailLine(l: Log) {
  const bits = [...(l.symptoms ?? []).map((k) => symptomLabel(k)), l.minutes ? `${l.minutes} min` : '', l.pain ? `Pain ${l.pain}/5` : ''].filter(Boolean)
  return bits.join(', ')
}

export function Home({ logs, profile, onProfile, onEdit, onLog, reminderNudge, todayContext, onContext }: Props) {
  const cprefs = useContextPrefs()
  const tags = contextTags(todayContext, cprefs)
  const today = dayKey(Date.now())
  const todays = logs.filter((l) => dayKey(l.at) === today).sort((a, b) => a.at - b.at)
  const [nudgeOff, setNudgeOff] = usePref('reminderNudgeOff', '')
  const t = useTimer()

  // The last seven days, oldest first. A filled circle means she logged that day.
  const perDay = new Map<string, number>()
  logs.forEach((l) => perDay.set(dayKey(l.at), (perDay.get(dayKey(l.at)) ?? 0) + 1))
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setHours(12, 0, 0, 0)
    d.setDate(d.getDate() - (6 - i))
    return { key: dayKey(d), letter: LETTERS[d.getDay()], date: d.getDate(), count: perDay.get(dayKey(d)) ?? 0, long: longDay(d) }
  })
  const weekTotal = week.reduce((n, d) => n + d.count, 0)

  const stopAndLog = () => {
    haptic()
    onLog(timer.stop())
  }

  return (
    <div className="screen">
      <p className="dateline">{longDay(Date.now())}</p>
      <div className="hdr">
        <h1 className="greet">
          {greeting()}
          {profile.name ? <>,<br />{profile.name}.</> : '.'}
        </h1>
        <button className="avatar-btn" onClick={onProfile} aria-label="Open your profile">
          <Avatar type={profile.type} color={profile.color} size={44} />
        </button>
      </div>
      <p className="lede">Note what happened. Patterns come later.</p>

      <button className="cta" onClick={() => onLog()}>
        <PlusIcon /> Log a movement
      </button>

      <div className="timer" role="group" aria-label="Timer">
        <button
          className="timer-play"
          onClick={() => { haptic(); (t.running ? timer.pause : timer.start)() }}
          aria-label={t.running ? 'Pause the timer' : t.started ? 'Continue the timer' : 'Start a timer'}
        >
          {t.running ? <PauseIcon /> : <PlayIcon />}
        </button>
        <div className="timer-text">
          <b role="timer" aria-live="off">{clockStr(t.ms)}</b>
          <span>{t.running ? 'Timing' : t.started ? 'Paused' : 'Start a timer'}</span>
        </div>
        {t.started && (
          <>
            {!t.running && (
              <button className="timer-x" onClick={() => timer.reset()} aria-label="Clear the timer">
                <XIcon />
              </button>
            )}
            <button className="timer-stop" onClick={stopAndLog}>Stop and log</button>
          </>
        )}
      </div>

      <button className="ctx-card" onClick={onContext} aria-label={tags.length ? `A little context for today: ${tags.join(', ')}. Change` : 'Add a little context for today'}>
        <span className="ctx-ic" aria-hidden="true"><LeafIcon /></span>
        <span className="ctx-t">
          <b>A little context</b>
          {tags.length ? (
            <span className="tags">{tags.map((t) => <span key={t}>{t}</span>)}</span>
          ) : (
            <small>Sleep, stress, food, water{cprefs.cycle ? ', period' : ''} and meds. Once a day.</small>
          )}
        </span>
        <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
      </button>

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

      <section className="card week-card" aria-labelledby="week-h">
        <div className="card-head">
          <h2 id="week-h">Last 7 days</h2>
          <span className="muted">{weekTotal} log{weekTotal === 1 ? '' : 's'}</span>
        </div>
        <ol className="week">
          {week.map((d) => (
            <li key={d.key} aria-label={`${d.long}: ${d.count ? `${d.count} log${d.count === 1 ? '' : 's'}` : 'nothing logged'}`}>
              <span aria-hidden="true">{d.letter}</span>
              <i className={(d.count ? 'on' : '') + (d.key === today ? ' today' : '')} aria-hidden="true" />
              <span aria-hidden="true">{d.date}</span>
            </li>
          ))}
        </ol>
        <p className="foot">An empty day means nothing was logged, not that nothing happened.</p>
      </section>

      <h2 className="list-h">Today</h2>
      {todays.length === 0 ? (
        <p className="empty">Nothing logged yet today.</p>
      ) : (
        <div className="entries">
          {todays.map((l) => (
            <button key={l.id} className="row-entry" onClick={() => onEdit(l)} aria-label={`Open log at ${timeStr(l.at)}`}>
              <span className="lpeb"><Pebble n={l.type} size={30} /></span>
              <span className="txt">
                <b>Type {l.type}, {typeName(l.type).toLowerCase()}</b>
                {detailLine(l) && <small>{detailLine(l)}</small>}
              </span>
              <span className="tm">{timeStr(l.at)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const LeafIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z" />
    <path d="M5 19 13 11" />
  </svg>
)
