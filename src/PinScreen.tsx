import { useEffect, useState } from 'react'
import { BackspaceIcon } from './Icons'

interface Props {
  title: string
  hint?: string
  error?: string
  /** Seconds left before another try is allowed. */
  wait?: number
  onComplete: (pin: string) => void
  onCancel?: () => void
  onBiometric?: () => void
  onForgot?: () => void
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

/** Full-screen PIN entry. Four digits. Used for the lock screen and for setting or checking the PIN. */
export function PinScreen({ title, hint, error, wait = 0, onComplete, onCancel, onBiometric, onForgot }: Props) {
  const [digits, setDigits] = useState('')
  const blocked = wait > 0

  function press(d: string) {
    if (blocked) return
    const next = digits + d
    setDigits(next)
    if (next.length === 4) {
      onComplete(next)
      window.setTimeout(() => setDigits(''), 180)
    }
  }
  const back = () => setDigits((s) => s.slice(0, -1))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') back()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  return (
    <div className="pin" role="dialog" aria-modal="true" aria-label={title}>
      {onCancel && (
        <button className="pin-cancel" onClick={onCancel}>
          Cancel
        </button>
      )}
      <div className="pin-logo" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="48" height="48">
          <path fill="#F2C94C" d="M10 40C9 29 22 25 33 31 44 37 51 29 55 26 59 35 53 49 40 49 28 49 16 54 10 40Z" />
        </svg>
      </div>
      <h1 className="pin-title">{title}</h1>
      <p className="pin-hint" role="status">
        {blocked ? `Too many tries. Try again in ${wait} seconds.` : error || hint || ' '}
      </p>
      <div className={'pin-dots' + (error ? ' shake' : '')} aria-label={`${digits.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={i < digits.length ? 'f' : ''} />
        ))}
      </div>
      <div className="pin-pad">
        {KEYS.map((k) => (
          <button key={k} onClick={() => press(k)} disabled={blocked} aria-label={k}>
            {k}
          </button>
        ))}
        {onBiometric ? (
          <button className="small" onClick={onBiometric} aria-label="Use Face ID">
            Face ID
          </button>
        ) : (
          <span />
        )}
        <button onClick={() => press('0')} disabled={blocked} aria-label="0">
          0
        </button>
        <button className="small" onClick={back} aria-label="Delete last digit">
          <BackspaceIcon />
        </button>
      </div>
      {onForgot && (
        <button className="pin-forgot" onClick={onForgot}>
          Forgot your PIN?
        </button>
      )}
    </div>
  )
}
