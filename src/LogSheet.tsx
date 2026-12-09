import { Fragment, useEffect, useRef, useState } from 'react'
import { db } from './db'
import { Sheet } from './Sheet'
import { Pebble } from './Pebbles'
import { showToast } from './Toast'
import { Seg } from './Seg'
import { CheckIcon, ChevronDownIcon, ChevronUpIcon, ClockIcon, HistoryIcon, XIcon } from './Icons'
import { COLORS, SYMPTOMS, TYPES, VOLUMES, type ColorKey, type Log, type Symptom, type Volume } from './types'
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
  const [volume, setVolume] = useState<Volume | undefined>(initial?.volume)
  const [pain, setPain] = useState(initial?.pain ?? 0)
  const [symptoms, setSymptoms] = useState<Symptom[]>(initial?.symptoms ?? [])
  const [blood, setBlood] = useState(!!initial?.blood)
  const [floating, setFloating] = useState(!!initial?.floating)
  const [smelly, setSmelly] = useState(!!initial?.smelly)
  const [note, setNote] = useState(initial?.note ?? '')
  const [more, setMore] = useState(editing)
  const [saving, setSaving] = useState(false)
  // The pebble whose explanation is open, if any.
  const [tip, setTip] = useState<number | null>(null)
  const picker = useRef<HTMLDivElement>(null)
  const firstAt = useRef(at)

  useEffect(() => {
    const el = picker.current?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (el && picker.current) picker.current.scrollLeft = el.offsetLeft - picker.current.clientWidth / 2 + el.clientWidth / 2
  }, [])

  const t = type ? TYPES[type - 1] : null
  // Something she would lose by closing: a pebble she chose, details, a note, or a changed time.
  const sameSymptoms = (a: Symptom[], b: Symptom[]) => a.length === b.length && a.every((x) => b.includes(x))
  const dirty = editing
    ? type !== initial?.type || color !== initial?.color || volume !== initial?.volume || pain !== (initial?.pain ?? 0) || !sameSymptoms(symptoms, initial?.symptoms ?? []) || blood !== !!initial?.blood || floating !== !!initial?.floating || smelly !== !!initial?.smelly || note !== (initial?.note ?? '') || at !== initial?.at
    : type !== (presetType ?? null) || !!color || !!volume || pain > 0 || symptoms.length > 0 || blood || floating || smelly || note.trim() !== '' || at !== firstAt.current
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
    const data: Log = {
      at,
      type,
      color,
      volume,
      pain,
      symptoms: symptoms.length ? symptoms : undefined,
      urgency: initial?.urgency,
      blood,
      floating: floating || undefined,
      smelly: smelly || undefined,
      note: note.trim() || undefined,
    }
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

  const care = (
    <div className="care" role="note">
      A small amount can be minor, but mention it to a doctor, especially if it happens again. If it is heavy, black and
      tarry, or comes with dizziness or strong pain, get medical care now.
    </div>
  )

  return (
    <>
    <Sheet label={editing ? 'Edit log' : 'New log'} onClose={onClose} dirty={dirty && !saving}>
      <div className="sheet-body">
        <h2>{editing ? 'Edit log' : 'How did it go?'}</h2>

        <div className="picker" ref={picker} role="radiogroup" aria-label="Stool type">
          {TYPES.map((x) => (
            <div className="pb" key={x.n}>
              <button
                role="radio"
                aria-checked={type === x.n}
                aria-label={`Type ${x.n}, ${x.name}`}
                className={type === x.n ? 'sel' : ''}
                onClick={() => { if (type !== x.n) haptic(); setType(x.n) }}
              >
                <Pebble n={x.n} size={36} />
              </button>
              <button
                className="info"
                aria-label={`About type ${x.n}`}
                aria-expanded={tip === x.n}
                onClick={() => setTip(tip === x.n ? null : x.n)}
              >
                <span aria-hidden="true">i</span>
              </button>
            </div>
          ))}
        </div>
        {tip ? (
          <div className="pop" role="note" style={{ ['--arrow' as string]: `${((tip - 0.5) / 7) * 100}%` }}>
            <b>Type {tip}: {TYPES[tip - 1].name.toLowerCase()}</b>
            {TYPES[tip - 1].desc}
            <button className="pop-x" onClick={() => setTip(null)} aria-label="Close explanation"><XIcon /></button>
          </div>
        ) : t ? (
          <div className="name">Type {t.n}: {t.name.toLowerCase()}</div>
        ) : (
          <div className="name">Pick the closest pebble</div>
        )}

        <div className="field">
          <div className="lab">Colour <small>{color ? COLORS[color].label : 'Not set'}</small></div>
          <div className="swatches">
            {(Object.keys(COLORS) as ColorKey[]).map((k) => (
              <Fragment key={k}>
                {k === 'green' && <span className="sw-gap" aria-hidden="true" />}
                <button
                  className={'swatch' + (color === k ? ' on' : '')}
                  style={{ background: COLORS[k].hex }}
                  aria-label={COLORS[k].label}
                  aria-pressed={color === k}
                  onClick={() => setColor(color === k ? undefined : k)}
                />
              </Fragment>
            ))}
          </div>
          {(color === 'red' || color === 'black') && care}
        </div>

        <div className="field">
          <div className="lab" id="vol-l">Volume</div>
          <div className="chips" role="group" aria-labelledby="vol-l">
            {VOLUMES.map((v) => (
              <button key={v.key} role="checkbox" aria-checked={volume === v.key} className={'chip' + (volume === v.key ? ' on' : '')} onClick={() => { haptic(); setVolume(volume === v.key ? undefined : v.key) }}>
                {volume === v.key && <CheckIcon />}
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <div className="lab">Pain <small>{pain === 0 ? 'None' : `${pain} out of 5`}</small></div>
          <Seg label="Pain, out of 5" value={pain} onChange={(v) => { haptic(); setPain(v) }} options={[[0, 'None'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]} />
        </div>

        <div className="field">
          <div className="lab">When</div>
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
        </div>

        <button className="linkbtn" onClick={() => setMore((m) => !m)} aria-expanded={more}>
          {more ? <>Fewer details <ChevronUpIcon /></> : <>More details <ChevronDownIcon /></>}
        </button>

        {more && (
          <div className="more">
            <div className="field">
              <div className="lab" id="sym-l">Symptoms</div>
              <div className="chips" role="group" aria-labelledby="sym-l">
                {SYMPTOMS.map((x) => {
                  const on = symptoms.includes(x.key)
                  return (
                    <button key={x.key} role="checkbox" aria-checked={on} className={'chip' + (on ? ' on' : '')} onClick={() => { haptic(); setSymptoms(on ? symptoms.filter((k) => k !== x.key) : [...symptoms, x.key]) }}>
                      {on && <CheckIcon />}
                      {x.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="field">
              <div className="lab" id="cond-l">Conditions</div>
              <div className="chips" role="group" aria-labelledby="cond-l">
                {([['Blood', blood, setBlood], ['Floating', floating, setFloating], ['Smelly', smelly, setSmelly]] as const).map(([label, on, set]) => (
                  <button key={label} role="checkbox" aria-checked={on} className={'chip' + (on ? ' on' : '')} onClick={() => { haptic(); set(!on) }}>
                    {on && <CheckIcon />}
                    {label}
                  </button>
                ))}
              </div>
              {blood && care}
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
    </>
  )
}
