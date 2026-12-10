import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CheckIcon } from './Icons'
import { OUT, SOFT, SPRING, haptic, play } from './motion'

interface ToastData {
  id: number
  msg: string
  action?: { label: string; run: () => void }
  leaving?: boolean
}

let current: ToastData | null = null
let timer: number | undefined
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

/** Shows a short message just above the tab bar. With an action it stays a little longer. She can drag it down to close it. */
export function showToast(msg: string, action?: ToastData['action']) {
  current = { id: Date.now() + Math.random(), msg, action }
  emit()
  if (!action) haptic()
  clearTimeout(timer)
  timer = window.setTimeout(hide, action ? 6000 : 4000)
}

/** Pauses the countdown while her finger is on the message, and restarts it after. */
function hold(on: boolean) {
  clearTimeout(timer)
  if (!on && current) timer = window.setTimeout(hide, 3000)
}

/** Removes the message straight away, once it has been dragged off. */
function dropNow() {
  clearTimeout(timer)
  current = null
  emit()
}

function hide() {
  clearTimeout(timer)
  if (!current) return
  const id = current.id
  current = { ...current, leaving: true }
  emit()
  window.setTimeout(() => {
    if (current?.id === id) {
      current = null
      emit()
    }
  }, 240)
}

export function Toaster() {
  const [, tick] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const check = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  }, [])

  const t = current
  const id = t?.id

  // In: springs up from below and the check pops. Out: drops away.
  useLayoutEffect(() => {
    if (!id) return
    play(box.current, [{ transform: 'translateY(32px) scale(.9)', opacity: 0 }, { transform: 'translateY(-4px) scale(1.02)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 520, SOFT)
    play(check.current, [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'scale(1)' }], 520, SPRING, { delay: 150, fill: 'backwards' })
  }, [id])
  const leaving = !!t?.leaving

  // Drag down to close. The message follows the finger; let go far enough down, or flick it, and it slides away.
  // Otherwise it springs back. A drag starts only after the finger moves a little, so tapping Undo still works.
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = box.current
    if (!el || leaving) return
    const startY = e.clientY
    const startX = e.clientX
    let dy = 0
    let dragging = false
    const samples: [number, number][] = [[e.timeStamp, startY]] // recent finger positions, to tell a flick from a slow drag
    hold(true)
    const move = (ev: PointerEvent) => {
      const raw = ev.clientY - startY
      if (!dragging) {
        if (Math.abs(raw) < 6 || Math.abs(raw) < Math.abs(ev.clientX - startX)) return
        dragging = true
        el.getAnimations().forEach((a) => a.cancel())
        try {
          el.setPointerCapture(ev.pointerId)
        } catch {
          /* still works without capture */
        }
      }
      ev.preventDefault()
      samples.push([ev.timeStamp, ev.clientY])
      while (samples.length > 2 && ev.timeStamp - samples[0][0] > 100) samples.shift()
      dy = raw > 0 ? raw : raw / 4 // upwards it only gives a little
      el.style.transform = `translateY(${dy}px)`
      el.style.opacity = String(Math.max(0.3, 1 - Math.max(0, dy) / 160))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (!dragging) return hold(false)
      const from = { transform: `translateY(${dy}px)`, opacity: el.style.opacity }
      el.style.transform = ''
      el.style.opacity = ''
      const [t0, y0] = samples[0]
      const [t1, y1] = samples[samples.length - 1]
      const flick = dy > 14 && (y1 - y0) / Math.max(1, t1 - t0) > 0.4
      if (dy > 36 || flick) {
        const a = play(el, [from, { transform: `translateY(${Math.max(dy, 0) + 120}px)`, opacity: 0 }], 200, OUT, { fill: 'forwards' })
        if (a) a.onfinish = dropNow
        else dropNow()
      } else {
        play(el, [from, { transform: 'none', opacity: 1 }], 380, SPRING)
        hold(false)
      }
    }
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  useLayoutEffect(() => {
    if (leaving) play(box.current, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(18px) scale(.96)' }], 220, OUT, { fill: 'forwards' })
  }, [leaving])

  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {t && (
        <div key={t.id} className="toast" ref={box} onPointerDown={onPointerDown}>
          {!t.action && (
            <span className="ck" ref={check} aria-hidden="true">
              <CheckIcon />
            </span>
          )}
          <span>{t.msg}</span>
          {t.action && (
            <button
              onClick={() => {
                t.action!.run()
                hide()
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
