import type { IncomingMessage, ServerResponse } from 'node:http'
import type { BrowserContext, Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { makeOrder } from '../fixtures/order'
import { sendJson } from '../helpers/e2e'
import { AXE, DEVICES, SCHEMES, check, show } from './accessibility'
import { accountStoreUpstream, signIn } from './accountStore'
import { atRest } from './atRest'
import { ORDERS, confirmed } from './checkoutStore'
import { openLive } from './sectionsBelow'
import { DESIGNS, faults } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Notices on a customer's own device, on the production build in Chromium.
 *
 * In the whole Chromium: its headless shell can show no notification. A test
 * browser has no push service, so its subscription is STUBBED
 * (`PushManager.subscribe` and `getSubscription`); the worker, its
 * registration, the permission, the message (CDP
 * `ServiceWorker.deliverPushMessage`) and the notification it shows are the
 * browser's own. A system notification cannot be pressed from a test, so the
 * press is a `notificationclick` the worker is given for that notification.
 */
const SWITCH = 'Ειδοποιήσεις σε αυτή τη συσκευή'
const OFFER = 'Μάθε πότε φτάνει η παραγγελία σου'
const SUBSCRIPTION = { endpoint: 'https://push.example/browser', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }

/** What the fake Django was told, in the order it was told it. */
const told: { path: string, body: Record<string, unknown> }[] = []

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString() || '{}')
}

function upstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const path = url.pathname.replace('/api/v1', '')
  if (path === `/order/uuid/${ORDERS.placed.uuid}`) return sendJson(res, makeOrder({ ...ORDERS.placed }))
  if (req.method !== 'POST' || !path.startsWith('/notification/push/')) return accountStoreUpstream(req, res, url)
  void readBody(req).then((body) => {
    told.push({ path, body })
    if (path !== '/notification/push/devices') {
      res.statusCode = 204
      return res.end()
    }
    const subscribed = told.some(call => call.path === '/notification/push/subscribe')
    sendJson(res, subscribed
      ? [{ id: 1, family: 'Chrome', language: 'el', created: '2026-01-02T10:00:00+02:00', lastDelivered: null, current: body.endpoint === SUBSCRIPTION.endpoint }]
      : [])
  })
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream, channel: 'chromium' })
})
afterAll(async () => {
  await storefront?.stop()
})

/** The browser's subscription, kept across page loads as a real one is. */
async function stubSubscription(visitor: BrowserContext) {
  await visitor.addInitScript((subscription) => {
    const KEPT = 'stub-push-subscription'
    const bytes = (key: string) => Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), character => character.charCodeAt(0)).buffer
    const held = () => {
      const key = localStorage.getItem(KEPT)
      return key === null
        ? null
        : {
            endpoint: subscription.endpoint,
            options: { userVisibleOnly: true, applicationServerKey: bytes(key) },
            toJSON: () => subscription,
            unsubscribe: async () => {
              localStorage.removeItem(KEPT)
              return true
            },
          }
    }
    Object.defineProperty(PushManager.prototype, 'getSubscription', { value: async () => held() })
    Object.defineProperty(PushManager.prototype, 'subscribe', { value: async (options: { applicationServerKey: string }) => {
      localStorage.setItem(KEPT, options.applicationServerKey)
      return held()
    } })
  }, SUBSCRIPTION)
}

/**
 * A signed-in shopper at the store that offers notices in `design`, in a
 * browser that would let it show them (a test browser refuses until told).
 */
async function shopper(design: (typeof DESIGNS)[number]) {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
  const at = (path: string) => storefront.url(design, path, 'push')
  await visitor.grantPermissions(['notifications'], { origin: new URL(at('/')).origin })
  await signIn(visitor, at('/'))
  await stubSubscription(visitor)
  return { visitor, at }
}

const workers = (page: Page) => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)

/** The notifications the store's worker is showing. */
const shown = (page: Page) => page.evaluate(async () => {
  const registration = await navigator.serviceWorker.getRegistration('/')
  return (await registration!.getNotifications()).map(({ title, body, lang, tag, data }) => ({ title, body, lang, tag, data }))
})

/** The key of the subscription the browser holds (`stubSubscription`), or `null`. */
const held = (page: Page) => page.evaluate(() => localStorage.getItem('stub-push-subscription'))

/** Has the browser take `data` as a push message for the store's worker, and waits until the worker has shown it. */
async function send(page: Page, data: string) {
  const worker = page.context().serviceWorkers()[0] ?? await page.context().waitForEvent('serviceworker')
  await worker.evaluate(() => {
    const { registration } = globalThis as unknown as { registration: ServiceWorkerRegistration }
    const show = ServiceWorkerRegistration.prototype.showNotification.bind(registration)
    Reflect.set(globalThis, 'noticeShown', new Promise<void>((resolve) => {
      registration.showNotification = async (...notice) => {
        await show(...notice)
        resolve()
      }
    }))
  })
  const cdp = await page.context().newCDPSession(page)
  const origin = new URL(page.url()).origin
  const registered = Promise.withResolvers<string>()
  cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
    const own = registrations.find(registration => registration.scopeURL === `${origin}/` && !registration.isDeleted)
    if (own) registered.resolve(own.registrationId)
  })
  await cdp.send('ServiceWorker.enable')
  await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId: await registered.promise, data })
  await worker.evaluate(() => Reflect.get(globalThis, 'noticeShown'))
  await cdp.detach()
}

