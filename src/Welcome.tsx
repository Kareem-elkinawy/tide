import { Sheet } from './Sheet'

export function Welcome({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="Welcome" onClose={onClose}>
      <div className="sheet-body">
        <h2>Welcome to Tide</h2>
        <p className="hint">A calm, private diary for your gut.</p>
        <ul className="welcome">
          <li><b>Log in two steps.</b> Pick the pebble closest to what you saw and save. Add symptoms and more after, if you like.</li>
          <li><b>Time it if you want.</b> Start the timer on Today when you sit down. It fills in how long it took.</li>
          <li><b>Everything stays on this phone.</b> Nothing is sent anywhere.</li>
          <li><b>Back up now and then.</b> Tap your picture at the top right, then Back up my data, so a lost phone doesn't mean lost logs.</li>
        </ul>
      </div>
      <div className="savebar">
        <button className="save" onClick={onClose}>Start logging</button>
      </div>
    </Sheet>
  )
}
