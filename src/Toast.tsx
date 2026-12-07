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

/** Shows a short message above the Log button. With an action it stays a little longer. */
export function showToast(msg: string, action?: ToastData['action']) {
  current = { id: Date.now() + Math.random(), msg, action }
  emit()
  if (!action) haptic()
  clearTimeout(timer)
  timer = window.setTimeout(hide, action ? 6000 : 4000)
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
  useLayoutEffect(() => {
    if (leaving) play(box.current, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(18px) scale(.96)' }], 220, OUT, { fill: 'forwards' })
  }, [leaving])

  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {t && (
        <div key={t.id} className="toast" ref={box}>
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
