import { useEffect, useRef, useState } from 'react'
import { db } from './db'
import { Sheet } from './Sheet'
import { TypesGuide } from './TypesGuide'
import { Pebble, TypeTag } from './Pebbles'
import { showToast } from './Toast'
import { CheckIcon, PlusCircleIcon, WarnIcon } from './Icons'
import { COLORS, TYPES, VOLUMES, needsCare, type Log } from './types'
import { fromInput, toInput } from './dates'
import { haptic } from './motion'
import { symptomLabel, useSymptomPrefs } from './symptoms'
import { ColourSheet, PainSheet, SizeSheet, SymptomSheet, TimeSheet } from './Pickers'

interface Props {
  initial?: Log
  defaultAt?: number
  /** A pebble already chosen. */
  presetType?: number
  /** Minutes from the timer. */
  presetMinutes?: number
  onClose: () => void
}

type Picker = 'symptoms' | 'colour' | 'size' | 'pain' | 'time' | 'type' | null

export const CARE =
  'Worth mentioning to a doctor, especially if it happens again. If there is a lot of blood, it is black and tarry, or you feel dizzy or have strong pain, get medical care now.'

/** The seven pebbles in a row, harder to looser. */
function TypeStrip({ type, onPick, invalid }: { type: number | null; onPick: (n: number) => void; invalid?: boolean }) {
  return (
    <>
      <div
        className={'tstrip' + (invalid ? ' bad' : '')}
        role="radiogroup"
        aria-label="Stool type"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? 'type-err' : undefined}
      >
        {TYPES.map((x) => (
          <button
            key={x.n}
            role="radio"
            aria-checked={type === x.n}
            aria-label={`Type ${x.n}, ${x.name}`}
            className={type === x.n ? 'sel' : ''}
            onClick={() => { if (type !== x.n) haptic(); onPick(x.n) }}
          >
            <Pebble n={x.n} size={30} />
          </button>
        ))}
      </div>
      <div className="tstrip-ends" aria-hidden="true"><span>Harder</span><span>Looser</span></div>
    </>
  )
}

/** The chosen type, large, with its name and what it looks like. */
function TypeHero({ type, onGuide }: { type: number | null; onGuide: () => void }) {
  const t = type ? TYPES[type - 1] : null
  return (
    <div className="hero" aria-live="polite">
      {t ? <Pebble n={t.n} size={96} /> : <span className="hero-empty" aria-hidden="true" />}
      <h3>{t ? `Type ${t.n}` : 'Pick the closest pebble'}</h3>
      {t && <TypeTag n={t.n} />}
      <p>{t ? t.desc : 'Harder ones are on the left, looser ones on the right.'}</p>
      <button className="link" onClick={onGuide}>What do the 7 types mean?</button>
    </div>
  )
}

/** Date and time, as two pills that open the phone's own pickers. */
function When({ at, setAt, onFuture }: { at: number; setAt: (v: number) => void; onFuture: (f: boolean) => void }) {
  const dateVal = toInput(at).slice(0, 10)
  const timeVal = toInput(at).slice(11)
  const change = (date: string, time: string) => {
    if (!date || !time) return
    const v = fromInput(`${date}T${time}`)
    if (Number.isNaN(v)) return
    const now = Date.now()
    onFuture(v > now)
    setAt(Math.min(v, now))
  }
  return (
    <>
      <label className="pill-in">
        <span className="sr">Date</span>
        <input type="date" value={dateVal} max={toInput(Date.now()).slice(0, 10)} onChange={(e) => change(e.target.value, timeVal)} />
      </label>
      <label className="pill-in">
        <span className="sr">Time</span>
        <input type="time" value={timeVal} onChange={(e) => change(dateVal, e.target.value)} />
      </label>
    </>
  )
}

