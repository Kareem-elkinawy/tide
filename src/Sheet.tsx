import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'

// Open sheets, topmost last. Escape closes only the topmost one.
const stack: symbol[] = []

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null)
  const dim = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const drag = useRef({ active: false, startY: 0, dy: 0, t0: 0 })
  const close = useRef(onClose)
  close.current = onClose

  /** Moves the sheet down by y pixels and fades the backdrop to match. */
  function place(y: number, animate: boolean) {
    const s = sheet.current
    const d = dim.current
    if (!s || !d) return
    const t = animate && !reduceMotion()
    s.style.transition = t ? 'transform .25s cubic-bezier(.2,.8,.2,1)' : 'none'
    s.style.transform = y ? `translateY(${y}px)` : ''
    d.style.transition = t ? 'opacity .25s' : 'none'
    d.style.opacity = String(Math.max(0, 1 - y / s.offsetHeight))
  }

  function dismiss() {
    if (closing.current) return
    closing.current = true
    const s = sheet.current
    if (!s) return close.current()
    place(s.offsetHeight + 20, true)
    window.setTimeout(() => close.current(), reduceMotion() ? 0 : 240)
  }
  const dismissRef = useRef(dismiss)
  dismissRef.current = dismiss

  useEffect(() => {
    const id = Symbol()
    stack.push(id)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stack[stack.length - 1] === id) dismissRef.current()
    }
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(id), 1)
    }
  }, [])

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.close')) return
    drag.current = { active: true, startY: e.clientY, dy: 0, t0: e.timeStamp }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* the drag still works without capture */
    }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return
    drag.current.dy = Math.max(0, e.clientY - drag.current.startY)
    place(drag.current.dy, false)
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d.active) return
    d.active = false
    const height = sheet.current?.offsetHeight ?? 400
    const speed = d.dy / Math.max(1, e.timeStamp - d.t0)
    // Far enough, or a quick flick: close. Otherwise spring back.
    if (d.dy > height / 3 || (speed > 0.6 && d.dy > 30)) dismiss()
    else place(0, true)
  }

  return (
    <div className="dim" ref={dim} onClick={dismiss}>
      <div className="sheet" ref={sheet} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="grabarea" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="grab" />
          <button className="close" aria-label="Close" onClick={dismiss}>
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
