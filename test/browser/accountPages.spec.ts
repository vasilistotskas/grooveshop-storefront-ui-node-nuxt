import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { ACCOUNT_PAGES, NO_APP, NO_APP_UNSAVED, accountStoreUpstream, shopperCookie, signIn } from './accountStore'
import { FRAMED_SAVED, PLACE, WORDS, framedFaults, framedHtml, framedStore } from './framedStore'
import { STORE_TEXT } from './listingStore'
import { VIEWPORTS, among, cutOf, drawn, faultsOnceChanged, goInside, live, openDrawn, openLive, placeLetGo, shiftsOf, watchedVisitor, widthOf, wordsOf } from './sectionsBelow'
import type { Viewport } from './sectionsBelow'
import { DESIGNS } from './store'
import type { Design } from './store'
import { chunkOf, holdBack, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The account's pages as two templates of the page builder, on the production
 * build: the overview's (`account`) and the one the others share
 * (`account-page`). With no document each is the design's own, whatever the
 * reason; with one, the page is drawn as it is and the store's sections stand
 * below it in the account's frame, and nothing they do reaches it.
 */
const { upstream, letGo } = framedStore(['account', 'account-page'], accountStoreUpstream)

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

const ORDER = '/account/orders/1'
/** The overview, a list, and an order's own page. */
const PAGES = ['/account', '/account/orders', ORDER] as const
const WITHDRAW = 'Υπαναχώρηση από τη σύμβαση εδώ'

/** A signed-in shopper at the store `word` of `design`. */
async function shopperOf(design: Design, word: string | undefined, viewport: Viewport = 'desktop') {
  // The figures of the band and the lists come after the page, as they always have; the footer tells what sections move.
  const visitor = await watchedVisitor(storefront, viewport, '#main-content')
  await signIn(visitor, storefront.url(design, '/', word))
  return { visitor, at: (path: string) => storefront.url(design, path, word) }
}
const htmlOf = (design: Design, path: string, cookie: string, word?: string) => framedHtml(storefront, design, path, cookie, word)
/** Goes to `path` from inside the store: from a page no cache holds, which knows the shopper from its first moment. */
const enter = async (visitor: BrowserContext, address: string, path: string) => {
  const page = await openLive(visitor, address)
  await goInside(page, path)
  await page.waitForURL(url => url.pathname === path)
  return page
}

const FAULTS = faultsOnceChanged(`app.$router.currentRoute.value.path === "${ORDER}"`)

describe.concurrent.each(DESIGNS)('the account in the design %s', (design) => {
  it.each(PAGES)('that no store saved is the design\'s own at %s, and the same when its document cannot be read or is late', async (path) => {
    const html = async (word?: string) => (await htmlOf(design, path, await shopperCookie(storefront.url(design, '/', word)), word)).main
    const own = await html()
    expect(own).toContain('<h1')
    expect(own).not.toContain('h-lvh')
    expect(await html('unreadable')).toBe(own)
    const late = `slow-${path.split('/').length}`
    // Its document has not come yet: the page did not wait for it.
    expect(await html(late)).toBe(own)
    letGo(design, late)
  }, 30000)

  it('has every page as it is, with the place of the store\'s sections after it, in no cache and out of every search engine', async () => {
    const [cookie, plain] = await Promise.all(['short', undefined].map(word => shopperCookie(storefront.url(design, '/', word))))
    const [noApp, noAppPlain] = await Promise.all([NO_APP, NO_APP_UNSAVED].map(word => shopperCookie(storefront.url(design, '/', word))))
    for (const path of ACCOUNT_PAGES) {
      // The page that sets an app up is there for who has none.
      const setsUp = path.endsWith('/totp/activate')
      const [saved, { main: own }] = await Promise.all(setsUp
        ? [htmlOf(design, path, noApp!, NO_APP), htmlOf(design, path, noAppPlain!, NO_APP_UNSAVED)] as const
        : [htmlOf(design, path, cookie!, 'short'), htmlOf(design, path, plain!)] as const)
      expect([path, saved.statusCode, saved.main.match(PLACE)?.length, saved.cached]).toEqual([path, 200, 1, 'private, no-store'])
      expect(saved.body).toMatch(/<meta name="robots" content="[^"]*noindex/)
      expect(saved.main.replace(PLACE, '<!---->')).toBe(own)
    }
  }, 60000)

  it.each(FRAMED_SAVED)('has its page once and first, as saved: %s', async (word) => {
    const { visitor, at } = await shopperOf(design, word)
    const withText = !['never', 'unreadable', 'empty', 'asis'].includes(word)
    await Promise.all(PAGES.slice(0, 2).map(async (path) => {
      const page = await openLive(visitor, at(path))
      if (withText) await page.getByText(STORE_TEXT).waitFor({ state: 'attached' })
      const main = page.locator('#main-content')
      expect([await main.locator('h1').count(), await page.getByText(STORE_TEXT).count()]).toEqual([1, withText ? 1 : 0])
      // What a private page does not take is not drawn: a hero, another page's part.
      expect(await main.innerText()).not.toContain('Τίτλος του καταστήματος')
      if (!withText) return
      const [title, section] = await Promise.all([main.locator('h1'), page.getByText(STORE_TEXT)].map(part => part.boundingBox()))
      expect(section!.y).toBeGreaterThan(title!.y)
    }))
    await visitor.close()
  }, 30000)

  it.each(Object.keys(VIEWPORTS) as Viewport[])('has the store\'s sections in the page\'s own column, with nothing after them moving, on a %s', async (viewport) => {
    for (const word of ['long', 'short']) {
      const { visitor, at } = await shopperOf(design, word, viewport)
      await Promise.all(PAGES.map(async (path) => {
        const page = await openDrawn(visitor, at(path))
        const section = page.getByText(WORDS.last)
        await section.waitFor({ state: 'attached' })
        // The column: whatever holds both the page and the sections, next to the account's menu.
        const inside = await section.evaluate((words) => {
          let column = words.parentElement!
          while (!column.querySelector('h1')) column = column.parentElement!
          const [own, box] = [column.getBoundingClientRect(), words.closest('section')!.getBoundingClientRect()]
          const side = column.parentElement!.querySelector('aside, nav')?.getBoundingClientRect()
          return [box.left >= own.left, box.right <= own.right, !side || side.width === 0 || box.left >= side.right, document.documentElement.scrollWidth <= window.innerWidth]
        })
        expect([path, ...inside]).toEqual([path, true, true, true, true])
        expect(await shiftsOf(page)).toEqual([])
        await page.locator('footer').last().scrollIntoViewIfNeeded()
        await placeLetGo(page)
        expect(await shiftsOf(page)).toEqual([])
        expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual(word === 'long' ? [WORDS.below, WORDS.last] : [WORDS.last])
      }))
      await visitor.close()
    }
  }, 90000)

  it('is no wider than a phone, whatever a store\'s text holds', async () => {
    const { visitor, at } = await shopperOf(design, 'wide', 'phone')
    await Promise.all(PAGES.map(async (path) => {
      const page = await openLive(visitor, at(path))
      await page.getByText(WORDS.last).waitFor({ state: 'attached' })
      expect([path, await widthOf(page), await cutOf(page)]).toEqual([path, { over: 0, tables: 1 }, []])
    }))
    await visitor.close()
  }, 30000)

  it.each(FAULTS)('and the sections beside it stay when one throws %s, and an order can still be withdrawn from', async (_, setup) => {
    const { visitor, at } = await shopperOf(design, 'faulty')
    await visitor.route(`**${chunkOf('components/PageSection/CtaBanner.vue')}`, route => route.fulfill({ contentType: 'text/javascript', body: `export default { setup() { ${setup} } }` }))
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const reported = page.waitForResponse(answer => answer.url().endsWith('/api/_evlog/ingest') && Boolean(answer.request().postData()?.includes('a fault in a section')))
    await page.goto(at('/account/orders'))
    await live(page)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await goInside(page, ORDER)
    await page.getByRole('button', { name: WITHDRAW }).waitFor()
    await drawn(page)
    expect(among(await wordsOf(page), [WORDS.below, WORDS.last])).toEqual([WORDS.below, WORDS.last])
    expect(await page.locator('#main-content h1').innerText()).toContain('#1')
    await reported
    await visitor.close()
  }, 30000)

  it.each(Object.keys(VIEWPORTS) as Viewport[])('ends all it says of an order\'s parcel at one line, the pickup point too, on a %s', async (viewport) => {
    const { visitor, at } = await shopperOf(design, undefined, viewport)
    const page = await openLive(visitor, at(ORDER))
    const point = page.locator('dl > div').filter({ hasText: 'Σημείο παραλαβής' })
    // Where the words themselves end, line by line, against the end of the row.
    const ends = await point.locator('xpath=..').locator('dd').evaluateAll(values => values.flatMap((value) => {
      const words = document.createRange()
      words.selectNodeContents(value)
      const end = value.parentElement!.getBoundingClientRect().right
      return [...words.getClientRects()].filter(line => line.width > 0).map(line => Math.round(end - line.right))
    }))
    expect(ends.length).toBeGreaterThanOrEqual(3)
    expect(ends.filter(gap => gap > 1)).toEqual([])
    await visitor.close()
  }, 30000)

  it('waits no longer for a section that does not come than the others can be asked to, and has it when it does', async () => {
    const { visitor, at } = await shopperOf(design, 'faulty')
    const { arrives } = await holdBack(visitor, 'components/PageSection/CtaBanner.vue')
    const page = await openLive(visitor, at(ORDER))
    await page.getByRole('button', { name: WITHDRAW }).waitFor()
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    expect(among(await wordsOf(page), Object.values(WORDS))).toEqual([WORDS.below, WORDS.last])
    arrives()
    await page.getByText(WORDS.banner).waitFor({ state: 'attached' })
    expect(among(await wordsOf(page), Object.values(WORDS))).toEqual([WORDS.below, WORDS.banner, WORDS.last])
    await visitor.close()
  }, 30000)

  it('is there with the sections around it when the script of one is lost on the way: the page is loaded once more, and no more', async () => {
    const { visitor, at } = await shopperOf(design, 'faulty')
    await visitor.route(`**${chunkOf('components/PageSection/CtaBanner.vue')}`, route => route.abort())
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    let loads = 0
    page.on('domcontentloaded', () => loads++)
    const again = page.waitForEvent('domcontentloaded', { predicate: () => loads > 1 })
    await page.goto(at(ORDER))
    // What `chunk-reload` does for any script that cannot be downloaded, on a page nobody has typed in.
    await again
    const lost = page.waitForEvent('requestfailed', request => request.url().endsWith(chunkOf('components/PageSection/CtaBanner.vue')))
    await live(page)
    await lost
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await page.getByRole('button', { name: WITHDRAW }).waitFor()
    expect([loads, among(await wordsOf(page), Object.values(WORDS)), await page.locator('#main-content h1').count()]).toEqual([2, [WORDS.below, WORDS.last], 1])
    await visitor.close()
  }, 30000)

  it('leaves no room of one page below the next', async () => {
    const { visitor } = await shopperOf(design, 'short')
    const at = (path: string) => storefront.url(design, path, 'short')
    const heightOf = (page: Page) => page.getByText(WORDS.last).evaluate((words) => {
      let place = words.parentElement!
      while (place.parentElement && !place.parentElement.querySelector('h1')) place = place.parentElement
      return Math.round(place.getBoundingClientRect().height)
    })
    const tall = { width: 1440, height: 1800 }
    const direct = await visitor.newPage()
    await direct.setViewportSize(tall)
    await direct.goto(at(ORDER))
    await live(direct)
    await direct.getByRole('button', { name: WITHDRAW }).waitFor()
    await direct.getByText(WORDS.last).waitFor({ state: 'attached' })

    const page = await visitor.newPage()
    await page.setViewportSize(tall)
    await page.goto(at('/account/password/change'))
    await live(page)
    await page.getByText(WORDS.last).waitFor({ state: 'attached' })
    await goInside(page, ORDER)
    await page.getByRole('button', { name: WITHDRAW }).waitFor()
    await drawn(page)
    expect(await heightOf(page)).toBeLessThanOrEqual(await heightOf(direct))
    await visitor.close()
  }, 30000)

  it('is live, by its address and from a link, on the scripts of an account no store saved alone', async () => {
    /** From a link, then by the address, where the way out of the contract is pressed. */
    const visit = async (visitor: BrowserContext, at: (path: string) => string) => {
      const inside = await enter(visitor, at('/cart'), ORDER)
      await inside.getByRole('button', { name: WITHDRAW }).waitFor()
      const page = await openLive(visitor, at(ORDER))
      await page.getByRole('button', { name: WITHDRAW }).click()
      await page.getByRole('dialog').waitFor()
      return Promise.all([inside, page].map(opened => opened.locator('#main-content h1').count()))
    }
    const unsaved = await shopperOf(design, undefined)
    const own = new Set<string>()
    unsaved.visitor.on('request', request => own.add(new URL(request.url()).pathname))
    await visit(unsaved.visitor, unsaved.at)
    await unsaved.visitor.close()

    const saved = await shopperOf(design, 'long')
    await saved.visitor.route(url => url.pathname.endsWith('.js') && !own.has(url.pathname), () => {})
    expect(await visit(saved.visitor, saved.at)).toEqual([1, 1])
    await saved.visitor.close()
  }, 60000)

  it('has them from a link as by its address, the same ones from page to page, and none when their document is late', async () => {
    for (const [word, sections] of [['long', true], ['never', false], ['slow-inside', false]] as const) {
      const { visitor, at } = await shopperOf(design, word)
      const page = await enter(visitor, at('/cart'), '/account')
      await page.locator('#main-content h1').waitFor()
      const gaveUp = word === 'slow-inside' && page.waitForEvent('requestfailed', request => request.url().includes('/api/builder/pages/account-page'))
      const mark = (name: string) => page.getByText(WORDS.last).evaluate((words, name) => words.setAttribute(name, ''), name)
      if (sections) await mark('data-overview')
      await goInside(page, '/account/orders')
      await page.waitForURL('**/account/orders')
      if (sections) {
        // The overview's own go, and those of the page that came stay below the one after it.
        await page.locator('[data-overview]').waitFor({ state: 'detached' })
        await mark('data-seen')
      }
      await goInside(page, ORDER)
      await page.getByRole('button', { name: WITHDRAW }).waitFor()
      // The browser gives their document a second, and then does without it: one that comes later changes nothing.
      await gaveUp
      if (word === 'slow-inside') letGo(design, word)
      await drawn(page)
      const found = await wordsOf(page)
      expect([await page.locator('[data-seen]').count(), found.includes(WORDS.below), await page.locator('#main-content h1').count()]).toEqual([sections ? 1 : 0, sections, 1])
      await visitor.close()
    }
  }, 60000)
})

// The title's button is laid over the whole card. A pressed button dips and darkens (`main.css`), either of which
// would make it the box of its own overlay: the press would be let go of beside it, and open nothing.
it('opens the tier journey of webside\'s loyalty page by a press anywhere on its card', async () => {
  const { visitor, at } = await shopperOf('webside', undefined)
  const page = await openLive(visitor, at('/account/loyalty'))
  const card = page.locator('#main-content [data-slot=root]').filter({ has: page.getByRole('button', { name: 'Βαθμίδες & Πρόοδος' }) }).last()
  await card.evaluate(element => element.scrollIntoView({ block: 'center' }))
  const { x, y, width, height } = (await card.boundingBox())!
  await page.mouse.click(x + width - 8, y + height - 8)
  const journey = page.getByRole('dialog', { name: 'Βαθμίδες & Πρόοδος' })
  await journey.waitFor({ timeout: 5_000 })
  expect(await journey.count()).toBe(1)
  await visitor.close()
}, 30000)

it('no page was answered wrongly, and each section that threw was reported', async () => {
  await vi.waitFor(() => expect(framedFaults().thrown).toHaveLength(FAULTS.length * DESIGNS.length))
  expect(framedFaults().others).toEqual([])
})
