// Daily reminder. iPhone only lets an installed web app receive notifications that a server sends,
// so a small server (see /worker) sends an empty push at the chosen time. It stores the phone's
// notification address, the time and the time zone. It never receives any log.

const SERVER = import.meta.env.VITE_REMINDER_URL?.replace(/\/$/, '')
const KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY

export type ReminderState = 'unconfigured' | 'needs-install' | 'unsupported' | 'blocked' | 'ready'

const installed = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function reminderState(): ReminderState {
  if (!SERVER || !KEY) return 'unconfigured'
  if (!installed()) return 'needs-install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return 'ready'
}

export const reminderIsOn = () => reminderState() === 'ready' && Notification.permission === 'granted'

function keyBytes(b64url: string) {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64url.length / 4) * 4, '=')
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

async function post(path: string, body: unknown) {
  let res: Response
  try {
    res = await fetch(`${SERVER}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Could not reach the reminder service. Check your connection and try again.')
  }
  if (!res.ok) throw new Error('The reminder service said no. Try again in a moment.')
}

async function currentSubscription() {
  const reg = await navigator.serviceWorker.ready
  return { reg, sub: await reg.pushManager.getSubscription() }
}

/** Tell the server about this phone and the time. Call enableReminder first. */
export async function syncReminder(time: string) {
  const { sub } = await currentSubscription()
  if (!sub) throw new Error('Reminder is not switched on yet.')
  await post('/subscribe', { subscription: sub.toJSON(), time, tz: Intl.DateTimeFormat().resolvedOptions().timeZone })
}

/** Must be called straight from a tap: iPhone only shows the permission question after one. */
export async function enableReminder(time: string) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error('Notifications are off for Tide. Turn them on in iPhone Settings, under Notifications, then Tide.')
  }
  const { reg, sub } = await currentSubscription()
  if (!sub) {
    await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY!) as BufferSource })
  }
  await syncReminder(time)
}

export async function disableReminder() {
  const { sub } = await currentSubscription()
  if (!sub) return
  await post('/unsubscribe', { endpoint: sub.endpoint }).catch(() => {})
  await sub.unsubscribe()
}

export async function sendTestReminder() {
  const { sub } = await currentSubscription()
  if (!sub) throw new Error('Reminder is not switched on yet.')
  await post('/test', { endpoint: sub.endpoint })
}
