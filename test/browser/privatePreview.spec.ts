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
  'checkout-success': { el: 'Κεραμική κούπα (δείγμα)', en: 'Ceramic mug (sample)' },
  'account': { el: 'sample@example.com', en: 'sample@example.com' },
  'account-page': { el: 'sample@example.com', en: 'sample@example.com' },
  // Nobody is signed in: the form is there to be filled.
  'sign-in': { el: 'type="password"', en: 'type="password"' },
  'sign-up': { el: 'type="password"', en: 'type="password"' },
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
/** Presses every link and button of the page, and sends every form of it. */
const pressEverything = (page: Page) => page.evaluate(() => new Promise<void>((resolve) => {
  document.querySelectorAll<HTMLElement>('a, button, [role=button]').forEach((control) => {
    for (const type of ['pointerdown', 'mousedown']) control.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }))
    control.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    control.click()
  })
  document.querySelectorAll('form').forEach((form) => {
    form.requestSubmit()
    form.submit()
  })
  requestIdleCallback(() => resolve())
}))
const GUARDED = /^<script>\((?:function|\()/
const firstScript = (html: string) => html.match(/<script[^>]*>[\s\S]{0,40}/i)?.[0]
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
      // On the screen, not only in what the page was sent.
      expect(await page.locator('#main-content').innerHTML()).toMatch(/δείγμα|sample|type="password"/i)

      // A picture, opened by itself too: nothing on it can be pressed or sent.
      await pressEverything(page)
      expect(page.url()).toBe(storefront.url(design, pathOf(key, language)))
      expect(requests.filter(request => new URL(request.url()).pathname.startsWith('/auth/'))).toEqual([])

      // Rule 2: no call the page makes carries a cookie, and nothing of the browser's is there to be read.
      const cookies = await Promise.all(callsOf(requests).map(async request => [new URL(request.url()).pathname, (await request.allHeaders()).cookie]))
      expect(cookies.filter(([, cookie]) => cookie !== undefined)).toEqual([])
      expect(sockets).toEqual([])

      // Rule 3: only reads leave the page, all of them the store's own, and none was refused.
      expect(requests.filter(request => request.method() !== 'GET').map(request => request.url())).toEqual([])
      expect(callsOf(requests).map(request => new URL(request.url()).pathname).filter(path => /^\/api\/(?:cart|user|orders|_auth|_allauth|shipping\/options|websocket|notification|b2b|loyalty|giftcard)/.test(path))).toEqual([])
      expect(await refusedOf(page)).toEqual([])
      // Nor does the browser read a link's page ahead, which it would ask for with a cookie.
      expect(requests.map(request => new URL(request.url()).pathname).filter(path => path.endsWith('/_payload.json') && !path.startsWith(pathOf(key, language)))).toEqual([])

      // Nobody signs out here: the news of it reaches nothing.
      await page.evaluate(() => window.useNuxtApp!().callHook('auth:change', { detail: { status: 401, data: { flows: [] }, meta: { is_authenticated: false } } }))
      expect(await refusedOf(page)).toEqual([])
      expect(await page.content()).toContain(SAMPLE[key][language])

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
    expect(firstScript(body)).toMatch(GUARDED)
    expect(THEIRS.filter(word => body.includes(word))).toEqual([])
    await visitor.close()
  })
})

