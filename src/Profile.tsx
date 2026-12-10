import { useRef, useState } from 'react'
import { exportBackup, importBackup } from './backup'
import { BellIcon, ChevronLeftIcon, ChevronRightIcon, DownloadIcon, PencilIcon, UploadIcon } from './Icons'
import { Avatar, type ProfilePrefs } from './Avatar'
import { EditProfile } from './EditProfile'
import { AppLockSheet } from './AppLockSheet'
import { usePref } from './prefs'
import { Seg } from './Seg'
import { CountUp } from './CountUp'
import { haptic } from './motion'
import { disableReminder, enableReminder, reminderIsOn, reminderState, sendTestReminder, syncReminder } from './reminder'
import type { LockConfig } from './lock'
import { SymptomSettings } from './SymptomSettings'
import { ContextSettings } from './ContextSettings'
import { setCycle, useContextPrefs } from './context'
import { deleteAllData } from './backup'
import { showToast } from './Toast'
import { offered, useSymptomPrefs } from './symptoms'
import { DeleteAll } from './DeleteAll'

interface Props {
  profile: ProfilePrefs
  setProfile: (p: ProfilePrefs) => void
  theme: string
  setTheme: (v: string) => void
  count: number
  days: number
  contextDays: number
  since: number | null
  lock: LockConfig | null
  onLockChange: (cfg: LockConfig | null) => void
  onBack: () => void
  onGuide: () => void
}

const DEFAULT_TIME = '21:00'

