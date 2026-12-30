import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { json } from 'node:stream/consumers'
import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { staticChildId } from '../../shared/builder/staticParts'
import type { BuilderDocument, BuilderNode } from '../../shared/types/builder'
import { BROWSER_ACCEPT, requestAs, sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { atRest } from './atRest'
import { editedGroup, editorStoreUpstream } from './editorStore'
import { answering, node, opening, section, under } from './elementPages'
import { TOKEN, infoStoreUpstream } from './infoStore'
import { chooseByKeyboard } from './keyboardLanguage'
import { DESIGNS, faults, wordOf } from './store'
import type { Design } from './store'
import { holdBack, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The header region of a store that built it, in every design: its own sections
 * above and below its header, a header that follows the page or goes up with it,
 * and the header whatever its document holds or whether it can be read.
 */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
// Short, as words over a header should be: a line that wraps moves the page as the store's font arrives.
const WORDS = { above: 'Δωρεάν αποστολή', below: 'Νέα συλλογή' }
const LABELS = ['Πάνω από την κεφαλίδα', 'Κάτω από την κεφαλίδα']
const REGION = `section:is(${LABELS.map(label => `[aria-label="${label}"]`).join(', ')})`
/** What sits at the top of the screen in each design. */
const BAR = '[data-slot="root"]:is(header), header'

const freeSection = (heading: string, held: BuilderNode[], settings: Record<string, unknown> = {}) => section(held, { heading, ...settings }).section!
const link = (label: string, route: string) => ({ type: 'nav_link@3', settings: { label, to: { route } } })
/** The document a store of before had: its links alone. */
const menu = (settings: Record<string, unknown> = {}): BuilderNode => ({
  type: 'header_menu@1', settings, blocks: { all: link('Όλα μας τα προϊόντα', '/products'), talk: link('Μιλήστε μας', '/contact') }, blockOrder: ['all', 'talk'],
})
const documentOf = (sections: Record<string, BuilderNode>): BuilderDocument => ({ sections, order: Object.keys(sections) })
const around = (settings: Record<string, unknown> = {}) => documentOf({
  above: freeSection(WORDS.above, [node('button', { label: 'Δες τα προϊόντα', to: { route: '/products' } })], { surface: 'ink', align: 'center' }),
  menu: menu(settings),
  below: freeSection(WORDS.below, [node('text', { content: '<p>Μείνετε κοντά μας.</p>' })]),
})
/** What each store saved, by the first word of its host; `down` is one whose menus cannot be read. */
const HEADERS = new Map<string, BuilderDocument>(Object.entries({
  built: around({ hideFavourites: true, hideLanguages: true, hideColorMode: true }),
  loose: around({ scrollsAway: true }),
  opens: documentOf({
    above: freeSection(WORDS.above, [node('button', { label: 'Πότε έρχεται', action: { kind: 'openWindow', window: 'delivery' } })]),
    menu: menu(),
    below: freeSection(WORDS.below, [under('delivery', opening('modal', 'Παράδοση', { title: 'Η παράδοση' }, [node('text', { content: '<p>Σε δύο ημέρες.</p>' })])), node('store_menu')]),
  }),
  today: documentOf({ menu: menu() }),
  // A newer storefront's header and section, which this one leaves out.
  newer: documentOf({ later: { type: 'free_section@99', settings: {} }, menu: { ...menu(), type: 'header_menu@99' } }),
  empty: documentOf({}),
  asks: documentOf({ above: { type: 'free_section@1', settings: {}, blocks: {
    form: { type: 'form@1', settings: { name: 'Ερώτηση', purpose: 'Για να απαντήσουμε.' }, blocks: { email: node('input', { label: 'Το email σας' }), [staticChildId('form', 'submitButton')]: node('button', { label: 'Στείλτε το' }) }, blockOrder: ['email', staticChildId('form', 'submitButton')] },
  }, blockOrder: ['form'] }, menu: menu() }),
}))

/** The answers Django has got to the forms around the headers. */
const answers: Record<string, unknown>[] = []

const upstream: FakeDjangoHandler = (req, res, url) => {
  const word = wordOf(req)
  const path = url.pathname.replace('/api/v1', '')
  if (path === '/forms/answers') {
    void json(req).then((answer) => {
      answers.push(answer as Record<string, unknown>)
      sendJson(res, { answerId: (answer as { answerId: string }).answerId }, 201)
    })
    return
  }
  if (path === '/builder/published' && word === 'down') return sendJson(res, { detail: 'Down.' }, 503)
  const header = HEADERS.get(word)
  if (path === '/builder/published' && header) {
    return sendJson(res, { release: 1, locale: 'el', embeddedVideos: [], theme: null, pages: [], groups: { header: { key: 'group:header', version: 1, ...header } } })
  }
  // The editor's stores are the designs' own.
  if (word === 'never') editorStoreUpstream(req, res, url)
  else infoStoreUpstream(req, res, url)
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

async function onPage<T>(design: Design, store: string, { width = 390, userAgent = undefined as string | undefined, colorScheme = 'light' as 'light' | 'dark', path = '/contact', before = undefined as ((visitor: BrowserContext) => Promise<void>) | undefined }, look: (page: Page) => Promise<T>): Promise<T> {
  const visitor = await storefront.browser.newContext({ userAgent, locale: 'el-GR', viewport: { width, height: 800 }, colorScheme, reducedMotion: 'reduce' })
  try {
    await before?.(visitor)
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.addInitScript(() => {
      const shifts: number[] = (window as unknown as { shifts: number[] }).shifts = []
      new PerformanceObserver(list => list.getEntries().forEach(entry => shifts.push((entry as unknown as { value: number }).value))).observe({ type: 'layout-shift', buffered: true })
    })
    await page.goto(storefront.url(design, path, store), { waitUntil: 'load' })
    await page.waitForFunction(() => (window as unknown as { useNuxtApp?: () => { isHydrating: boolean } }).useNuxtApp?.().isHydrating === false)
    return await look(page)
  }
  finally {
    await visitor.close()
  }
}

/** What the server sends a store's visitor, without a browser to draw it. */
function served(design: Design, store: string, path: string) {
  const { hostname, port } = new URL(storefront.url(design, path, store))
  return requestAs(new URL(path, `http://127.0.0.1:${port}`), hostname, BROWSER_ACCEPT)
}

/** The addresses the page links before its content, in the server's own HTML. */
const linksIn = (html: string) => [...html.slice(html.indexOf('<body'), html.indexOf('<main')).matchAll(/<a[^>]* href="([^"]+)"/g)].map(([, href]) => href!)
const topOf = (page: Page, selector: string) => page.locator(selector).first().evaluate(element => Math.round(element.getBoundingClientRect().top))

// The header's language control, in the designs and widths that have one that is
// a list: ekfyseosfyteias's are links, and the default phone header has none.
describe.each([
  { design: 'default', width: 1440, store: 'today', userAgent: undefined, script: undefined, greek: 'el, Αλλαγή γλώσσας', english: 'en, Change language' },
  { design: 'webside', width: 1440, store: 'today', userAgent: undefined, script: 'components/variants/webside/Language/Switcher.vue', greek: 'Ελληνικά, Αλλαγή γλώσσας', english: 'English, Change language' },
  { design: 'webside', width: 390, store: 'empty', userAgent: PHONE, script: 'components/variants/webside/Language/Switcher.vue', greek: 'Ελληνικά, Αλλαγή γλώσσας', english: 'English, Change language' },
] as const)('the header\'s language control, $design at $width px', ({ design, width, store, userAgent, script, greek, english }) => {
  const control = (page: Page, name: string | RegExp) => page.locator('header').getByRole('button', { name, exact: true }).filter({ visible: true })

  it('keeps the keyboard\'s focus as it changes the language', async () => {
    await onPage(design, store, { width, userAgent }, async (page) => {
      const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName)

      await chooseByKeyboard(page, control(page, greek), 'ArrowDown', /^en$|English/i)
      await page.waitForURL('**/en/contact')
      await control(page, english).waitFor()
      await atRest(page)
      expect(await focused()).toBe(english)

      await chooseByKeyboard(page, control(page, english), 'ArrowUp', /^el$|Ελληνικά/i)
      await page.waitForURL(url => url.pathname === '/contact')
      await control(page, greek).waitFor()
      await atRest(page)
      expect(await focused()).toBe(greek)
    })
  })

  // A saved language changes the page's without the control (`syncFromUser`). The
  // default switcher's script comes with its footer, so it is never waited for.
  it.runIf(script)('stays while the script that draws it in the new language is on its way', async () => {
    let arrives = () => {}
    const before = async (visitor: BrowserContext) => {
      arrives = (await holdBack(visitor, script!)).arrives
    }
    await onPage(design, store, { width, userAgent, before }, async (page) => {
      await page.evaluate(() => void window.useNuxtApp!().$i18n.setLocale('en'))
      await page.waitForURL('**/en/contact')
      await page.waitForFunction(() => document.documentElement.lang.startsWith('en'))
      await atRest(page)
      expect(await control(page, /Change language|Αλλαγή γλώσσας/).count()).toBe(1)

      arrives()
      await control(page, english).waitFor()
    })
  })
})

describe.concurrent.each(DESIGNS)('the header in the design %s', (design) => {
  it('takes the answers of a form over it, under the header\'s own document', async () => {
    const email = `${design}@example.com`
    await onPage(design, 'asks', {}, async (page) => {
      const form = page.locator(REGION).locator('form')
      await form.getByLabel('Το email σας').fill(email)
      await form.getByRole('button', { name: 'Στείλτε το' }).click()
      await page.locator(REGION).getByRole('status').filter({ hasText: 'Σε ευχαριστούμε.' }).waitFor()
    })
    expect(answers.filter(({ values }) => (values as { email?: string }).email === email)).toEqual([expect.objectContaining({ document: 'group:header', version: 1, form: 'form', path: '/contact' })])
  })

  it('is in the server\'s HTML between the sections over and under it, after the skip link and before the page', async () => {
    const { statusCode, body } = await served(design, 'built', '/contact')

    expect(statusCode).toBe(200)
    const places = ['href="#main-content"', WORDS.above, '<header', WORDS.below, '<main'].map(text => body.indexOf(text, body.indexOf('<body')))
    expect(places.every(place => place > 0)).toBe(true)
    expect(places).toEqual(places.toSorted((a, b) => a - b))
  })

  it.each([320, 390, 768, 1280].flatMap(width => (['light', 'dark'] as const).map(scheme => [width, scheme] as const)))('fits, moves nothing as it loads and has no accessibility finding, %i px on a %s page', async (width, colorScheme) => {
    const seen = await onPage(design, 'built', { width, colorScheme }, async (page) => {
      await page.evaluate(() => document.fonts.ready)
      await atRest(page)
      const shift = await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts.reduce((sum, value) => sum + value, 0))
      await page.evaluate(AXE)
      return {
        regions: await page.locator(REGION).count(),
        width: await page.evaluate(() => document.documentElement.scrollWidth),
        // Web Vitals' own limit; webside's bar settles at 320 px whatever the store saved.
        still: shift < 0.1,
        findings: await page.evaluate(async region => (await (window as unknown as { axe: { run: (scope: string[], options: object) => Promise<{ violations: { id: string, nodes: { html: string }[] }[] }> } }).axe
          .run([region, 'header'], { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html.slice(0, 200)}`)), REGION),
      }
    })

    expect(seen).toEqual({ regions: 2, width, still: true, findings: [] })
  })

  it('opens a window under it from a button over it, and lists the store\'s menu in its sections', async () => {
    const seen = await onPage(design, 'opens', {}, async (page) => {
      const [above, below] = [page.locator(REGION).first(), page.locator(REGION).last()]
      const opener = above.getByRole('button', { name: 'Πότε έρχεται' })
      await answering(page, opener)
      await opener.click()
      const window = page.getByRole('dialog', { name: 'Η παράδοση' })
      await window.getByText('Σε δύο ημέρες.').waitFor()
      await page.keyboard.press('Escape')
      await window.waitFor({ state: 'hidden' })
      return {
        focusBack: await opener.evaluate(button => button === document.activeElement),
        menu: await below.getByRole('link', { name: 'Όλα μας τα προϊόντα' }).getAttribute('href'),
      }
    })

    expect(seen).toEqual({ focusBack: true, menu: '/products' })
  })

  it.each([390, 1280])('leads the keyboard past itself and its sections with the skip link, at %i px', async (width) => {
    const main = await onPage(design, 'built', { width }, async (page) => {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement?.getAttribute('href'))).toBe('#main-content')
      await page.keyboard.press('Enter')
      await page.waitForURL(/#main-content$/)
      await atRest(page)
      return topOf(page, '#main-content')
    })

    // At the top of the screen, but for the room a header that follows the page takes.
    expect(main).toBeGreaterThanOrEqual(0)
    expect(main).toBeLessThanOrEqual(140)
  })

  it.each([390, 1280])('follows the page as its design has it, or goes up with it where the store says so, at %i px', async (width) => {
    const scrolled = (store: string) => onPage(design, store, { width }, async (page) => {
      await page.evaluate(() => window.scrollTo(0, 700))
      await atRest(page)
      return {
        section: await topOf(page, REGION) < -100,
        header: await topOf(page, BAR) < -100,
        room: await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop),
      }
    })

    const follows = design !== 'ekfyseosfyteias'
    const built = await scrolled('built')
    expect({ ...built, room: built.room !== '0px' }).toEqual({ section: true, header: !follows, room: follows })
    expect(await scrolled('loose')).toEqual({ section: true, header: true, room: '0px' })
  })

  it.each(['down', 'newer', 'empty', 'today'])('is there with the ways through the store for one whose document is %s', async (store) => {
    const { statusCode, body } = await served(design, store, '/contact')

    expect(statusCode).toBe(200)
    expect(linksIn(body)).toContain('/')
    expect(LABELS.filter(label => body.includes(`aria-label="${label}"`))).toEqual([])
    expect(body.includes('Όλα μας τα προϊόντα')).toBe(store === 'today')
    // The standard links in place of a menu, in a design that has some.
    const standard = store === 'today' || design === 'ekfyseosfyteias' ? [] : ['/products', '/blog', '/offers', '/gift-cards']
    expect(linksIn(body)).toEqual(expect.arrayContaining(standard))
  })

  it.each([
    [`/newsletter/confirm/${TOKEN}`, false],
    ['/checkout', false],
    // webside signs in on a page of the store, the others on a screen of its own.
    ['/account/login', design === 'webside'],
  ])('has its sections on %s: %s', async (path, drawn) => {
    const { body } = await served(design, 'built', path)

    expect(body).toContain('</html>')
    expect(LABELS.filter(label => body.includes(`aria-label="${label}"`))).toEqual(drawn ? LABELS : [])
  })

  it('is in the editor before anyone saved it, locked, takes a section, and gets the phone a menu of its own', async () => {
    const header = editedGroup(design, 'header')
    const phone = editedGroup(design, 'mobile')
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:withdrawal'))
    const preview = page.frameLocator('iframe')
    await preview.locator('[data-builder-node="header_menu"]').waitFor({ state: 'attached' })
    expect(await page.getByRole('treeitem', { name: 'Κεφαλίδα του καταστήματος' }).first().textContent()).toContain('κλειδωμένη: τη χρειάζεται κάθε σελίδα')
    expect([header.revision, phone.revision]).toEqual([0, 0])

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Κεφαλίδα, σε κάθε σελίδα' }).click()
    await page.getByRole('dialog').getByRole('option', { name: /^Ελεύθερη ενότητα/ }).click()
    await vi.waitFor(() => expect(header.saves.map(order => order.length)).toEqual([2]), { timeout: 15000 })
    expect(header.saves[0]![0]).toBe('header_menu')
    await preview.locator(REGION).first().waitFor()

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Μενού κινητού, σε κάθε σελίδα' }).click()
    await page.getByRole('dialog').getByRole('option', { name: /^Μενού κινητού/ }).click()
    await vi.waitFor(() => expect(phone.saves.map(order => order.length)).toEqual([1]), { timeout: 15000 })

    await visitor.close()
  })
})

it('left nothing unanswered but what the store that is down was refused', () => {
  expect([...faults].filter(fault => !fault.includes('down.') && !(fault.includes('/builder/published?') && fault.includes('503')))).toEqual([])
})
