import { useState } from 'react'
import { Sheet } from './Sheet'
import { Pebble } from './Pebbles'
import { AVATAR_COLORS, AVATAR_COLOR_NAMES, type ProfilePrefs } from './Avatar'
import { TYPES } from './types'

interface Props {
  profile: ProfilePrefs
  onSave: (p: ProfilePrefs) => void
  onClose: () => void
}

export function EditProfile({ profile, onSave, onClose }: Props) {
  const [name, setName] = useState(profile.name)
  const [type, setType] = useState(profile.type)
  const [color, setColor] = useState(profile.color)

  return (
    <Sheet label="Edit profile" onClose={onClose} dirty={name.trim() !== profile.name || type !== profile.type || color !== profile.color}>
      <div className="sheet-body">
        <h2>Edit profile</h2>

        <div className="field">
          <label htmlFor="pname">Your name</label>
          <input id="pname" className="text-input" value={name} maxLength={30} placeholder="Optional" onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="field">
          <label>Your pebble</label>
          <div className="peb" role="radiogroup" aria-label="Your pebble">
            {TYPES.map((t) => (
              <button key={t.n} role="radio" aria-checked={type === t.n} aria-label={`Pebble ${t.n}`} className={type === t.n ? 'sel' : ''} onClick={() => setType(t.n)}>
                <Pebble n={t.n} size={44} />
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Colour</label>
          <div className="cols" role="radiogroup" aria-label="Colour">
            {AVATAR_COLORS.map((c, i) => (
              <button key={c} role="radio" aria-checked={color === c} aria-label={AVATAR_COLOR_NAMES[i]} className={color === c ? 'sel' : ''} style={{ background: c }} onClick={() => setColor(c)} />
            ))}
          </div>
        </div>
      </div>
      <div className="savebar">
        <button
          className="save"
          onClick={() => {
            onSave({ name: name.trim(), type, color })
            onClose()
          }}
        >
          Save
        </button>
      </div>
    </Sheet>
  )
}
