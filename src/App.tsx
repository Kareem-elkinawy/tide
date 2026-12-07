import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { db, useCheckins, useLogs } from './db'
import { usePref } from './prefs'
import { PebbleDefs } from './Pebbles'
import { Home } from './Home'
import { History } from './History'
import { Insights } from './Insights'
import { Profile } from './Profile'
import { LogSheet } from './LogSheet'
import { Welcome } from './Welcome'
import { Toaster } from './Toast'
import { LockScreen } from './LockScreen'
import { HistoryIcon, InsightsIcon, PlusIcon, TodayIcon } from './Icons'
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

  const mainRef = useRef<HTMLElement>(null)
  const nav = useRef({ profileOpen, tab })
  nav.current = { profileOpen, tab }

  // Each screen remembers its scroll position, so coming back puts her where she was.
  const scrollMemo = useRef<Record<string, number>>({})
  const viewKey = profileOpen ? 'profile' : tab
  const rememberScroll = () => {
    if (mainRef.current) scrollMemo.current[nav.current.profileOpen ? 'profile' : nav.current.tab] = mainRef.current.scrollTop
  }
  const changeTab = (t: Tab) => {
    if (t === nav.current.tab && !nav.current.profileOpen) return
    rememberScroll()
    setTab(t)
  }
  const openProfile = () => {
    rememberScroll()
    setProfileOpen(true)
  }
  const closeProfile = () => {
    rememberScroll()
    setProfileOpen(false)
  }
  const actions = useRef({ closeProfile })
  actions.current = { closeProfile }

  const firstView = useRef(true)
  useLayoutEffect(() => {
    const el = mainRef.current
    if (!el) return
    el.scrollTop = viewKey === 'profile' ? 0 : scrollMemo.current[viewKey] ?? 0
    if (firstView.current) {
      firstView.current = false
      return
    }
    // After the screen changes, screen readers and keyboards start at its heading.
    const h = el.querySelector<HTMLElement>('.view:not([hidden]) h1')
    if (h) {
      h.tabIndex = -1
      h.focus({ preventScroll: true })
    }
  }, [viewKey])

  // Swipe in from the left edge closes the Profile. The tabs have no swipe, so they never fight the system gesture.
  useEffect(() => {
    let startX = 0
    let startY = 0
    let t0 = 0
    let dx = 0
    let armed = false
    let moving = false
    const canGoBack = () => nav.current.profileOpen
    const goBack = () => actions.current.closeProfile()
    const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      armed = t.clientX <= 24 && canGoBack() && !document.querySelector('.dim, .pin')
      moving = false
      dx = 0
      startX = t.clientX
      startY = t.clientY
      t0 = e.timeStamp
    }
    const onMove = (e: TouchEvent) => {
      if (!armed) return
      const t = e.touches[0]
      dx = t.clientX - startX
      const dy = t.clientY - startY
      if (!moving) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        if (dx <= 0 || Math.abs(dy) > dx) return void (armed = false)
        moving = true
      }
      e.preventDefault()
      const el = mainRef.current
      if (el) {
        el.style.transition = 'none'
        el.style.transform = `translateX(${dx}px)`
        el.style.opacity = String(1 - Math.min(0.5, dx / 600))
      }
    }
    const onEnd = (e: TouchEvent) => {
      if (!armed || !moving) return void (armed = false)
      armed = false
      const el = mainRef.current
      const go = dx > 90 || (dx / Math.max(1, e.timeStamp - t0) > 0.5 && dx > 40)
      if (!el) return go ? goBack() : undefined
      const quick = reduce() ? 0 : 180
      el.style.transition = quick ? `transform ${quick}ms ease-out, opacity ${quick}ms` : 'none'
      if (go) {
        el.style.transform = 'translateX(100%)'
        el.style.opacity = '0'
        window.setTimeout(() => {
          goBack()
          el.style.transition = 'none'
          el.style.transform = ''
          el.style.opacity = ''
        }, quick)
      } else {
        el.style.transform = ''
        el.style.opacity = ''
      }
    }
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    document.addEventListener('touchcancel', onEnd)
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onEnd)
    }
  }, [])

  const toggleCheckinFor = (key: string) => (checkinDays.has(key) ? db.checkins.delete(key) : db.checkins.put({ day: key }))

  // Adding to a past day: keep the current time of day, but on that date.
  const defaultForDay = (date: Date) => {
    if (dayKey(date) === dayKey(Date.now())) return undefined
    const d = new Date(date)
    const n = new Date()
    d.setHours(n.getHours(), n.getMinutes(), 0, 0)
    return d.getTime()
  }

  const ready = logs !== null && checkins !== null
  const since = logs && logs.length ? Math.min(...logs.map((l) => l.at)) : null
  const reminderNudge = reminderState() === 'ready' && !localStorage.getItem('tide.reminderTime')
  const showFab = !profileOpen && tab === 'home'

  return (
    <>
      <div className="app" inert={locked}>
        <PebbleDefs />
        {ready && (
          <>
            <main ref={mainRef} className={profileOpen ? 'no-tabs' : ''}>
              {profileOpen && (
                <div className="view">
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
                    onBack={closeProfile}
                  />
                </div>
              )}
              <div className="view" hidden={profileOpen || tab !== 'home'}>
                <Home
                  logs={logs}
                  profile={profile}
                  onProfile={openProfile}
                  onEdit={(l) => setEditor({ initial: l })}
                  onQuick={(type) => setEditor({ presetType: type })}
                  showStreak={showStreak === '1'}
                  streak={streak}
                  week={week}
                  checkedToday={checkinDays.has(todayKey)}
                  onToggleCheckin={() => toggleCheckinFor(todayKey)}
                  reminderNudge={reminderNudge}
                />
              </div>
              <div className="view" hidden={profileOpen || tab !== 'history'}>
                <History
                  logs={logs}
                  checkins={checkinDays}
                  profile={profile}
                  onProfile={openProfile}
                  onEdit={(l) => setEditor({ initial: l })}
                  onAdd={(date) => setEditor({ defaultAt: defaultForDay(date) })}
                  onToggleCheckin={toggleCheckinFor}
                />
              </div>
              <div className="view" hidden={profileOpen || tab !== 'insights'}>
                <Insights logs={logs} profile={profile} onProfile={openProfile} />
              </div>
            </main>

            {showFab && <button className="fab" onClick={() => setEditor({})}><PlusIcon /> Log</button>}

            {!profileOpen && (
              <nav className="tabs" aria-label="Main">
                {TABS.map(([id, label, Icon]) => (
                  <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => changeTab(id)}>
                    <Icon />
                    <span>{label}</span>
                  </button>
                ))}
              </nav>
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
