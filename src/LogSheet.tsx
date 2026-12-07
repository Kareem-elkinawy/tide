import { useEffect, useRef, useState } from 'react'
import { db } from './db'
import { Sheet } from './Sheet'
import { Pebble } from './Pebbles'
import { COLORS, TYPES, URGENCY, needsCare, type ColorKey, type Log } from './types'
import { fromInput, shortDay, timeStr, toInput } from './dates'

interface Props {
  initial?: Log
  defaultAt?: number
  onClose: () => void
}

export function LogSheet({ initial, defaultAt, onClose }: Props) {
  const editing = initial?.id !== undefined
  const [at, setAt] = useState(() => initial?.at ?? defaultAt ?? Date.now())
  const [touchedWhen, setTouchedWhen] = useState(false)
  const [type, setType] = useState(initial?.type ?? 4)
  const [color, setColor] = useState<ColorKey | undefined>(initial?.color)
  const [pain, setPain] = useState(initial?.pain ?? 0)
  const [urgency, setUrgency] = useState<0 | 1 | 2>(initial?.urgency ?? 0)
  const [blood, setBlood] = useState(!!initial?.blood)
  const [note, setNote] = useState(initial?.note ?? '')
  const [more, setMore] = useState(editing)
  const [whenOpen, setWhenOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const picker = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = picker.current?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (el && picker.current) picker.current.scrollLeft = el.offsetLeft - picker.current.clientWidth / 2 + el.clientWidth / 2
  }, [])

  const t = TYPES[type - 1]
  const isNow = !editing && !defaultAt && !touchedWhen
  const whenLabel = isNow ? 'Now' : `${shortDay(at)}, ${timeStr(at)}`

  const draft: Partial<Log> = { blood, color }
  const showCare = needsCare(draft)

  async function save() {
    setSaving(true)
    const data: Log = {
      at,
      type,
      color,
      pain,
      urgency,
      blood,
      note: note.trim() || undefined,
    }
    if (editing) await db.logs.put({ ...data, id: initial!.id })
    else await db.logs.add(data)
    onClose()
  }

  async function remove() {
    if (!confirmDelete) return setConfirmDelete(true)
    await db.logs.delete(initial!.id!)
    onClose()
  }

  return (
    <Sheet label={editing ? 'Edit log' : 'New log'} onClose={onClose}>
      <div className="sheet-body">
        <h2>{editing ? 'Edit log' : 'How did it go?'}</h2>

        <div className="picker" ref={picker} role="radiogroup" aria-label="Stool type">
          {TYPES.map((x) => (
            <button
              key={x.n}
              role="radio"
              aria-checked={type === x.n}
              aria-label={`Type ${x.n}, ${x.name}`}
              className={type === x.n ? 'sel' : ''}
              onClick={() => setType(x.n)}
            >
              <Pebble n={x.n} size={50} />
            </button>
          ))}
        </div>
        <div className="name">Type {t.n}: {t.name.toLowerCase()}</div>
        <div className="desc">{t.desc}</div>

        <div className="chips">
          <button className="chip" onClick={() => setWhenOpen((o) => !o)} aria-expanded={whenOpen}>
            {whenLabel} ▾
          </button>
          <button className={'chip' + (blood ? ' on-berry' : '')} aria-pressed={blood} onClick={() => setBlood((b) => !b)}>
            Blood: {blood ? 'yes' : 'no'}
          </button>
        </div>

        {whenOpen && (
          <input
            className="field-input"
            type="datetime-local"
            aria-label="Date and time"
            value={toInput(at)}
            max={toInput(Date.now())}
            onChange={(e) => {
              const v = fromInput(e.target.value)
              if (!Number.isNaN(v)) {
                setAt(v)
                setTouchedWhen(true)
              }
            }}
          />
        )}

        {showCare && (
          <div className="care" role="note">
            A small amount can be minor, but mention it to a doctor, especially if it happens again. If it is heavy, black
            and tarry, or comes with dizziness or strong pain, get medical care now.
          </div>
        )}

        <button className="linkbtn" onClick={() => setMore((m) => !m)} aria-expanded={more}>
          {more ? 'Fewer details ▴' : 'More details ▾'}
        </button>

        {more && (
          <div className="more">
            <div className="field">
              <label>Colour</label>
              <div className="swatches">
                {(Object.keys(COLORS) as ColorKey[]).map((k) => (
                  <button
                    key={k}
                    className={'swatch' + (color === k ? ' on' : '')}
                    style={{ background: COLORS[k].hex }}
                    aria-label={COLORS[k].label}
                    aria-pressed={color === k}
                    onClick={() => setColor(color === k ? undefined : k)}
                  />
                ))}
              </div>
              <div className="hint">{color ? COLORS[color].label : 'Not set'}</div>
            </div>

            <div className="field">
              <label htmlFor="pain">Pain</label>
              <input id="pain" type="range" min={0} max={10} value={pain} onChange={(e) => setPain(+e.target.value)} />
              <div className="hint">{pain === 0 ? 'None' : `${pain} out of 10`}</div>
            </div>

            <div className="field">
              <label>Urgency</label>
              <div className="seg" role="radiogroup">
                {URGENCY.map((u, i) => (
                  <button key={u} role="radio" aria-checked={urgency === i} className={urgency === i ? 'on' : ''} onClick={() => setUrgency(i as 0 | 1 | 2)}>
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="note">Note</label>
              <textarea id="note" rows={2} value={note} maxLength={1000} placeholder="Anything worth remembering" onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
        )}
      </div>

      <div className="savebar">
        <button className="save" onClick={save} disabled={saving}>
          {editing ? 'Save changes' : 'Save'}
        </button>
        {editing && (
          <button className="del" onClick={remove}>
            {confirmDelete ? 'Tap again to delete' : 'Delete this log'}
          </button>
        )}
      </div>
    </Sheet>
  )
}
