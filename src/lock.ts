// App lock. A PIN keeps casual snoopers out. It is not encryption: the logs on the phone are not encrypted.
// Optional Face ID uses the phone's built-in passkey check (WebAuthn). The phone does the checking.

const KEY = 'tide.lock'
const enc = new TextEncoder()

export interface LockConfig {
  salt: string
  hash: string
  /** Minutes in the background before the app locks again. 0 means every time. */
  delay: 0 | 1 | 5
  /** Passkey id when Face ID is switched on. */
  cred?: string
}

export function getLock(): LockConfig | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as LockConfig) : null
  } catch {
    return null
  }
}
export const saveLock = (cfg: LockConfig) => localStorage.setItem(KEY, JSON.stringify(cfg))
export const clearLock = () => localStorage.removeItem(KEY)

const toB64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function derive(pin: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 150000, hash: 'SHA-256' }, key, 256)
  return toB64(bits)
}

export async function makeLock(pin: string, delay: LockConfig['delay'] = 0, cred?: string): Promise<LockConfig> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { salt: toB64(salt), hash: await derive(pin, salt), delay, cred }
}

export async function checkPin(pin: string, cfg: LockConfig) {
  return (await derive(pin, fromB64(cfg.salt))) === cfg.hash
}

export async function biometricAvailable() {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
  } catch {
    return false
  }
}

/** Asks the phone to create a Face ID passkey. Returns its id. */
export async function registerBiometric(): Promise<string> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Tide' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'tide', displayName: 'Tide' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null
  if (!cred) throw new Error('Face ID was not set up.')
  return toB64(cred.rawId)
}

export async function unlockWithBiometric(cred: string): Promise<boolean> {
  try {
    await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: fromB64(cred) as BufferSource }],
        userVerification: 'required',
        timeout: 60000,
      },
    })
    return true
  } catch {
    return false
  }
}
