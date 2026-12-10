import type { ReactNode } from 'react'
import { Pebble } from './Pebbles'

export interface ProfilePrefs {
  name: string
  type: number
  color: string
}

export const AVATAR_COLORS = ['#2F4A62', '#5E7C8E', '#5D7A62', '#8A6F8C', '#A0614F']
export const AVATAR_COLOR_NAMES = ['Ink blue', 'Slate', 'Sage', 'Mauve', 'Clay']
/** The colours from before the Stone redesign, in the same order, so a saved choice maps across. */
const OLD_COLORS = ['#17323A', '#4C8577', '#B5385A', '#6B5B95', '#D08A2E']
export const stoneColor = (c: string) => (OLD_COLORS.includes(c) ? AVATAR_COLORS[[0, 1, 4, 3, 4][OLD_COLORS.indexOf(c)]] : c)

export function Avatar({ type, color, size = 46 }: { type: number; color: string; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, background: color }} aria-hidden="true">
      <Pebble n={type} size={Math.round(size * 0.68)} />
    </span>
  )
}

/** Title on the left, her picture on the right. Tapping the picture opens her profile. */
export function TopBar({ children, profile, onProfile }: { children: ReactNode; profile: ProfilePrefs; onProfile: () => void }) {
  return (
    <div className="topbar">
      <div className="topbar-main">{children}</div>
      <button className="avatar-btn" onClick={onProfile} aria-label="Open your profile">
        <Avatar type={profile.type} color={profile.color} size={44} />
      </button>
    </div>
  )
}
