import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { json } from 'node:stream/consumers'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { staticChildId } from '../../shared/builder/staticParts'
import type { BuilderDocument, BuilderNode } from '../../shared/types/builder'
import { BROWSER_ACCEPT, requestAs, sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { atRest } from './atRest'
import { editedGroup, editorStoreUpstream } from './editorStore'
import { answering, node, opening, section, under } from './elementPages'
import { TOKEN, infoStoreUpstream } from './infoStore'
import { chooseByKeyboard, live } from './keyboardLanguage'
import { DESIGNS, faults, wordOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The footer region of a store that built it, in every design: its own sections
 * above and below its footer, and the footer whatever its document holds or
 * whether it can be read.
 */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const WORDS = { above: 'Δωρεάν αποστολή από 50 €', below: 'Ευχαριστούμε που μας διαλέξατε' }
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const NEWEST = { mode: 'filter', ordering: 'newest', limit: 3 }
const LABELS = ['Πάνω από το υποσέλιδο', 'Κάτω από το υποσέλιδο']
const REGION = LABELS.map(label => `section[aria-label="${label}"]`).join(', ')
const LEGAL = ['/withdrawal', '/terms-of-use', '/privacy-policy', '/cookies-policy']

const freeSection = (heading: string, held: BuilderNode[], settings: Record<string, unknown> = {}) => section(held, { heading, ...settings }).section!
const link = (label: string, route: string) => ({ type: 'nav_link@3', settings: { label, to: { route } } })
/** The document a store of before had: its links alone. */
const MENU: BuilderNode = {
  type: 'footer_menu@1',
  settings: {},
  blocks: { shop: { type: 'footer_column@3', settings: { label: 'Κατάστημα' }, blocks: { all: link('Όλα μας τα προϊόντα', '/products') }, blockOrder: ['all'] } },
  blockOrder: ['shop'],
}
const documentOf = (sections: Record<string, BuilderNode>): BuilderDocument => ({ sections, order: Object.keys(sections) })
/** What each store saved, by the first word of its host; `down` is one whose menus cannot be read. */
const FOOTERS = new Map<string, BuilderDocument>(Object.entries({
  built: documentOf({
    above: freeSection(WORDS.above, [node('text', { content: '<p>Σε όλη την Ελλάδα, σε δύο ημέρες.</p>' }), node('button', { label: 'Δες τα προϊόντα', to: { route: '/products' } }), node('blog_posts', { posts: NEWEST }),
      node('button', { label: 'Πότε έρχεται', action: { kind: 'openWindow', window: 'delivery' } }), node('language_select'), node('search', { placeholder: 'Τι ψάχνετε;' }), node('page_contents'),
    ], { surface: 'ink', align: 'center' }),
    menu: { ...MENU, settings: { hideNewsletter: true, hideSocials: true, hideHours: true, hidePayments: true, hideIntro: true } },
    below: freeSection(WORDS.below, [
      under('delivery', opening('modal', 'Παράδοση', { title: 'Η παράδοση' }, [node('text', { content: '<p>Σε δύο ημέρες.</p>' })])),
      node('store_menu', { menu: 'footer' }),
    ]),
  }),
  bilingual: documentOf({ above: freeSection(WORDS.above, [node('language_select')]), menu: MENU }),
  today: documentOf({ menu: MENU }),
  // A newer storefront's footer and section, which this one leaves out.
  newer: documentOf({ later: { type: 'free_section@99', settings: {} }, menu: { ...MENU, type: 'footer_menu@99' } }),
  empty: documentOf({}),
  asks: documentOf({ menu: MENU, below: { type: 'free_section@1', settings: {}, blocks: {
    form: { type: 'form@1', settings: { name: 'Ερώτηση', purpose: 'Για να απαντήσουμε.' }, blocks: { email: node('input', { label: 'Το email σας' }), [staticChildId('form', 'submitButton')]: node('button', { label: 'Στείλτε το' }) }, blockOrder: ['email', staticChildId('form', 'submitButton')] },
  }, blockOrder: ['form'] } }),
}))

/** The answers Django has got to the forms around the footers. */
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
  const saved = FOOTERS.get(word === 'bilingual-phone' ? 'bilingual' : word)
  if (path === '/builder/published' && saved) {
    return sendJson(res, { release: 1, locale: 'el', embeddedVideos: [], theme: null, pages: [], groups: { footer: { key: 'group:footer', version: 1, ...saved } } })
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

async function onPage<T>(design: Design, store: string, { width = 390, userAgent = undefined as string | undefined, colorScheme = 'light' as 'light' | 'dark', path = '/contact' }, look: (page: Page) => Promise<T>): Promise<T> {
  const visitor = await storefront.browser.newContext({ userAgent, locale: 'el-GR', viewport: { width, height: 900 }, colorScheme, reducedMotion: 'reduce' })
  try {
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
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

/** The addresses the page links from its footer on, in the server's own HTML. */
const linksIn = (html: string) => [...html.slice(html.indexOf('</main>')).matchAll(/<a[^>]* href="([^"]+)"/g)].map(([, href]) => href!)

// Change language before scrolling down to either footer.
it.each([
  { width: 1440, store: 'today', userAgent: undefined },
  { width: 390, store: 'empty', userAgent: PHONE },
])('translates the unseen webside footer at $width px', async ({ width, store, userAgent }) => {
  await onPage('webside', store, { width, userAgent, path: '/en/contact' }, async (page) => {
    await page.locator('header').getByRole('button', { name: /Change language/ }).click()
    await page.getByRole('option', { name: /Ελληνικά/i }).click()
    await page.waitForURL(url => url.pathname === '/contact')
    await page.locator('header nav[aria-label="Πλοήγηση"]').waitFor({ state: 'attached' })
    expect(await page.locator('footer').textContent()).toContain('Με επιφύλαξη παντός δικαιώματος')
    expect(await page.locator('[data-footer-newsletter]').first().textContent()).toContain('Μείνε ενημερωμένος')
  })
})

// A live footer translates itself, so what was typed in it stays. The default
// design's phone header has no language control: its footer has one.
it.each([
  { design: 'default', width: 1440, store: 'today', userAgent: undefined, chooser: 'header' },
  { design: 'default', width: 390, store: 'empty', userAgent: PHONE, chooser: 'footer' },
  { design: 'webside', width: 1440, store: 'today', userAgent: undefined, chooser: 'header' },
  { design: 'webside', width: 390, store: 'empty', userAgent: PHONE, chooser: 'header' },
] as const)('keeps what was typed in the newsletter as the keyboard changes the language, $design at $width px', async ({ design, width, store, userAgent, chooser }) => {
  await onPage(design, store, { width, userAgent }, async (page) => {
    const email = page.locator('[data-footer-newsletter] input[type="email"]')
    await email.scrollIntoViewIfNeeded()
    await live(page, email)
    await email.focus()
    await page.keyboard.type('shopper@example.com')

    await chooseByKeyboard(page, page.locator(chooser).getByRole('button', { name: /Αλλαγή γλώσσας/ }).filter({ visible: true }), 'ArrowDown', /^en$|English/i)
    await page.waitForURL('**/en/contact')

    const translated = page.locator('[data-footer-newsletter]').getByRole('textbox', { name: 'Email address' })
    await translated.waitFor()
    await atRest(page)
    expect(await translated.inputValue()).toBe('shopper@example.com')
  })
})

describe.concurrent.each(DESIGNS)('the footer in the design %s', (design) => {
  it.each(design === 'webside' ? [1440, 390] : [1440])('updates the untouched header at %i px when the shopper changes language in the footer', async (width) => {
    const userAgent = width === 390 ? PHONE : undefined
    await onPage(design, width === 390 ? 'bilingual-phone' : 'bilingual', { width, userAgent, path: '/en/contact' }, async (page) => {
      const warnings: string[] = []
      page.on('console', (message) => {
        if (/hydrat/i.test(message.text())) warnings.push(message.text())
      })
      const footer = page.getByRole('region', { name: 'Above the footer' })
      const header = page.locator('header')
      const shown = design === 'default' ? 'el' : 'Ελληνικά'
      const greek = header.getByRole('button', { name: `${shown}, Αλλαγή γλώσσας`, exact: true }).filter({ visible: true })
      const english = header.getByRole('link', { name: 'EN, English' }).filter({ visible: true })
      if (design === 'ekfyseosfyteias') {
        await footer.getByRole('link', { name: 'EL, Ελληνικά' }).click()
      }
      else {
        const chooser = footer.getByRole('button', { name: /Change language/ })
        await chooser.scrollIntoViewIfNeeded()
        // The store's free section hydrates on visibility. Wait for Vue's DOM listeners
        // (runtime-dom patchEvent) before the first press in the footer.
        await page.waitForFunction(button => Object.getOwnPropertySymbols(button).some(key => key.description === '_vei'), await chooser.elementHandle())
        await chooser.click()
        await page.getByRole('option', { name: /^el$|Ελληνικά/i }).click()
      }
      await page.waitForURL(url => url.pathname === '/contact')
      const control = design === 'ekfyseosfyteias' ? english : greek
      await control.waitFor()
      expect(await control.getAttribute('aria-label')).toBe(design === 'ekfyseosfyteias' ? 'EN, English' : `${shown}, Αλλαγή γλώσσας`)
      expect(await control.textContent()).toContain(design === 'ekfyseosfyteias' ? 'en' : shown)
      await control.click()
      if (design !== 'ekfyseosfyteias') {
        await page.getByRole('option', { name: /^en$|English/i }).click()
      }
      await page.waitForURL('**/en/contact')
      expect(warnings).toEqual([])
    })
  })

  it('takes the answers of a form beside it, under the footer\'s own document', async () => {
    const email = `${design}@example.com`
    await onPage(design, 'asks', {}, async (page) => {
      const form = page.locator(REGION).locator('form')
      await form.scrollIntoViewIfNeeded()
      await form.getByLabel('Το email σας').fill(email)
      await form.getByRole('button', { name: 'Στείλτε το' }).click()
      await page.locator(REGION).getByRole('status').filter({ hasText: 'Σε ευχαριστούμε.' }).waitFor()
    })
    expect(answers.filter(({ values }) => (values as { email?: string }).email === email)).toEqual([expect.objectContaining({ document: 'group:footer', version: 1, form: 'form', path: '/contact' })])
  })

  it('is in the server\'s HTML with the sections over and under it', async () => {
    const { statusCode, body } = await served(design, 'built', '/contact')

    expect(statusCode).toBe(200)
    const after = body.slice(body.indexOf('</main>'))
    const places = [WORDS.above, '<address', WORDS.below].map(text => after.indexOf(text))
    expect(places.every(place => place > 0)).toBe(true)
    expect(places).toEqual(places.toSorted((a, b) => a - b))
    expect(linksIn(body)).toEqual(expect.arrayContaining([...LEGAL, '/products']))
  })

  it.each([320, 390, 768, 1280].flatMap(width => (['light', 'dark'] as const).map(scheme => [width, scheme] as const)))('fits and has no accessibility finding, %i px on a %s page', async (width, colorScheme) => {
    const seen = await onPage(design, 'built', { width, colorScheme }, async (page) => {
      await page.locator(REGION).last().scrollIntoViewIfNeeded()
      await page.evaluate(AXE)
      return {
        regions: await page.locator(REGION).count(),
        width: await page.evaluate(() => document.documentElement.scrollWidth),
        // Nothing stands over the last line: what floats at the foot of the screen leaves it room.
        clear: await page.evaluate((region) => {
          scrollTo(0, document.documentElement.scrollHeight)
          const last = [...document.querySelectorAll(region)].at(-1)!
          const links = [...last.querySelectorAll('a, h2')].at(-1)!
          const box = links.getBoundingClientRect()
          return last.contains(document.elementFromPoint(box.left + 4, box.top + box.height / 2))
        }, REGION),
        findings: await page.evaluate(async region => (await (window as unknown as { axe: { run: (scope: string[], options: object) => Promise<{ violations: { id: string, nodes: { html: string }[] }[] }> } }).axe
          .run([region, 'footer'], { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html.slice(0, 200)}`)), REGION),
      }
    })

    expect(seen).toEqual({ regions: 2, width, clear: true, findings: [] })
  })

  it('draws the store\'s own elements in those sections, and opens a window under it from a button over it', async () => {
    const seen = await onPage(design, 'built', {}, async (page) => {
      const [above, below] = [page.locator(REGION).first(), page.locator(REGION).last()]
      const opener = above.getByRole('button', { name: 'Πότε έρχεται' })
      await opener.scrollIntoViewIfNeeded()
      await answering(page, opener)
      await opener.click()
      const window = page.getByRole('dialog', { name: 'Η παράδοση' })
      await window.getByText('Σε δύο ημέρες.').waitFor()
      await page.keyboard.press('Escape')
      await window.waitFor({ state: 'hidden' })
      return {
        focusBack: await opener.evaluate(button => button === document.activeElement),
        posts: await above.locator('article').count(),
        menu: await below.getByRole('link', { name: 'Όλα μας τα προϊόντα' }).getAttribute('href'),
        languages: await above.getByRole('button', { name: /Αλλαγή γλώσσας/ }).count() + await above.locator('a[hreflang="en"]').count(),
        search: await above.getByText('Τι ψάχνετε;').count() + await above.getByPlaceholder('Τι ψάχνετε;').count(),
        // Its page is above it, and lists its own places: here there is nothing to list.
        contents: await above.getByRole('navigation').count(),
      }
    })

    expect(seen).toEqual({ focusBack: true, posts: 3, menu: '/products', languages: 1, search: 1, contents: 0 })
  })

  it.each(['down', 'newer', 'empty', 'today'])('is there with its legal links for a store whose document is %s', async (store) => {
    const { statusCode, body } = await served(design, store, '/contact')

    expect(statusCode).toBe(200)
    expect(linksIn(body)).toEqual(expect.arrayContaining(LEGAL))
    for (const label of LABELS) expect(body).not.toContain(`aria-label="${label}"`)
    expect(body.includes('Όλα μας τα προϊόντα')).toBe(store === 'today')
  })

  it('keeps those sections off a message a mail opens', async () => {
    const { body } = await served(design, 'built', `/newsletter/confirm/${TOKEN}`)

    expect(body).toContain('<address')
    // Its words are in the page's data; the region that would draw them is not on the page.
    for (const label of LABELS) expect(body).not.toContain(`aria-label="${label}"`)
  })

  it('is in the editor before anyone saved it, locked, and takes a section that is published with it', async () => {
    const saved = editedGroup(design, 'footer')
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:feedback'))
    const preview = page.frameLocator('iframe')
    await preview.locator('[data-builder-node="footer_menu"]').waitFor({ state: 'attached' })
    const row = page.getByRole('treeitem', { name: 'Υποσέλιδο του καταστήματος' }).first()
    expect(await row.textContent()).toContain('κλειδωμένη: τη χρειάζεται κάθε σελίδα')
    expect(saved.revision).toBe(0)

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Υποσέλιδο, σε κάθε σελίδα' }).click()
    const offered = page.getByRole('dialog').getByRole('option', { name: /^Ελεύθερη ενότητα/ })
    await offered.click()
    await vi.waitFor(() => expect(saved.saves.map(order => order.length)).toEqual([2]), { timeout: 15000 })
    expect(saved.saves[0]![0]).toBe('footer_menu')
    await preview.locator(REGION).waitFor()
    expect(Object.keys(saved.draft!.sections.footer_menu!.blocks!)).toHaveLength(design === 'webside' ? 2 : 3)

    await visitor.close()
  })
})

it('left nothing unanswered but what the store that is down was refused', () => {
  expect([...faults].filter(fault => !fault.includes('down.') && !(fault.includes('/builder/published?') && fault.includes('503')))).toEqual([])
})