const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function Profile({ profile, setProfile, theme, setTheme, count, days, contextDays, since, lock, onLockChange, onBack, onGuide }: Props) {
  const [ctxOpen, setCtxOpen] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const cp = useContextPrefs()
  const sprefs = useSymptomPrefs()
  const own = cp.custom.length + sprefs.custom.length
  const [symOpen, setSymOpen] = useState(false)
  const symCount = offered(sprefs).length
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [editing, setEditing] = useState(false)
  const [lockOpen, setLockOpen] = useState(false)
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone

  const [haptics, setHaptics] = usePref('haptics', '1')
  const [rTime, setRTime] = usePref('reminderTime', '')
  const [rMsg, setRMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const rState = reminderState()
  const rOn = rTime !== '' && reminderIsOn()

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

  async function run(action: () => Promise<string | void>) {
    if (busy) return
    setBusy(true)
    setRMsg('')
    try {
      const done = await action()
      if (done) setRMsg(done)
    } catch (e) {
      setRMsg((e as Error).message)
    }
    setBusy(false)
  }

  // Called straight from the tap, so iPhone allows the notification permission question.
  const toggleReminder = () =>
    run(async () => {
      if (rOn) {
        await disableReminder()
        setRTime('')
        return 'Reminder is off.'
      }
      const t = rTime || DEFAULT_TIME
      await enableReminder(t)
      setRTime(t)
      return `Reminder is on for ${clock(t)}.`
    })

  const changeTime = (t: string) => {
    if (!t) return
    setRTime(t)
    if (rOn) run(async () => (await syncReminder(t), `Reminder set for ${clock(t)}.`))
  }

  return (
    <div className="screen">
      <button className="back" onClick={onBack}><ChevronLeftIcon /> Back</button>

      <div className="head">
        <button className="avatar-big" onClick={() => setEditing(true)} aria-label="Edit your profile">
          <Avatar type={profile.type} color={profile.color} size={92} />
          <span className="edit" aria-hidden="true"><PencilIcon /></span>
        </button>
        <h1>{profile.name || 'Your profile'}</h1>
        {since && <p className="hint">Logging since {new Date(since).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</p>}
      </div>

      <div className="stats3 two">
        <div><b><CountUp value={count} /></b><span>log{count === 1 ? '' : 's'}</span></div>
        <div><b><CountUp value={days} /></b><span>day{days === 1 ? '' : 's'} with logs</span></div>
      </div>

      <h2 className="grp-title">Tracking</h2>
      <div className="set-card">
        <button className="ctl" onClick={() => setSymOpen(true)}>
          <span>Symptoms<small>{symCount} to choose from. Add your own or hide ones you don't need.</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        <button className="ctl" onClick={() => setCtxOpen(true)}>
          <span>Daily context<small>Sleep, stress, water, food and meds. Add your own foods.</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        <button className="ctl" role="switch" aria-checked={cp.cycle} onClick={() => { haptic(); setCycle(!cp.cycle) }}>
          <span>Cycle tracking<small>Mark period days in your daily context</small></span>
          <span className="switch" aria-hidden="true" data-on={cp.cycle} />
        </button>
      </div>

      {rState !== 'unconfigured' && (
        <>
          <h2 className="grp-title">Reminder</h2>
          {rState === 'ready' ? (
            <div className="set-card">
              <button className="ctl" role="switch" aria-checked={rOn} onClick={toggleReminder} disabled={busy}>
                <span>Daily reminder<small>{rOn ? `Every day at ${clock(rTime || DEFAULT_TIME)}` : 'Off'}</small></span>
                <span className="switch" aria-hidden="true" data-on={rOn} />
              </button>
              {rOn && <label className="ctl">
                <span>Time</span>
                <input className="box" type="time" value={rTime || DEFAULT_TIME} onChange={(e) => changeTime(e.target.value)} />
              </label>}
              {rOn && (
                <button className="act" onClick={() => run(async () => (await sendTestReminder(), 'Test sent. It should arrive in a few seconds.'))} disabled={busy}>
                  <span className="ic"><BellIcon /></span>
                  <span>Send a test reminder<small>Checks that notifications reach this phone</small></span>
                  <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
                </button>
              )}
            </div>
          ) : (
            <div className="info">
              <span className="i" aria-hidden="true">i</span>
              <span>
                {rState === 'needs-install' && <><b>Reminders need the home screen app.</b> In Safari, tap Share, then Add to Home Screen, and open Tide from there.</>}
                {rState === 'blocked' && <><b>Notifications are blocked.</b> Turn them on in iPhone Settings, under Notifications, then Tide.</>}
                {rState === 'unsupported' && <><b>Reminders are not available here.</b> This browser can't receive notifications from Tide.</>}
              </span>
            </div>
          )}
          {rMsg && <p className="msg" role="status">{rMsg}</p>}
        </>
      )}

      <h2 className="grp-title">Privacy</h2>
      <div className="set-card">
        <button className="ctl" onClick={() => setLockOpen(true)}>
          <span>App lock<small>{lock ? (lock.cred ? 'On, with PIN and Face ID' : 'On, with a PIN') : 'Off'}</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
      </div>

      <h2 className="grp-title">Looks</h2>
      <div className="set-card">
        <div className="ctl">
          <span>Appearance</span>
          <Seg
            className="small"
            label="Appearance"
            value={theme}
            onChange={setTheme}
            options={[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]}
          />
        </div>
        <button className="ctl" role="switch" aria-checked={haptics === '1'} onClick={() => { setHaptics(haptics === '1' ? '0' : '1'); if (haptics !== '1') haptic() }}>
          <span>Tap feedback<small>A small tap when you press things. Works on some iPhones.</small></span>
          <span className="switch" aria-hidden="true" data-on={haptics === '1'} />
        </button>
      </div>

      <h2 className="grp-title">Your data</h2>
      <div className="set-card">
        <div className="ctl"><span>Logs</span><span className="val">{count}</span></div>
        <div className="ctl"><span>Days with context</span><span className="val">{contextDays}</span></div>
        <div className="ctl"><span>Your own symptoms and foods</span><span className="val">{own}</span></div>
        <button className="act" onClick={exportBackup}>
          <span className="ic"><UploadIcon /></span>
          <span>Back up my data<small>{count} log{count === 1 ? '' : 's'} saved as a file</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        <button className="act" onClick={() => file.current?.click()}>
          <span className="ic"><DownloadIcon /></span>
          <span>Restore from backup<small>Adds logs from a file. Nothing is deleted.</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
      </div>
      {msg && <p className="msg" role="status">{msg}</p>}
      <div className="set-card danger-card">
        <button className="ctl" onClick={() => setConfirmDel(true)}>
          <span className="danger-t">Delete all data</span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
      </div>
      <p className="hint small-note">Everything stays on this phone. Back up before deleting if you might want it later.</p>

      <h2 className="grp-title">About</h2>
      <div className="set-card">
        <button className="ctl" onClick={onGuide}>
          <span>Show the guide again<small>The four welcome pages from the first time</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
      </div>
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

      {editing && <EditProfile profile={profile} onSave={setProfile} onClose={() => setEditing(false)} />}
      {ctxOpen && <ContextSettings onClose={() => setCtxOpen(false)} />}
      {confirmDel && (
        <DeleteAll
          count={count}
          onBackup={exportBackup}
          onCancel={() => setConfirmDel(false)}
          onDelete={async () => {
            await deleteAllData()
            setConfirmDel(false)
            showToast('All data deleted')
          }}
        />
      )}
      {symOpen && <SymptomSettings onClose={() => setSymOpen(false)} />}
      {lockOpen && <AppLockSheet cfg={lock} onChange={onLockChange} onClose={() => setLockOpen(false)} />}
    </div>
  )
}
