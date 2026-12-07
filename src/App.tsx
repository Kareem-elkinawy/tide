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
import { SOFT, SPRING, haptic, play, reduced } from './motion'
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
const ORDER: Tab[] = ['home', 'history', 'insights']
const PARALLAX = 0.22 // how far the screen underneath drifts while the Profile slides over it

/** A screen arriving: it slides in from the side she is heading to, and its cards rise one after another. */
function enterView(el: HTMLElement, dir: number) {
  if (dir) play(el, [{ transform: `translateX(${dir * 48}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 460, SOFT)
  ;[...el.querySelectorAll<HTMLElement>('.screen > *')].slice(1, 7).forEach((k, i) => {
    play(k, [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 480, SOFT, { delay: 70 + i * 45, fill: 'backwards' })
  })
}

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

  const ready = logs !== null && checkins !== null
  const mainRef = useRef<HTMLElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const pillX = useRef<number | null>(null)
  const nav = useRef({ profileOpen, tab })
  nav.current = { profileOpen, tab }
  const prevTab = useRef<Tab>('home')
  const mainAnim = useRef<Animation | null>(null)
  const closing = useRef(false)
  const opener = useRef<HTMLElement | null>(null)

  // Each tab remembers its scroll position, so coming back puts her where she was.
  const scrollMemo = useRef<Record<string, number>>({})
  const rememberScroll = () => {
    if (mainRef.current) scrollMemo.current[nav.current.tab] = mainRef.current.scrollTop
  }
  const changeTab = (t: Tab) => {
    if (t === nav.current.tab) return
    rememberScroll()
    haptic()
    setTab(t)
  }

  // The Profile is a layer that slides over the tabs, which stay underneath and drift a little.
  const openProfile = () => {
    if (nav.current.profileOpen) return
    opener.current = document.activeElement as HTMLElement | null
    rememberScroll()
    haptic()
    setProfileOpen(true)
  }
  const finishClose = () => {
    closing.current = false
    mainAnim.current?.cancel()
    mainAnim.current = null
    setProfileOpen(false)
  }
  const closeProfile = () => {
    if (!nav.current.profileOpen || closing.current) return
    closing.current = true
    const layer = layerRef.current
    if (!layer || reduced()) return finishClose()
    mainAnim.current?.cancel()
    play(mainRef.current, [{ transform: `translateX(${-PARALLAX * 100}%)`, opacity: 0.85 }, { transform: 'none', opacity: 1 }], 300, SOFT)
    const a = play(layer, [{ transform: 'none' }, { transform: 'translateX(100%)' }], 280, 'cubic-bezier(.5,0,.8,.4)', { fill: 'forwards' })
    if (a) a.onfinish = finishClose
    else finishClose()
  }
  const actions = useRef({ closeProfile, finishClose })
  actions.current = { closeProfile, finishClose }

  // Opening the Profile: it slides in, Home drifts back, and focus moves to its heading.
  const wasOpen = useRef(false)
  useLayoutEffect(() => {
    if (profileOpen) {
      wasOpen.current = true
      play(layerRef.current, [{ transform: 'translateX(100%)' }, { transform: 'none' }], 440, SOFT)
      mainAnim.current = play(mainRef.current, [{ transform: 'none', opacity: 1 }, { transform: `translateX(${-PARALLAX * 100}%)`, opacity: 0.85 }], 440, SOFT, { fill: 'forwards' })
      const h = layerRef.current?.querySelector<HTMLElement>('h1')
      if (h) {
        h.tabIndex = -1
        h.focus({ preventScroll: true })
      }
    } else if (wasOpen.current) {
      wasOpen.current = false
      const o = opener.current
      if (o && document.contains(o)) o.focus({ preventScroll: true })
    }
  }, [profileOpen])

  // Swipe in from the left edge closes the Profile. It follows the finger and Home slides back under it.
  useEffect(() => {
    let startX = 0
    let startY = 0
    let t0 = 0
    let dx = 0
    let armed = false
    let moving = false
    const W = () => mainRef.current?.offsetWidth || innerWidth

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      armed = t.clientX <= 24 && nav.current.profileOpen && !closing.current && !document.querySelector('.dim, .pin')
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
        mainAnim.current?.cancel()
      }
      e.preventDefault()
      const layer = layerRef.current
      const main = mainRef.current
      if (layer) layer.style.transform = `translateX(${dx}px)`
      if (main) {
        main.style.transform = `translateX(${-PARALLAX * W() * (1 - Math.min(1, dx / W()))}px)`
        main.style.opacity = String(0.85 + 0.15 * Math.min(1, dx / W()))
      }
    }
    const onEnd = (e: TouchEvent) => {
      if (!armed || !moving) return void (armed = false)
      armed = false
      const layer = layerRef.current
      const main = mainRef.current
      const go = dx > 90 || (dx / Math.max(1, e.timeStamp - t0) > 0.5 && dx > 40)
      const from = dx
      if (layer) layer.style.transform = ''
      if (main) {
        main.style.transform = ''
        main.style.opacity = ''
      }
      if (go) {
        closing.current = true
        const a = play(layer, [{ transform: `translateX(${from}px)` }, { transform: 'translateX(100%)' }], 200, 'ease-out', { fill: 'forwards' })
        play(main, [{ transform: `translateX(${-PARALLAX * W() * (1 - Math.min(1, from / W()))}px)`, opacity: 0.85 }, { transform: 'none', opacity: 1 }], 200, 'ease-out')
        if (a) a.onfinish = () => actions.current.finishClose()
        else actions.current.finishClose()
      } else {
        play(layer, [{ transform: `translateX(${from}px)` }, { transform: 'translateX(-8px)', offset: 0.55 }, { transform: 'none' }], 420, SOFT)
        mainAnim.current = play(main, [{ transform: `translateX(${-PARALLAX * W() * (1 - Math.min(1, from / W()))}px)`, opacity: 0.85 }, { transform: `translateX(${-PARALLAX * 100}%)`, opacity: 0.85 }], 300, SOFT, { fill: 'forwards' })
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

  // Changing tab: restore where she was, slide the new screen in from the side she is heading to, move focus to its heading.
  const first = useRef(true)
  useLayoutEffect(() => {
    const el = mainRef.current
    if (!el || !ready) return
    el.scrollTop = scrollMemo.current[tab] ?? 0
    const view = el.querySelector<HTMLElement>('.view:not([hidden])')
    if (first.current) {
      first.current = false
      if (view) enterView(view, 0)
      return
    }
    const dir = Math.sign(ORDER.indexOf(tab) - ORDER.indexOf(prevTab.current))
    prevTab.current = tab
    if (view) enterView(view, dir)
    const h = view?.querySelector<HTMLElement>('h1')
    if (h) {
      h.tabIndex = -1
      h.focus({ preventScroll: true })
    }
  }, [tab, ready])

  // The tab bar's yellow pill glides to the chosen tab and stretches a little on the way.
  useLayoutEffect(() => {
    const placePill = (animate: boolean) => {
      const navEl = navRef.current
      const pill = pillRef.current
      if (!navEl || !pill) return
      const btn = navEl.querySelectorAll<HTMLElement>('button')[ORDER.indexOf(nav.current.tab)]
      if (!btn || !btn.offsetWidth) return
      const to = btn.offsetLeft
      const from = pillX.current
      pill.style.width = `${btn.offsetWidth}px`
      pill.style.transform = `translateX(${to}px)`
      if (animate && from !== null && from !== to) {
        play(pill, [{ transform: `translateX(${from}px) scaleX(1)` }, { transform: `translateX(${(from + to) / 2}px) scaleX(1.28)`, offset: 0.5 }, { transform: `translateX(${to}px) scaleX(1)` }], 480, SPRING)
        play(btn.querySelector('svg'), [{ transform: 'scale(.78)' }, { transform: 'scale(1.18)', offset: 0.55 }, { transform: 'scale(1)' }], 440, SPRING)
      }
      pillX.current = to
    }
    placePill(true)
    const navEl = navRef.current
    if (!navEl) return
    const ro = new ResizeObserver(() => placePill(false))
    ro.observe(navEl)
    return () => ro.disconnect()
  }, [tab, ready])

  const toggleCheckinFor = (key: string) => (checkinDays.has(key) ? db.checkins.delete(key) : db.checkins.put({ day: key }))

  // Adding to a past day: keep the current time of day, but on that date.
  const defaultForDay = (date: Date) => {
    if (dayKey(date) === dayKey(Date.now())) return undefined
    const d = new Date(date)
    const n = new Date()
    d.setHours(n.getHours(), n.getMinutes(), 0, 0)
    return d.getTime()
  }

  const since = logs && logs.length ? Math.min(...logs.map((l) => l.at)) : null
  const reminderNudge = reminderState() === 'ready' && !localStorage.getItem('tide.reminderTime')
  const showFab = tab === 'home'

  return (
    <>
      <div className="app" inert={locked}>
        <PebbleDefs />
        {ready && (
          <>
            <main ref={mainRef} inert={profileOpen}>
              <div className="view" hidden={tab !== 'home'}>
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
              <div className="view" hidden={tab !== 'history'}>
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
              <div className="view" hidden={tab !== 'insights'}>
                <Insights logs={logs} profile={profile} onProfile={openProfile} active={tab === 'insights' && !profileOpen} />
              </div>
            </main>

            {showFab && (
              <button className="fab" onClick={() => setEditor({})} inert={profileOpen}>
                <PlusIcon /> Log
              </button>
            )}

            <nav className="tabs" aria-label="Main" ref={navRef} inert={profileOpen}>
              <span className="pill" ref={pillRef} aria-hidden="true" />
              {TABS.map(([id, label, Icon]) => (
                <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => changeTab(id)}>
                  <Icon />
                  <span>{label}</span>
                </button>
              ))}
            </nav>

            {profileOpen && (
              <div className="layer" ref={layerRef}>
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
