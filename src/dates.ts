const pad = (n: number) => String(n).padStart(2, '0')

export const dayKey = (t: number | Date) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const startOfDay = (t: number | Date) => {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export const daysAgoStart = (n: number) => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - n)
  return d.getTime()
}

export const timeStr = (t: number) =>
  new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export const longDay = (t: number | Date) =>
  new Date(t).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

export const shortDay = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

export const monthName = (y: number, m: number) =>
  new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

/** Value for an <input type="datetime-local"> in local time. */
export const toInput = (t: number) => {
  const d = new Date(t)
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const fromInput = (s: string) => new Date(s).getTime()

export const ago = (t: number) => {
  const mins = Math.floor((Date.now() - t) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24 && dayKey(t) === dayKey(Date.now())) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.round((startOfDay(Date.now()) - startOfDay(t)) / 864e5)
  if (days <= 1) return 'yesterday'
  return `${days} days ago`
}

export const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}
