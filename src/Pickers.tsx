import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Sheet } from './Sheet'
import { CheckIcon } from './Icons'
import { COLORS, LEGACY_SYMPTOMS, MAX_MINUTES, SYMPTOMS, VOLUMES, type ColorKey, type Volume } from './types'
import { offered, symptomLabel, useSymptomPrefs } from './symptoms'
import { haptic } from './motion'

interface P<T> {
  value: T
  onSave: (v: T) => void
  onClose: () => void
}

/** Symptoms she can tick, each with a short explanation. */
export function SymptomSheet({ value, onSave, onClose }: P<string[]>) {
  const prefs = useSymptomPrefs()
  const [sel, setSel] = useState<string[]>(value)
  // Keep anything already on this log visible, even if it has since been turned off.
  const list = offered(prefs)
  const extra = value.filter((k) => !list.some((s) => s.key === k)).map((k) => ({ key: k, label: symptomLabel(k, prefs), desc: [...SYMPTOMS, ...LEGACY_SYMPTOMS].find((s) => s.key === k)?.desc ?? '' }))
  const all = [...list, ...extra]
  const care = sel.some((k) => [...SYMPTOMS, ...LEGACY_SYMPTOMS].find((s) => s.key === k)?.care)
  const same = sel.length === value.length && sel.every((k) => value.includes(k))
  return (
    <Sheet label="Symptoms" onClose={onClose} dirty={!same}>
      <div className="sheet-body">
        <h2>Symptoms</h2>
        <p className="hint">Tick any you noticed. You can add your own in your profile.</p>
        <div className="sym-list">
          {all.map((s) => {
            const on = sel.includes(s.key)
            return (
              <button
                key={s.key}
                role="checkbox"
                aria-checked={on}
                className={'sym' + (on ? ' on' : '')}
                onClick={() => { haptic(); setSel(on ? sel.filter((k) => k !== s.key) : [...sel, s.key]) }}
              >
                <span className="sym-t">
                  <b>{s.label}</b>
                  {s.desc && <small>{s.desc}</small>}
                </span>
                <span className="tick" aria-hidden="true">{on && <CheckIcon />}</span>
              </button>
            )
          })}
        </div>
        {care && <div className="care" role="note">Blood is worth mentioning to a doctor, especially if it happens again.</div>}
      </div>
      <div className="savebar">
        <button className="save" onClick={() => onSave(sel)}>Save</button>
      </div>
    </Sheet>
  )
}

/** One choice from a short list. Tapping a choice saves it. */
function OneOf<T extends string | number>({ title, hint, options, value, onSave, onClose, round }: P<T | undefined> & { title: string; hint?: string; options: { v: T; label: string; swatch?: string }[]; round?: boolean }) {
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="sheet-body">
        <h2>{title}</h2>
        {hint && <p className="hint">{hint}</p>}
        <div className={'one-of' + (round ? ' round' : '')} role="radiogroup" aria-label={title}>
          {options.map((o) => (
            <button
              key={String(o.v)}
              role="radio"
              aria-checked={value === o.v}
              className={value === o.v ? 'on' : ''}
              onClick={() => { haptic(); onSave(o.v) }}
            >
              {o.swatch && <i style={{ background: o.swatch }} aria-hidden="true" />}
              <span>{o.label}</span>
              {value === o.v && <CheckIcon />}
            </button>
          ))}
        </div>
      </div>
      <div className="savebar">
        {value !== undefined && value !== 0 ? (
          <button className="ghost wide" onClick={() => onSave(undefined as unknown as T)}>Clear</button>
        ) : (
          <button className="ghost wide" onClick={onClose}>Cancel</button>
        )}
      </div>
    </Sheet>
  )
}

export function ColourSheet(p: P<ColorKey | undefined>) {
  return <OneOf {...p} title="Colour" hint="Usual colours first. Green, red and black are worth noting." options={(Object.keys(COLORS) as ColorKey[]).map((k) => ({ v: k, label: COLORS[k].label, swatch: COLORS[k].hex }))} />
}

