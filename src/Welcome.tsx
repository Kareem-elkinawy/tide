import { Sheet } from './Sheet'

export function Welcome({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="Welcome" onClose={onClose}>
      <div className="sheet-body">
        <h2>Welcome to Tide</h2>
        <p className="hint">A private log for your gut and digestion.</p>
        <ul className="welcome">
          <li><b>Log in a few taps.</b> Pick the pebble that looks closest to what you saw.</li>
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
