import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Pebble } from './Pebbles'
import { JournalIcon, PatternsIcon, SunriseIcon } from './Icons'
import { reduced } from './motion'

const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const Waves = ({ size = 104 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="ob-waves">
    <rect width="100" height="100" fill="#2F4A62" />
    <path d="M18 44c8-7 16-7 24 0s16 7 24 0 12-6 16-3" stroke="#E7EBEE" strokeWidth="7" fill="none" strokeLinecap="round" />
    <path d="M18 62c8-7 16-7 24 0s16 7 24 0 12-6 16-3" stroke="#9DB8D0" strokeWidth="7" fill="none" strokeLinecap="round" />
  </svg>
)

/**
 * The first-time guide: four short pages, shown once. She can swipe, tap Next, or Skip at any time.
 * Page 4 depends on how the app was opened: in Safari it shows how to add Tide to the Home Screen,
 * from the Home Screen it covers privacy, backups and the app lock.
 */
export function Onboarding({ name, setName, onDone }: { name: string; setName: (v: string) => void; onDone: () => void }) {
  const track = useRef<HTMLDivElement>(null)
  const heads = useRef<(HTMLHeadingElement | null)[]>([])
  const [page, setPage] = useState(0)
  const [draft, setDraft] = useState(name)
  const inApp = standalone()
  const last = 3

  const finish = () => {
    if (draft.trim() !== name) setName(draft.trim())
    onDone()
  }

  const go = (i: number) => {
    const el = track.current
    if (!el) return
    el.scrollTo({ left: i * el.clientWidth, behavior: reduced() ? 'auto' : 'smooth' })
  }

  // The page is whichever one is in view after a swipe or a tap on Next.
  const onScroll = () => {
    const el = track.current
    if (!el) return
    const i = Math.round(el.scrollLeft / el.clientWidth)
    if (i !== page) setPage(i)
  }

  // Move focus to the new page's heading, so VoiceOver reads it.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      heads.current[0]?.focus()
      return
    }
    heads.current[page]?.focus({ preventScroll: true })
  }, [page])

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') finish()
    if ((e.target as HTMLElement).tagName === 'INPUT') return
    if (e.key === 'ArrowRight' && page < last) go(page + 1)
    if (e.key === 'ArrowLeft' && page > 0) go(page - 1)
  }

  const h = (i: number, text: string) => (
    <h1 ref={(n) => { heads.current[i] = n }} tabIndex={-1} id={`ob-h${i}`}>{text}</h1>
  )

  return (
    <div className="ob" role="dialog" aria-modal="true" aria-label="Welcome to Tide" onKeyDown={onKey}>
      <button className="ob-skip" onClick={finish}>Skip</button>
      <div className="ob-track" ref={track} onScroll={onScroll}>
        <section className="ob-page" aria-labelledby="ob-h0" inert={page !== 0}>
          <div className="ob-art"><Waves /></div>
          {h(0, 'Welcome to Tide')}
          <p>A calm, private diary for your gut. Everything stays on this phone.</p>
          <label className="ob-name">
            <span>What should we call you?</span>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Your name (optional)" autoComplete="given-name" maxLength={40} enterKeyHint="next" onKeyDown={(e) => e.key === 'Enter' && go(1)} />
          </label>
        </section>

        <section className="ob-page" aria-labelledby="ob-h1" inert={page !== 1}>
          <div className="ob-art">
            <div className="ob-types" aria-hidden="true">
              <div className="ob-strip">{[1, 2, 3, 4, 5, 6, 7].map((n) => <span key={n}><Pebble n={n} size={30} /></span>)}</div>
              <div className="ob-band"><span>hard</span><span>usual range</span><span>loose</span></div>
            </div>
          </div>
          {h(1, 'Log in two taps')}
          <p>Tap "Log a movement", pick the shape closest to what you saw, and save. Symptoms, colour and notes are optional.</p>
        </section>

        <section className="ob-page" aria-labelledby="ob-h2" inert={page !== 2}>
          <div className="ob-art">
            <ul className="ob-tabs">
              <li><span className="ic"><SunriseIcon /></span><span><b>Today</b>Log, time it, and add a little context.</span></li>
              <li><span className="ic"><JournalIcon /></span><span><b>Journal</b>Every day on a calendar, with the details.</span></li>
              <li><span className="ic"><PatternsIcon /></span><span><b>Patterns</b>What changes over weeks, and a report for your doctor.</span></li>
            </ul>
          </div>
          {h(2, 'Three tabs')}
          <p>Your picture, at the top right, opens your profile and settings.</p>
        </section>

        <section className="ob-page" aria-labelledby="ob-h3" inert={page !== 3}>
          {inApp ? (
            <>
              <div className="ob-art">
                <svg width="84" height="84" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="ob-lock">
                  <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
              </div>
              {h(3, 'Private, and yours')}
              <p>Nothing leaves this phone. Back up now and then from your profile, so a lost phone doesn't mean lost logs. You can also lock Tide with Face ID.</p>
            </>
          ) : (
            <>
              <div className="ob-art"><Waves /></div>
              {h(3, 'Add Tide to your Home Screen')}
              <p>
                Tap <span className="ob-share" role="img" aria-label="the Share button"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg></span> Share in Safari, then "Add to Home Screen". Tide then opens like an app and works offline.
              </p>
            </>
          )}
        </section>
      </div>

      <div className="ob-foot">
        <div className="ob-dots" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i === page ? 'on' : ''} />)}</div>
        <p className="sr" aria-live="polite">Page {page + 1} of 4</p>
        <button className="save" onClick={() => (page < last ? go(page + 1) : finish())}>{page < last ? 'Next' : 'Start logging'}</button>
      </div>
    </div>
  )
}
