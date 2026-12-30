import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { AxeResults, RunOptions } from 'axe-core'
import type { BrowserContext, Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ExpectStatic } from 'vitest'
import el from '../../app/builder/labels/el.json'
import { ACCOUNT_PAGES, ARRIVAL, FILLED, FILLED_PAGES, NO_APP, signIn } from './accountStore'
import { BLOG_PAGES } from './blogStore'
import { CONFIRMATION } from './checkoutStore'
import { KNOWN_FINDINGS, MENUS } from './knownFindings'
import { INFO_PAGES } from './infoStore'
import { RESET_KEY, signInStoreUpstream } from './signInStore'
import { LISTINGS } from './listingStore'
import { productAddress } from './productStore'
import { BADGE_LINK, CHROME_PATH, DRESSED, SCHEMA, faults, PAGE_SECTIONS, sectionPath, startPath, starts } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import { themeCss } from '../../shared/theme/compile'
import { themeDefaultsFor } from '../../shared/theme/defaults'
import { resolveDesign } from '../../shared/theme/design'
import type { ThemeColorScheme } from '../../shared/theme/settings'
import { WCAG_AA_TEXT_CONTRAST, contrastRatio } from '../../shared/utils/contrast'
import type { Storefront } from './storefront'

/**
 * WCAG 2.2 A and AA, as far as axe can judge it, over every section a store
 * can put on a page: each filled from its preset and drawn alone on a page,
 * in every design whose catalogue has it, light and dark, on a desktop and a
 * phone, and again in each look and layout of its own (`DRESSED`). The menus are sections of the chrome, so they are checked there.
 *
 * It runs in a browser against the production build because axe reads what is
 * drawn: contrast needs the real stylesheets, which neither happy-dom nor
 * the dev server has.
 *
 * axe leaves the contrast of a text undecided when it cannot tell its
 * background: a gradient, a picture, another element over it. Those pass, so
 * how many each section has is pinned in the snapshot: a new gradient under a
 * text ends the check of its contrast, and shows there.
 */
export const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

export const DEVICES = [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]] as const
export const SCHEMES = ['light', 'dark'] as const

/** The designs whose page has the accessibility toolbar, so a visitor can ask for high contrast. */
const WITH_HIGH_CONTRAST: readonly Design[] = ['ekfyseosfyteias']

/** What the store's phone menu lists, besides the shop's own entries: a `nav_link` as its preset names it. */
const MENU_LINK = el.presets.nav_link.default.label

/** Where each design's phone menu opens. */
const PHONE_MENU: Record<Design, string> = { default: '[role=dialog]', webside: '[role=dialog]', ekfyseosfyteias: '#fy-mobile-menu' }

/** What the sections that draw neither words nor a picture draw. */
const WORDLESS: Record<string, string> = { divider: 'hr, [data-slot=border]', spacer: '[aria-hidden=true]' }

/**
 * The pages whose sections need a product, a category, a search or the blog. The product
 * list, a category and the search, as a store that never saved them has them,
 * and the list between a store's sections. The product page: as a store that never saved
 * it has it, for one on offer and one sold out, and saved without the reviews,
 * whose stars then carry a sentence of their own. By name: its address, and
 * the store it is saved at (`productStore.ts`, `listingStore.ts`, `blogStore.ts`, `infoStore.ts`).
 */
const RECORD_PAGES: Record<string, [address: string, saved?: string]> = {
  'the product page': [productAddress('offered')],
  'the product page, sold out': [productAddress('soldOut')],
  'the product page without reviews': [productAddress('offered'), 'bare'],
  'the product list': [LISTINGS.products.address],
  'the product list under a hero': [LISTINGS.products.address, 'below'],
  'a category': [LISTINGS['products-category'].address],
  'the search': [LISTINGS.search.address],
  'the blog': [BLOG_PAGES.blog.address, 'never'],
  'the blog under a hero': [BLOG_PAGES.blog.address, 'below'],
  'a blog category': [BLOG_PAGES['blog-category'].address, 'never'],
  'the blog\'s categories': [BLOG_PAGES['blog-categories'].address, 'never'],
  'a blog author': [BLOG_PAGES['blog-author'].address, 'never'],
  'a blog post': [BLOG_PAGES['blog-post'].address, 'was-both'],
  'the offers': [INFO_PAGES['the offers'].address, 'never'],
  'the gift cards': [INFO_PAGES['the gift cards'].address, 'never'],
  'the loyalty programme': [INFO_PAGES['the loyalty programme'].address, 'never'],
  'the terms': [INFO_PAGES['the terms'].address, 'without'],
  'a text of the store': [INFO_PAGES['a text of the store'].address, 'never'],
  'the message that stops the mail': [INFO_PAGES['the message that stops the mail'].address, 'without'],
}

/** A new page as each of the editor's designs starts it, by name: its address. */
const START_PAGES: Record<string, string> = Object.fromEntries([...starts.keys()].map(name => [`a new page from ${name}`, startPath(name)]))

let storefront: Storefront
/** The design's visitor, whose pages share a cache as a browser's do. */
let visitor: BrowserContext

