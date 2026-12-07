import { useEffect, useState } from 'react'

interface ToastData {
  id: number
  msg: string
  action?: { label: string; run: () => void }
}

let current: ToastData | null = null
let timer: number | undefined
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

/** Shows a short message at the top of the screen. With an action it stays a little longer. */
export function showToast(msg: string, action?: ToastData['action']) {
  current = { id: Date.now(), msg, action }
  emit()
  clearTimeout(timer)
  timer = window.setTimeout(hide, action ? 6000 : 2500)
}

function hide() {
  clearTimeout(timer)
  current = null
  emit()
}

export function Toaster() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  }, [])

  const t = current
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {t && (
        <div key={t.id} className="toast">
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
