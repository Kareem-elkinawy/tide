import { useRef, useState } from 'react'
import { exportBackup, importBackup } from './backup'
import { DownloadIcon, UploadIcon } from './Icons'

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

      <h2 className="grp-title">Your details</h2>
      <div className="set-card">
        <label className="ctl">
          <span>Your name</span>
          <input className="box" value={name} maxLength={30} placeholder="Optional" onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="ctl">
          <span>Appearance</span>
          <div className="seg small" role="radiogroup" aria-label="Appearance">
            {[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => (
              <button key={v} role="radio" aria-checked={theme === v} className={theme === v ? 'on' : ''} onClick={() => setTheme(v)}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      <h2 className="grp-title">Your data</h2>
      <div className="set-card">
        <button className="act" onClick={exportBackup}>
          <span className="ic"><UploadIcon /></span>
          <span>Back up my data<small>{count} log{count === 1 ? '' : 's'} saved as a file</small></span>
          <span className="chev" aria-hidden="true">›</span>
        </button>
        <button className="act" onClick={() => file.current?.click()}>
          <span className="ic"><DownloadIcon /></span>
          <span>Restore from backup<small>Adds logs from a file. Nothing is deleted.</small></span>
          <span className="chev" aria-hidden="true">›</span>
        </button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
      </div>
      {msg && <p className="msg" role="status">{msg}</p>}

      <h2 className="grp-title">Coming later</h2>
      <div className="soon-card">
        {['Daily reminder', 'Report for my doctor', 'App lock'].map((t) => (
          <div key={t} className="soon-row" aria-disabled="true">
            <span>{t}</span>
            <span className="badge">Soon</span>
          </div>
        ))}
      </div>

      <h2 className="grp-title">About</h2>
      <div className="info">
        <span className="i" aria-hidden="true">i</span>
        <span><b>Your data stays on this phone.</b> Nothing is sent anywhere. Deleting the app or clearing Safari data erases your logs, so back up now and then.</span>
      </div>
      {!standalone && (
        <div className="info">
          <span className="i" aria-hidden="true">i</span>
          <span><b>Install on iPhone.</b> In Safari, tap Share, then Add to Home Screen.</span>
        </div>
      )}
      <p className="version">Tide 1.0</p>
    </div>
  )
}
