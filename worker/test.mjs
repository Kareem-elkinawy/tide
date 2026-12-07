// Checks the reminder server's logic without any network. Run: node test.mjs (Node 22.18 or newer)
import assert from 'node:assert/strict'
import { webcrypto as crypto } from 'node:crypto'
import worker, { isDue, localNow, sendPush } from './src/index.ts'

const b64url = (buf) => Buffer.from(buf).toString('base64url')
const fromB64url = (s) => Buffer.from(s, 'base64url')

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
const publicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))

const store = new Map()
const env = {
  REMINDERS: { get: async (k) => store.get(k) ?? null, put: async (k, v) => void store.set(k, v) },
  VAPID_PRIVATE_JWK: JSON.stringify(privateJwk),
  VAPID_PUBLIC_KEY: b64url(publicRaw),
  VAPID_SUBJECT: 'https://example.test/tide',
}

const ENDPOINT = 'https://web.push.apple.com/abc123'
let pushes = []
let pushStatus = 201
globalThis.fetch = async (url, init) => {
  pushes.push({ url: String(url), init })
  return new Response('', { status: pushStatus })
}

// Time zones
const t = new Date('2026-12-07T02:30:00Z') // 21:30 on 6 Dec in New York
assert.deepEqual(localNow('America/New_York', t), { date: '2026-12-06', minutes: 21 * 60 + 30 })
assert.deepEqual(localNow('Africa/Cairo', t), { date: '2026-12-07', minutes: 4 * 60 + 30 })

// Due rules
const sub = { endpoint: ENDPOINT, time: '21:00', tz: 'America/New_York' }
assert.equal(isDue(sub, t), true, 'due after the time')
assert.equal(isDue({ ...sub, lastSent: '2026-12-06' }, t), false, 'not twice in one day')
assert.equal(isDue({ ...sub, time: '22:00' }, t), false, 'not before the time')
assert.equal(isDue({ ...sub, time: '19:00' }, t), false, 'not more than 90 minutes late')
assert.equal(isDue({ ...sub, lastSent: '2026-12-05' }, t), true, 'a new day resets it')

// Push request and signature
assert.equal(await sendPush(ENDPOINT, env), 'ok')
const sent = pushes.at(-1)
assert.equal(sent.url, ENDPOINT)
const auth = sent.init.headers.Authorization
const [, jwt, k] = /^vapid t=(\S+), k=(\S+)$/.exec(auth)
assert.equal(k, env.VAPID_PUBLIC_KEY)
const [h, p, s] = jwt.split('.')
assert.deepEqual(JSON.parse(fromB64url(h)), { typ: 'JWT', alg: 'ES256' })
const claims = JSON.parse(fromB64url(p))
assert.equal(claims.aud, 'https://web.push.apple.com')
assert.equal(claims.sub, env.VAPID_SUBJECT)
assert.ok(claims.exp > Date.now() / 1000 && claims.exp <= Date.now() / 1000 + 24 * 3600, 'expires within 24 hours')
const verified = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, fromB64url(s), new TextEncoder().encode(`${h}.${p}`))
assert.equal(verified, true, 'signature verifies with the public key')
pushStatus = 410
assert.equal(await sendPush(ENDPOINT, env), 'gone')
pushStatus = 500
assert.equal(await sendPush(ENDPOINT, env), 'error')
pushStatus = 201

// HTTP routes
const ORIGIN = 'https://kareem-elkinawy.github.io'
const call = (path, body, origin = ORIGIN) =>
  worker.fetch(new Request(`https://w.test${path}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), env)

assert.equal((await call('/subscribe', { subscription: { endpoint: ENDPOINT }, time: '21:00', tz: 'Africa/Cairo' }, 'https://evil.test')).status, 403)
assert.equal((await call('/subscribe', { subscription: { endpoint: 'https://evil.test/x' }, time: '21:00', tz: 'Africa/Cairo' })).status, 400)
assert.equal((await call('/subscribe', { subscription: { endpoint: ENDPOINT }, time: '25:00', tz: 'Africa/Cairo' })).status, 400)
assert.equal((await call('/subscribe', { subscription: { endpoint: ENDPOINT }, time: '21:00', tz: 'Not/AZone' })).status, 400)
assert.equal((await call('/subscribe', { subscription: { endpoint: ENDPOINT, keys: { auth: 'secret' } }, time: '21:00', tz: 'Africa/Cairo' })).status, 200)
const stored = JSON.parse(store.get('subs'))
assert.deepEqual(stored, [{ endpoint: ENDPOINT, time: '21:00', tz: 'Africa/Cairo' }], 'stores only address, time and zone')

assert.equal((await call('/test', { endpoint: 'https://web.push.apple.com/unknown' })).status, 404)
pushes = []
assert.equal((await call('/test', { endpoint: ENDPOINT })).status, 200)
assert.equal(pushes.length, 1)

// The once-a-minute job
store.set('subs', JSON.stringify([{ endpoint: ENDPOINT, time: '00:00', tz: 'Africa/Cairo' }]))
pushes = []
let job
await worker.scheduled({}, env, { waitUntil: (p) => (job = p) })
await job
const today = localNow('Africa/Cairo')
if (today.minutes < 90) {
  assert.equal(pushes.length, 1, 'sent just after midnight')
  assert.equal(JSON.parse(store.get('subs'))[0].lastSent, today.date)
} else {
  assert.equal(pushes.length, 0, 'too late for a midnight reminder')
}

// A phone that has unsubscribed is forgotten
store.set('subs', JSON.stringify([{ endpoint: ENDPOINT, time: '00:00', tz: 'Pacific/Kiritimati', lastSent: '1999-01-01' }]))
const kiri = localNow('Pacific/Kiritimati')
pushStatus = 410
pushes = []
await worker.scheduled({}, env, { waitUntil: (p) => (job = p) })
await job
if (kiri.minutes < 90) assert.deepEqual(JSON.parse(store.get('subs')), [], 'gone phones are removed')

assert.equal((await call('/unsubscribe', { endpoint: ENDPOINT })).status, 200)
console.log('all reminder server checks passed')
