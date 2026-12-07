import { Pebble } from './Pebbles'
import { TYPES, type Log } from './types'
import { ago, dayKey, greeting, longDay, timeStr } from './dates'

interface Props {
  logs: Log[]
  name: string
  onEdit: (l: Log) => void
}

export function Today({ logs, name, onEdit }: Props) {
  const today = dayKey(Date.now())
  const todays = logs.filter((l) => dayKey(l.at) === today).sort((a, b) => a.at - b.at)
  const last = logs[0]

  return (
    <div className="screen">
      <h1 className="greet">
        {greeting()}
        {name ? `,` : ''}
        {name ? <><br />{name}</> : ''}
      </h1>
      <p className="hint">{longDay(Date.now())}</p>

      {last ? (
        <div className="last">
          <Pebble n={last.type} size={36} />
          <span>
            <b>Last log: {ago(last.at)}</b>
            <br />
            Type {last.type}, {TYPES[last.type - 1].name.toLowerCase()}
          </span>
        </div>
      ) : (
        <div className="last">
          <span>
            <b>Nothing logged yet</b>
            <br />
            Tap “＋ Log” when you are ready.
          </span>
        </div>
      )}

      <h2 className="sect">Today</h2>
      {todays.length > 0 ? (
        <>
          <div className="shore">
            {todays.map((l) => (
              <button key={l.id} className="p" onClick={() => onEdit(l)} aria-label={`Edit log at ${timeStr(l.at)}`}>
                <Pebble n={l.type} size={52} />
                <span>{timeStr(l.at)}</span>
              </button>
            ))}
          </div>
          <p className="hint">{todays.length} log{todays.length === 1 ? '' : 's'} so far.</p>
        </>
      ) : (
        <p className="hint">Nothing logged today.</p>
      )}
    </div>
  )
}