/** Run in a page before its own scripts: its visitor saves data, so it fetches none of the pages it links to. */
function savesData() {
  Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
}

/**
 * A visitor who agreed to personalisation and has looked at products, which
 * the recently viewed rail needs to draw anything. Saves data, so no page
 * fetches the pages it links to; asks for less motion, so nothing is caught
 * moving; and lives on a weekday morning, when the shop is open.
 */
async function returningVisitor(design: Design): Promise<BrowserContext> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce' })
  visitor.on('response', response => response.status() >= 400 && faults.add(`browser: ${response.status()} ${response.url()}`))
  visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
  // Vue's only word of it in production: the browser drew another page than the server.
  visitor.on('console', message => message.text().includes('Hydration completed but contains mismatches') && faults.add(`browser: hydration mismatch on ${message.page()!.url()}`))
  await visitor.addInitScript(savesData)
  const page = await open(visitor, storefront.url(design, CHROME_PATH))
  await page.evaluate(() => {
    const { $cookies } = window.useNuxtApp!()
    const { cookies } = $cookies.moduleOptions
    $cookies.consentCookies.enabledIds.value = 'personalization_storage'
    $cookies.consentCookies.consent.value = [...cookies.necessary, ...cookies.optional].map(({ id }) => id).join('')
    localStorage.setItem('grooveshop:recently-viewed', JSON.stringify([1, 2, 3].map(id => ({
      id, slug: `product-${id}`, name: `Προϊόν ${id}`, mainImagePath: 'media/store/uploads/picture.jpg', finalPrice: 62, addedAt: id,
    }))))
  })
  await page.close()
  // Only now: the browser itself drops a cookie by the real date, whatever the page takes the date for.
  await visitor.clock.setFixedTime('2026-12-23T10:00:00+02:00')
  return visitor
}

/** `url` in a tab of `visitor`, once Vue has taken over the page. */
async function open(visitor: BrowserContext, url: string): Promise<Page> {
  const page = await visitor.newPage()
  const response = await page.goto(url)
  expect(response!.status(), [url, ...faults].join('\n')).toBe(200)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  return page
}

/** Show the page as a visitor with this screen and colour scheme sees it once it stands still. */
export async function show(page: Page, viewport: { width: number, height: number }, colorScheme: 'light' | 'dark') {
  await page.setViewportSize(viewport)
  await page.emulateMedia({ colorScheme })
  await page.waitForFunction(scheme => document.documentElement.classList.contains(scheme), colorScheme)
  await standStill(page)
}

/** What axe finds in high contrast (`accessibility.css`), in the designs that offer it, light and dark. */
async function checkHighContrast(expect: ExpectStatic, page: Page, design: Design, scope: Scope): Promise<Checked[]> {
  if (!WITH_HIGH_CONTRAST.includes(design)) return []
  await page.evaluate(() => document.documentElement.classList.add('a11y-contrast'))
  const checked: Checked[] = []
  for (const scheme of SCHEMES) {
    await show(page, DEVICES[0][1], scheme)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-bg')), 'high contrast is on').toBe('#000')
    checked.push(await check(page, `high contrast ${scheme}`, scope))
  }
  return checked
}

/** Two frames for Vue to answer a change, then every transition it started at its end: axe would read a colour halfway. */
const standStill = (page: Page) => page.evaluate(async () => {
  await document.fonts.ready
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY) animation.cancel()
    else animation.finish()
  }
})

/** The part of the page to look at, by selector. */
type Scope = string | { exclude: string[] }

/** The page's `window` once it has run `AXE`. */
interface AxeWindow {
  axe: { run: (scope: Scope, options: RunOptions) => Promise<AxeResults> }
}

interface Finding {
  /** The state, the rule, the element and how many of it there are: what a `KnownFinding` states. */
  key: string
  /** The element as it is drawn and what is wrong with it, for whoever reads the failure. */
  detail: string
}

/** What `check` found in one state: the findings, and how many texts' contrast axe could not decide. */
interface Checked {
  state: string
  findings: Finding[]
  undecided: number
}

/** An element by what stays the same in every state: its tag and its name, else its first class. */
function elementOf(html: string): string {
  const [, tag, attributes] = /^<([a-z0-9-]+)([^>]*)/.exec(html)!
  const name = /\saria-label="([^"]*)"/.exec(attributes!)?.[1]
  return name === undefined ? `${tag}.${/\sclass="\s*(\S*)/.exec(attributes!)?.[1]}` : `${tag} "${name}"`
}

const findingKey = (state: string, rule: string, element: string, times: number) => `${state}: ${rule} ${element} x${times}`

export async function check(page: Page, state: string, scope: Scope): Promise<Checked> {
  const { violations, incomplete } = await page.evaluate(
    ({ scope, tags }) => (window as unknown as AxeWindow).axe.run(scope, { runOnly: tags, resultTypes: ['violations', 'incomplete'] }),
    { scope, tags: TAGS },
  )
  return {
    state,
    findings: violations.flatMap(({ id, nodes }) =>
      Object.entries(Object.groupBy(nodes, ({ html }) => elementOf(html))).map(([element, same]) => ({
        key: findingKey(state, id, element, same!.length),
        detail: `${id}: ${same![0]!.html}\n${same![0]!.failureSummary}`,
      }))),
    undecided: incomplete.find(({ id }) => id === 'color-contrast')?.nodes.length ?? 0,
  }
}

