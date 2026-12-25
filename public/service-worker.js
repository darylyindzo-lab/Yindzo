self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  if (!event.data) return

  const notification = event.data.json()
  if (!notification.title) return

  event.waitUntil(
    self.registration.showNotification(notification.title, {
      body: notification.body || '',
      icon: new URL('yindzo-icon-192.png', self.registration.scope).href,
      badge: new URL('yindzo-icon-192.png', self.registration.scope).href,
      tag: notification.tag,
      data: { url: notification.url || './#mon-espace' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const scopeUrl = new URL(self.registration.scope)
  const targetUrl = new URL(
    event.notification.data?.url || './#mon-espace',
    scopeUrl,
  )
  if (targetUrl.origin !== scopeUrl.origin || !targetUrl.pathname.startsWith(scopeUrl.pathname)) {
    return
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      for (const client of clients) {
        await client.navigate(targetUrl.href)
        return client.focus()
      }
      return self.clients.openWindow(targetUrl.href)
    }),
  )
})
