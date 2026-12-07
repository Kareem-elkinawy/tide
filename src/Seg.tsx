import { useLayoutEffect, useRef } from 'react'
import { SPRING, play } from './motion'

interface Props<T extends string | number> {
  value: T
  options: [T, string][]
  onChange: (v: T) => void
  label: string
  className?: string
}

/** A selector whose highlight slides to the chosen option, stretching a little on the way. */
export function Seg<T extends string | number>({ value, options, onChange, label, className = '' }: Props<T>) {
  const box = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const lastX = useRef<number | null>(null)

  function place(animate: boolean) {
    const b = box.current?.querySelector<HTMLElement>('[aria-checked="true"]')
    const t = thumb.current
    if (!b || !t || !b.offsetWidth) return
    const to = b.offsetLeft
    const from = lastX.current
    t.style.width = `${b.offsetWidth}px`
    t.style.transform = `translateX(${to}px)`
    if (animate && from !== null && from !== to) {
      play(
        t,
        [
          { transform: `translateX(${from}px) scaleX(1)` },
          { transform: `translateX(${(from + to) / 2}px) scaleX(1.14)`, offset: 0.5 },
          { transform: `translateX(${to}px) scaleX(1)` },
        ],
        420,
        SPRING,
      )
    }
    lastX.current = to
  }

  useLayoutEffect(() => place(true), [value])
  // Also place it when the selector first becomes visible, and when its width changes.
  useLayoutEffect(() => {
    if (!box.current) return
    const ro = new ResizeObserver(() => place(false))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])

  return (
    <div className={`seg ${className}`} role="radiogroup" aria-label={label} ref={box}>
      <span className="thumb" ref={thumb} aria-hidden="true" />
      {options.map(([v, text]) => (
        <button key={String(v)} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}
