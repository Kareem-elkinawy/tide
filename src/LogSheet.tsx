import { useEffect, useRef, useState } from 'react'
import { db } from './db'
import { Sheet } from './Sheet'
import { TypesGuide } from './TypesGuide'
import { Pebble } from './Pebbles'
import { showToast } from './Toast'
import { ChevronDownIcon, ChevronUpIcon, ClockIcon, HistoryIcon } from './Icons'
import { COLORS, TYPES, needsCare, type ColorKey, type Log } from './types'
import { fromInput, toInput } from './dates'
import { haptic } from './motion'

interface Props {
  initial?: Log
  defaultAt?: number
  /** A pebble already chosen, when she started from the home page. */
  presetType?: number
  onClose: () => void
}

export function LogSheet({ initial, defaultAt, presetType, onClose }: Props) {
  const editing = initial?.id !== undefined
  const [at, setAt] = useState(() => initial?.at ?? defaultAt ?? Date.now())
  // Nothing is pre-selected for a new log, so an accidental Save can't record a wrong type.
  const [type, setType] = useState<number | null>(initial?.type ?? presetType ?? null)
  const [color, setColor] = useState<ColorKey | undefined>(initial?.color)
  const [pain, setPain] = useState(initial?.pain ?? 0)
  const [blood, setBlood] = useState(!!initial?.blood)
  const [note, setNote] = useState(initial?.note ?? '')
  const [more, setMore] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [guide, setGuide] = useState(false)
  const picker = useRef<HTMLDivElement>(null)
  const firstAt = useRef(at)

  useEffect(() => {
    const el = picker.current?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (el && picker.current) picker.current.scrollLeft = el.offsetLeft - picker.current.clientWidth / 2 + el.clientWidth / 2
  }, [])

  const t = type ? TYPES[type - 1] : null
  // Something she would lose by closing: a pebble she chose, details, a note, or a changed time.
  const dirty = editing
    ? type !== initial?.type || color !== initial?.color || pain !== (initial?.pain ?? 0) || blood !== !!initial?.blood || note !== (initial?.note ?? '') || at !== initial?.at
    : type !== (presetType ?? null) || !!color || pain > 0 || blood || note.trim() !== '' || at !== firstAt.current
  const showCare = needsCare({ blood, color })
  const dateVal = toInput(at).slice(0, 10)
  const timeVal = toInput(at).slice(11)

  // Date and time are separate fields so each stays narrow on a phone. Never allow a future time.
  function changeWhen(date: string, time: string) {
    if (!date || !time) return
    const v = fromInput(`${date}T${time}`)
    if (Number.isNaN(v)) return
    setAt(Math.min(v, Date.now()))
  }

  async function save() {
    if (!type) return
    setSaving(true)
    // urgency is no longer asked for, but logs saved earlier keep theirs.
    const data: Log = { at, type, color, pain, urgency: initial?.urgency, blood, note: note.trim() || undefined }
    if (editing) await db.logs.put({ ...data, id: initial!.id })
    else await db.logs.add(data)
    showToast(editing ? 'Changes saved' : 'Saved')
    onClose()
  }

  async function remove() {
    const copy = initial!
    await db.logs.delete(copy.id!)
    showToast('Log deleted', { label: 'Undo', run: () => void db.logs.put(copy) })
    onClose()
  }

  return (
    <>
    <Sheet label={editing ? 'Edit log' : 'New log'} onClose={onClose} dirty={dirty && !saving}>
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
              onClick={() => { if (type !== x.n) haptic(); setType(x.n) }}
            >
              <Pebble n={x.n} size={36} />
            </button>
          ))}
        </div>
        {t ? (
          <>
            <div className="name">Type {t.n}: {t.name.toLowerCase()}</div>
            <div className="desc">{t.desc}</div>
          </>
        ) : (
          <>
            <div className="name">Pick the closest pebble</div>
            <div className="desc">You can change it before saving.</div>
          </>
        )}
        <button className="link" onClick={() => setGuide(true)}>What do the 7 types mean?</button>

        <div className="when">
          <label>
            <HistoryIcon />
            <input
              type="date"
              aria-label="Date"
              value={dateVal}
              max={toInput(Date.now()).slice(0, 10)}
              onChange={(e) => changeWhen(e.target.value, timeVal)}
            />
          </label>
          <label>
            <ClockIcon />
            <input type="time" aria-label="Time" value={timeVal} onChange={(e) => changeWhen(dateVal, e.target.value)} />
          </label>
        </div>

        <button className="linkbtn" onClick={() => setMore((m) => !m)} aria-expanded={more}>
          {more ? <>Fewer details <ChevronUpIcon /></> : <>More details <ChevronDownIcon /></>}
        </button>

        {more && (
          <div className="more">
            <button className="rowline" role="switch" aria-checked={blood} onClick={() => { haptic(); setBlood((b) => !b) }}>
              <span>Blood seen</span>
              <span className="switch" aria-hidden="true" data-on={blood} />
            </button>

            {showCare && (
              <div className="care" role="note">
                A small amount can be minor, but mention it to a doctor, especially if it happens again. If it is heavy,
                black and tarry, or comes with dizziness or strong pain, get medical care now.
              </div>
            )}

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
              <label htmlFor="note">Note</label>
              <textarea id="note" rows={2} value={note} maxLength={1000} placeholder="Anything worth remembering" onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
        )}
      </div>

      <div className="savebar">
        <button className="save" onClick={save} disabled={saving || !type}>
          {!type ? 'Pick a pebble to save' : editing ? 'Save changes' : 'Save'}
        </button>
        {editing && (
          <button className="del" onClick={remove}>
            Delete this log
          </button>
        )}
      </div>
    </Sheet>
    {guide && <TypesGuide onClose={() => setGuide(false)} />}
    </>
  )
}
