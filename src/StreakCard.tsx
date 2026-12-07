import { useLayoutEffect, useRef } from 'react'
import { keyOfDay, type Streak, type WeekDay } from './streak'
import { CountUp } from './CountUp'
import { SOFT, SPRING, haptic, play } from './motion'
import { CheckIcon, MinusIcon } from './Icons'

interface Props {
  streak: Streak
  week: WeekDay[]
  todayKey: string
  loggedToday: boolean
  checkedToday: boolean
  onToggleCheckin: () => void
}

const WEEKDAY = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long' })
}

const MARK: Record<string, () => React.JSX.Element> = { logged: CheckIcon, nothing: MinusIcon }
const NAME: Record<string, string> = {
  logged: 'logged',
  nothing: 'nothing that day',
  rest: 'rest day',
  missed: 'missed',
  empty: 'not yet',
  future: 'later',
}

export function StreakCard({ streak, week, todayKey, loggedToday, checkedToday, onToggleCheckin }: Props) {
  const { current, best, rest } = streak
  const [y, m, d] = todayKey.split('-').map(Number)
  const yesterday = keyOfDay(Math.round(Date.UTC(y, m - 1, d) / 864e5) - 1)

  // A day that has just been filled in pops, and the whole card gives a short pulse when the streak grows.
  const card = useRef<HTMLElement>(null)
  const circles = useRef<(HTMLElement | null)[]>([])
  const before = useRef<{ states: string[]; count: number } | null>(null)
  useLayoutEffect(() => {
    const prev = before.current
    if (prev) {
      week.forEach((w, i) => {
        if (prev.states[i] !== w.state && (w.state === 'logged' || w.state === 'nothing')) {
          play(circles.current[i], [{ transform: 'scale(.4)' }, { transform: 'scale(1.35)', offset: 0.55 }, { transform: 'scale(1)' }], 620, SPRING)
        }
      })
      if (current > prev.count) {
        play(card.current, [{ transform: 'scale(1)' }, { transform: 'scale(1.025)', offset: 0.4 }, { transform: 'scale(1)' }], 600, SOFT)
        haptic()
      }
    }
    before.current = { states: week.map((w) => w.state), count: current }
  }, [week, current])

  let message: string
  if (current > 0 && rest.has(yesterday)) message = `You skipped ${WEEKDAY(yesterday)} and your streak kept going.`
  else if (current > 0) message = `You've checked in ${current} day${current === 1 ? '' : 's'} in a row.`
  else if (best > 0) message = `A new streak starts today. Your best is still ${best} day${best === 1 ? '' : 's'}.`
  else message = 'Start your streak today. Log, or tap Nothing today.'

  return (
    <section className="streak" aria-label="Streak" ref={card}>
      <div className="streak-big">
        <b><CountUp value={current} /></b>
        <span>day streak</span>
      </div>
      <p>{message}</p>
      <div className="dayrow">
        {week.map((w, idx) => (
          <div key={w.key} aria-label={`${WEEKDAY(w.key)}: ${NAME[w.state]}`}>
            <i ref={(el) => { circles.current[idx] = el }} className={`${w.state} ${w.today ? 'today' : ''}`}>{MARK[w.state] ? (() => { const M = MARK[w.state]; return <M /> })() : null}</i>
            <span aria-hidden="true">{w.label}</span>
          </div>
        ))}
      </div>
      {loggedToday ? (
        <p className="streak-done">You logged today <CheckIcon /></p>
      ) : (
        <button className="checkin-btn" onClick={onToggleCheckin} aria-pressed={checkedToday}>
          {checkedToday ? <>Checked in: nothing today <CheckIcon /> Undo</> : 'Nothing today'}
        </button>
      )}
    </section>
  )
}
