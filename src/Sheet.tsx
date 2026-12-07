import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'

// Open sheets, topmost last. Escape closes only the topmost one.
const stack: symbol[] = []

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The nearest scrollable parent between the touched element and the sheet, if any. */
function scrollParent(target: EventTarget | null, stop: HTMLElement) {
  let n = target as HTMLElement | null
  while (n && n !== stop) {
    if (n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) return n
    n = n.parentElement
  }
  return null
}

export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null)
  const dim = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const mouse = useRef({ active: false, startY: 0, dy: 0, t0: 0 })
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

  /** Far enough, or a quick flick: close. Otherwise spring back. */
  function release(dy: number, ms: number) {
    const height = sheet.current?.offsetHeight ?? 400
    if (dy > height / 3 || (dy / Math.max(1, ms) > 0.6 && dy > 30)) dismiss()
    else place(0, true)
  }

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

  // Finger: drag the sheet down from anywhere on it. A drag only moves the sheet when the touched content is
  // already scrolled to its top and the finger is going down, so scrolling inside the sheet still works.
  useEffect(() => {
    const el = sheet.current
    if (!el) return
    let startX = 0
    let startY = 0
    let t0 = 0
    let scroller: HTMLElement | null = null
    let skip = false
    let decided = false
    let dragging = false
    let dy = 0

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      startX = t.clientX
      startY = t.clientY
      t0 = e.timeStamp
      decided = false
      dragging = false
      dy = 0
      scroller = scrollParent(e.target, el)
      skip = !!(e.target as HTMLElement).closest('input[type="range"]')
    }
    const onMove = (e: TouchEvent) => {
      if (skip || closing.current) return
      const t = e.touches[0]
      const moveY = t.clientY - startY
      const moveX = t.clientX - startX
      if (!decided) {
        if (Math.abs(moveY) < 6 && Math.abs(moveX) < 6) return
        decided = true
        dragging = moveY > 0 && Math.abs(moveY) > Math.abs(moveX) && (!scroller || scroller.scrollTop <= 0)
      }
      if (!dragging) return
      e.preventDefault()
      dy = Math.max(0, moveY)
      place(dy, false)
    }
    const onEnd = (e: TouchEvent) => {
      if (!dragging) return
      dragging = false
      release(dy, e.timeStamp - t0)
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onEnd)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
    // place, release and dismiss only use refs, so the first versions stay valid.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Mouse (desktop): drag the grey bar.
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || (e.target as HTMLElement).closest('.close')) return
    mouse.current = { active: true, startY: e.clientY, dy: 0, t0: e.timeStamp }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* the drag still works without capture */
    }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!mouse.current.active) return
    mouse.current.dy = Math.max(0, e.clientY - mouse.current.startY)
    place(mouse.current.dy, false)
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const m = mouse.current
    if (!m.active) return
    m.active = false
    release(m.dy, e.timeStamp - m.t0)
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
