import { useEffect, useState } from 'react'
import { useLogs } from './db'
import { usePref } from './prefs'
import { PebbleDefs } from './Pebbles'
import { Today } from './Today'
import { History } from './History'
import { Insights } from './Insights'
import { Settings } from './Settings'
import { LogSheet } from './LogSheet'
import { DayDetail } from './DayDetail'
import { Welcome } from './Welcome'
import { Toaster } from './Toast'
import { HistoryIcon, InsightsIcon, SettingsIcon, TodayIcon } from './Icons'
import { dayKey } from './dates'
import type { Log } from './types'

type Tab = 'today' | 'history' | 'insights' | 'settings'
type Editor = { initial?: Log; defaultAt?: number } | null

const TABS: [Tab, string, () => React.JSX.Element][] = [
  ['today', 'Today', TodayIcon],
  ['history', 'History', HistoryIcon],
  ['insights', 'Insights', InsightsIcon],
  ['settings', 'Settings', SettingsIcon],
]

export default function App() {
  const logs = useLogs()
  const [tab, setTab] = useState<Tab>('today')
  const [editor, setEditor] = useState<Editor>(null)
  const [day, setDay] = useState<{ key: string; date: Date } | null>(null)
  const [name, setName] = usePref('name', '')
  const [theme, setTheme] = usePref('theme', 'system')
  const [welcomed, setWelcomed] = usePref('welcomed', '')

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
  }, [theme])

  // Ask the browser not to clear her data when storage runs low.
  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {})
  }, [])

  if (logs === null) return <div className="app" />

  const dayLogs = day ? logs.filter((l) => dayKey(l.at) === day.key) : []

  // Adding to a past day: keep the current time of day, but on that date.
  const defaultForDay = (date: Date) => {
    if (dayKey(date) === dayKey(Date.now())) return undefined
    const d = new Date(date)
    const n = new Date()
    d.setHours(n.getHours(), n.getMinutes(), 0, 0)
    return d.getTime()
  }

  return (
    <div className="app">
      <PebbleDefs />
      <main>
        {tab === 'today' && <Today logs={logs} name={name.trim()} onEdit={(l) => setEditor({ initial: l })} />}
        {tab === 'history' && <History logs={logs} openDay={day?.key ?? null} onDay={(key, date) => setDay({ key, date })} />}
        {tab === 'insights' && <Insights logs={logs} />}
        {tab === 'settings' && <Settings name={name} setName={setName} theme={theme} setTheme={setTheme} count={logs.length} />}
      </main>

      {(tab === 'today' || tab === 'history') && (
        <button className="fab" onClick={() => setEditor({})}>＋ Log</button>
      )}

      <nav className="tabs" aria-label="Main">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
            <Icon />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {day && (
        <DayDetail
          date={day.date}
          logs={dayLogs}
          onClose={() => setDay(null)}
          onEdit={(l) => setEditor({ initial: l })}
          onAdd={() => setEditor({ defaultAt: defaultForDay(day.date) })}
        />
      )}
      {editor && <LogSheet key={editor.initial?.id ?? 'new'} initial={editor.initial} defaultAt={editor.defaultAt} onClose={() => setEditor(null)} />}
      {!welcomed && <Welcome onClose={() => setWelcomed('1')} />}
      <Toaster />
    </div>
  )
}
