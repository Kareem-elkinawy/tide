import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { XIcon } from './Icons'
import { SOFT, lastTapRect, play, reduced } from './motion'

// Open sheets, topmost last. Escape closes only the topmost one.
const stack: symbol[] = []

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'

/** The nearest scrollable parent between the touched element and the sheet, if any. */
function scrollParent(target: EventTarget | null, stop: HTMLElement) {
  let n = target as HTMLElement | null
  while (n && n !== stop) {
    if (n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) return n
    n = n.parentElement
  }
  return null
}

interface Props {
  label: string
  /** The title shown in the fixed header. A string becomes a heading; defaults to the label. */
  title?: ReactNode
  onClose: () => void
  /** When true, closing asks first, because she has changed something that would be lost. */
  dirty?: boolean
  children: ReactNode
}

export function Sheet({ label, title, onClose, dirty = false, children }: Props) {
  const sheet = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const dim = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const mouse = useRef({ active: false, startY: 0, dy: 0, t0: 0 })
  const close = useRef(onClose)
  close.current = onClose
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty
  const [confirming, setConfirming] = useState(false)
  const confirmingRef = useRef(false)
  confirmingRef.current = confirming
  const curDy = useRef(0)

  /** Moves the sheet down by y pixels and fades the backdrop to match. */
  function place(y: number, animate: boolean) {
    const s = sheet.current
    const d = dim.current
    if (!s || !d) return
    curDy.current = y
    const t = animate && !reduced()
    s.style.transition = t ? 'transform .26s cubic-bezier(.5,0,.8,.4)' : 'none'
    s.style.transform = y ? `translateY(${y}px)` : ''
    d.style.transition = t ? 'opacity .25s' : 'none'
    d.style.opacity = String(Math.max(0, 1 - y / s.offsetHeight))
  }

  /** Lets go of a drag: the sheet springs back with a small overshoot. */
  function settle() {
    const s = sheet.current
    const d = dim.current
    if (!s || !d) return
    const from = curDy.current
    place(0, false)
    d.style.opacity = ''
    if (from > 0) play(s, [{ transform: `translateY(${from}px)` }, { transform: 'translateY(-6px)', offset: 0.55 }, { transform: 'none' }], 520, SOFT)
  }

  /** Really closes the sheet. */
  function dismiss() {
    if (closing.current) return
    closing.current = true
    setConfirming(false)
    const s = sheet.current
    if (!s) return close.current()
    place(s.offsetHeight + 20, true)
    window.setTimeout(() => close.current(), reduced() ? 0 : 240)
  }

  /** Every way of closing comes here. If she has changed something, ask first. */
  function requestClose() {
    if (closing.current) return
    if (dirtyRef.current) {
      settle()
      setConfirming(true)
      return
    }
    dismiss()
  }
  const requestRef = useRef(requestClose)
  requestRef.current = requestClose

  /** Far enough, or a quick flick: close. Otherwise spring back. */
  function release(dy: number, ms: number) {
    const height = sheet.current?.offsetHeight ?? 400
    if (dy > height / 3 || (dy / Math.max(1, ms) > 0.6 && dy > 30)) requestClose()
    else settle()
  }

  useEffect(() => {
    const id = Symbol()
    stack.push(id)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || stack[stack.length - 1] !== id) return
      if (confirmingRef.current) setConfirming(false)
      else requestRef.current()
    }
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(id), 1)
    }
  }, [])

  // Opening: the sheet grows out of whatever she tapped, or rises when it was not opened by a tap.
  useLayoutEffect(() => {
    const s = sheet.current
    if (!s) return
    const o = lastTapRect()
    const r = s.getBoundingClientRect()
    if (o && r.height > 0) {
      const dx = o.left + o.width / 2 - (r.left + r.width / 2)
      const dy = o.top + o.height / 2 - (r.top + r.height / 2)
      play(
        s,
        [
          { transform: `translate(${dx}px, ${dy}px) scale(.18)`, opacity: 0, borderRadius: '70px' },
          { transform: 'none', opacity: 1, borderRadius: '30px 30px 0 0' },
        ],
        520,
        'cubic-bezier(.2,1.12,.3,1)',
      )
    } else {
      play(s, [{ transform: 'translateY(48px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 460, 'cubic-bezier(.2,1.1,.3,1)')
    }
  }, [])

  // Keyboard and screen readers: move into the sheet when it opens, and back to the button that opened it when it closes.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const el = sheet.current
    const target = el?.querySelector<HTMLElement>('h2') ?? el
    if (target) {
      target.tabIndex = -1
      target.focus({ preventScroll: true })
    }
    return () => {
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [])

  // When the question appears, focus goes to the safe answer.
  useEffect(() => {
    if (confirming) sheet.current?.parentElement?.querySelector<HTMLElement>('.confirm .keep')?.focus()
  }, [confirming])

  const trapTab = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return
    const scope = (confirming ? sheet.current?.parentElement?.querySelector('.confirm') : sheet.current) as HTMLElement | null | undefined
    if (!scope) return
    const items = [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null)
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === scope)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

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
      skip = !!(e.target as HTMLElement).closest('input[type="range"], .ruler')
    }
    const onMove = (e: TouchEvent) => {
      if (skip || closing.current || confirmingRef.current) return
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
    // place, release and requestClose only use refs, so the first versions stay valid.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A line under the header once the content below it is scrolled.
  useEffect(() => {
    const el = sheet.current
    if (!el) return
    const onScroll = (e: Event) => {
      const t = e.target as HTMLElement
      if (t.classList?.contains('sheet-body')) head.current?.classList.toggle('scrolled', t.scrollTop > 2)
    }
    el.addEventListener('scroll', onScroll, true)
    return () => el.removeEventListener('scroll', onScroll, true)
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
    <div className="dim" ref={dim} onClick={requestClose} onKeyDown={trapTab}>
      <div className="sheet" ref={sheet} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        {/* The handle, title and X: one solid block that never scrolls. Only what is below it scrolls. */}
        <div className="sheet-head" ref={head} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="grab" />
          <div className="sheet-title">
            <div className="sheet-title-main">{typeof (title ?? label) === 'string' ? <h2>{title ?? label}</h2> : title}</div>
            <button className="close" aria-label="Close" onClick={requestClose}>
              <span aria-hidden="true"><XIcon /></span>
            </button>
          </div>
        </div>
        {children}
      </div>
      {confirming && (
        <div className="confirm-scrim" onClick={(e) => e.stopPropagation()}>
          <div className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-text">
            <h3 id="confirm-title">Discard your changes?</h3>
            <p id="confirm-text">If you close now, what you added here is lost.</p>
            <div className="confirm-actions">
              <button className="keep" onClick={() => setConfirming(false)}>Keep editing</button>
              <button className="discard" onClick={dismiss}>Discard</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