/**
 * Has the worker show `data`, and answers what is on screen then. Sent again
 * when nothing is: Chromium forgets a notice that is asked about before it is
 * drawn (`PlatformNotificationContextImpl::DoHandleSyncNotification` deletes
 * what the screen does not hold yet), and no event says that it is. The same
 * `tag` takes the place of the one before, so there is never a second.
 */
async function deliver(page: Page, data: string) {
  return await vi.waitFor(async () => {
    await send(page, data)
    const notices = await shown(page)
    expect(notices).toHaveLength(1)
    return notices
  }, { timeout: 10_000 })
}

/**
 * Presses the one notification the worker shows, waits for what that does and
 * answers the addresses a window was asked for: opening one needs the press of
 * a real user, so the worker's `openWindow` only takes note.
 */
async function press(visitor: BrowserContext): Promise<string[]> {
  const worker = visitor.serviceWorkers()[0] ?? await visitor.waitForEvent('serviceworker')
  return await worker.evaluate(async () => {
    const scope = globalThis as unknown as EventTarget & { registration: ServiceWorkerRegistration }
    const NotificationEvent = Reflect.get(globalThis, 'NotificationEvent') as new (type: string, init: { notification: Notification }) => Event
    const [notification] = await scope.registration.getNotifications()
    const event = new NotificationEvent('notificationclick', { notification: notification! })
    const opened: string[] = []
    const clients = Reflect.get(globalThis, 'clients') as { openWindow: (url: string) => Promise<null> }
    clients.openWindow = async (url) => {
      opened.push(url)
      return null
    }
    let work: Promise<unknown> | undefined
    // The browser keeps the worker alive for an event of its own alone.
    Object.assign(event, { waitUntil: (promise: Promise<unknown>) => {
      work = promise
    } })
    scope.dispatchEvent(event)
    await work
    return opened
  })
}

/** Every finding axe has for `element` as it stands, light and dark, on a desktop and a phone. */
async function findings(page: Page, element: Locator): Promise<string[]> {
  await element.evaluate(node => node.setAttribute('data-under-test', ''))
  const found: string[] = []
  await page.evaluate(AXE)
  for (const [device, viewport] of DEVICES) {
    for (const scheme of SCHEMES) {
      await show(page, viewport, scheme)
      found.push(...(await check(page, `${device} ${scheme}`, '[data-under-test]')).findings.map(({ detail }) => `${device} ${scheme}: ${detail}`))
    }
  }
  return found
}

