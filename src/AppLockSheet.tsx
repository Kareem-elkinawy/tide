import { useEffect, useState } from 'react'
import { Sheet } from './Sheet'
import { ChevronRightIcon } from './Icons'
import { PinScreen } from './PinScreen'
import { showToast } from './Toast'
import { biometricAvailable, checkPin, clearLock, makeLock, registerBiometric, saveLock, type LockConfig } from './lock'

type Step = 'menu' | 'set1' | 'set2' | 'verify-change' | 'verify-off'

interface Props {
  cfg: LockConfig | null
  onChange: (cfg: LockConfig | null) => void
  onClose: () => void
}

const DELAYS: [LockConfig['delay'], string][] = [[0, 'At once'], [1, '1 min'], [5, '5 min']]

export function AppLockSheet({ cfg, onChange, onClose }: Props) {
  const [step, setStep] = useState<Step>('menu')
  const [first, setFirst] = useState('')
  const [error, setError] = useState('')
  const [face, setFace] = useState(false)

  useEffect(() => {
    void biometricAvailable().then(setFace)
  }, [])

  const go = (s: Step) => {
    setError('')
    setStep(s)
  }

  async function onSet1(pin: string) {
    setFirst(pin)
    go('set2')
  }

  async function onSet2(pin: string) {
    if (pin !== first) {
      setFirst('')
      setStep('set1')
      setError('The two PINs did not match. Start again.')
      return
    }
    const next = await makeLock(pin, cfg?.delay ?? 0, cfg?.cred)
    saveLock(next)
    onChange(next)
    showToast(cfg ? 'PIN changed' : 'App lock is on')
    setFirst('')
    go('menu')
  }

  async function onVerify(pin: string, then: 'set1' | 'off') {
    if (!cfg || !(await checkPin(pin, cfg))) return setError('Wrong PIN. Try again.')
    if (then === 'set1') return go('set1')
    clearLock()
    onChange(null)
    showToast('App lock is off')
    onClose()
  }

  async function toggleFace() {
    if (!cfg) return
    try {
      const cred = cfg.cred ? undefined : await registerBiometric()
      const next = { ...cfg, cred }
      saveLock(next)
      onChange(next)
      showToast(cred ? 'Face ID is on' : 'Face ID is off')
    } catch {
      showToast('Face ID could not be set up here')
    }
  }

  function setDelay(delay: LockConfig['delay']) {
    if (!cfg) return
    const next = { ...cfg, delay }
    saveLock(next)
    onChange(next)
  }

  if (step === 'set1') return <PinScreen title="Choose a PIN" hint="Four digits. If you forget it, the only way back in is to erase Tide and restore a backup." error={error} onComplete={onSet1} onCancel={() => go('menu')} />
  if (step === 'set2') return <PinScreen title="Enter it again" error={error} onComplete={onSet2} onCancel={() => go('menu')} />
  if (step === 'verify-change') return <PinScreen title="Enter your current PIN" error={error} onComplete={(p) => onVerify(p, 'set1')} onCancel={() => go('menu')} />
  if (step === 'verify-off') return <PinScreen title="Enter your PIN to turn the lock off" error={error} onComplete={(p) => onVerify(p, 'off')} onCancel={() => go('menu')} />

  return (
    <Sheet label="App lock" onClose={onClose}>
      <div className="sheet-body">
        <h2>App lock</h2>
        {!cfg ? (
          <>
            <p className="hint" style={{ marginTop: 8 }}>
              Ask for a PIN whenever Tide opens. It keeps casual snoopers out, but your logs are not encrypted on the phone,
              so keep your backup file somewhere safe.
            </p>
            {error && <p className="care" role="alert">{error}</p>}
            <div className="info" style={{ marginTop: 14 }}>
              <span className="i" aria-hidden="true">i</span>
              <span>Back up your data first. If you forget the PIN, the only way back in is to erase Tide and restore your backup.</span>
            </div>
          </>
        ) : (
          <div className="set-card" style={{ marginTop: 14 }}>
            {face && (
              <button className="ctl" role="switch" aria-checked={!!cfg.cred} onClick={toggleFace}>
                <span>Use Face ID<small>Unlock without typing the PIN</small></span>
                <span className="switch" aria-hidden="true" data-on={!!cfg.cred} />
              </button>
            )}
            <div className="ctl stack">
              <span>Lock after</span>
              <div className="seg" role="radiogroup" aria-label="Lock after">
                {DELAYS.map(([v, l]) => (
                  <button key={v} role="radio" aria-checked={cfg.delay === v} className={cfg.delay === v ? 'on' : ''} onClick={() => setDelay(v)}>{l}</button>
                ))}
              </div>
            </div>
            <button className="ctl" onClick={() => go('verify-change')}>
              <span>Change PIN</span>
              <span className="chev" aria-hidden="true"><ChevronRightIcon /></span>
            </button>
          </div>
        )}
      </div>
      <div className="savebar">
        {!cfg ? (
          <button className="save" onClick={() => go('set1')}>Turn on app lock</button>
        ) : (
          <button className="del" onClick={() => go('verify-off')}>Turn off app lock</button>
        )}
      </div>
    </Sheet>
  )
}
