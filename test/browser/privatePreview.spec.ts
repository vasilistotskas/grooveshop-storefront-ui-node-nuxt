import type { BrowserContext, Page, Request } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { accountStoreUpstream, signIn } from './accountStore'
import { editorStoreUpstream } from './editorStore'
import { DESIGNS, faults } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { PRIVATE_PAGES } from '../../shared/utils/privatePreview'
import type { PrivatePageKey } from '../../shared/utils/privatePreview'

/**
 * The private pages as the page editor previews them (`PRIVATE_PAGES`), opened
 * by a person who is signed in, holds a cart and has said yes to every tracker,
 * in a store that has them all. Three rules keep that person out, and each has
 * a test here that fails without it: what the server sends is anonymous (it is
 * a page Nitro caches), the browser sends and reads nothing of theirs (the
 * guard), and every request is answered from a table.
 */
const KEYS = Object.keys(PRIVATE_PAGES) as PrivatePageKey[]
const LANGUAGES = { el: '', en: '/en' } as const
const pathOf = (key: PrivatePageKey, language: keyof typeof LANGUAGES = 'el') => `${LANGUAGES[language]}/_builder/template/${key}`

/** What Django has of the signed-in person (`accountStore.ts`), none of which a preview may show. */
const THEIRS = ['shopper@example.com', 'user9@example.com', 'user9', 'Προϊόν 1', 'Product 1', '00000000-0000-4002-8000-000000000001']
/** What each page shows instead, which says that it is a sample. */
const SAMPLE: Record<PrivatePageKey, Record<keyof typeof LANGUAGES, string>> = {
  'cart': { el: 'Κεραμική κούπα (δείγμα)', en: 'Ceramic mug (sample)' },
  'checkout': { el: 'Κεραμική κούπα (δείγμα)', en: 'Ceramic mug (sample)' },
  'account': { el: 'sample@example.com', en: 'sample@example.com' },
  // Nobody is signed in: the form is there to be filled.
  'sign-in': { el: 'type="password"', en: 'type="password"' },
}

/** What Django was asked, and with whose key. */
const asked: { path: string, method: string, keyed: boolean }[] = []
const upstream: FakeDjangoHandler = (req, res, url) => {
  const { authorization, 'x-session-token': session, 'x-cart-id': cart } = req.headers
  asked.push({ path: url.pathname, method: req.method!, keyed: Boolean(authorization?.startsWith('Bearer') || session || cart) })
  // The trackers of a store that has them all.
  if (url.pathname.endsWith('/tenant/resolve')) {
    const { end } = res
    res.end = ((body: string) => end.call(res, JSON.stringify({ ...JSON.parse(body) as object, metaPixelId: '1234567890', tiktokPixelId: 'TIKTOKPIXEL', gaTrackingId: 'G-TEST', clarityProjectId: 'clarity' }), 'utf8')) as typeof res.end
  }
  if (/\/(?:builder|whats-new)\//.test(url.pathname)) return editorStoreUpstream(req, res, url)
  return accountStoreUpstream(req, res, url)
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

/** A person signed in at the store of `design`, with a cart, trackers allowed and something of theirs in each storage. */
async function somebody(design: Design): Promise<BrowserContext> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1280, height: 900 } })
  const origin = storefront.url(design, '/')
  await signIn(visitor, origin)
  await visitor.addCookies([['ncc_c', 'true'], ['ncc_e', 'n|ad_storage|ad_user_data|ad_personalization|analytics_storage|personalization_storage']].map(([name, value]) => ({ name: name!, value: encodeURIComponent(value!), url: origin })))
  await visitor.addInitScript(() => {
    localStorage.setItem('theirs', 'shopper@example.com')
    sessionStorage.setItem('theirs', 'shopper@example.com')
  })
  return visitor
}