describe('notices on a customer\'s device', () => {
  it.each(DESIGNS)('registers no worker on a page load in the design %s', async (design) => {
    const { visitor, at } = await shopper(design)
    const home = await openLive(visitor, at('/'))
    await atRest(home)
    const settings = await openLive(visitor, at('/account/notifications'))
    await settings.getByRole('switch', { name: SWITCH }).waitFor()
    await atRest(settings)

    expect([await workers(home), await workers(settings)]).toEqual([0, 0])
    expect(told.map(call => call.path)).not.toContain('/notification/push/subscribe')
    expect([...faults]).toEqual([])
    await visitor.close()
  }, 30_000)

  it.each(['default', 'webside'] as const)('switches on, shows a message and opens its address in a window of its own when pressed, in the design %s', async (design) => {
    told.length = 0
    const { visitor, at } = await shopper(design)
    const page = await openLive(visitor, at('/account/notifications'))
    const toggle = page.getByRole('switch', { name: SWITCH })

    await toggle.click()

    await vi.waitFor(async () => expect(await toggle.getAttribute('aria-checked')).toBe('true'), { timeout: 10_000 })
    await page.getByText('Αυτή η συσκευή').waitFor()
    expect(told.filter(call => call.path === '/notification/push/subscribe').map(call => call.body)).toEqual([
      { ...SUBSCRIPTION, language: 'el' },
    ])
    expect(await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration('/')
      return [registration!.scope, registration!.updateViaCache, registration!.active!.scriptURL]
    })).toEqual([at('/'), 'none', at('/push-sw.js')])

    const address = at('/account/orders/1')
    const notices = await deliver(page, JSON.stringify({ web_push: 8030, notification: { title: 'Η παραγγελία σου στάλθηκε', body: '', lang: 'el', tag: 'order-1', navigate: address } }))

    expect(notices).toEqual([
      { title: 'Η παραγγελία σου στάλθηκε', body: '', lang: 'el', tag: 'order-1', data: { navigate: address } },
    ])
    const opened = await press(visitor)
    expect(opened).toEqual([address])
    // The open tab stays where the shopper is.
    expect(page.url()).toBe(at('/account/notifications'))
    expect(await shown(page)).toEqual([])
    expect([...faults]).toEqual([])
    await visitor.close()
  }, 60_000)

  // Signed in, the notifications socket is set up on every page, once it has its ticket.
  it.each(['default', 'webside'] as const)('asks the browser nothing on a page load in the design %s', async (design) => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    const at = (path: string) => storefront.url(design, path, 'push')
    await signIn(visitor, at('/'))
    await visitor.addInitScript(() => {
      const ask = Notification.requestPermission.bind(Notification)
      Notification.requestPermission = () => {
        localStorage.setItem('asked-for-notices', 'yes')
        return ask()
      }
    })
    const page = await visitor.newPage()
    const ticket = page.waitForResponse(response => new URL(response.url()).pathname === '/api/websocket/user/ticket')

    await page.goto(at('/account/notifications'))
    expect((await ticket).status()).toBe(200)
    await atRest(page)

    expect(await page.evaluate(() => [Notification.permission, localStorage.getItem('asked-for-notices')])).toEqual(['default', null])
    expect([...faults]).toEqual([])
    await visitor.close()
  }, 30_000)

  // A sign-in that ran out, or was ended from another device, while no page
  // was open: the next page is a guest's from the start. `/` is drawn for
  // nobody and reads the session once live; the account page redirects.
  it.each([
    ['default', '/'],
    ['default', '/account/orders/1'],
    ['webside', '/'],
    ['webside', '/account/orders/1'],
  ] as const)('takes the notices back once a page finds the sign-in gone, in the design %s at %s', async (design, path) => {
    told.length = 0
    const { visitor, at } = await shopper(design)
    const page = await openLive(visitor, at('/account/notifications'))
    await page.getByRole('switch', { name: SWITCH }).click()
    await page.getByText('Αυτή η συσκευή').waitFor()
    await deliver(page, JSON.stringify({ web_push: 8030, notification: { title: 'Η παραγγελία σου στάλθηκε', body: '', lang: 'el', tag: 'order-1', navigate: at('/account/orders/1') } }))
    expect(await held(page)).not.toBeNull()
    await page.close()
    await visitor.clearCookies()

    const later = await openLive(visitor, at(path))

    await vi.waitFor(async () => expect([await held(later), await shown(later)]).toEqual([null, []]), { timeout: 10_000 })
    expect([...faults]).toEqual([])
    await visitor.close()
  }, 60_000)

  it.each(['default', 'webside'] as const)('has no accessibility finding on the card, off and with this device listed, in the design %s', async (design) => {
    told.length = 0
    const { visitor, at } = await shopper(design)
    const page = await openLive(visitor, at('/account/notifications'))
    const toggle = page.getByRole('switch', { name: SWITCH })
    await toggle.waitFor()
    const card = page.locator('#main-content section').filter({ has: toggle })
    expect(await findings(page, card)).toEqual([])

    await toggle.click()

    await page.getByText('Αυτή η συσκευή').waitFor()
    await vi.waitFor(async () => expect(await toggle.getAttribute('aria-checked')).toBe('true'), { timeout: 10_000 })
    expect(await findings(page, card)).toEqual([])
    expect([...faults]).toEqual([])
    await visitor.close()
  }, 90_000)

  it.each(['default', 'webside'] as const)('offers notices below the order, inside a phone\'s screen and with no accessibility finding, in the design %s', async (design) => {
    const { visitor, at } = await shopper(design)
    const page = await visitor.newPage()
    await page.setViewportSize(DEVICES[1][1])
    await page.goto(at(`/checkout/success/${ORDERS.placed.uuid}`))
    await confirmed(page)
    await page.getByText(OFFER).waitFor()
    await atRest(page)
    const offer = page.locator('#main-content [data-slot="root"]').filter({ hasText: OFFER }).last()
    const [box, number] = await Promise.all([offer.boundingBox(), page.locator('#main-content').getByText(`#${ORDERS.placed.id}`).first().boundingBox()])
    expect(box!.y).toBeGreaterThan(number!.y + number!.height)
    expect(box!.x).toBeGreaterThan(0)
    expect(box!.x + box!.width).toBeLessThan(DEVICES[1][1].width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(DEVICES[1][1].width)
    expect(await findings(page, offer)).toEqual([])
    expect([...faults]).toEqual([])
    await visitor.close()
  }, 90_000)

  it.each(DESIGNS)('serves the worker to be asked about again every time, in the design %s', async (design) => {
    const { statusCode, headers } = await storefront.request(design, '/push-sw.js')

    expect(statusCode).toBe(200)
    expect(headers['content-type']).toContain('javascript')
    expect(headers['cache-control']).toBe('no-cache')
    expect(headers['cloudflare-cdn-cache-control']).toBe('no-store')
  })
})