export function LogSheet({ initial, defaultAt, presetType, presetMinutes, onClose }: Props) {
  const [log, setLog] = useState<Log | null>(initial ?? null)
  // Step one, for a new log: type, date and time.
  const [type, setType] = useState<number | null>(presetType ?? null)
  const [at, setAt] = useState(() => defaultAt ?? Date.now())
  const [minutes] = useState<number | undefined>(presetMinutes)
  const [typeErr, setTypeErr] = useState(false)
  const [future, setFuture] = useState(false)
  const [guide, setGuide] = useState(false)
  const [picker, setPicker] = useState<Picker>(null)
  const [justSaved, setJustSaved] = useState(false)
  const [note, setNote] = useState(initial?.note ?? '')
  const strip = useRef<HTMLDivElement>(null)
  const firstAt = useRef(at)
  const prefs = useSymptomPrefs()

  // Step two writes each change straight away, so nothing is lost by closing.
  const logRef = useRef(log)
  logRef.current = log
  const update = async (patch: Partial<Log>) => {
    const cur = logRef.current
    if (!cur?.id) return
    const next: Log = { ...cur, ...patch }
    for (const k of Object.keys(next) as (keyof Log)[]) {
      const v = next[k]
      if (v === undefined || (Array.isArray(v) && v.length === 0)) delete next[k]
    }
    logRef.current = next
    setLog(next)
    await db.logs.put(next)
  }

  // The note is saved a moment after she stops typing, and again when the sheet closes.
  const noteRef = useRef(note)
  noteRef.current = note
  const noteValue = (s: string) => (s.trim() ? s.slice(0, 1000) : undefined)
  useEffect(() => {
    if (!log?.id || noteValue(note) === log.note) return
    const id = setTimeout(() => void update({ note: noteValue(note) }), 500)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note])
  const close = () => {
    const cur = logRef.current
    if (cur?.id && noteValue(noteRef.current) !== cur.note) void update({ note: noteValue(noteRef.current) })
    onClose()
  }

  async function saveNew() {
    if (!type) {
      setTypeErr(true)
      strip.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      strip.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
      return
    }
    haptic()
    const data: Log = { at, type, ...(minutes ? { minutes } : {}) }
    const id = await db.logs.add(data)
    setLog({ ...data, id })
    setJustSaved(true)
    setFuture(false)
  }

  async function remove() {
    const copy = logRef.current!
    await db.logs.delete(copy.id!)
    showToast('Log deleted', { label: 'Undo', run: () => void db.logs.put(copy) })
    onClose()
  }

  if (!log) {
    const dirty = type !== (presetType ?? null) || at !== firstAt.current || minutes !== undefined
    return (
      <>
        <Sheet label="New log" title="How was it?" onClose={onClose} dirty={dirty}>
          <div className="sheet-body">
            <div className="pills">
              <When at={at} setAt={setAt} onFuture={setFuture} />
              {minutes && <span className="pill-in static">{minutes} min</span>}
            </div>
            {future && <div className="err" role="alert"><WarnIcon />That time hasn't happened yet. It was set to now.</div>}
            <TypeHero type={type} onGuide={() => setGuide(true)} />
            <div ref={strip}>
              <TypeStrip type={type} onPick={(n) => { setType(n); setTypeErr(false) }} invalid={typeErr && !type} />
            </div>
            {typeErr && !type && <div className="err" id="type-err" role="alert"><WarnIcon />Pick a type to save this log.</div>}
            <p className="helper">You can add symptoms and more after saving.</p>
          </div>
          <div className="savebar">
            <button className="save" onClick={saveNew}>Save</button>
          </div>
        </Sheet>
        {guide && <TypesGuide onClose={() => setGuide(false)} />}
      </>
    )
  }

  const sym = log.symptoms ?? []
  const chip = (key: Picker, label: string, value: string | null) => (
    <button className={'add-chip' + (value ? ' set' : '')} onClick={() => setPicker(key)} aria-label={value ? `${label}: ${value}. Change` : `Add ${label.toLowerCase()}`}>
      {value ? <CheckIcon /> : <PlusCircleIcon />}
      {value ?? label}
    </button>
  )
  const done = () => setPicker(null)

  return (
    <>
      <Sheet
        label="Log details"
        onClose={close}
        title={
          <div className="ent-head">
            <button className="ent-peb" onClick={() => setPicker('type')} aria-label={`Type ${log.type}. Change type`}>
              <Pebble n={log.type} size={42} />
            </button>
            <div>
              <h2>Type {log.type}</h2>
              <p className="muted">{TYPES[log.type - 1].name}</p>
            </div>
          </div>
        }
      >
        <div className="sheet-body">
          <div className="pills">
            <When at={log.at} setAt={(v) => void update({ at: v })} onFuture={setFuture} />
          </div>
          {future && <div className="err" role="alert"><WarnIcon />That time hasn't happened yet. It was set to now.</div>}
          {justSaved && <p className="saved" role="status"><CheckIcon />Saved. Add more if you like.</p>}

          <div className="add-chips">
            {chip('symptoms', 'Symptoms', sym.length ? (sym.length === 1 ? symptomLabel(sym[0], prefs) : `${symptomLabel(sym[0], prefs)} +${sym.length - 1}`) : null)}
            {chip('colour', 'Colour', log.color ? COLORS[log.color].label : null)}
            {chip('size', 'Size', log.volume ? VOLUMES.find((v) => v.key === log.volume)!.label : null)}
            {chip('pain', 'Pain', log.pain ? `Pain ${log.pain}/5` : null)}
            {chip('time', 'Time taken', log.minutes ? `${log.minutes} min` : null)}
          </div>
          {needsCare(log) && <div className="care" role="note">{CARE}</div>}

          <label className="note-label" htmlFor="note">Note</label>
          <textarea id="note" rows={3} value={note} maxLength={1000} placeholder="Anything worth remembering" onChange={(e) => setNote(e.target.value)} />
          <button className="del" onClick={remove}>Delete this log</button>
        </div>
        <div className="savebar">
          <button className="save" onClick={close}>Done</button>
        </div>
      </Sheet>
      {picker === 'symptoms' && <SymptomSheet value={sym} onSave={(v) => { void update({ symptoms: v }); done() }} onClose={done} />}
      {picker === 'colour' && <ColourSheet value={log.color} onSave={(v) => { void update({ color: v }); done() }} onClose={done} />}
      {picker === 'size' && <SizeSheet value={log.volume} onSave={(v) => { void update({ volume: v }); done() }} onClose={done} />}
      {picker === 'pain' && <PainSheet value={log.pain ?? 0} onSave={(v) => { void update({ pain: v || undefined }); done() }} onClose={done} />}
      {picker === 'time' && <TimeSheet value={log.minutes} onSave={(v) => { void update({ minutes: v }); done() }} onClose={done} />}
      {picker === 'type' && <TypeSheet value={log.type} onSave={(v) => { void update({ type: v }); done() }} onClose={done} onGuide={() => setGuide(true)} />}
      {guide && <TypesGuide onClose={() => setGuide(false)} />}
    </>
  )
}

/** Changing the type of a log already saved. */
function TypeSheet({ value, onSave, onClose, onGuide }: { value: number; onSave: (v: number) => void; onClose: () => void; onGuide: () => void }) {
  const [type, setType] = useState(value)
  return (
    <Sheet label="Type" onClose={onClose} dirty={type !== value}>
      <div className="sheet-body">
        <TypeHero type={type} onGuide={onGuide} />
        <TypeStrip type={type} onPick={setType} />
      </div>
      <div className="savebar">
        <button className="save" onClick={() => onSave(type)}>Save</button>
      </div>
    </Sheet>
  )
}
