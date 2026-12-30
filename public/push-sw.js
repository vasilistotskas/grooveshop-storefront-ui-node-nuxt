/**
 * The store's push worker: it shows a notice Django sends to this browser
 * and opens the notice's address when it is pressed. It has no `fetch`
 * handler and no cache, so it never stands between a page and the network.
 *
 * Written by hand and served as it stands (`nuxt.config.ts` sends it with
 * `no-cache`); registered only when a customer switches notices on
 * (`app/composables/useWebPush.ts`). The payload is Django's
 * (`src/notification/web_push.py`): `web_push: 8030` and `notification`
 * with `title`, `body`, `lang`, `tag` and `navigate`.
 */

// The store's own icon, or none: `server/middleware/6.tenant-favicon.ts`
// sends `/favicon/**` to the store's favicon and answers 404 for a store
// that has none, so this never shows another store's.
const ICON = '/favicon/android-icon-192x192.png'

function readNotice(data) {
  try {
    const message = data.json()
    if (message.web_push === 8030 && message.notification.title) return message.notification
  }
  catch {
    // No payload, or not JSON: the neutral line below is shown instead.
  }
  return null
}

/** Shown for a push that cannot be read: a browser takes the permission from a site that shows nothing. */
function neutralNotice() {
  const lang = self.navigator.language.startsWith('el') ? 'el' : 'en'
  return { title: lang === 'el' ? 'Νέα ειδοποίηση' : 'New notification', lang }
}

/** The address as this store's own, or null: another origin is never opened. */
function ownAddress(navigate) {
  if (typeof navigate !== 'string') return null
  try {
    const url = new URL(navigate, self.location.origin)
    return url.origin === self.location.origin ? url.href : null
  }
  catch {
    return null
  }
}

/** Bring a tab of the store to the address, or open one. */
async function show(address) {
  // A tab open since before the worker was registered can only be sent to
  // another address once the worker controls it.
  await self.clients.claim()
  const tabs = (await self.clients.matchAll({ type: 'window' }))
    .filter(tab => tab.frameType !== 'nested')
  const there = tabs.find(tab => tab.url === address)
  if (there) return there.focus()
  // `matchAll` lists the tab used last first.
  if (tabs[0]) {
    const moved = await tabs[0].navigate(address)
    return moved?.focus()
  }
  return self.clients.openWindow(address)
}

// A changed worker takes over at once, not once every tab of the store has
// closed: it keeps no cache and answers no `fetch`, so no open page depends on
// the one before.
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('push', (event) => {
  const notice = readNotice(event.data) ?? neutralNotice()
  event.waitUntil(self.registration.showNotification(notice.title, {
    body: notice.body,
    lang: notice.lang,
    tag: notice.tag,
    icon: ICON,
    data: { navigate: notice.navigate },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const address = ownAddress(event.notification.data?.navigate)
  if (address) event.waitUntil(show(address))
})
