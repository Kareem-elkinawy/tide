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
export const ClockIcon = () => (
  <svg {...base}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
)
export const BellIcon = () => (
  <svg {...base}><path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" /></svg>
)
export const UploadIcon = () => (
  <svg {...base}><path d="M12 15V4M8 8l4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></svg>
)
export const DownloadIcon = () => (
  <svg {...base}><path d="M12 4v11M8 11l4 4 4-4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></svg>
)
export const SunriseIcon = () => (
  <svg {...base}><path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 7V4M5.6 10.6 3.8 8.8M18.4 10.6l1.8-1.8" /></svg>
)
export const JournalIcon = () => (
  <svg {...base}><rect x="5" y="3.5" width="14" height="17" rx="2.5" /><path d="M9 3.5v17M12.5 8h3" /></svg>
)
export const PatternsIcon = () => (
  <svg {...base}><path d="M6 20v-6M12 20V6M18 20v-9M4 20h16" /></svg>
)
export const SettingsIcon = () => (
  <svg {...base}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
)

// Small control icons (close, add, back, and so on). One stroke style with the tab icons.
const ctl = { ...base, strokeWidth: 2 } as const
export const XIcon = () => <svg {...ctl}><path d="M18 6 6 18M6 6l12 12" /></svg>
export const PlusIcon = () => <svg {...ctl}><path d="M12 5v14M5 12h14" /></svg>
export const MinusIcon = () => <svg {...ctl}><path d="M5 12h14" /></svg>
export const CheckIcon = () => <svg {...ctl}><path d="M20 6 9 17l-5-5" /></svg>
export const PencilIcon = () => <svg {...ctl}><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>
export const ChevronLeftIcon = () => <svg {...ctl}><path d="m15 18-6-6 6-6" /></svg>
export const ChevronRightIcon = () => <svg {...ctl}><path d="m9 18 6-6-6-6" /></svg>
export const ChevronDownIcon = () => <svg {...ctl}><path d="m6 9 6 6 6-6" /></svg>
export const ChevronUpIcon = () => <svg {...ctl}><path d="m18 15-6-6-6 6" /></svg>
export const WarnIcon = () => <svg {...ctl}><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4M12 17.5v.01" /></svg>
export const BackspaceIcon = () => <svg {...ctl}><path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2ZM18 9l-6 6M12 9l6 6" /></svg>
export const PlayIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
export const PauseIcon = () => <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" /><rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" /></svg>
export const PlusCircleIcon = () => <svg {...base}><circle cx="12" cy="12" r="8.5" /><path d="M12 8.5v7M8.5 12h7" /></svg>

// Profile row icons: each one says what its row is about.
export const PulseIcon = () => <svg {...ctl}><path d="M3 12h4l2-5 4 10 2-5h6" /></svg>
export const SlidersIcon = () => <svg {...ctl}><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
export const DropIcon = () => <svg {...ctl}><path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z" /></svg>
export const ContrastIcon = () => (
  <svg {...ctl}><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></svg>
)
export const BuzzIcon = () => <svg {...ctl}><rect x="8" y="4" width="8" height="16" rx="2" /><path d="M4 9v6M20 9v6M2 11v2M22 11v2" /></svg>
export const LockIcon = () => <svg {...ctl}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
export const DocIcon = () => <svg {...ctl}><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 12h5M10 16h5" /></svg>
export const TrashIcon = () => <svg {...ctl}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
export const HelpIcon = () => <svg {...ctl}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.4M12 17v.01" /></svg>
export const PhonePlusIcon = () => <svg {...ctl}><rect x="6" y="2" width="12" height="20" rx="2.5" /><path d="M12 9v6M9 12h6" /></svg>
export const ShareIcon = () => <svg {...ctl}><path d="M12 3v12M8 7l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" /></svg>
/** The app's own wave mark, on its blue square. */
export const TideMark = ({ size = 32 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <rect width="100" height="100" fill="#2F4A62" />
    <path d="M18 44c8-7 16-7 24 0s16 7 24 0 12-6 16-3" stroke="#E7EBEE" strokeWidth="7" fill="none" strokeLinecap="round" />
    <path d="M18 62c8-7 16-7 24 0s16 7 24 0 12-6 16-3" stroke="#9DB8D0" strokeWidth="7" fill="none" strokeLinecap="round" />
  </svg>
)
