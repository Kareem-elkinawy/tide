import { useEffect, useRef, useState } from 'react'

/** Asks before deleting everything. Cancel has focus first, so a stray tap or Enter does nothing harmful. */
export function DeleteAll({ count, onBackup, onCancel, onDelete }: { count: number; onBackup: () => void; onCancel: () => void; onDelete: () => Promise<void> }) {
  const box = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    box.current?.querySelector<HTMLElement>('.cancel')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
      if (e.key === 'Tab' && box.current) {
        const f = [...box.current.querySelectorAll<HTMLElement>('button:not([disabled])')]
        const i = f.indexOf(document.activeElement as HTMLElement)
        e.preventDefault()
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus()
      }
    }
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [onCancel])
  return (
    <div className="confirm-scrim fixed">
      <div className="confirm" ref={box} role="alertdialog" aria-modal="true" aria-labelledby="del-title" aria-describedby="del-text">
        <h3 id="del-title">Delete all data?</h3>
        <p id="del-text">
          This removes all {count} log{count === 1 ? '' : 's'}, your daily context and your own symptoms and foods from this phone. It can't be undone. Backups you saved stay where they are.
        </p>
        <div className="confirm-actions">
          <button className="ghost" onClick={onBackup}>Back up first</button>
          <button className="del-all" disabled={busy} onClick={async () => { setBusy(true); await onDelete() }}>Delete everything</button>
          <button className="cancel" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  )
}
