import { Sheet } from './Sheet'
import { TideMark } from './Icons'

const built = new Date(`${__BUILD_DATE__}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

/** What Tide is, what it keeps and where, and a note from her brother. No names, because the code is public. */
export function AboutSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="About Tide" onClose={onClose}>
      <div className="sheet-body about">
        <div className="about-app">
          <span className="about-ic"><TideMark size={72} /></span>
          <b>Tide</b>
          <span>Version 1.0, updated {built}</span>
        </div>

        <div className="about-note">
          <svg className="heart" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor" />
          </svg>
          <h3>Made for my sister</h3>
          <p>I made Tide just for you, so keeping track is a little easier and a lot more private. I hope it helps, even on the hard days. If anything feels wrong or missing, tell me and I'll fix it.</p>
          <p className="sig">Your brother</p>
        </div>

        <section>
          <h3>Private by design</h3>
          <p>No account and no sign-in. Your logs, notes and context are stored only on this phone and are never sent anywhere.</p>
        </section>
        <section>
          <h3>Reminders</h3>
          <p>If you turn on the daily reminder, a small service keeps only the reminder time, your time zone and an address to reach this phone. It never sees your logs.</p>
        </section>
        <section>
          <h3>The seven types</h3>
          <p>Types follow the Bristol stool scale, a chart doctors use. Tide describes what you log; it isn't a diagnosis or medical advice.</p>
        </section>
        <section>
          <h3>Keep a backup</h3>
          <p>Deleting the app or clearing Safari's data erases your logs. A backup from your profile keeps them safe.</p>
        </section>
      </div>
    </Sheet>
  )
}

/** How to add Tide to the Home Screen from Safari. */
export function HomeScreenSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="Add to Home Screen" onClose={onClose}>
      <div className="sheet-body about">
        <ol className="steps">
          <li><span>1</span>Tap the Share button at the bottom of Safari (a square with an arrow pointing up).</li>
          <li><span>2</span>Scroll down and tap "Add to Home Screen".</li>
          <li><span>3</span>Tap "Add". Tide then opens like an app, works offline, and can send reminders.</li>
        </ol>
        <p className="hint">Open Tide from the Home Screen from then on. Safari and the Home Screen app keep separate data, so back up first if you've already logged in Safari.</p>
      </div>
      <div className="savebar">
        <button className="save" onClick={onClose}>Got it</button>
      </div>
    </Sheet>
  )
}