/** Every finding is known, and every known one is found. */
function expectOnlyKnown(design: Design, section: string, checked: Checked[]) {
  const known = KNOWN_FINDINGS
    .filter(finding => finding.section === section && finding.designs.includes(design))
    .flatMap(({ states, rule, element, times }) => states.map(state => findingKey(state, rule, element, times)))
  const findings = checked.flatMap(({ findings }) => findings)
  // Each element once, however many states it breaks the rule in.
  const details = [...new Set(findings.map(({ detail }) => detail))].join('\n\n')
  expect(findings.map(({ key }) => key).toSorted(), details).toEqual(known.toSorted())
}

const undecidedContrast = (checked: Checked[]) => checked.map(({ state, undecided }) => `${state} ${undecided}`).join(', ')

/**
 * What a page shows once it has what it asked Django for, or once it is drawn, where its answer is an empty list
 * that shows nothing. The scan waits for all of it: what has not come is not read.
 */
type Shows = (main: Locator, design: Design) => Locator[]

const words = (...wanted: (string | RegExp)[]): Shows => main => wanted.map(text => main.getByText(text).filter({ visible: true }))

/** For the pages whose words differ in webside's design. */
const inWebside = (webside: Shows, others: Shows): Shows => (main, design) => (design === 'webside' ? webside : others)(main, design)

const CHECKOUT_PAGES = ['/cart', '/checkout', CONFIRMATION] as const

const SHOWS: Record<(typeof CHECKOUT_PAGES)[number] | (typeof ACCOUNT_PAGES)[number], Shows> = {
  '/cart': words('Προϊόν 1'),
  '/checkout': words('Μαρία Παπαδοπούλου'),
  [CONFIRMATION]: words('7200123456'),
  '/account': inWebside(words(/XP μέχρι την επόμενη βαθμίδα/), words('#1')),
  '/account/orders': words('#2'),
  '/account/orders/1': words('Η παραγγελία στάλθηκε', 'Υπαναχώρηση από τη σύμβαση εδώ', '7200123456'),
  '/account/addresses': words('Ερμού 12'),
  // The countries are in the list of the closed picker alone.
  '/account/addresses/new': main => [main.locator('option', { hasText: 'Ελλάδα' })],
  '/account/addresses/1/edit': words('Κύρια'),
  '/account/favourites/products': words('Προϊόν 2'),
  '/account/favourites/posts': words('Άρθρο 2'),
  '/account/reviews': words('Κριτική 2'),
  '/account/notifications': words('Καμία ειδοποίηση'),
  '/account/loyalty': inWebside(words(/Δείτε 3 βαθμίδες/), words('Πόντοι από την παραγγελία #1001')),
  '/account/gift-cards': words(/Δεν (έχεις ακόμα|έχετε συνδεδεμένες) δωροκάρτες/),
  '/account/business': words(/Χονδρική/),
  '/account/subscriptions': words('Δεν υπάρχουν διαθέσιμα θέματα'),
  '/account/settings': words('Ελλάδα'),
  // No export yet: an empty list draws nothing of its own.
  '/account/settings/privacy': words(/αντίγραφο σε JSON/),
  '/account/security': words('YubiKey 5C', 'new@example.com'),
  '/account/email': words('new@example.com'),
  '/account/password/change': words('Τρέχων κωδικός'),
  '/account/providers': main => [main.getByRole('button', { name: /λογαριασμού Google/ })],
  '/account/sessions': words(/Chrome/),
  '/account/2fa': words('YubiKey 5C'),
  '/account/2fa/totp/activate': inWebside(words('Σάρωσε τον κωδικό QR'), words(/JBSW/)),
  '/account/2fa/totp/deactivate': words(/Η απενεργοποίηση του TOTP/),
  '/account/2fa/recovery-codes': inWebside(words('10 διαθέσιμοι κωδικοί'), words('12345670')),
  '/account/2fa/recovery-codes/generate': words(/10 (διαθέσιμους )?κωδικ/),
  '/account/2fa/webauthn': words('YubiKey 5C'),
  '/account/2fa/webauthn/add': main => [main.getByRole('textbox').first()],
}

const FILLED_SHOWS: Record<(typeof FILLED_PAGES)[number], Shows> = {
  '/account': inWebside(words('Μέγιστη βαθμίδα!'), words('#1')),
  '/account/notifications': words('Ειδοποίηση 2'),
  '/account/gift-cards': words('GC-TEST-0001'),
  '/account/subscriptions': words('Θέμα 2'),
  '/account/settings/privacy': words('Λήψη αρχείου'),
  '/account/providers': main => [main.getByRole('button', { name: /Google shopper@example\.com/ })],
}

interface Visit {
  path: string
  /** The store it is opened at, by its first word. */
  under?: string
  shows: Shows
}