describe('the guard of a private page\'s preview', () => {
  it('is the page\'s first script, and alone leaves nothing of the browser\'s to the page', async () => {
    const visitor = await somebody('default')
    // None of the app's scripts comes: what holds is the guard's own doing.
    await visitor.route('**/_nuxt/**/*.js', route => route.abort())
    await visitor.route('**/_nuxt/*.js', route => route.abort())
    const page = await visitor.newPage()
    const sent: string[] = []
    page.on('request', request => request.method() !== 'GET' && sent.push(request.url()))
    const address = storefront.url('default', pathOf('sign-in'))
    await page.goto(address)
    expect(firstScript(await visitor.request.get(address).then(answer => answer.text()))).toMatch(GUARDED)
    expect(await page.evaluate(() => window.useNuxtApp)).toBeUndefined()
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
      const write = await fetch('/api/feedback', { method: 'POST', body: '{}' }).then(() => 'sent', (error: Error) => error.message)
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
      write: 'The private preview refused POST /api/feedback',
      local: [null, 0],
      session: [null, 0],
      refused: ['XMLHttpRequest', 'WebSocket', 'EventSource'],
      beacon: false,
      there: [],
      serviceWorker: false,
    })
    await pressEverything(page)
    expect([page.url(), sent]).toEqual([address, []])
    await visitor.unrouteAll()

    // The browser still has them, for the store's own pages.
    const store = await visitor.newPage()
    await store.goto(storefront.url('default', '/contact'))
    expect(await store.evaluate(() => [document.cookie.includes('mine=1'), localStorage.getItem('theirs')])).toEqual([false, 'shopper@example.com'])
    await visitor.close()
  })

  it('hears nothing another tab writes to the storage', async () => {
    const visitor = await somebody('default')
    const listening = async (path: string) => {
      const page = await visitor.newPage()
      await page.goto(storefront.url('default', path))
      await page.evaluate(() => {
        const heard: (string | null)[] = []
        Object.assign(window, { heard })
        window.addEventListener('storage', event => heard.push(event.newValue))
      })
      return () => page.evaluate(() => (window as unknown as { heard: string[] }).heard)
    }
    const preview = await listening(pathOf('cart'))
    const store = await listening('/contact')
    const other = await visitor.newPage()
    await other.goto(storefront.url('default', '/contact'))
    await other.evaluate(() => localStorage.setItem('word', 'theirs'))
    await vi.waitFor(async () => expect(await store()).toContain('theirs'), { timeout: 5000 })
    expect(await preview()).toEqual([])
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

  it.each([
    ['/_builder/template/%63art', '/_builder/template/cart'],
    ['/en/%5Fbuilder/template/sign%2Din?builder-canvas', '/en/_builder/template/sign-in?builder-canvas'],
  ])('has one spelling: %s leads to it', async (encoded, plain) => {
    const { statusCode, location } = await storefront.request('default', encoded)
    expect([statusCode, location]).toEqual([302, plain])
  })

  it('is no page for a name that is not one', async () => {
    expect((await storefront.request('default', '/_builder/template/orders')).statusCode).toBe(404)
  })
})

describe.each(DESIGNS)('a link to a private page\'s preview inside the store, in the design %s', (design) => {
  it.each(KEYS)('opens %s as a document of its own, not as the real page', async (key) => {
    const visitor = await somebody(design)
    const { page } = await open(visitor, storefront.url(design, '/contact'))
    // They are signed in here, as on any page of the store.
    await page.waitForFunction(() => Boolean((window.useNuxtApp!().payload.state['$snuxt-session'] as { user?: unknown } | null)?.user))
    const requests: Request[] = []
    await page.evaluate(() => Object.assign(window, { theStore: true }))
    page.on('request', request => requests.push(request))

    await page.evaluate(path => void window.useNuxtApp!().$router.push(path), pathOf(key))
    await page.waitForURL(url => url.pathname === pathOf(key))
    await page.waitForFunction(() => !('theStore' in window) && window.useNuxtApp?.().isHydrating === false)
    await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => undefined)
    const live = await page.content()
    expect(live).toContain(SAMPLE[key].el)
    expect(THEIRS.filter(word => live.includes(word))).toEqual([])
    expect((await Promise.all(callsOf(requests).map(request => request.allHeaders()))).filter(({ cookie }) => cookie !== undefined)).toEqual([])
    expect(requests.filter(request => request.method() !== 'GET').map(request => request.url())).toEqual([])
    await visitor.close()
  }, 40000)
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

    // A press on the page does nothing, not even on a quantity, which acts before the click; and a section is picked, the cart itself too.
    const frame = editor.frames().find(frame => frame.url().includes('/_builder/template/'))!
    await main.locator('button').first().click()
    await main.getByText('Το κείμενο του καταστήματος').click()
    // The editor's own shortcut is heard all the same.
    await frame.press('body', 'Control+k')
    await frame.evaluate(() => fetch('/api/user/addresses').catch(() => undefined))
    // A read of the store's it may make goes out.
    await frame.evaluate(() => fetch('/api/pay-way').then(answer => answer.text()))
    const told = await vi.waitFor(async () => {
      const events = await editor.evaluate(() => (window as unknown as { told: { type: string, request?: string, node?: string }[] }).told)
      expect(events.some(({ type }) => type === 'refused')).toBe(true)
      return events
    }, { timeout: 5000 })
    expect(told.filter(({ type }) => type === 'refused').map(({ request }) => request)).toEqual(['GET /api/user/addresses'])
    expect(told.filter(({ type }) => type === 'pick').map(({ node }) => node)).toEqual(['cart_main', 'mine'])
    expect(told.filter(({ type }) => type === 'assistant')).toHaveLength(1)
    // Framed by a signed-in person who is staff too, the frame's own calls carry neither.
    const calls = callsOf(requests.filter(request => request.frame() === frame))
    expect(calls.map(request => request.method())).toEqual(calls.map(() => 'GET'))
    expect(calls.map(request => new URL(request.url()).pathname)).toContain('/api/pay-way')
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
