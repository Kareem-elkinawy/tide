interface ImportMetaEnv {
  /** Address of the small server that sends the daily reminder. Not secret. */
  readonly VITE_REMINDER_URL?: string
  /** Public half of the push key pair. Not secret. */
  readonly VITE_VAPID_PUBLIC_KEY?: string
}

/** The day this version was built, set in vite.config.ts. */
declare const __BUILD_DATE__: string
