import { useEffect, useRef, useState } from 'react'
import { db } from './db'
import { PinScreen } from './PinScreen'
import { checkPin, unlockWithBiometric, type LockConfig } from './lock'

const MAX_TRIES = 5
const WAIT_SECONDS = 30

export function LockScreen({ cfg, onUnlock }: { cfg: LockConfig; onUnlock: () => void }) {
  const [error, setError] = useState('')
  const [fails, setFails] = useState(0)
  const [wait, setWait] = useState(0)
  const [confirmErase, setConfirmErase] = useState(false)
  const tried = useRef(false)

  async function tryFace() {
    if (cfg.cred && (await unlockWithBiometric(cfg.cred))) onUnlock()
  }

  // Offer Face ID as soon as the lock screen shows. If the phone refuses, the PIN pad is right there.
  useEffect(() => {
    if (cfg.cred && !tried.current) {
      tried.current = true
      void tryFace()
    }
  })

  useEffect(() => {
    if (wait <= 0) return
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function onComplete(pin: string) {
    if (wait > 0) return
    if (await checkPin(pin, cfg)) return onUnlock()
    const n = fails + 1
    setFails(n)
    if (n >= MAX_TRIES) {
      setFails(0)
      setError('')
      setWait(WAIT_SECONDS)
    } else {
      setError('Wrong PIN. Try again.')
    }
  }

  async function erase() {
    await db.delete()
    localStorage.clear()
    location.reload()
  }

  if (confirmErase) {
    return (
      <div className="pin" role="alertdialog" aria-modal="true" aria-label="Erase Tide">
        <h1 className="pin-title" style={{ marginTop: 120 }}>Erase Tide on this phone?</h1>
        <p className="pin-hint wide">
          This deletes every log on this phone and turns the lock off. If you saved a backup file, you can restore it
          afterwards from your profile. This cannot be undone.
        </p>
        <button className="pin-danger" onClick={erase}>Erase and start over</button>
        <button className="pin-forgot" onClick={() => setConfirmErase(false)}>Cancel</button>
      </div>
    )
  }

  return (
    <PinScreen
      title="Enter your PIN"
      error={error}
      wait={wait}
      onComplete={onComplete}
      onBiometric={cfg.cred ? tryFace : undefined}
      onForgot={() => setConfirmErase(true)}
    />
  )
}
