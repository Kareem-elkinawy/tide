import { useRef, useState } from 'react'
import { exportBackup, importBackup, lastBackup } from './backup'
import { BellIcon, BuzzIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, ContrastIcon, DocIcon, DownloadIcon, DropIcon, HelpIcon, LockIcon, PencilIcon, PhonePlusIcon, PulseIcon, SlidersIcon, TideMark, TrashIcon, UploadIcon } from './Icons'
import { AboutSheet, HomeScreenSheet } from './AboutSheet'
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
  onReport: () => void
}

const DEFAULT_TIME = '21:00'
const DAY = 864e5
const NUDGE_AFTER = 30 // days without a backup before the card shows
const SNOOZE = 7 // days "Later" hides it for

/** "today", "yesterday", "12 days ago" */
const ago = (t: number) => {
  const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY)
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`
}

const clock = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function Profile({ profile, setProfile, theme, setTheme, count, days, contextDays, since, lock, onLockChange, onBack, onGuide, onReport }: Props) {
  const [ctxOpen, setCtxOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [homeOpen, setHomeOpen] = useState(false)
  const [backedAt, setBackedAt] = useState(lastBackup)
  const [snoozed, setSnoozed] = usePref('backupSnooze', '0')
  const stale = !backedAt || Date.now() - backedAt > NUDGE_AFTER * DAY
  const showNudge = count > 0 && stale && Date.now() > Number(snoozed)
  const backUp = async () => {
    if (await exportBackup()) {
      setBackedAt(lastBackup())
      setMsg('Backup saved.')
    }
  }
  const [confirmDel, setConfirmDel] = useState(false)
  const cp = useContextPrefs()
  const sprefs = useSymptomPrefs()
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
          <Avatar type={profile.type} color={profile.color} size={88} />
          <span className="edit" aria-hidden="true"><PencilIcon /></span>
        </button>
        <h1><button className="name-btn" onClick={() => setEditing(true)}>{profile.name || 'Your profile'}</button></h1>
        {since && <p className="hint">Logging since {new Date(since).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</p>}
      </div>

      <div className="pstats">
        <div><b><CountUp value={count} /></b><span>log{count === 1 ? '' : 's'}</span></div>
        <div><b><CountUp value={days} /></b><span>day{days === 1 ? '' : 's'} logged</span></div>
        <div><b><CountUp value={contextDays} /></b><span>with context</span></div>
      </div>

      {showNudge && (
        <div className="nudge" role="note">
          <b>{backedAt ? `It's been ${ago(backedAt).replace(' ago', '')} since your last backup` : "You haven't backed up yet"}</b>
          <p>If this phone is lost or Safari data is cleared, your logs go with it.</p>
          <div className="nudge-btns">
            <button className="nudge-go" onClick={backUp}>Back up now</button>
            <button className="nudge-later" onClick={() => setSnoozed(String(Date.now() + SNOOZE * DAY))}>Later</button>
          </div>
        </div>
      )}

      <h2 className="grp-title">Tracking</h2>
      <div className="pgrp">
        <button className="prow" onClick={() => setSymOpen(true)}>
          <span className="pic"><PulseIcon /></span>
          <span className="pm">Symptoms<small>{symCount} to choose from</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        <button className="prow" onClick={() => setCtxOpen(true)}>
          <span className="pic"><SlidersIcon /></span>
          <span className="pm">Daily context<small>Sleep, stress, water, food, meds</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        <button className="prow" role="switch" aria-checked={cp.cycle} onClick={() => { haptic(); setCycle(!cp.cycle) }}>
          <span className="pic"><DropIcon /></span>
          <span className="pm">Cycle tracking</span>
          <span className="switch" aria-hidden="true" data-on={cp.cycle} />
        </button>
      </div>

      {rState !== 'unconfigured' && (
        <>
          <h2 className="grp-title">Reminder</h2>
          {rState === 'ready' ? (
            <div className="pgrp">
              <button className="prow" role="switch" aria-checked={rOn} onClick={toggleReminder} disabled={busy}>
                <span className="pic"><BellIcon /></span>
                <span className="pm">Daily reminder{rOn && <small>Every day at {clock(rTime || DEFAULT_TIME)}</small>}</span>
                <span className="switch" aria-hidden="true" data-on={rOn} />
              </button>
              {rOn && (
                <label className="prow">
                  <span className="pic"><ClockIcon /></span>
                  <span className="pm">Time</span>
                  <input className="box" type="time" value={rTime || DEFAULT_TIME} onChange={(e) => changeTime(e.target.value)} />
                </label>
              )}
              {rOn && (
                <button className="prow" onClick={() => run(async () => (await sendTestReminder(), 'Test sent. It should arrive in a few seconds.'))} disabled={busy}>
                  <span className="pic"><BellIcon /></span>
                  <span className="pm">Send a test</span>
                  <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
                </button>
              )}
            </div>
          ) : (
            <p className="pfoot">
              {rState === 'needs-install' && 'Reminders need the Home Screen app. Add Tide to your Home Screen, then open it from there.'}
              {rState === 'blocked' && 'Notifications are blocked. Turn them on in iPhone Settings, under Notifications, then Tide.'}
              {rState === 'unsupported' && "Reminders aren't available in this browser."}
            </p>
          )}
          {rMsg && <p className="msg" role="status">{rMsg}</p>}
        </>
      )}

      <h2 className="grp-title">Privacy</h2>
      <div className="pgrp">
        <button className="prow" onClick={() => setLockOpen(true)}>
          <span className="pic"><LockIcon /></span>
          <span className="pm">App lock</span>
          <span className="val">{lock ? (lock.cred ? 'Face ID' : 'PIN') : 'Off'}</span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
      </div>
      <p className="pfoot">Everything stays on this phone. Nothing is sent anywhere.</p>

      <h2 className="grp-title">Appearance</h2>
      <div className="pgrp">
        <div className="prow">
          <span className="pic"><ContrastIcon /></span>
          <span className="pm">Theme</span>
          <Seg className="small" label="Theme" value={theme} onChange={setTheme} options={[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]} />
        </div>
        <button className="prow" role="switch" aria-checked={haptics === '1'} onClick={() => { setHaptics(haptics === '1' ? '0' : '1'); if (haptics !== '1') haptic() }}>
          <span className="pic"><BuzzIcon /></span>
          <span className="pm">Tap feedback<small>Works on some iPhones</small></span>
          <span className="switch" aria-hidden="true" data-on={haptics === '1'} />
        </button>
      </div>

      <h2 className="grp-title">Your data</h2>
      <div className="pgrp">
        <button className="prow" onClick={backUp}>
          <span className="pic"><UploadIcon /></span>
          <span className="pm">Back up<small className={stale ? 'stale' : ''}>{backedAt ? `Last backed up ${ago(backedAt)}` : 'Never backed up'}</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        <button className="prow" onClick={() => file.current?.click()}>
          <span className="pic"><DownloadIcon /></span>
          <span className="pm">Restore from backup<small>Adds logs from a file</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        <button className="prow" onClick={onReport}>
          <span className="pic"><DocIcon /></span>
          <span className="pm">Doctor report<small>PDF or spreadsheet</small></span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
      </div>
      {msg && <p className="msg" role="status">{msg}</p>}
      <div className="pgrp pdanger">
        <button className="prow" onClick={() => setConfirmDel(true)}>
          <span className="pic"><TrashIcon /></span>
          <span className="pm">Delete all data</span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
      </div>

      <h2 className="grp-title">Help</h2>
      <div className="pgrp">
        <button className="prow" onClick={onGuide}>
          <span className="pic"><HelpIcon /></span>
          <span className="pm">Show the guide again</span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
        {!standalone && (
          <button className="prow" onClick={() => setHomeOpen(true)}>
            <span className="pic"><PhonePlusIcon /></span>
            <span className="pm">Add to Home Screen</span>
            <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
          </button>
        )}
        <button className="prow" onClick={() => setAboutOpen(true)}>
          <span className="pic mark"><TideMark size={32} /></span>
          <span className="pm">About Tide</span>
          <span className="val">1.0</span>
          <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
        </button>
      </div>

      {editing && <EditProfile profile={profile} onSave={setProfile} onClose={() => setEditing(false)} />}
      {ctxOpen && <ContextSettings onClose={() => setCtxOpen(false)} />}
      {confirmDel && (
        <DeleteAll
          count={count}
          onBackup={backUp}
          onCancel={() => setConfirmDel(false)}
          onDelete={async () => {
            await deleteAllData()
            setConfirmDel(false)
            showToast('All data deleted')
          }}
        />
      )}
      {symOpen && <SymptomSettings onClose={() => setSymOpen(false)} />}
      {aboutOpen && <AboutSheet onClose={() => setAboutOpen(false)} />}
      {homeOpen && <HomeScreenSheet onClose={() => setHomeOpen(false)} />}
      {lockOpen && <AppLockSheet cfg={lock} onChange={onLockChange} onClose={() => setLockOpen(false)} />}
    </div>
  )
}
