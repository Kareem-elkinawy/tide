import { useState } from 'react'
import { Sheet } from './Sheet'
import { CheckIcon, PlusIcon } from './Icons'
import { longDay } from './dates'
import { haptic } from './motion'
import { PERIOD, SLEEP, STRESS, WATER, addFood, readContextPrefs, offeredFoods, foodLabel, saveDay, useContextPrefs, type DayContext } from './context'

/** One choice from a short row. Tapping the chosen one again clears it. */
function Choice<T extends number>({ label, options, value, onChange }: { label: string; options: readonly string[]; value: T | undefined; onChange: (v: T | undefined) => void }) {
  return (
    <div className="grp">
      <div className="grp-l" id={`l-${label}`}>{label}</div>
      <div className="choice" role="radiogroup" aria-labelledby={`l-${label}`} style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        {options.map((o, i) => (
          <button
            key={o}
            role="radio"
            aria-checked={value === i}
            className={value === i ? 'on' : ''}
            onClick={() => { haptic(); onChange(value === i ? undefined : (i as T)) }}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}

export function ContextSheet({ day, initial, onClose }: { day: string; initial?: DayContext; onClose: () => void }) {
  const prefs = useContextPrefs()
  const [c, setC] = useState<DayContext>(initial ?? { day })
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const set = (patch: Partial<DayContext>) => setC((x) => ({ ...x, ...patch }))
  const on = (row: string) => !prefs.rowsOff.includes(row)
  const foods = c.foods ?? []
  // Foods already on this day stay visible even if she has since hidden them.
  const list = [...offeredFoods(prefs), ...foods.filter((k) => !offeredFoods(prefs).some((f) => f.key === k)).map((k) => ({ key: k, label: foodLabel(k, prefs) }))]
  const [y, m, d] = day.split('-').map(Number)
  const dirty = JSON.stringify(c) !== JSON.stringify(initial ?? { day })

  const addOwn = () => {
    const t = text.trim()
    if (!t) return setErr('Type a name first.')
    if (!addFood(t)) return setErr('That one is already in the list.')
    const added = readContextPrefs().custom.slice(-1)[0]
    if (added) set({ foods: [...foods, added.key] })
    setText('')
    setErr('')
    setAdding(false)
  }

  return (
    <Sheet label="A little context" onClose={onClose} dirty={dirty}>
      <div className="sheet-body">
        <h2>A little context</h2>
        <p className="hint">{longDay(new Date(y, m - 1, d))}. Skip anything you like.</p>

        {on('sleep') && <Choice label="Sleep last night" options={SLEEP} value={c.sleep} onChange={(v) => set({ sleep: v })} />}
        {on('stress') && <Choice label="Stress" options={STRESS} value={c.stress} onChange={(v) => set({ stress: v })} />}
        {on('water') && <Choice label="Water" options={WATER} value={c.water} onChange={(v) => set({ water: v })} />}

        {on('food') && (
          <div className="grp">
            <div className="grp-l" id="l-food">Food <small>Tick any</small></div>
            <div className="ch" role="group" aria-labelledby="l-food">
              {list.map((f) => {
                const sel = foods.includes(f.key)
                return (
                  <button key={f.key} role="checkbox" aria-checked={sel} className={sel ? 'on' : ''} onClick={() => { haptic(); set({ foods: sel ? foods.filter((k) => k !== f.key) : [...foods, f.key] }) }}>
                    {sel && <CheckIcon />}
                    {f.label}
                  </button>
                )
              })}
              {!adding && (
                <button className="add" onClick={() => setAdding(true)}>
                  <PlusIcon /> Your own
                </button>
              )}
            </div>
            {adding && (
              <form className="add-row" onSubmit={(e) => { e.preventDefault(); addOwn() }}>
                <label className="sr" htmlFor="new-food">New food</label>
                <input id="new-food" autoFocus value={text} maxLength={40} placeholder="For example, beans" onChange={(e) => { setText(e.target.value); setErr('') }} aria-invalid={!!err || undefined} aria-describedby={err ? 'food-err' : undefined} />
                <button type="submit">Add</button>
              </form>
            )}
            {err && <p className="err" id="food-err" role="alert">{err}</p>}
          </div>
        )}

        {on('meds') && (
          <div className="grp">
            <div className="grp-l">Meds</div>
            <button className="rowsw" role="switch" aria-checked={c.meds === true} onClick={() => { haptic(); set({ meds: c.meds === true ? false : true }) }}>
              <span>Took my usual meds</span>
              <span className="switch" aria-hidden="true" data-on={c.meds === true} />
            </button>
            <label className="sr" htmlFor="meds-note">Meds note</label>
            <input id="meds-note" className="line-in" value={c.medsNote ?? ''} maxLength={300} placeholder="Anything new? (optional)" onChange={(e) => set({ medsNote: e.target.value })} />
          </div>
        )}

        {prefs.cycle && <Choice label="Period" options={PERIOD} value={c.period} onChange={(v) => set({ period: v })} />}
      </div>
      <div className="savebar">
        <button className="save" onClick={async () => { haptic(); await saveDay(c); onClose() }}>Save</button>
      </div>
    </Sheet>
  )
}

