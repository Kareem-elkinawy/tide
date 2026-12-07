import { useEffect, useMemo, useState } from 'react'
import { db, useCheckins, useLogs } from './db'
import { usePref } from './prefs'
import { PebbleDefs } from './Pebbles'
import { Home } from './Home'
import { History } from './History'
import { Insights } from './Insights'
import { Profile } from './Profile'
import { LogSheet } from './LogSheet'
import { DayDetail } from './DayDetail'
import { Welcome } from './Welcome'
import { Toaster } from './Toast'
import { LockScreen } from './LockScreen'
import { HistoryIcon, InsightsIcon, TodayIcon } from './Icons'
import { getLock, type LockConfig } from './lock'
import { reminderState } from './reminder'
import { computeStreak, weekDays } from './streak'
import { dayKey } from './dates'
import type { ProfilePrefs } from './Avatar'
import type { Log } from './types'

type Tab = 'home' | 'history' | 'insights'
type Editor = { initial?: Log; defaultAt?: number; presetType?: number } | null

const TABS: [Tab, string, () => React.JSX.Element][] = [
  ['home', 'Home', TodayIcon],
  ['history', 'History', HistoryIcon],
  ['insights', 'Insights', InsightsIcon],
]

export default function App() {
  const logs = useLogs()
  const checkins = useCheckins()
  const [tab, setTab] = useState<Tab>('home')
  const [profileOpen, setProfileOpen] = useState(false)
  const [editor, setEditor] = useState<Editor>(null)
  const [day, setDay] = useState<{ key: string; date: Date } | null>(null)

  const [name, setName] = usePref('name', '')
  const [avatarType, setAvatarType] = usePref('avatarType', '4')
  const [avatarColor, setAvatarColor] = usePref('avatarColor', '#17323A')
  const [showStreak, setShowStreak] = usePref('showStreak', '1')
  const [theme, setTheme] = usePref('theme', 'system')
  const [welcomed, setWelcomed] = usePref('welcomed', '')

  const [lock, setLock] = useState<LockConfig | null>(getLock)
  const [locked, setLocked] = useState(() => getLock() !== null)

  const profile: ProfilePrefs = { name: name.trim(), type: Number(avatarType) || 4, color: avatarColor }
  const setProfile = (p: ProfilePrefs) => {
    setName(p.name)
    setAvatarType(String(p.type))
    setAvatarColor(p.color)
  }

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
  }, [theme])

  // Ask the browser not to clear her data when storage runs low.
  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {})
  }, [])

  // Lock again when she comes back after being away longer than the "Lock after" setting.
  useEffect(() => {
    let hiddenAt = 0
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
        return
      }
      const cfg = getLock()
      if (cfg && hiddenAt && Date.now() - hiddenAt >= cfg.delay * 60000) setLocked(true)
      hiddenAt = 0
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  const todayKey = dayKey(Date.now())
  const loggedDays = useMemo(() => new Set((logs ?? []).map((l) => dayKey(l.at))), [logs])
  const checkinDays = useMemo(() => checkins ?? new Set<string>(), [checkins])
  const streak = useMemo(() => computeStreak(new Set([...loggedDays, ...checkinDays]), todayKey), [loggedDays, checkinDays, todayKey])
  const week = useMemo(() => weekDays(todayKey, loggedDays, checkinDays, streak), [todayKey, loggedDays, checkinDays, streak])

  const toggleCheckin = () => (checkinDays.has(todayKey) ? db.checkins.delete(todayKey) : db.checkins.put({ day: todayKey }))

  // Adding to a past day: keep the current time of day, but on that date.
  const defaultForDay = (date: Date) => {
    if (dayKey(date) === dayKey(Date.now())) return undefined
    const d = new Date(date)
    const n = new Date()
    d.setHours(n.getHours(), n.getMinutes(), 0, 0)
    return d.getTime()
  }

  const ready = logs !== null && checkins !== null
  const dayLogs = day && logs ? logs.filter((l) => dayKey(l.at) === day.key) : []
  const since = logs && logs.length ? Math.min(...logs.map((l) => l.at)) : null
  const reminderNudge = reminderState() === 'ready' && !localStorage.getItem('tide.reminderTime')
  const showFab = !profileOpen && tab !== 'insights'

  return (
    <>
      <div className="app" inert={locked}>
        <PebbleDefs />
        {ready && (
          <>
            <main className={profileOpen ? 'no-tabs' : ''}>
              {profileOpen ? (
                <Profile
                  profile={profile}
                  setProfile={setProfile}
                  theme={theme}
                  setTheme={setTheme}
                  showStreak={showStreak === '1'}
                  setShowStreak={(v) => setShowStreak(v ? '1' : '0')}
                  count={logs.length}
                  since={since}
                  streak={streak}
                  lock={lock}
                  onLockChange={setLock}
                  onBack={() => setProfileOpen(false)}
                />
              ) : (
                <>
                  {tab === 'home' && (
                    <Home
                      logs={logs}
                      profile={profile}
                      onProfile={() => setProfileOpen(true)}
                      onEdit={(l) => setEditor({ initial: l })}
                      onQuick={(type) => setEditor({ presetType: type })}
                      showStreak={showStreak === '1'}
                      streak={streak}
                      week={week}
                      checkedToday={checkinDays.has(todayKey)}
                      onToggleCheckin={toggleCheckin}
                      reminderNudge={reminderNudge}
                    />
                  )}
                  {tab === 'history' && (
                    <History logs={logs} openDay={day?.key ?? null} onDay={(key, date) => setDay({ key, date })} profile={profile} onProfile={() => setProfileOpen(true)} />
                  )}
                  {tab === 'insights' && <Insights logs={logs} profile={profile} onProfile={() => setProfileOpen(true)} />}
                </>
              )}
            </main>

            {showFab && <button className="fab" onClick={() => setEditor({})}>＋ Log</button>}

            {!profileOpen && (
              <nav className="tabs" aria-label="Main">
                {TABS.map(([id, label, Icon]) => (
                  <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
                    <Icon />
                    <span>{label}</span>
                  </button>
                ))}
              </nav>
            )}

            {day && (
              <DayDetail
                date={day.date}
                logs={dayLogs}
                onClose={() => setDay(null)}
                onEdit={(l) => setEditor({ initial: l })}
                onAdd={() => setEditor({ defaultAt: defaultForDay(day.date) })}
              />
            )}
            {editor && (
              <LogSheet
                key={editor.initial?.id ?? `new-${editor.presetType ?? ''}`}
                initial={editor.initial}
                defaultAt={editor.defaultAt}
                presetType={editor.presetType}
                onClose={() => setEditor(null)}
              />
            )}
            {!welcomed && <Welcome onClose={() => setWelcomed('1')} />}
            <Toaster />
          </>
        )}
      </div>
      {locked && lock && <LockScreen cfg={lock} onUnlock={() => setLocked(false)} />}
    </>
  )
}
