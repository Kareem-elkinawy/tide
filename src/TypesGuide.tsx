import { Sheet } from './Sheet'
import { Pebble, TypeTag } from './Pebbles'
import { TYPES } from './types'

export function TypesGuide({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="The seven types" onClose={onClose}>
      <div className="sheet-body">
        <p className="hint" style={{ marginTop: 6 }}>
          This is the Bristol scale, a chart doctors use. It describes what you see, and it doesn't tell you if something is wrong.
        </p>
        <ul className="guide">
          {TYPES.map((t) => (
            <li key={t.n}>
              <Pebble n={t.n} size={44} />
              <span>
                <b>Type {t.n}: {t.name.toLowerCase()}</b>
                <small>{t.desc}</small>
                <TypeTag n={t.n} />
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="savebar">
        <button className="save" onClick={onClose}>Got it</button>
      </div>
    </Sheet>
  )
}
