import { Sheet } from './Sheet'
import { Pebble } from './Pebbles'
import { COLORS, TYPES, needsCare, type Log } from './types'
import { longDay, timeStr } from './dates'

interface Props {
  date: Date
  logs: Log[]
  onEdit: (l: Log) => void
  onAdd: () => void
  onClose: () => void
}

export function DayDetail({ date, logs, onEdit, onAdd, onClose }: Props) {
  const sorted = [...logs].sort((a, b) => a.at - b.at)
  return (
    <Sheet label={longDay(date)} onClose={onClose}>
      <div className="sheet-body">
        <h2>{longDay(date)}</h2>
        <div className="hint">{sorted.length === 0 ? 'Nothing logged' : `${sorted.length} log${sorted.length === 1 ? '' : 's'}`}</div>

        {sorted.map((l) => (
          <button key={l.id} className="entry" onClick={() => onEdit(l)} aria-label={`Edit log at ${timeStr(l.at)}`}>
            <div className="top">
              <Pebble n={l.type} size={44} />
              <div className="t">Type {l.type}, {TYPES[l.type - 1].name.toLowerCase()}</div>
              <div className="tm">{timeStr(l.at)}</div>
            </div>
            {(l.color || l.pain || l.urgency || l.blood) && (
              <div className="chips">
                {l.color && <span className="chip small">{COLORS[l.color].label}</span>}
                {!!l.pain && <span className="chip small">Pain {l.pain}/10</span>}
                {!!l.urgency && <span className="chip small">{l.urgency === 2 ? 'Urgent' : 'Some urgency'}</span>}
                {l.blood && <span className="chip small on-berry">Blood</span>}
              </div>
            )}
            {l.note && <div className="entry-note">“{l.note}”</div>}
            {needsCare(l) && <div className="entry-care">Worth mentioning to a doctor.</div>}
          </button>
        ))}

        {sorted.length === 0 && <p className="empty">Nothing here yet. You can add a log for this day.</p>}
      </div>
      <div className="savebar">
        <button className="save yellow" onClick={onAdd}>＋ Add a log for this day</button>
      </div>
    </Sheet>
  )
}
