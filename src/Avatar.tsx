import type { ReactNode } from 'react'
import { Pebble } from './Pebbles'

export interface ProfilePrefs {
  name: string
  type: number
  color: string
}

export const AVATAR_COLORS = ['#17323A', '#4C8577', '#B5385A', '#6B5B95', '#D08A2E']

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
        <Avatar type={profile.type} color={profile.color} />
      </button>
    </div>
  )
}
