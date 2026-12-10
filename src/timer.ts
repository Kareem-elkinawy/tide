import { useEffect, useState, useSyncExternalStore } from 'react'

// A stopwatch for how long a visit takes. It is kept on the phone, so it survives leaving the app.
interface State {
  start: number | null // when the current run began, or null while paused or stopped
  acc: number // milliseconds from earlier runs, before a pause
}

const KEY = 'tide.timer'
const listeners = new Set<() => void>()
let cache: State | null = null

function read(): State {
  if (cache) return cache
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    cache = v && typeof v.acc === 'number' ? { start: typeof v.start === 'number' ? v.start : null, acc: v.acc } : { start: null, acc: 0 }
  } catch {
    cache = { start: null, acc: 0 }
  }
  return cache
}
function write(s: State) {
  cache = s
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* private mode */
  }
  listeners.forEach((f) => f())
}

export const timer = {
  start: () => write({ start: Date.now(), acc: read().acc }),
  pause: () => {
    const s = read()
    if (s.start !== null) write({ start: null, acc: s.acc + Date.now() - s.start })
  },
  /** Stops and clears it. Returns whole minutes, at least 1. */
  stop: () => {
    const s = read()
    const ms = s.acc + (s.start !== null ? Date.now() - s.start : 0)
    write({ start: null, acc: 0 })
    return Math.max(1, Math.round(ms / 60000))
  },
  reset: () => write({ start: null, acc: 0 }),
}

export function useTimer() {
  const s = useSyncExternalStore((f) => (listeners.add(f), () => listeners.delete(f)), read)
  const [, tick] = useState(0)
  useEffect(() => {
    if (s.start === null) return
    const id = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [s.start])
  const ms = s.acc + (s.start !== null ? Date.now() - s.start : 0)
  return { running: s.start !== null, started: s.start !== null || s.acc > 0, ms }
}

export const clockStr = (ms: number) => {
  const t = Math.floor(ms / 1000)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const sec = String(t % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
