import { useEffect, useRef, useState } from 'react'
import { reduced } from './motion'

/** A number that counts up to its value instead of jumping. Screen readers get the real value at once. */
export function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [shown, setShown] = useState(() => (reduced() ? value : 0))
  const from = useRef(shown)

  useEffect(() => {
    if (reduced()) {
      setShown(value)
      from.current = value
      return
    }
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 750)
      const v = a + (value - a) * (1 - Math.pow(1 - k, 3))
      from.current = v
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])

  return (
    <>
      <span aria-hidden="true">{shown.toFixed(decimals)}</span>
      <span className="sr">{value.toFixed(decimals)}</span>
    </>
  )
}
