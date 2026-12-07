// Tide reminder server (Cloudflare Worker).
//
// It exists only because iPhone web apps can't schedule their own notifications. It keeps, for each phone:
// the notification address, the reminder time and the time zone. It never receives any log.
// Once a minute it sends an empty "push" to every phone whose reminder time has arrived. The app's
// service worker (src/sw.ts) turns that push into the visible notification.

interface Env {
  REMINDERS: { get(key: string): Promise<string | null>; put(key: string, value: string): Promise<void> }
  VAPID_PRIVATE_JWK: string // secret
  VAPID_PUBLIC_KEY: string
  VAPID_SUBJECT: string
}

interface Sub {
  endpoint: string
  time: string // HH:MM in the phone's own time zone
  tz: string
  lastSent?: string // YYYY-MM-DD in that time zone
}

const ORIGINS = ['https://kareem-elkinawy.github.io', 'http://localhost:5173', 'http://localhost:4173']
const PUSH_HOSTS = [/(^|\.)push\.apple\.com$/, /(^|\.)googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/]
const MAX_SUBS = 50
const LATE_LIMIT_MIN = 90 // if a tick was missed, still send within 90 minutes, but never later

const enc = new TextEncoder()
const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

const reply = (data: unknown, status: number, cors: Record<string, string>) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function load(env: Env): Promise<Sub[]> {
  const raw = await env.REMINDERS.get('subs')
  return raw ? (JSON.parse(raw) as Sub[]) : []
}
const save = (env: Env, subs: Sub[]) => env.REMINDERS.put('subs', JSON.stringify(subs))

function validEndpoint(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > 1000) return false
  try {
    const u = new URL(v)
    return u.protocol === 'https:' && PUSH_HOSTS.some((re) => re.test(u.hostname))
  } catch {
    return false
  }
}

function validZone(tz: unknown): tz is string {
  if (typeof tz !== 'string') return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** The date and minutes-since-midnight right now in a time zone. */
export function localNow(tz: string, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

export function isDue(sub: Sub, now = new Date()) {
  const { date, minutes } = localNow(sub.tz, now)
  const [h, m] = sub.time.split(':').map(Number)
  const target = h * 60 + m
  return sub.lastSent !== date && minutes >= target && minutes - target < LATE_LIMIT_MIN
}

let signingKey: CryptoKey | undefined
async function vapidJwt(audience: string, env: Env) {
  signingKey ??= await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const head = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const body = b64url(enc.encode(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT })))
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signingKey, enc.encode(`${head}.${body}`))
  return `${head}.${body}.${b64url(sig)}`
}

/** Sends an empty push. Returns 'gone' when the phone has unsubscribed and should be forgotten. */
export async function sendPush(endpoint: string, env: Env): Promise<'ok' | 'gone' | 'error'> {
  const jwt = await vapidJwt(new URL(endpoint).origin, env)
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`, TTL: '3600', Urgency: 'normal' },
  })
  if (res.status >= 200 && res.status < 300) return 'ok'
  if (res.status === 404 || res.status === 410) return 'gone'
  console.log('push failed', res.status, (await res.text()).slice(0, 200))
  return 'error'
}

async function sendDue(env: Env) {
  const subs = await load(env)
  const keep: Sub[] = []
  let changed = false
  for (const s of subs) {
    if (isDue(s)) {
      const result = await sendPush(s.endpoint, env)
      if (result === 'gone') {
        changed = true
        continue
      }
      if (result === 'ok') {
        s.lastSent = localNow(s.tz).date
        changed = true
      }
    }
    keep.push(s)
  }
  if (changed) await save(env, keep)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? ''
    const cors = corsHeaders(origin)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    if (req.method !== 'POST' || !ORIGINS.includes(origin)) return reply({ error: 'not allowed' }, 403, cors)

    let body: Record<string, any>
    try {
      body = (await req.json()) as Record<string, any>
    } catch {
      return reply({ error: 'bad request' }, 400, cors)
    }
    const path = new URL(req.url).pathname

    if (path === '/subscribe') {
      const endpoint = body.subscription?.endpoint
      if (!validEndpoint(endpoint) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.time) || !validZone(body.tz)) {
        return reply({ error: 'bad request' }, 400, cors)
      }
      const subs = await load(env)
      const i = subs.findIndex((s) => s.endpoint === endpoint)
      if (i < 0 && subs.length >= MAX_SUBS) return reply({ error: 'full' }, 507, cors)
      const next: Sub = { endpoint, time: body.time, tz: body.tz }
      // Keep today's "already sent" mark only if the time did not change.
      if (i >= 0 && subs[i].time === next.time) next.lastSent = subs[i].lastSent
      if (i >= 0) subs[i] = next
      else subs.push(next)
      await save(env, subs)
      return reply({ ok: true }, 200, cors)
    }

    if (path === '/unsubscribe') {
      const subs = await load(env)
      await save(env, subs.filter((s) => s.endpoint !== body.endpoint))
      return reply({ ok: true }, 200, cors)
    }

    if (path === '/test') {
      const known = (await load(env)).some((s) => s.endpoint === body.endpoint)
      if (!known || !validEndpoint(body.endpoint)) return reply({ error: 'unknown' }, 404, cors)
      const result = await sendPush(body.endpoint, env)
      return reply({ result }, result === 'ok' ? 200 : 502, cors)
    }

    return reply({ error: 'not found' }, 404, cors)
  },

  async scheduled(_event: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    ctx.waitUntil(sendDue(env))
  },
}
