/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<string | { url: string; revision: string | null }> }

// Take over as soon as a new version is ready, so updates apply on the next open.
self.skipWaiting()
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
// The motion demo page is a separate page, so the app's shell must not answer for it.
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: [/motion-demo.html/] }))

// The reminder server sends an empty push at the chosen time. iPhone requires every push to show a notification.
self.addEventListener('push', (e) => {
  e.waitUntil(
    self.registration.showNotification('Time to log', {
      body: 'How is your gut today? Tap to add a log.',
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      tag: 'daily-reminder',
    }),
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (wins.length > 0) return void (await wins[0].focus())
      await self.clients.openWindow(self.registration.scope)
    })(),
  )
})