export function SizeSheet(p: P<Volume | undefined>) {
  return <OneOf {...p} title="Size" options={VOLUMES.map((v) => ({ v: v.key, label: v.label }))} />
}

export function PainSheet({ value, onSave, onClose }: P<number>) {
  return (
    <OneOf<number>
      value={value}
      onSave={(v) => onSave(v ?? 0)}
      onClose={onClose}
      title="Pain"
      hint="How much did it hurt? 1 is mild, 5 is the worst."
      round
      options={[0, 1, 2, 3, 4, 5].map((n) => ({ v: n, label: n === 0 ? 'None' : String(n) }))}
    />
  )
}

const STEP = 12 // pixels between ticks on the ruler
const PRE = 15 // faint ticks before zero, so the ruler never looks cut off at the start
const QUICK = [2, 5, 10, 15, 30]

/** A ruler she slides sideways, plus quick choices. */
export function TimeSheet({ value, onSave, onClose }: P<number | undefined>) {
  const [mins, setMins] = useState(value ?? 5)
  const track = useRef<HTMLDivElement>(null)
  const settling = useRef(false)

  useLayoutEffect(() => {
    if (track.current) track.current.scrollLeft = (mins + PRE) * STEP
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onScroll = () => {
    const el = track.current
    if (!el || settling.current) return
    const v = Math.max(1, Math.min(MAX_MINUTES, Math.round(el.scrollLeft / STEP) - PRE))
    if (v !== mins) {
      if (v % 5 === 0) haptic()
      setMins(v)
    }
  }
  const jump = (v: number) => {
    const n = Math.max(1, Math.min(MAX_MINUTES, v))
    setMins(n)
    const el = track.current
    if (el) {
      settling.current = true
      el.scrollTo({ left: (n + PRE) * STEP, behavior: 'smooth' })
      setTimeout(() => (settling.current = false), 450)
    }
  }
  const onKey = (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]
    if (d) {
      e.preventDefault()
      jump(mins + d)
    }
  }

  return (
    <Sheet label="Time taken" onClose={onClose} dirty={mins !== (value ?? 5)}>
      <div className="sheet-body">
        <h2>Time taken</h2>
        <p className="big-num" aria-hidden="true">{mins} min</p>
        <div className="ruler-wrap">
        <div
          className="ruler"
          ref={track}
          onScroll={onScroll}
          tabIndex={0}
          role="slider"
          aria-label="Minutes"
          aria-valuemin={1}
          aria-valuemax={MAX_MINUTES}
          aria-valuenow={mins}
          aria-valuetext={`${mins} minute${mins === 1 ? '' : 's'}`}
          onKeyDown={onKey}
        >
          <div className="ruler-ticks" aria-hidden="true">
            {Array.from({ length: PRE }, (_, i) => <i key={'p' + i} className={'pre' + ((PRE - i) % 5 === 0 ? ' five' : '')} />)}
            {Array.from({ length: MAX_MINUTES + 1 }, (_, i) => (
              <i key={i} className={i % 10 === 0 ? 'ten' : i % 5 === 0 ? 'five' : ''}>{i % 10 === 0 && i > 0 ? <b>{i}</b> : null}</i>
            ))}
          </div>
        </div>
        <div className="ruler-mark" aria-hidden="true" />
        </div>
        <div className="quick" role="group" aria-label="Quick choices">
          {QUICK.map((q) => (
            <button key={q} className={mins === q ? 'on' : ''} onClick={() => { haptic(); jump(q) }}>{q} min</button>
          ))}
        </div>
        <p className="hint center">Slide the ruler or tap a quick choice. The timer on Today fills this in for you.</p>
      </div>
      <div className="savebar two">
        {value !== undefined && <button className="ghost" onClick={() => onSave(undefined)}>Clear</button>}
        <button className="save" onClick={() => onSave(mins)}>Save</button>
      </div>
    </Sheet>
  )
}
