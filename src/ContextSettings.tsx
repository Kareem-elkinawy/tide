import { useState } from 'react'
import { Sheet } from './Sheet'
import { XIcon } from './Icons'
import { FOODS, ROWS, addFood, removeFood, toggleFood, toggleRow, useContextPrefs } from './context'

/** Which daily context rows to show, and her own foods. */
export function ContextSettings({ onClose }: { onClose: () => void }) {
  const p = useContextPrefs()
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const add = () => {
    const t = text.trim()
    if (!t) return setErr('Type a name first.')
    if (!addFood(t)) return setErr('That one is already in the list.')
    setText('')
    setErr('')
  }
  const sw = (on: boolean, label: string, onClick: () => void) => (
    <button className="switch-btn" role="switch" aria-checked={on} aria-label={label} onClick={onClick}>
      <span className="switch" aria-hidden="true" data-on={on} />
    </button>
  )
  return (
    <Sheet label="Daily context" onClose={onClose}>
      <div className="sheet-body">
        <h2>Daily context</h2>
        <p className="hint">Turn off anything you don't want to track. Days you already filled in keep their answers.</p>
        <h3 className="grp-title">Rows</h3>
        <div className="set-card">
          {ROWS.map((r) => (
            <div key={r.key} className="ctl">
              <span>{r.label}</span>
              {sw(!p.rowsOff.includes(r.key), `Show ${r.label}`, () => toggleRow(r.key))}
            </div>
          ))}
        </div>
        <h3 className="grp-title">Foods</h3>
        <form className="add-row" onSubmit={(e) => { e.preventDefault(); add() }}>
          <label className="sr" htmlFor="new-food2">New food</label>
          <input id="new-food2" value={text} maxLength={40} placeholder="Add a food" onChange={(e) => { setText(e.target.value); setErr('') }} aria-invalid={!!err || undefined} aria-describedby={err ? 'food2-err' : undefined} />
          <button type="submit">Add</button>
        </form>
        {err && <p className="err" id="food2-err" role="alert">{err}</p>}
        <div className="set-card" style={{ marginTop: 12 }}>
          {p.custom.map((c) => (
            <div key={c.key} className="ctl">
              <span>{c.label}</span>
              <span className="row-actions">
                <button className="icon-btn" onClick={() => removeFood(c.key)} aria-label={`Remove ${c.label}`}><XIcon /></button>
                {sw(!p.hidden.includes(c.key), `Show ${c.label}`, () => toggleFood(c.key))}
              </span>
            </div>
          ))}
          {FOODS.map((f) => (
            <div key={f.key} className="ctl">
              <span>{f.label}</span>
              {sw(!p.hidden.includes(f.key), `Show ${f.label}`, () => toggleFood(f.key))}
            </div>
          ))}
        </div>
      </div>
      <div className="savebar">
        <button className="save" onClick={onClose}>Done</button>
      </div>
    </Sheet>
  )
}
