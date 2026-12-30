import type { Page, Request } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { shopperCookie, signIn } from './accountStore'
import { FRAMED_SAVED, PLACE, WORDS, framedFaults, framedHtml, framedStore } from './framedStore'
import { STORE_TEXT } from './listingStore'
import { VIEWPORTS, among, cutOf, drawn, faultsOnceChanged, goInside, live, openDrawn, openLive, placeLetGo, shiftsOf, watchedVisitor, widthOf, wordsOf } from './sectionsBelow'
import type { Viewport } from './sectionsBelow'
import { RESET_KEY, SIGN_IN_PAGES, TWO_STEP, WRONG_PASSWORD, halfWay, signInStoreUpstream } from './signInStore'
import { DESIGNS } from './store'
import { chunkOf, holdBack, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The sign-in and the sign-up pages as two templates of the page builder, on the
 * production build. With no document each page is the design's own, whatever the
 * reason; with one, it is drawn as it is and the store's sections stand below it
 * in the frame: nothing they do reaches the form, moves it, or tells anyone the
 * key in an address.
 */
const { upstream, letGo } = framedStore(['sign-in', 'sign-up'], (req, res, url) => {
  // The trackers of a store that has them all.
  if (url.pathname.endsWith('/tenant/resolve')) {
    const { end } = res
    res.end = ((body: string) => end.call(res, JSON.stringify({ ...JSON.parse(body) as object, metaPixelId: '1234567890', tiktokPixelId: 'TIKTOKPIXEL', gaTrackingId: 'G-TEST', clarityProjectId: 'clarity' }), 'utf8')) as typeof res.end
  }
  return signInStoreUpstream(req, res, url)
})
let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

const LOGIN = '/account/login'
const CODE = '/account/login/code'
const SIGNUP = '/account/signup'
const KEYED = `/account/password/reset/key/${RESET_KEY}`
const EMAIL = 'shopper@example.com'
const FAULTS = faultsOnceChanged(`app.$router.currentRoute.value.path === "${CODE}"`)

const form = (page: Page) => page.locator('main form:has(input)').first()
/** Where the form stands in the window, once it stays there. */
const placeOf = async (page: Page) => {
  const { x, y, width } = (await form(page).boundingBox())!
  return [x, y, width].map(Math.round)
}
// A form's own icons and other ways in settle as its page comes alive, with sections and without: where it stands is asked of itself (`placeOf`).
const visitorOf = (viewport: Viewport = 'desktop') => watchedVisitor(storefront, viewport, 'main :has(input), main :has(h1), main button, main span')
/** Sends the sign-in form with `password`. */
async function send(page: Page, password: string) {
  await page.locator('main input[type=email]').first().fill(EMAIL)
  await page.locator('main input[type=password]').first().fill(password)
  await page.locator('main button[type=submit]').first().click()
}

describe.concurrent.each(DESIGNS)('the sign-in and sign-up pages in the design %s', (design) => {
  const at = (path: string, word?: string) => storefront.url(design, path, word)
  const htmlOf = (path: string, word?: string, cookie?: string) => framedHtml(storefront, design, path, cookie, word)

  it.each([LOGIN, SIGNUP, KEYED])('that no store saved are the design\'s own at %s, and the same when their document cannot be read or is late', async (path) => {
    const own = (await htmlOf(path)).main
    expect(own).toContain('<form')
    expect(own).not.toContain('h-lvh')
    expect((await htmlOf(path, 'unreadable')).main).toBe(own)
    const late = `slow-${path.length}`
    expect((await htmlOf(path, late)).main).toBe(own)
    letGo(design, late)
  }, 30000)

  it('are as they are, every one of them, with the place of the store\'s sections after them, in no cache and out of every search engine', async () => {
    const cookies = await Promise.all(['short', undefined].map(word => shopperCookie(at('/', word))))
    for (const template of Object.values(SIGN_IN_PAGES)) {
      for (const [who, paths] of [['visitor', template.visitor], ['shopper', template.shopper]] as const) {
        for (const path of paths) {
          const [saved, own] = await Promise.all((['short', undefined] as const).map((word, index) => htmlOf(path, word, who === 'shopper' ? cookies[index] : undefined)))
          expect([path, saved!.statusCode, saved!.main.match(PLACE)?.length, saved!.cached]).toEqual([path, 200, 1, 'private, no-store'])
          expect(saved!.body).toMatch(/<meta name="robots" content="[^"]*noindex/)
          expect(saved!.main.replace(PLACE, '<!---->')).toBe(own!.main)
        }
      }
    }
  }, 60000)

  it.each(FRAMED_SAVED)('have their form once and first, as saved: %s', async (word) => {
    const visitor = await visitorOf()
    const withText = !['never', 'unreadable', 'empty', 'asis'].includes(word)
    await Promise.all([LOGIN, SIGNUP].map(async (path) => {
      const page = await openLive(visitor, at(path, word))
      if (withText) await page.getByText(STORE_TEXT).waitFor({ state: 'attached' })
      expect([await form(page).count(), await page.getByText(STORE_TEXT).count()]).toEqual([1, withText ? 1 : 0])
      expect(await page.locator('main').innerText()).not.toContain('Τίτλος του καταστήματος')
      if (!withText) return
      const [own, section] = await Promise.all([form(page), page.getByText(STORE_TEXT)].map(part => part.boundingBox()))
      expect(section!.y).toBeGreaterThan(own!.y + own!.height)
    }))
    await visitor.close()
  }, 30000)

  it.each(Object.keys(VIEWPORTS) as Viewport[])('have the store\'s sections below, with nothing moving when they come and the form where it is without them, on a %s', async (viewport) => {
    for (const path of [LOGIN, KEYED, SIGNUP]) {
      const visitor = await visitorOf(viewport)
      const own = await openLive(visitor, at(path))
      const page = await openDrawn(visitor, at(path, 'short'))
      await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      expect(await shiftsOf(page)).toEqual([])
      expect([path, await placeOf(page)]).toEqual([path, await placeOf(own)])
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await placeLetGo(page)
      expect(await shiftsOf(page)).toEqual([])
      await visitor.close()
    }
  }, 90000)

  it.each(['phone', 'desktop'] as const)('are no wider than a %s, whatever a store\'s texts hold', async (viewport) => {
    const visitor = await visitorOf(viewport)
    await Promise.all([LOGIN, SIGNUP].map(async (path) => {
      const page = await openLive(visitor, at(path, 'wide'))
      await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      expect([path, await widthOf(page), await cutOf(page)]).toEqual([path, { over: 0, tables: 1 }, []])
    }))
    await visitor.close()
  }, 30000)

  it('keep the form where it is when the sections come after it, from a link inside the store, and one page\'s for the next', async () => {
    const visitor = await visitorOf()
    // The page goes on without sections that are late (`PRIVATE_SECTIONS_WITHIN_MS`): here they wait for the typing, however slow the machine is.
    await visitor.addInitScript(() => {
      AbortSignal.timeout = () => new AbortController().signal
    })
    const page = await openLive(visitor, at('/contact', 'long'))
    const asked = Promise.withResolvers<true>()
    await page.route('**/api/builder/pages/sign-in**', async (route) => {
      await asked.promise
      await route.continue()
    })
    await goInside(page, LOGIN)
    await page.waitForURL(`**${LOGIN}`)
    await page.locator('main input[type=password]').first().waitFor()
    await page.locator('main input[type=email]').first().pressSequentially(EMAIL)
    const before = await placeOf(page)
    asked.resolve(true)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect([await placeOf(page), await page.locator('main input[type=email]').first().inputValue()]).toEqual([before, EMAIL])

    const mark = (name: string) => page.getByText(WORDS.last).evaluate((words, name) => words.setAttribute(name, ''), name)
    await mark('data-seen')
    await goInside(page, CODE)
    await page.waitForURL(`**${CODE}*`)
    await drawn(page)
    expect(await page.locator('[data-seen]').count()).toBe(1)
    // The sign-up has its own.
    await goInside(page, SIGNUP)
    await page.locator('[data-seen]').waitFor({ state: 'detached' })
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await visitor.close()
  }, 30000)

  it.each(FAULTS)('answer, and keep the sections beside it, when one throws %s', async (_, setup) => {
    const visitor = await visitorOf()
    await visitor.route(`**${chunkOf('components/PageSection/CtaBanner.vue')}`, route => route.fulfill({ contentType: 'text/javascript', body: `export default { setup() { ${setup} } }` }))
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const reported = page.waitForResponse(answer => answer.url().endsWith('/api/_evlog/ingest') && Boolean(answer.request().postData()?.includes('a fault in a section')))
    await page.goto(at(LOGIN, 'faulty'))
    await live(page)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await send(page, WRONG_PASSWORD)
    await page.getByText('Το email ή ο κωδικός δεν είναι σωστά').first().waitFor()
    await goInside(page, CODE)
    await page.waitForURL(`**${CODE}*`)
    await form(page).waitFor()
    await drawn(page)
    expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual([WORDS.below, WORDS.last])
    await reported
    await visitor.close()
  }, 30000)

  it('sign the shopper in, back to the page they came from, while a section has not come, and on to the second step', async () => {
    const visitor = await visitorOf()
    await holdBack(visitor, 'components/PageSection/CtaBanner.vue')
    const page = await openLive(visitor, at(`${LOGIN}?next=/contact`, 'faulty'))
    await send(page, 'a-test-password')
    await page.waitForURL('**/contact')
    const half = await visitor.newPage()
    await halfWay(half, at('/', TWO_STEP))
    expect(await half.locator('main button[type=submit], main button').count()).toBeGreaterThan(0)
    await visitor.close()
  }, 30000)

  it('keep what was typed before the page was live, with sections and without, and are live on their own scripts alone', async () => {
    const own = new Set<string>()
    for (const word of [undefined, 'long']) {
      const visitor = await visitorOf('phone')
      if (word) await visitor.route(url => url.pathname.endsWith('.js') && !own.has(url.pathname), () => {})
      else visitor.on('request', request => own.add(new URL(request.url()).pathname))
      const { arrives } = await (async () => {
        const { promise, resolve } = Promise.withResolvers<true>()
        await visitor.route('**/_nuxt/*.js', async (route) => {
          await promise
          await route.fallback()
        })
        return { arrives: () => resolve(true) }
      })()
      for (const [path, field, typed] of [[LOGIN, 'input[type=email]', EMAIL], [SIGNUP, 'input[type=email]', EMAIL], [KEYED, 'input[type=password]', 'a-new-password']] as const) {
        const page = await visitor.newPage()
        page.setDefaultTimeout(15000)
        await page.goto(at(path, word), { waitUntil: 'commit' })
        const input = page.locator(`main ${field}`).first()
        await input.pressSequentially(typed)
        arrives()
        await live(page)
        await drawn(page)
        expect([path, word, await input.inputValue()]).toEqual([path, word, typed])
        await page.close()
      }
      await visitor.close()
    }
  }, 60000)

  it('tell nobody the key in their address: no tracker, no other site, no referrer with a path, and no section asks the store for anything', async () => {
    /** What is asked for as `path` is opened and read to its end, by its address or `from` another page of the store. */
    const askedAt = async (path: string, word: string, from?: string) => {
      const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
      await visitor.addCookies([['ncc_c', 'true'], ['ncc_e', 'n|ad_storage|ad_user_data|ad_personalization|analytics_storage|personalization_storage']].map(([name, value]) => ({ name: name!, value: encodeURIComponent(value!), url: at('/', word) })))
      const page = await visitor.newPage()
      page.setDefaultTimeout(15000)
      const requests: Request[] = []
      page.on('request', request => requests.push(request))
      // The browser asks for the cart once it is idle, which on a busy machine comes after the network has been.
      const cart = page.waitForRequest(request => new URL(request.url()).pathname === '/api/cart')
      await page.goto(at(from ?? path, word))
      await live(page)
      await cart
      if (from) {
        await page.waitForLoadState('networkidle')
        requests.length = 0
        await goInside(page, path)
        await page.waitForURL(url => url.href === at(path, word))
      }
      await form(page).waitFor()
      if (word === 'everything') await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await page.waitForLoadState('networkidle')
      const sent = await Promise.all(requests.map(async request => [new URL(request.url()), (await request.allHeaders()).referer ?? '', request.postData() ?? ''] as const))
      return { visitor, page, sent }
    }
    const [own, saved] = await Promise.all(['asis', 'everything'].map(word => askedAt(KEYED, word)))
    const apiOf = ({ sent }: typeof own & object) => [...new Set(sent.map(([url]) => url.pathname).filter(path => path.startsWith('/api/') && !path.startsWith('/api/_')))].sort()
    expect(apiOf(saved!)).toEqual(apiOf(own!))
    const hosts = new Set(saved!.sent.filter(([url]) => url.protocol.startsWith('http')).map(([url]) => url.hostname))
    expect([...hosts].sort()).toEqual(['assets.localhost', new URL(at('/', 'everything')).hostname].sort())
    // Whoever is asked learns the store and never the page, also on a page reached inside the store or on its way to one with a key.
    const reached = await Promise.all([KEYED, `${LOGIN}?next=${KEYED}`].map(path => askedAt(path, 'everything', '/contact')))
    for (const { sent } of [saved!, ...reached]) {
      expect(sent.length).toBeGreaterThan(0)
      expect(sent.filter(([, referer]) => !['', at('/', 'everything')].includes(referer)).map(([url, referer]) => [url.pathname, referer])).toEqual([])
    }
    // The document itself, and the form's own look at the key, are the only ones that have it.
    expect(saved!.sent.filter(([url, , body]) => (url.href + body).includes(RESET_KEY)).map(([url]) => url.pathname)).toEqual([KEYED])
    // An address without a key takes them all.
    const open = await askedAt(LOGIN, 'everything')
    expect(await Promise.all([saved!, open].map(({ page }) => page.locator('main').getByText(/^Παράδοση σε/).count()))).toEqual([0, 1])
    // Nor does the page they go on to hear where they were.
    await saved!.page.evaluate(() => location.assign('/contact'))
    await saved!.page.waitForURL('**/contact')
    expect(await saved!.page.evaluate(() => document.referrer)).toBe(at('/', 'everything'))
    await Promise.all([own!, saved!, open, ...reached].map(({ visitor }) => visitor.close()))
  }, 60000)

  it('ask a shopper to say again that it is them with the sections below', async () => {
    const visitor = await visitorOf()
    await signIn(visitor, at('/', 'short'))
    const page = await openLive(visitor, at('/account/reauthenticate', 'short'))
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect([await form(page).count(), await shiftsOf(page)]).toEqual([1, []])
    await visitor.close()
  }, 30000)
})

it('no page was answered wrongly, and each section that threw was reported', async () => {
  await vi.waitFor(() => expect(framedFaults().thrown).toHaveLength(FAULTS.length * DESIGNS.length))
  // A password that is wrong is one the test sent.
  expect(framedFaults().others.filter(line => !line.includes('allauth:badResponse'))).toEqual([])
})