/** Opens a preview and waits until the page is live and has nothing left to ask. */
async function open(visitor: BrowserContext, address: string) {
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  const requests: Request[] = []
  const sockets: string[] = []
  page.on('request', request => requests.push(request))
  page.on('websocket', socket => sockets.push(socket.url()))
  const response = await page.goto(address)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  // Or three seconds of it: what never ends is for the test to name, not to wait for.
  await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => undefined)
  // The same answer once more, as the person's browser asks for it: Chrome lets go of a document's own body.
  const html = await visitor.request.get(address).then(answer => answer.text())
  return { page, requests, sockets, status: response!.status(), html }
}
const callsOf = (requests: Request[]) => requests.filter(request => new URL(request.url()).pathname.startsWith('/api/'))
const refusedOf = (page: Page) => page.evaluate(() => (window.useNuxtApp!().payload.state['$sprivate-preview-refused'] as string[] | undefined) ?? [])

describe.each(DESIGNS)('a private page\'s preview in the design %s, opened by a signed-in person', (design) => {
  it.each(KEYS)('shows %s on sample data, with nothing of theirs in the page, its requests or Django\'s', async (key) => {
    const visitor = await somebody(design)
    // They are signed in: the store's own page shows them.
    expect(await visitor.request.get(storefront.url(design, '/account')).then(answer => answer.text())).toContain(THEIRS[1])

    for (const language of ['el', 'en'] as const) {
      asked.length = 0
      const { page, requests, sockets, status, html } = await open(visitor, storefront.url(design, pathOf(key, language)))
      expect(status).toBe(200)

      // Rule 1: what the server sends, the payload in it included, is the sample's.
      expect(html).toContain(SAMPLE[key][language])
      expect(THEIRS.filter(word => html.includes(word))).toEqual([])
      expect(html).toContain('noindex')

      // Once live, the page still is.
      const live = await page.content()
      expect(live).toContain(SAMPLE[key][language])
      expect(THEIRS.filter(word => live.includes(word))).toEqual([])

      // Rule 2: no call the page makes carries a cookie, and nothing of the browser's is there to be read.
      const cookies = await Promise.all(callsOf(requests).map(async request => [new URL(request.url()).pathname, (await request.allHeaders()).cookie]))
      expect(cookies.filter(([, cookie]) => cookie !== undefined)).toEqual([])
      expect(sockets).toEqual([])

      // Rule 3: only reads leave the page, all of them the store's own, and none was refused.
      expect(requests.filter(request => request.method() !== 'GET').map(request => request.url())).toEqual([])
      expect(callsOf(requests).map(request => new URL(request.url()).pathname).filter(path => /^\/api\/(?:cart|user|orders|_auth|websocket|notification|b2b|loyalty|giftcard)/.test(path))).toEqual([])
      expect(await refusedOf(page)).toEqual([])

      // It is never the page's own address, not even when the page changes its query.
      await page.evaluate(() => window.useNuxtApp!().$router.replace({ query: { page: '2' } }))
      expect(new URL(page.url()).pathname).toBe(pathOf(key, language))

      // Django was asked for nobody, and to change nothing.
      expect(asked.filter(({ keyed, method }) => keyed || method !== 'GET')).toEqual([])
      // Nobody but the store and its pictures: no tracker, whatever the person allowed.
      const hosts = new Set(requests.map(request => new URL(request.url()).hostname).filter(Boolean))
      expect([...hosts].filter(host => !host.endsWith('.localhost'))).toEqual([])
      await page.close()
    }
    await visitor.close()
  }, 90000)

  it('is a page Nitro caches: the same for anybody, kept by no other cache', async () => {
    const visitor = await somebody(design)
    const address = storefront.url(design, `${pathOf('account')}?once=${design}`)
    const theirs = await visitor.request.get(address)
    const again = await visitor.request.get(address)
    expect([theirs.status(), again.status()]).toEqual([200, 200])
    // Nitro stamps both on what it keeps, and serves them again.
    expect(theirs.headers().etag).toMatch(/^W\//)
    expect(again.headers().etag).toBe(theirs.headers().etag)
    expect(again.headers()['last-modified']).toBe(theirs.headers()['last-modified'])
    expect(theirs.headers()['cache-control']).toBe('private, no-store')
    expect(theirs.headers()['x-frame-options']).toBe('DENY')
    expect(theirs.headers()['set-cookie']).toBeUndefined()
    // Asked for in a way the cache does not answer, there is no page, and the refusal names nobody.
    const ranged = await visitor.request.get(address, { headers: { 'range': 'bytes=0-', 'accept': 'text/html', 'sec-fetch-mode': 'navigate' } })
    expect(ranged.status()).toBe(404)
    const body = await ranged.text()
    expect(body).toContain('<html')
    expect(THEIRS.filter(word => body.includes(word))).toEqual([])
    await visitor.close()
  })
})

describe('the guard of a private page\'s preview', () => {
  it('is the page\'s first script, and leaves nothing of the browser\'s to the page', async () => {
    const visitor = await somebody('default')
    const { page, html } = await open(visitor, storefront.url('default', pathOf('cart')))
    expect(html.match(/<script[^>]*>[\s\S]{0,40}/)?.[0]).toMatch(/^<script>\((?:function|\()/)
    expect(await page.evaluate(async () => {
      const thrown = (run: () => unknown) => {
        try {
          run()
          return false
        }
        catch {
          return true
        }
      }
      document.cookie = 'mine=1'
      const cookie = document.cookie
      const write = await fetch('/api/feedback', { method: 'POST', body: '{}' }).then(() => 'sent', () => 'refused')
      return {
        cookie,
        write,
        local: [localStorage.getItem('theirs'), localStorage.length],
        session: [sessionStorage.getItem('theirs'), sessionStorage.length],
        refused: ['XMLHttpRequest', 'WebSocket', 'EventSource'].filter(name => thrown(() => new (window as unknown as Record<string, new (url: string) => unknown>)[name]!('/api/cart'))),
        beacon: navigator.sendBeacon('/api/feedback'),
        there: ['BroadcastChannel', 'cookieStore', 'indexedDB', 'caches', 'SharedWorker'].filter(name => name in window),
        serviceWorker: 'serviceWorker' in navigator,
      }
    })).toEqual({
      cookie: '',
      write: 'refused',
      local: [null, 0],
      session: [null, 0],
      refused: ['XMLHttpRequest', 'WebSocket', 'EventSource'],
      beacon: false,
      there: [],
      serviceWorker: false,
    })
    // The browser still has them, for the store's own pages.
    const store = await visitor.newPage()
    await store.goto(storefront.url('default', '/contact'))
    expect(await store.evaluate(() => [document.cookie.includes('mine=1'), localStorage.getItem('theirs')])).toEqual([false, 'shopper@example.com'])
    await visitor.close()
  })

  it('is on no page of the store', async () => {
    const visitor = await somebody('default')
    const cart = await visitor.request.get(storefront.url('default', '/cart')).then(answer => answer.text())
    expect(cart).toContain(THEIRS[3])
    expect(cart).not.toContain('The private preview refused')
    await visitor.close()
  })
})

describe('the address of a private page\'s preview', () => {
  it('is in no sitemap', async () => {
    const { body } = await storefront.request('default', '/sitemap.xml')
    expect(body).toContain('<urlset')
    expect(body).not.toContain('_builder')
  })

  it('is no page for a name that is not one', async () => {
    expect((await storefront.request('default', '/_builder/template/orders')).statusCode).toBe(404)
  })
})

describe.each(DESIGNS)('the page editor on a private page, in the design %s', (design) => {
  it('draws the store\'s sections below the working part, from its own session, and names what the samples lack', async () => {
    const visitor = await somebody(design)
    const editor = await visitor.newPage()
    editor.setDefaultTimeout(20000)
    // The editor's own page frames the preview, as `Builder/Canvas.vue` does, and hands it what Django answered.
    await editor.goto(storefront.url(design, '/_builder?ticket=once&doc=template:home'))
    await editor.locator('iframe').waitFor()
    const requests: Request[] = []
    editor.on('request', request => requests.push(request))
    await editor.evaluate(async (path) => {
      const told: { type: string, request?: string }[] = []
      Object.assign(window, { told })
      const frame = document.createElement('iframe')
      frame.id = 'private'
      frame.setAttribute('sandbox', 'allow-same-origin allow-scripts')
      frame.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:9999;background:white'
      window.addEventListener('message', (event) => {
        if (event.source !== frame.contentWindow) return
        told.push(event.data)
        if (event.data.type !== 'ready') return
        const section = (id: string, componentType: string, props: object) => ({ id, componentType, props, embeddedVideos: [] })
        frame.contentWindow!.postMessage({
          channel: event.data.channel,
          type: 'preview',
          preview: {
            pages: { 'template:cart': { sections: [section('mine', 'rich_text', { content: '<p>Το κείμενο του καταστήματος</p>' }), section('hero', 'hero_banner', { heading: 'Δεν χωρά εδώ' })] } },
            navigation: {},
          },
        }, window.location.origin)
      })
      frame.src = path
      document.body.append(frame)
    }, `${pathOf('cart')}?builder-canvas`)

    const main = editor.frameLocator('#private').locator('main').first()
    await main.getByText('Το κείμενο του καταστήματος').waitFor()
    const text = await main.innerText()
    expect(text.indexOf(SAMPLE.cart.el)).toBeGreaterThan(-1)
    expect(text.indexOf('Το κείμενο του καταστήματος')).toBeGreaterThan(text.indexOf(SAMPLE.cart.el))
    expect(text).not.toContain('Δεν χωρά εδώ')
    expect(THEIRS.filter(word => text.includes(word))).toEqual([])

    // A press on the page does nothing, not even on a quantity, which acts before the click; and a section is picked.
    const frame = editor.frames().find(frame => frame.url().includes('/_builder/template/'))!
    await main.locator('button').first().click()
    await main.getByText('Το κείμενο του καταστήματος').click()
    await frame.evaluate(() => fetch('/api/user/addresses').catch(() => undefined))
    const told = await vi.waitFor(async () => {
      const events = await editor.evaluate(() => (window as unknown as { told: { type: string, request?: string, node?: string }[] }).told)
      expect(events.some(({ type }) => type === 'refused')).toBe(true)
      return events
    }, { timeout: 5000 })
    expect(told.filter(({ type }) => type === 'refused').map(({ request }) => request)).toEqual(['GET /api/user/addresses'])
    expect(told.filter(({ type }) => type === 'pick').map(({ node }) => node)).toEqual(['mine'])
    // Framed by a signed-in person who is staff too, the frame's own calls carry neither.
    const calls = callsOf(requests.filter(request => request.frame() === frame))
    expect(calls.map(request => request.method())).toEqual(calls.map(() => 'GET'))
    expect(calls.length).toBeGreaterThan(0)
    expect((await Promise.all(calls.map(request => request.allHeaders()))).filter(({ cookie }) => cookie !== undefined)).toEqual([])
    await visitor.close()
  }, 60000)

  it('may be framed by the editor alone', async () => {
    const visitor = await somebody(design)
    const address = storefront.url(design, `${pathOf('cart')}?builder-canvas`)
    const stranger = await visitor.request.get(address)
    expect([stranger.headers()['x-frame-options'], stranger.headers()['content-security-policy']?.match(/frame-ancestors [^;]+/)?.[0]]).toEqual(['DENY', 'frame-ancestors \'none\''])
    const editor = await visitor.newPage()
    await editor.goto(storefront.url(design, '/_builder?ticket=once'))
    await editor.locator('iframe').waitFor()
    const [status, framing] = await editor.evaluate(async path => fetch(path).then(answer => [answer.status, answer.headers.get('x-frame-options')]), `${pathOf('cart')}?builder-canvas`)
    expect([status, framing]).toEqual([200, 'SAMEORIGIN'])
    await visitor.close()
  })
})

it('no page was answered wrongly', () => {
  // What the test asked for on purpose is refused and logged by the page, not by the server.
  expect([...faults]).toEqual([])
})
