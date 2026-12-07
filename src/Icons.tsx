const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export const TodayIcon = () => (
  <svg {...base}><path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5.5H9V20H5a1 1 0 0 1-1-1z" /></svg>
)
export const HistoryIcon = () => (
  <svg {...base}><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M8.5 3.5v3M15.5 3.5v3" /></svg>
)
export const InsightsIcon = () => (
  <svg {...base}><path d="M6 20v-7M12 20V5M18 20v-10" /></svg>
)
export const SettingsIcon = () => (
  <svg {...base}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
)