/**
 * What a signed-in shopper has, as a store that saved none of them has them: the cart, the checkout, the order's
 * confirmation and every page of the account; the lists with nothing in them again with something (`FILLED`).
 */
const SHOPPER_PAGES: readonly Visit[] = [
  // The page that sets an app up is there for who has none.
  ...[...CHECKOUT_PAGES, ...ACCOUNT_PAGES].map(path => ({ path, under: path === '/account/2fa/totp/activate' ? NO_APP : undefined, shows: SHOWS[path] })),
  ...FILLED_PAGES.map(path => ({ path, under: FILLED, shows: FILLED_SHOWS[path] })),
]

/** The pages a visitor who is not signed in has: where they sign in, and where the link of a password-reset mail leads. */
const GUEST_PAGES: readonly Visit[] = [
  { path: '/account/login', shows: main => [main.getByRole('button', { name: /Google/ })] },
  { path: `/account/password/reset/key/${RESET_KEY}`, shows: main => [main.locator('input[autocomplete="new-password"]').first()] },
]

/**
 * The whole check of one design. Each design has a spec file of its own
 * (`accessibility.<design>.spec.ts`): the files are what CI spreads over its
 * runners, and this check in one was a quarter of all the browser tests.
 */
export function describeAccessibility(design: Design): void {
  beforeAll(async () => {
    // The account's store, which also knows the key of a password-reset link.
    storefront = await startStorefront({ upstream: signInStoreUpstream })
    visitor = await returningVisitor(design)
  })

  afterAll(async () => {
    await storefront?.stop()
  })

  describe.concurrent.each([design])('%s', (design) => {
    it.for([...PAGE_SECTIONS.map(({ type }) => type), ...Object.keys(DRESSED), ...Object.keys(RECORD_PAGES), ...Object.keys(START_PAGES)])('%s', async (type, { expect: expectHere }) => {
      const [address, saved] = RECORD_PAGES[type] ?? [START_PAGES[type] ?? sectionPath(type)]
      const page = await open(visitor, storefront.url(design, address, saved))
      await page.evaluate(AXE)
      const checked: Checked[] = []
      for (const [device, viewport] of DEVICES) {
        for (const scheme of SCHEMES) {
          await show(page, viewport, scheme)
          checked.push(await check(page, `${device} ${scheme}`, '#main-content'))
        }
      }
      const drawn = await page.locator('main#main-content').evaluate((main, wordless) => wordless
        ? [...main.querySelectorAll(wordless)].some(element => element.getBoundingClientRect().height > 0)
        : (main as HTMLElement).innerText.trim() !== '' || main.querySelector('img') !== null, WORDLESS[type])
      const highContrast = await checkHighContrast(expectHere, page, design, '#main-content')
      await page.close()

      expect(drawn, 'the section draws something').toBe(true)
      expectOnlyKnown(design, type, [...checked, ...highContrast])
      expectHere(undecidedContrast(checked)).toMatchSnapshot('undecided contrast')
    })

    it('the menus', async ({ expect: expectHere }) => {
      const page = await open(visitor, storefront.url(design, CHROME_PATH))
      await page.evaluate(AXE)
      const checked: Checked[] = []
      for (const [device, viewport] of DEVICES) {
        for (const scheme of SCHEMES) {
          await show(page, viewport, scheme)
          checked.push(await check(page, `${device} ${scheme}`, { exclude: ['#main-content'] }))
        }
      }
      await page.getByRole('button', { name: 'Μενού', exact: true }).click()
      await page.locator(PHONE_MENU[design]).getByRole('link', { name: MENU_LINK, exact: true }).first().waitFor()
      for (const scheme of SCHEMES) {
        await show(page, DEVICES[1][1], scheme)
        checked.push(await check(page, `phone menu ${scheme}`, { exclude: ['#main-content'] }))
      }
      await page.close()
      const plain = await open(visitor, storefront.url(design, CHROME_PATH))
      await plain.evaluate(AXE)
      const highContrast = await checkHighContrast(expectHere, plain, design, { exclude: ['#main-content'] })
      await plain.close()

      expectOnlyKnown(design, MENUS, [...checked, ...highContrast])
      expectHere(undecidedContrast(checked)).toMatchSnapshot('undecided contrast')
    })
  })

  /** The filters of the list, folded in webside's column and out of sight on a phone, as a shopper opens them; one is on, so the way in counts it. */
  describe.concurrent.each([design])('the filters of %s, open', (design) => {
    const address = `${LISTINGS.products.address}?brand=1`
    /** Every section open, where the design folds them. */
    const openAll = async (scope: Page | Locator) => {
      const button = scope.getByRole('button', { name: /^Άνοιγμα όλων/ })
      if (await button.count()) await button.click()
      await scope.getByRole('switch').first().waitFor()
    }

    it('have names and targets on a desktop', async () => {
      const page = await open(visitor, storefront.url(design, address))
      await page.evaluate(AXE)
      await show(page, DEVICES[0][1], 'light')
      await openAll(page)
      const checked: Checked[] = []
      for (const scheme of SCHEMES) {
        await show(page, DEVICES[0][1], scheme)
        checked.push(await check(page, scheme, '#main-content'))
      }
      await page.close()

      expect(checked.flatMap(({ findings }) => findings.map(({ detail }) => detail))).toEqual([])
    })

    it('have names and targets on a narrow screen', async () => {
      // A desktop browser in a narrow window: the width asks for the drawer, not the kind of browser.
      const page = await open(visitor, storefront.url(design, address))
      await page.evaluate(AXE)
      await show(page, DEVICES[1][1], 'light')
      await page.getByRole('button', { name: 'Φίλτρα 1 ενεργό', exact: true }).filter({ visible: true }).click()
      const drawer = page.getByRole('dialog')
      await openAll(drawer)
      const checked: Checked[] = []
      for (const scheme of SCHEMES) {
        await show(page, DEVICES[1][1], scheme)
        checked.push(await check(page, scheme, '[role=dialog]'))
      }
      await page.close()

      expect(checked.flatMap(({ findings }) => findings.map(({ detail }) => detail))).toEqual([])
    })
  })

  /** The product's picture viewer, which the product page's check looks at closed: light and dark, on a desktop and a phone. */
  describe.concurrent.each([design])('the picture viewer of %s, open', (design) => {
    it('has no finding', async ({ expect: expectHere }) => {
      const page = await open(visitor, storefront.url(design, productAddress('offered')))
      await page.evaluate(AXE)
      await show(page, DEVICES[0][1], 'light')
      await page.locator('#main-content').getByRole('button', { name: /Μεγέθυνση εικόνας|Προβολή σε πλήρη οθόνη/ }).first().click()
      await page.getByRole('dialog').waitFor()
      const checked: Checked[] = []
      for (const [device, viewport] of DEVICES) {
        for (const scheme of SCHEMES) {
          await show(page, viewport, scheme)
          checked.push(await check(page, `${device} ${scheme}`, '[role=dialog]'))
        }
      }
      checked.push(...await checkHighContrast(expectHere, page, design, '[role=dialog]'))
      await page.close()

      expect([
        ...checked.flatMap(({ state, findings }) => findings.map(({ detail }) => `${state}: ${detail}`)),
        ...checked.filter(({ state, undecided }) => state.startsWith('phone ') && undecided > 0).map(({ state, undecided }) => `${state}: ${undecided} undecided`),
      ]).toEqual([])
    })
  })

  describe.concurrent.each([design])('the pages of a shopper of %s', (design) => {
    /** Every state of the whole page, each finding with where it is. */
    async function wrongIn(expect: ExpectStatic, page: Page, { path, under, shows }: Visit): Promise<string[]> {
      const where = [under, path].filter(Boolean).join(' ')
      const response = await page.goto(storefront.url(design, path, under))
      expect([response!.status(), new URL(page.url()).pathname], 'the shopper is let in').toEqual([200, path])
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      // One at a time: a page may draw its parts in any order, and each is waited for until it is there.
      for (const part of shows(page.locator('#main-content'), design)) await part.first().waitFor({ state: 'attached' })
      // What says how strong a new password is shows once one is typed: some of what it asks met, some not.
      if (path === '/account/password/change' || path.startsWith('/account/password/reset/key/')) {
        await page.locator('#main-content input[autocomplete="new-password"]').first().fill('abcdefgh')
      }
      await page.evaluate(AXE)
      const checked: Checked[] = []
      for (const [device, viewport] of DEVICES) {
        for (const scheme of SCHEMES) {
          await show(page, viewport, scheme)
          checked.push(await check(page, `${device} ${scheme}`, 'html'))
        }
      }
      checked.push(...await checkHighContrast(expect, page, design, 'html'))
      await page.close()
      return checked.flatMap(({ state, findings }) => findings.map(({ detail }) => `${where}, ${state}: ${detail}`))
    }

    const pages = SHOPPER_PAGES.map(visit => ({ ...visit, named: visit.under ? `${visit.path}, ${visit.under}` : visit.path }))

    it.for(pages)('have no finding at $named', async (visit, { expect: expectHere }) => {
      // A context of its own: a page may write what the next would read, a cart let go among it.
      const shopper = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce' })
      await shopper.addInitScript(savesData)
      await shopper.addInitScript(arrival => sessionStorage.setItem('checkout-arrival', arrival), JSON.stringify(ARRIVAL))
      await signIn(shopper, storefront.url(design, '/', visit.under))
      const wrong = await wrongIn(expectHere, await shopper.newPage(), visit)
      await shopper.close()

      expectHere(wrong).toEqual([])
    })

    it.for(GUEST_PAGES)('have no finding for a visitor at $path', async (visit, { expect: expectHere }) => {
      const guest = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce' })
      await guest.addInitScript(savesData)
      const wrong = await wrongIn(expectHere, await guest.newPage(), visit)
      await guest.close()

      expectHere(wrong).toEqual([])
    })

    // axe leaves the contrast of a text over a gradient undecided, which passes: webside's loyalty hero is one,
    // and the line under its bar, said in another colour at the highest level, is read here against every stop.
    it.runIf(design === 'webside')('reads the highest level on the gradient of the loyalty hero', async ({ expect: expectHere }) => {
      const shopper = await storefront.browser.newContext({ locale: 'el-GR', reducedMotion: 'reduce' })
      await shopper.addInitScript(savesData)
      await signIn(shopper, storefront.url(design, '/', FILLED))
      const page = await open(shopper, storefront.url(design, '/account', FILLED))
      const line = page.locator('#main-content').getByText('Μέγιστη βαθμίδα!')
      await line.waitFor()
      const unreadable: string[] = []
      for (const scheme of SCHEMES) {
        await show(page, DEVICES[0][1], scheme)
        const { text, grounds } = await line.evaluate((element) => {
          let card = element
          while (!getComputedStyle(card).backgroundImage.startsWith('linear-gradient')) card = card.parentElement!
          const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!
          const painted = (...layers: string[]) => {
            for (const layer of layers) {
              canvas.fillStyle = layer
              canvas.fillRect(0, 0, 1, 1)
            }
            return `#${[...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(channel => channel.toString(16).padStart(2, '0')).join('')}`
          }
          const { backgroundImage, backgroundColor } = getComputedStyle(card)
          const under = [getComputedStyle(document.body).backgroundColor, backgroundColor]
          return {
            text: painted(getComputedStyle(element).color),
            grounds: backgroundImage.match(/(?:rgba?|oklab|oklch|color)\([^()]*\)/g)!.map(stop => painted(...under, stop)),
          }
        })
        expectHere(grounds.length, 'the gradient has stops').toBeGreaterThan(1)
        unreadable.push(...grounds.filter(ground => contrastRatio(text, ground) < WCAG_AA_TEXT_CONTRAST).map(ground => `${scheme}: ${text} on ${ground}`))
      }
      await shopper.close()

      expectHere(unreadable).toEqual([])
    })

    it('keeps saved accessibility preferences and the toolbar on checkout and sign-in', async () => {
      const hasToolbar = WITH_HIGH_CONTRAST.includes(design)
      const inspect = async (context: BrowserContext, path: string) => {
        const page = await open(context, storefront.url(design, path))
        const classes = await page.evaluate(() =>
          [...document.documentElement.classList].filter(name => name.startsWith('a11y-')).sort(),
        )
        const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-bg').trim())
        const button = await page.getByRole('button', { name: 'Εργαλεία προσβασιμότητας', exact: true }).isVisible()
        await page.close()
        return { classes, bg, button }
      }

      const seed = () => localStorage.setItem('a11y-preferences', JSON.stringify({ contrast: true, textScale: 1 }))

      const shopper = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce' })
      await shopper.addInitScript(savesData)
      await shopper.addInitScript(seed)
      await signIn(shopper, storefront.url(design, '/'))
      const checkout = await inspect(shopper, '/checkout')
      await shopper.close()

      const guest = await storefront.browser.newContext({ locale: 'el-GR', timezoneId: 'Europe/Athens', reducedMotion: 'reduce' })
      await guest.addInitScript(savesData)
      await guest.addInitScript(seed)
      const login = await inspect(guest, '/account/login')
      await guest.close()

      const expected = hasToolbar
        ? { classes: ['a11y-contrast', 'a11y-text-1'], bg: '#000', button: true }
        : { classes: [], button: false }

      for (const result of [checkout, login]) {
        expect(result).toMatchObject(expected)
      }
    })
  })

  /** The theme a store of this design publishes with `colours` changed, in both schemes, or with `dark` in the dark one. */
  function themeWith(design: Design, colours: Partial<ThemeColorScheme>, dark = colours): string {
    const own = resolveDesign(SCHEMA[design])
    const settings = themeDefaultsFor(own)
    return themeCss({ ...settings, colors: { light: { ...settings.colors.light, ...colours }, dark: { ...settings.colors.dark, ...dark } } }, own)
  }

  /** A colour of an element as `#RRGGBB`, or `transparent`: painted, for whatever notation the stylesheet computes to. */
  const painted = (locator: Locator, property: 'color' | 'backgroundColor') => locator.evaluate((element, property) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!
    canvas.fillStyle = getComputedStyle(element)[property]
    canvas.fillRect(0, 0, 1, 1)
    const [red, green, blue, alpha] = canvas.getImageData(0, 0, 1, 1).data
    return alpha ? `#${[red!, green!, blue!].map(channel => channel.toString(16).padStart(2, '0')).join('')}` : 'transparent'
  }, property)

  /** axe reads a page at rest, so a button's label under the pointer is read here: every solid primary button takes its fill from the one theme. */
  describe.each([design])('a solid primary button of %s under the pointer', (design) => {
    it.each(SCHEMES.flatMap(scheme => ([
      ['the design’s own colour', undefined],
      ['yellow', '#facc15'],
      ['near-black', '#171717'],
      ['a dark blue', '#1d4ed8'],
    ] as const).map(([name, action]) => [scheme, name, action] as const)))('keeps its label readable, %s, in %s', async (scheme, _name, action) => {
      const page = await open(visitor, storefront.url(design, sectionPath('withdrawal_form')))
      await page.evaluate(AXE)
      if (action) await page.addStyleTag({ content: themeWith(design, { action }) })
      await show(page, DEVICES[0][1], scheme)
      const button = page.locator('#main-content button[type=submit]')
      const fill = () => button.evaluate(element => getComputedStyle(element).backgroundColor)
      const atRest = await fill()
      const resting = await check(page, scheme, '#main-content button[type=submit]')
      await button.hover()
      await standStill(page)
      const hovered = await fill()
      const { findings, undecided } = await check(page, scheme, '#main-content button[type=submit]')
      await page.close()

      expect(hovered, 'the pointer changes the fill').not.toBe(atRest)
      expect([...resting.findings, ...findings]).toEqual([])
      expect([resting.undecided, undecided]).toEqual([0, 0])
    })
  })

  /** The same for the accent, as a button's colour and as a band's own button, in the accents that failed and those with no room left. */
  describe.each([design])('a solid accent button of %s under the pointer', (design) => {
    it.each(['cta_banner', 'cta_banner_magazine'].flatMap(section => SCHEMES.map(scheme => [section, scheme] as const)))('keeps its label readable, %s, %s', async (section, scheme) => {
      const page = await open(visitor, storefront.url(design, sectionPath(section)))
      await page.evaluate(AXE)
      await show(page, DEVICES[0][1], scheme)
      // The banner's own button comes after the elements a merchant added to it.
      const button = page.locator('#main-content a[href$="/products"]').last()
      await button.evaluate(element => element.setAttribute('data-under-test', ''))
      const fill = () => button.evaluate(element => getComputedStyle(element).backgroundColor)
      const unreadable: string[] = []
      const unchanged: string[] = []
      for (const accent of ['its own', '#b3694b', '#facc15', '#101010']) {
        if (accent !== 'its own') await page.addStyleTag({ content: themeWith(design, { accent }) })
        await page.mouse.move(0, 0)
        await standStill(page)
        const atRest = await fill()
        await button.hover()
        await standStill(page)
        if (await fill() === atRest) unchanged.push(accent)
        const { findings, undecided } = await check(page, scheme, '[data-under-test]')
        unreadable.push(...findings.map(({ detail }) => `${accent}: ${detail}`), ...(undecided ? [`${accent}: undecided`] : []))
      }
      await page.close()

      expect(unchanged).toEqual([])
      expect(unreadable).toEqual([])
    })
  })

  /** axe reads words, not icons: an icon on a solid accent is read here, in a store's bright accent and in the design's own. */
  describe.each([design])('an icon on the accent of %s', (design) => {
    it.each([
      ['features_grid_tiles', '[data-slot=leading]', '[data-slot=leadingIcon]'],
      ['story_timeline', '[data-slot=indicator]', '[data-slot=indicator] > *'],
    ])('reads in every scheme, %s', async (section, ground, icon) => {
      const page = await open(visitor, storefront.url(design, sectionPath(section)))
      const colour = (selector: string, property: 'color' | 'backgroundColor') => painted(page.locator(`#main-content ${selector}`).first(), property)
      const unreadable: string[] = []
      const fills: string[] = []
      for (const accent of [undefined, '#facc15', '#101010']) {
        if (accent) await page.addStyleTag({ content: themeWith(design, { accent }) })
        for (const scheme of SCHEMES) {
          await show(page, DEVICES[0][1], scheme)
          const [on, fill] = [await colour(icon, 'color'), await colour(ground, 'backgroundColor')]
          fills.push(fill)
          if (contrastRatio(on, fill) < WCAG_AA_TEXT_CONTRAST) unreadable.push(`${scheme}: ${on} on ${fill}`)
        }
      }
      await page.close()

      expect(fills.slice(2)).toEqual(['#facc15', '#facc15', '#101010', '#101010'])
      expect(unreadable).toEqual([])
    })
  })

  /** The two grounds a store gives its bands in its theme: painted by every look, in each scheme of the page, under text that reads (colours no design's publish refuses or warns the text of). */
  describe.each([design])('the grounds a store of %s gives its bands', (design) => {
    const LIGHT = { ground: '#fefaf2', ink: '#2b1d14' }
    const DARK = { ground: '#241c12', ink: '#0f0a06' }

    it.each([
      ['features_grid_cards_uneven', 'ground'],
      ['features_grid_magazine', 'ground'],
      ['newsletter_signup', 'ground'],
      ['cta_banner_magazine', 'ground'],
      ['story_timeline_ink', 'ink'],
      ['story_timeline_magazine', 'ink'],
      ['pull_quote', 'ink'],
    ] as const)('are painted, read, and give way to high contrast, %s', async (section, colour) => {
      const page = await open(visitor, storefront.url(design, sectionPath(section)))
      await page.evaluate(AXE)
      // The page's shell is a section too, and webside's groups are: the band is the innermost.
      const band = page.locator('#main-content section:not(:has(section))').first()
      await page.addStyleTag({ content: themeWith(design, LIGHT, DARK) })
      const fills: string[] = []
      const checked: Checked[] = []
      for (const [device, viewport] of DEVICES) {
        for (const scheme of SCHEMES) {
          await show(page, viewport, scheme)
          fills.push(await painted(band, 'backgroundColor'))
          checked.push(await check(page, `${device} ${scheme}`, '#main-content'))
        }
      }
      const contrast = await checkHighContrast(expect, page, design, '#main-content')
      const black = contrast.length ? await painted(band, 'backgroundColor') : '#000000'
      await page.close()

      expect(fills).toEqual([LIGHT[colour], DARK[colour], LIGHT[colour], DARK[colour]])
      expect([...checked, ...contrast].flatMap(({ findings }) => findings.map(({ detail }) => detail))).toEqual([])
      expect(black).toBe('#000000')
    })

    // #910: the newsletter privacy link reads on a warm near-white ground (#fdf8ee,
    // where webside's default #737373 reads at 4.47:1) and with a light/dark action
    // colour on the design's own ground.
    it('keeps the newsletter link readable on a warm ground and with a light or dark action colour', async () => {
      const page = await open(visitor, storefront.url(design, sectionPath('newsletter_signup')))
      await page.evaluate(AXE)
      const checked: Checked[] = []
      for (const [label, light, dark] of [
        ['warm ground', { ground: '#fdf8ee' }, { ground: '#241c12' }],
        ['picked action', { action: '#facc15' }, { action: '#1d4ed8' }],
      ] as const) {
        const style = await page.addStyleTag({ content: themeWith(design, light, dark) })
        for (const scheme of SCHEMES) {
          await show(page, DEVICES[0][1], scheme)
          checked.push(await check(page, `${label} ${scheme}`, '#main-content'))
        }
        await style.evaluate(node => node.parentNode?.removeChild(node))
      }
      await page.close()

      expect(checked.flatMap(({ findings }) => findings.map(({ detail }) => detail))).toEqual([])
    })
  })

  /** The assistant's button is an icon alone, on the store's accent or its ink: read at rest, in high contrast too. */
  describe.each([design])('the assistant’s button of %s', (design) => {
    it('shows its icon in every scheme', async () => {
      const page = await open(visitor, storefront.url(design, CHROME_PATH))
      const button = page.getByRole('button', { name: 'Άνοιγμα βοηθού αγορών' })
      const faint: string[] = []
      const read = async (state: string) => {
        const [on, fill] = [await painted(button, 'color'), await painted(button, 'backgroundColor')]
        if (contrastRatio(on, fill) < WCAG_AA_TEXT_CONTRAST) faint.push(`${state}: ${on} on ${fill}`)
      }
      for (const accent of [undefined, '#facc15']) {
        if (accent) await page.addStyleTag({ content: themeWith(design, { accent }) })
        for (const scheme of SCHEMES) {
          await show(page, DEVICES[0][1], scheme)
          await read(`${scheme} ${accent ?? 'its own'}`)
        }
      }
      if (WITH_HIGH_CONTRAST.includes(design)) {
        await page.evaluate(() => document.documentElement.classList.add('a11y-contrast'))
        for (const scheme of SCHEMES) {
          await show(page, DEVICES[0][1], scheme)
          await read(`high contrast ${scheme}`)
        }
      }
      await page.close()

      expect(faint).toEqual([])
    })
  })

  /** The moving badges repeat to fill the row: a copy is for the pointer alone. */
  describe.each([design])('the moving trust badges of %s', (design) => {
    it('open from a copy, which the keyboard and a screen reader do not meet', async () => {
      const page = await open(visitor, storefront.url(design, sectionPath('trust_badges_moving')))
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.setViewportSize(DEVICES[0][1])
      const row = page.locator('#main-content [aria-hidden=true]:has(> a)')
      const links = page.locator('#main-content a')
      const copies = row.locator('> a')
      // The row stopped where its first copy has left and the second fills it.
      await page.evaluate(() => {
        for (const animation of document.getAnimations()) {
          if ((animation as CSSAnimation).animationName !== 'marquee') continue
          animation.pause()
          animation.currentTime = 19_000
        }
      })
      const [all, repeated, reachable] = [await links.count(), await copies.count(), await page.getByRole('main').getByRole('link').count()]
      const stops = await links.evaluateAll(found => found.filter(link => (link as HTMLElement).tabIndex >= 0).length)
      await page.route(BADGE_LINK, route => route.fulfill({ contentType: 'text/html', body: '<p>carrier</p>' }))
      // A real pointer, on what is drawn at that place.
      const box = (await copies.first().boundingBox())!
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await page.waitForURL(BADGE_LINK)
      await page.close()

      expect(repeated).toBe(all / 4 * 3)
      expect([reachable, stops]).toEqual([all / 4, all / 4])
    })
  })

  describe('the check itself', () => {
    it('knows findings only of sections it draws', () => {
      const unknown = KNOWN_FINDINGS.filter(({ designs, section }) => designs.includes(design)
        && section !== MENUS && !Object.hasOwn(DRESSED, section) && !Object.hasOwn(RECORD_PAGES, section) && !Object.hasOwn(START_PAGES, section) && !PAGE_SECTIONS.some(({ type }) => type === section))
      expect(unknown).toEqual([])
    })

    it('drew every page from what a store has', () => {
      expect([...faults]).toEqual([])
    })
  })
}
