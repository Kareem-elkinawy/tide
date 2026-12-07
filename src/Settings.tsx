import { useRef, useState } from 'react'
import { exportBackup, importBackup } from './backup'

interface Props {
  name: string
  setName: (v: string) => void
  theme: string
  setTheme: (v: string) => void
  count: number
}

export function Settings({ name, setName, theme, setTheme, count }: Props) {
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone

  async function onImport(f?: File) {
    if (!f) return
    try {
      const added = await importBackup(f)
      setMsg(added === 0 ? 'Nothing new to add. Everything in that file is already here.' : `Added ${added} log${added === 1 ? '' : 's'}.`)
    } catch (e) {
      setMsg((e as Error).message)
    }
    if (file.current) file.current.value = ''
  }

  return (
    <div className="screen">
      <h1 className="title">Settings</h1>

      <div className="grp">
        <label className="li">
          <span>Your name<small>Shown in the greeting</small></span>
          <input className="inline" value={name} maxLength={30} placeholder="Optional" onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="li">
          <span>Appearance</span>
          <div className="seg small" role="radiogroup" aria-label="Appearance">
            {[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => (
              <button key={v} role="radio" aria-checked={theme === v} className={theme === v ? 'on' : ''} onClick={() => setTheme(v)}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="grp">
        <button className="li" onClick={exportBackup}>
          <span>Back up my data<small>Saves a file you can keep ({count} log{count === 1 ? '' : 's'})</small></span>
          <em>Export ›</em>
        </button>
        <button className="li" onClick={() => file.current?.click()}>
          <span>Restore from backup<small>Adds logs from a file. Nothing is deleted.</small></span>
          <em>Import ›</em>
        </button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
        {msg && <p className="msg" role="status">{msg}</p>}
      </div>

      <div className="grp">
        <div className="li"><span>Daily reminder<small>Planned</small></span><em>Soon</em></div>
        <div className="li"><span>Report for my doctor<small>Planned: a PDF of the last 4 weeks</small></span><em>Soon</em></div>
        <div className="li"><span>App lock<small>Planned: PIN or Face ID</small></span><em>Soon</em></div>
      </div>

      <div className="grp">
        <div className="li">
          <span>Your data stays on this phone<small>Nothing is sent anywhere. Back up now and then, because deleting the app or clearing Safari data erases your logs.</small></span>
        </div>
        {!standalone && (
          <div className="li">
            <span>Install on iPhone<small>In Safari, tap the Share button, then Add to Home Screen.</small></span>
          </div>
        )}
        <div className="li"><span>Version</span><em>1.0</em></div>
      </div>
    </div>
  )
}
