import { useState } from 'react'
import { Sheet } from './Sheet'
import { XIcon } from './Icons'
import { SYMPTOMS } from './types'
import { addCustom, removeCustom, toggleHidden, useSymptomPrefs } from './symptoms'

/** Add her own symptoms, and turn off ones she never uses. */
export function SymptomSettings({ onClose }: { onClose: () => void }) {
  const prefs = useSymptomPrefs()
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const add = () => {
    const t = text.trim()
    if (!t) return setErr('Type a name first.')
    if (!addCustom(t)) return setErr('That one is already in the list.')
    setText('')
    setErr('')
  }
  const row = (key: string, label: string, desc: string, custom: boolean) => {
    const on = !prefs.hidden.includes(key)
    return (
      <div key={key} className="ctl">
        <span>{label}{desc && <small>{desc}</small>}</span>
        <span className="row-actions">
          {custom && (
            <button className="icon-btn" onClick={() => removeCustom(key)} aria-label={`Remove ${label}`}><XIcon /></button>
          )}
          <button className="switch-btn" role="switch" aria-checked={on} aria-label={`Show ${label}`} onClick={() => toggleHidden(key)}>
            <span className="switch" aria-hidden="true" data-on={on} />
          </button>
        </span>
      </div>
    )
  }
  return (
    <Sheet label="Symptoms" onClose={onClose}>
      <div className="sheet-body">
        <h2>Symptoms</h2>
        <p className="hint">Turned-off symptoms stay on logs that already have them.</p>
        <form className="add-row" onSubmit={(e) => { e.preventDefault(); add() }}>
          <label className="sr" htmlFor="new-sym">New symptom</label>
          <input id="new-sym" value={text} maxLength={40} placeholder="Add a symptom" onChange={(e) => { setText(e.target.value); setErr('') }} aria-describedby={err ? 'sym-err' : undefined} aria-invalid={!!err || undefined} />
          <button type="submit">Add</button>
        </form>
        {err && <p className="err" id="sym-err" role="alert">{err}</p>}
        {prefs.custom.length > 0 && (
          <>
            <h3 className="grp-title">Yours</h3>
            <div className="set-card">{prefs.custom.map((c) => row(c.key, c.label, '', true))}</div>
          </>
        )}
        <h3 className="grp-title">Built in</h3>
        <div className="set-card">{SYMPTOMS.map((s) => row(s.key, s.label, s.desc, false))}</div>
      </div>
      <div className="savebar">
        <button className="save" onClick={onClose}>Done</button>
      </div>
    </Sheet>
  )
}
