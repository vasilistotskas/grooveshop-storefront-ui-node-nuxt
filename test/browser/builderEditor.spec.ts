import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { LOOKS_ONLY, OLD_TEXT, editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS, SCHEMA, faults } from './store'
import { PRODUCTS } from './productStore'
import { pageTakesTrail } from '../../shared/builder/trail'
import { PAGE_ANCHORS } from '../../shared/utils/staticLayoutRoutes'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A contact page saved before its form was a section, edited as store staff
 * do: opened, the form moved, saved, published, started again and undone. The
 * preview is the store's own page in a frame, which only a browser draws.
 */
let storefront: Storefront
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

beforeAll(async () => {
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

const FORM = 'Φόρμα επικοινωνίας'

/** The button that makes a link to send. */
const SHARE = 'Κοινή προεπισκόπηση'

/** What the page shows of the store's section and the form, top to bottom. */
const drawn = (page: Pick<Page, 'locator'>) => page.locator('#main-content').evaluate((main, text) =>
  [...main.querySelectorAll('form, p')].flatMap(node => node.tagName === 'FORM' ? ['form'] : node.textContent === text ? ['text'] : []), OLD_TEXT)

/** Opens the editor on a page, once its preview shows `drawnFirst` of a form's page; `before` readies the browser. */
async function openEditor(design: Design, name: string, drawnFirst: string[] | undefined, before?: (page: Page) => Promise<unknown>) {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  await before?.(page)
  await page.goto(storefront.url(design, `/_builder?ticket=once&doc=template:${name}`))
  const preview = page.frameLocator('iframe')
  const inPreview = (expected: string[]) => vi.waitFor(async () => expect(await drawn(preview)).toEqual(expected), { timeout: 20000, interval: 200 })
  if (drawnFirst) await inPreview(drawnFirst)
  return { visitor, page, inPreview }
}

/** Starts the open page again from the standard one, through the button of that name under the outline. */
async function startAgain(page: Page, button: string) {
  const settings = page.getByRole('button', { name: button, exact: true })
  // Read whole: what is behind it is at the end of its label.
  expect(await settings.getByText(button).evaluate(label => label.scrollWidth <= label.clientWidth)).toBe(true)
  await settings.click()
  await page.getByRole('button', { name: 'Ξεκινήστε από την αρχική μορφή' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Ξεκινήστε ξανά' }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
}

describe.concurrent.each(DESIGNS)('the product page in the editor, in the design %s', (design) => {
  it('opens on the newest product, keeps the product locked, and is created whole by the first change', async () => {
    const saved = editedPage(design, 'product')
    const { visitor, page } = await openEditor(design, 'product', undefined)
    const preview = page.frameLocator('iframe').locator('#main-content')
    await preview.getByRole('heading', { level: 1, name: PRODUCTS.offered.translations.el!.name }).waitFor()

    // The three sections of the page, in the design's order; the product says why it is locked.
    const rows = page.getByRole('treeitem', { name: /^(Προϊόν|Κριτικές του προϊόντος|Σχετικά προϊόντα)/ })
    await vi.waitFor(async () => expect((await rows.allInnerTexts()).map(text => text.split('\n')[0])).toEqual(
      design === 'webside' ? ['Προϊόν', 'Σχετικά προϊόντα', 'Κριτικές του προϊόντος'] : ['Προϊόν', 'Κριτικές του προϊόντος', 'Σχετικά προϊόντα']), { timeout: 15000 })
    expect(await rows.first().textContent()).toContain('κλειδωμένη: η σελίδα τη χρειάζεται')
    expect(saved.revision).toBe(0)

    // Without the reviews the page has none, and the draft Django gets holds the product with its open slot.
    await page.getByRole('treeitem', { name: 'Κριτικές του προϊόντος' }).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('toolbar', { name: 'Ενέργειες για: Κριτικές του προϊόντος' }).first().getByRole('button', { name: 'Αφαίρεση', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Αφαίρεση', exact: true }).click()
    await preview.locator('#reviews').waitFor({ state: 'detached' })
    await vi.waitFor(() => expect(saved.saves).toEqual([['product_main', 'product_suggestions']]), { timeout: 15000 })
    expect(saved.draft!.sections.product_main).toEqual({
      type: 'product_main@1', settings: {}, blocks: { 'product_main-extras': { type: 'element_group@1', settings: {} } }, blockOrder: ['product_main-extras'],
    })
    await preview.locator('#quantity').waitFor()

    await startAgain(page, 'Ρυθμίσεις σελίδας: διαδρομή, αρχική μορφή')
    await preview.locator('#reviews').waitFor({ state: 'attached' })
    await vi.waitFor(() => expect(saved.saves.at(-1)).toEqual(design === 'webside' ? ['product_main', 'product_suggestions', 'product_reviews'] : ['product_main', 'product_reviews', 'product_suggestions']), { timeout: 15000 })

    await visitor.close()
  })
})

describe.concurrent.each(DESIGNS)('the pages that list products in the editor, in the design %s', (design) => {
  it.each([
    ['products', 'Προϊόντα', 'Λίστα προϊόντων', '/products?builder-canvas', 'Καλώδιο 2'],
    ['products-category', 'Φορτιστές', 'Λίστα προϊόντων', '/products/category/1/chargers?builder-canvas', 'Φορτιστής 3'],
    // For the first word of the newest product's name, so there are results to see.
    ['search', /^Αναζήτηση/, 'Αποτελέσματα αναζήτησης', '/search?query=Προϊόν&builder-canvas', undefined],
  ] as const)('opens %s with its list, locked, and creates it with the first change', async (name, heading, anchor, address, product) => {
    const saved = editedPage(design, name)
    const { visitor, page } = await openEditor(design, name, undefined)
    const preview = page.frameLocator('iframe').locator('#main-content').first()
    await preview.getByRole('heading', { level: 1, name: heading }).waitFor({ state: 'attached' })
    expect(decodeURIComponent((await page.locator('iframe').getAttribute('src'))!)).toBe(address)
    if (product) await preview.getByText(product, { exact: true }).first().waitFor()

    const row = page.getByRole('treeitem', { name: anchor })
    expect(await row.textContent()).toContain('κλειδωμένη: η σελίδα τη χρειάζεται')
    expect(saved.revision).toBe(0)

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await page.getByRole('dialog').getByRole('option', { name: /^Κείμενο/ }).click()
    await vi.waitFor(() => expect([saved.revision, saved.saves.map(order => order.length)]).toEqual([1, [2]]), { timeout: 15000 })
    const main = name === 'search' ? 'search_results' : 'product_listing'
    expect(saved.saves[0]![0]).toBe(main)

    await startAgain(page, name === 'products' ? 'Ρυθμίσεις σελίδας: τίτλος στην αναζήτηση, αρχική μορφή' : pageTakesTrail(name, SCHEMA[design]) ? 'Ρυθμίσεις σελίδας: διαδρομή, αρχική μορφή' : 'Ρυθμίσεις σελίδας: επιστροφή στην αρχική μορφή')
    await vi.waitFor(() => expect(saved.saves.at(-1)).toEqual([main]), { timeout: 15000 })

    await visitor.close()
  })
})

describe.concurrent.each(DESIGNS)('the blog\'s pages in the editor, in the design %s', (design) => {
  it.each([
    ['blog', design === 'ekfyseosfyteias' ? 'Δράσεις' : 'Blog', 'Λίστα του Blog', '/blog?builder-canvas'],
    ['blog-category', /^Οδηγοί/, 'Λίστα του Blog', '/blog/category/1/category-1?builder-canvas'],
    ['blog-categories', 'Κατηγορίες', 'Λίστα κατηγοριών Blog', '/blog/categories?builder-canvas'],
    ['blog-author', 'Άννα Βέρα', 'Συντάκτης και άρθρα του', '/blog/author/1?builder-canvas'],
    ['blog-post', 'Άρθρο 1', 'Άρθρο', '/blog/post/1/post-1?builder-canvas'],
  ] as const)('opens %s on a real one with its working part locked and marked, and creates the page with the first change', async (name, heading, anchor, address) => {
    const saved = editedPage(design, name)
    const { visitor, page } = await openEditor(design, name, undefined)
    const preview = page.frameLocator('iframe').locator('main#main-content')
    const title = preview.getByRole('heading', { level: 1, name: heading })
    await title.waitFor({ state: 'attached' })
    expect(await page.locator('iframe').getAttribute('src')).toBe(address)

    const row = page.getByRole('treeitem', { name: anchor, exact: false }).first()
    expect(await row.textContent()).toContain('κλειδωμένη: η σελίδα τη χρειάζεται')
    expect(await preview.locator(`[data-builder-node="${PAGE_ANCHORS[name]}"]`).count()).toBe(1)
    expect(saved.revision).toBe(0)

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await page.getByRole('dialog').getByRole('option', { name: /^Κείμενο/ }).click()
    await vi.waitFor(() => expect([saved.revision, saved.saves.map(order => order.length)]).toEqual([1, [2]]), { timeout: 15000 })
    expect(saved.saves[0]![0]).toBe(PAGE_ANCHORS[name])

    await visitor.close()
  })

  it('opens blog-post-middle from the switcher when nobody has saved it, empty, and creates it with the first change', async () => {
    const saved = editedPage(design, 'blog-post-middle')
    const { visitor, page } = await openEditor(design, 'blog-post', undefined)

    await page.getByLabel('Σελίδα για επεξεργασία').click()
    await page.getByRole('option', { name: 'Μέσα στο άρθρο Blog' }).click()
    await page.waitForURL(/doc=template:blog-post-middle/)
    const preview = page.frameLocator('iframe').locator('main#main-content')
    await preview.getByRole('heading', { level: 1, name: 'Άρθρο 1' }).waitFor({ state: 'attached' })
    expect(await page.locator('iframe').getAttribute('src')).toBe('/blog/post/1/post-1?builder-canvas')
    expect(saved.revision).toBe(0)

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await page.getByRole('dialog').getByRole('option', { name: /^Κείμενο/ }).click()
    await vi.waitFor(() => expect([saved.revision, saved.saves.map(order => order.length)]).toEqual([1, [1]]), { timeout: 15000 })

    await visitor.close()
  })
})

describe.concurrent.each(DESIGNS)('the pages of the store\'s texts, offers and messages in the editor, in the design %s', (design) => {
  const webside = design === 'webside'
  it.each([
    ['offers', 'Προσφορές', 'Λίστα προσφορών', '/offers?builder-canvas'],
    ['gift-cards', 'Δωροκάρτες', 'Αγορά δωροκάρτας', '/gift-cards?builder-canvas'],
    ['loyalty-program', webside ? 'Πρόγραμμα Επιβράβευσης' : 'Κάθε ευρώ σου κερδίζει πόντους.', 'Πρόγραμμα Loyalty', '/loyalty-program?builder-canvas'],
    ['content-page', 'Αποστολές', 'Κείμενο της σελίδας', '/info/shipping?builder-canvas'],
    // A message is shown at an address no mail ever held, and the 404 at one nobody serves.
    ['message', 'Επιβεβαίωση εγγραφής', 'Μήνυμα', '/newsletter/confirm/preview?builder-canvas'],
    ['not-found', webside ? '404' : 'Δεν βρήκαμε αυτή τη σελίδα.', 'Η σελίδα δεν βρέθηκε', '/not-found?builder-canvas'],
  ] as const)('opens %s where the store draws it, with its working part locked and marked, and creates the page with the first change', async (name, heading, anchor, address) => {
    const saved = editedPage(design, name)
    const { visitor, page } = await openEditor(design, name, undefined)
    const preview = page.frameLocator('iframe').locator('main')
    await preview.getByRole('heading', { level: 1, name: heading }).waitFor()
    expect(await page.locator('iframe').getAttribute('src')).toBe(address)

    const row = page.getByRole('treeitem', { name: anchor, exact: false }).first()
    expect(await row.textContent()).toContain('κλειδωμένη: η σελίδα τη χρειάζεται')
    expect(await preview.locator(`[data-builder-node="${PAGE_ANCHORS[name]}"]`).count()).toBe(1)
    expect(saved.revision).toBe(0)

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    const library = page.getByRole('dialog')
    await library.getByRole('option', { name: /^Κείμενο/ }).first().waitFor()
    // A message takes no form and no products beside its button.
    expect(await library.getByRole('option', { name: /^Εγγραφή στο newsletter|^Newsletter/ }).count() > 0).toBe(name !== 'message')
    await library.getByRole('option', { name: /^Κείμενο/ }).first().click()
    await vi.waitFor(() => expect([saved.revision, saved.saves.map(order => order.length)]).toEqual([1, [2]]), { timeout: 15000 })
    expect(saved.saves[0]![0]).toBe(PAGE_ANCHORS[name])
    // What was added is drawn beside the working part, which is still whole.
    await vi.waitFor(async () => expect(await preview.locator('[data-builder-node]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-builder-node')))).toEqual(saved.saves[0]), { timeout: 15000 })
    await preview.getByRole('heading', { level: 1, name: heading }).waitFor()

    await visitor.close()
  })
})

describe.concurrent.each(DESIGNS)('the cart in the editor, in the design %s', (design) => {
  it('opens on sample data with its suggestions, in any state it has, takes a section, and is not a page to send', async () => {
    const saved = editedPage(design, 'cart')
    const { visitor, page } = await openEditor(design, 'cart', undefined)
    const preview = page.frameLocator('iframe').locator('main')
    const marked = () => preview.locator('[data-builder-node]').evaluateAll((nodes, ids) => nodes.map(node => node.getAttribute('data-builder-node')!).filter(id => ids.includes(id)), ['cart_main', 'product_suggestions'])
    await preview.getByText('Κεραμική κούπα (δείγμα)').first().waitFor()
    await vi.waitFor(async () => expect(await marked()).toEqual(['cart_main', 'product_suggestions']), { timeout: 15000 })
    expect(await page.locator('iframe').getAttribute('src')).toBe('/_builder/template/cart?builder-canvas')
    expect(await page.getByRole('treeitem', { name: 'Καλάθι' }).first().textContent()).toContain('κλειδωμένη: η σελίδα τη χρειάζεται')
    expect(await page.getByRole('button', { name: SHARE }).count()).toBe(0)

    await page.getByRole('combobox', { name: 'Τι δείχνει η σελίδα' }).click()
    await page.getByRole('option', { name: 'Άδειο' }).click()
    await preview.getByText('Το καλάθι σου είναι άδειο').waitFor()
    await preview.getByText('Κεραμική κούπα (δείγμα)').waitFor({ state: 'detached' })
    await page.getByRole('combobox', { name: 'Τι δείχνει η σελίδα' }).click()
    await page.getByRole('option', { name: 'Με εξαντλημένα' }).click()
    await preview.getByText('Δεν είναι διαθέσιμο αυτή τη στιγμή', { exact: true }).first().waitFor()
    expect(saved.revision).toBe(0)

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    const library = page.getByRole('dialog')
    await library.getByRole('option', { name: /^Κείμενο/ }).first().waitFor()
    expect(await library.getByRole('option', { name: /^Εγγραφή στο newsletter|^Newsletter/ }).count()).toBe(0)
    await library.getByRole('option', { name: /^Κείμενο/ }).first().click()
    await vi.waitFor(() => expect([saved.revision, saved.saves.map(order => order.slice(0, 2)), saved.saves[0]?.length]).toEqual([1, [['cart_main', 'product_suggestions']], 3]), { timeout: 15000 })
    await visitor.close()
  }, 60000)
})

describe.concurrent.each(DESIGNS)('the checkout, the account and the sign-in in the editor, in the design %s', (design) => {
  it.each([
    ['checkout', 'Ολοκλήρωση αγοράς', undefined],
    ['checkout-success', 'Επιβεβαίωση παραγγελίας', undefined],
    ['account', 'Επισκόπηση λογαριασμού', undefined],
    ['account-page', 'Σελίδα λογαριασμού', 'Εδώ φαίνονται οι παραγγελίες.'],
    ['sign-in', 'Φόρμα σύνδεσης ή εγγραφής', 'Εδώ φαίνεται η σύνδεση.'],
    ['sign-up', 'Φόρμα σύνδεσης ή εγγραφής', 'Εδώ φαίνεται η εγγραφή.'],
  ] as const)('opens "%s" on sample data with its page first, takes a section below it, and says which page it shows', async (name, anchor, shown) => {
    const saved = editedPage(design, name)
    const { visitor, page } = await openEditor(design, name, undefined)
    const preview = page.frameLocator('iframe').locator('main')
    const main = PAGE_ANCHORS[name]
    const marked = preview.locator(`[data-builder-node="${main}"]`)
    // What each page is: its title.
    const working = marked.locator('h1').first()
    await working.waitFor({ state: 'attached' })
    expect(await page.locator('iframe').getAttribute('src')).toBe(`/_builder/template/${name}?builder-canvas`)
    expect(await page.getByText(/Εδώ φαίν[^.]+\./).allInnerTexts().then(texts => texts.map(text => text.split('.')[0] + '.'))).toEqual(shown ? [shown] : [])
    expect(await page.getByRole('treeitem', { name: anchor }).first().textContent()).toContain('μένει πάντα πρώτη')
    expect(await page.getByRole('button', { name: SHARE }).count()).toBe(0)
    expect(saved.revision).toBe(0)

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    const library = page.getByRole('dialog')
    await library.getByRole('option', { name: /^Κείμενο/ }).first().waitFor()
    // What asks for an address, and what loads another site, is not offered here.
    expect(await library.getByRole('option', { name: /^Εγγραφή στο newsletter|^Newsletter/ }).count()).toBe(0)
    await library.getByRole('option', { name: /^Κείμενο/ }).first().click()
    await vi.waitFor(() => expect([saved.revision, saved.saves.map(order => [order[0], order.length])]).toEqual([1, [[main, 2]]]), { timeout: 15000 })
    await vi.waitFor(async () => expect(await preview.locator('[data-builder-node]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-builder-node')))).toEqual(saved.saves[0]), { timeout: 15000 })
    await working.waitFor({ state: 'attached' })
    await visitor.close()
  }, 60000)
})

describe.concurrent.each(DESIGNS)('the contact page in the editor, in the design %s', (design) => {
  it('opens an old page with its form, which moves, is published, and comes back from a new start by undo', async () => {
    const saved = editedPage(design, 'contact')
    const { visitor, page, inPreview } = await openEditor(design, 'contact', ['text', 'form'])

    // The editor's own violet carries its label.
    await page.evaluate(AXE)
    const contrast = await page.evaluate(async () => (await (window as unknown as { axe: { run: (scope: object, options: object) => Promise<{ passes: unknown[], violations: { nodes: { failureSummary: string }[] }[] }> } }).axe
      .run([...document.querySelectorAll('button')].filter(button => button.textContent?.trim() === 'Δημοσίευση'), { runOnly: ['color-contrast'] })))
    expect([contrast.passes.length, contrast.violations.flatMap(({ nodes }) => nodes.map(({ failureSummary }) => failureSummary))]).toEqual([1, []])

    // Opening wrote nothing. The form is a row of the outline that says why it is locked.
    expect(saved.saves).toEqual([])
    const row = page.getByRole('treeitem', { name: FORM })
    expect(await row.textContent()).toContain('κλειδωμένη: η σελίδα τη χρειάζεται')

    // By keyboard alone, in the outline's toolbar (the preview has one over the section too): pick it, hear why it cannot be removed, move it up.
    await row.focus()
    await page.keyboard.press('Enter')
    const toolbar = page.getByRole('toolbar', { name: `Ενέργειες για: ${FORM}` }).first()
    await toolbar.waitFor()
    expect(await toolbar.getByRole('button', { name: 'Αφαίρεση', exact: true }).count()).toBe(0)
    expect(await toolbar.getByRole('button', { name: 'Απόκρυψη από τους πελάτες' }).count()).toBe(0)
    await toolbar.getByRole('button', { name: 'Γιατί δεν αφαιρείται' }).focus()
    await page.keyboard.press('Enter')
    await page.getByText('Δεν κρύβεται, δεν αντιγράφεται και δεν αφαιρείται.').waitFor()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Alt+ArrowUp')
    await inPreview(['form', 'text'])
    await vi.waitFor(() => expect(saved.saves).toEqual([['contact_form', 'text']]), { timeout: 15000 })

    // Published as it was moved. (A visitor's page follows once Django purges it; `test/e2e/pageAnchors.ts` holds how it is drawn.)
    await page.getByRole('button', { name: 'Δημοσίευση', exact: true }).click()
    await page.getByRole('button', { name: 'Δημοσίευση τώρα' }).click()
    await page.getByText('Οι πελάτες βλέπουν πλέον τη δημοσίευση #2.').first().waitFor()
    expect(saved.published?.order).toEqual(['contact_form', 'text'])

    // Started again, and undone.
    await startAgain(page, 'Ρυθμίσεις σελίδας: τίτλος στην αναζήτηση, αρχική μορφή')
    await inPreview(['form'])
    await page.keyboard.press('Control+z')
    await inPreview(['form', 'text'])
    await vi.waitFor(() => expect(saved.saves.at(-1)).toEqual(['contact_form', 'text']), { timeout: 15000 })

    // What Django refuses about the form is said at the form.
    saved.refuse = { code: 'anchor_repeated', path: '/sections/contact_form' }
    await row.click()
    await toolbar.waitFor()
    await page.keyboard.press('Alt+ArrowDown')
    await page.getByText(`Η ενότητα «${FORM}» είναι ο σκοπός αυτής της σελίδας και μπαίνει μόνο μία φορά.`).waitFor()

    await visitor.close()
    // Every call of the editor was answered. (The preview's links prefetch shop pages this store does not stock.)
    expect([...faults].filter(fault => fault.includes('no answer for') && fault.includes('/builder/'))).toEqual([])
  })

  it('keeps the focus while its preview is drawn: the next key goes where the person is', async () => {
    editedPage(design, 'contact')
    const draw = Promise.withResolvers()
    const { visitor, page } = await openEditor(design, 'contact', undefined, page => page.route('**/api/builder/preview', async (route) => {
      await draw.promise
      await route.continue()
    }))
    await page.getByRole('treeitem', { name: FORM }).click()
    const why = page.getByRole('toolbar', { name: `Ενέργειες για: ${FORM}` }).first().getByRole('button', { name: 'Γιατί δεν αφαιρείται' })
    await why.focus()

    const loading = page.getByRole('status').filter({ hasText: 'Η προεπισκόπηση σχεδιάζεται…' })
    expect(await loading.count()).toBe(1)
    draw.resolve(true)
    await loading.waitFor({ state: 'detached' })
    expect(await why.evaluate(button => button === document.activeElement)).toBe(true)
    await visitor.close()
  })

  it('opens a page nobody has saved from the switcher, and creates it with the first change', async () => {
    const saved = editedPage(design, 'withdrawal')
    const { visitor, page, inPreview } = await openEditor(design, 'feedback', ['form'])

    await page.getByLabel('Σελίδα για επεξεργασία').click()
    await page.getByRole('option', { name: 'Υπαναχώρηση' }).click()
    await page.waitForURL(/doc=template:withdrawal/)
    await inPreview(['form'])
    const form = page.getByRole('treeitem', { name: 'Φόρμα υπαναχώρησης' })
    await form.waitFor()
    expect(saved.revision).toBe(0)

    // The assistant opens beside the page: the editor stays there for a screen reader.
    await page.getByRole('tab', { name: 'Βοηθός' }).click()
    await page.keyboard.press('Control+k')
    await form.waitFor()
    expect(await page.getByRole('dialog').count()).toBe(0)
    await page.getByRole('tab', { name: 'Ρυθμίσεις' }).click()

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await page.getByRole('dialog').getByRole('option', { name: /^Κείμενο/ }).click()
    await vi.waitFor(() => expect([saved.revision, saved.saves.map(order => order.length)]).toEqual([1, [2]]), { timeout: 15000 })
    expect(saved.saves[0]![0]).toBe('withdrawal_form')

    await visitor.close()
    // Each page is saved by the test that opens it: the one only looked at was never created.
    expect(editedPage(design, 'feedback').revision).toBe(0)
  })
})

describe.each([
  { language: 'Greek', locale: 'el-GR', path: '/_builder', words: { viewOnly: 'Μόνο προβολή', undo: 'Αναίρεση', redo: 'Επανάληψη', publish: 'Δημοσίευση', retry: 'Δοκιμάστε ξανά', more: 'Περισσότερα', newPage: 'Νέα σελίδα', share: 'Κοινή προεπισκόπηση', history: 'Ιστορικό εκδόσεων', assistant: 'Βοηθός', outline: 'Δομή σελίδας', add: 'Προσθήκη ενότητας: Αυτή η σελίδα' } },
  { language: 'English', locale: 'en-GB', path: '/en/_builder', words: { viewOnly: 'View only', undo: 'Undo', redo: 'Redo', publish: 'Publish', retry: 'Try again', more: 'More', newPage: 'New page', share: 'Share a preview', history: 'Version history', assistant: 'Assistant', outline: 'Page outline', add: 'Add a section to This page' } },
])('the editor\'s bar on a phone, in $language', ({ locale, path, words }) => {
  /** The controls of the bar, and those of them that are not whole on the screen, or lie under another. */
  const controls = (page: Page) => page.getByRole('banner').first().evaluate((bar) => {
    const all = [...bar.querySelectorAll<HTMLElement>('a, button')].filter(control => control.checkVisibility())
    const name = (control: HTMLElement) => control.getAttribute('aria-label') ?? control.textContent!.trim()
    return {
      names: all.map(name),
      height: (bar as HTMLElement).offsetHeight,
      unreachable: all.filter((control) => {
        const { left, right, top, width, height } = control.getBoundingClientRect()
        const seen = [left + 4, right - 4].every(x => control.contains(document.elementFromPoint(x, top + height / 2)))
        return left < 0 || right > window.innerWidth || width < 24 || !seen
      }).map(name),
    }
  })

  const openOnPhone = async (width: number, ticket: string) => {
    const visitor = await storefront.browser.newContext({ locale, viewport: { width, height: 740 }, reducedMotion: 'reduce', hasTouch: true })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    editedPage('default', 'contact')
    await page.goto(storefront.url('default', `${path}?ticket=${ticket}&doc=template:contact`))
    return { visitor, page }
  }

  it('has every control on the screen at 320 px for staff who may only look', async () => {
    const { visitor, page } = await openOnPhone(320, LOOKS_ONLY)
    await page.getByRole('button', { name: words.viewOnly }).waitFor()

    const { names, unreachable } = await controls(page)
    expect([names.includes(words.undo), names.includes(words.more), unreachable]).toEqual([false, true, []])
    await visitor.close()
  })

  it.each([320, 390])('has every control on the screen at %i px, a failed save\'s too, and the rest behind one button', async (width) => {
    const { visitor, page } = await openOnPhone(width, 'once')
    await page.getByRole('button', { name: words.publish, exact: true }).and(page.locator(':enabled')).waitFor()

    const first = await controls(page)
    expect(first.names).toEqual(expect.arrayContaining([words.undo, words.redo, words.publish, words.more]))
    expect(first.unreachable).toEqual([])

    // What is behind the button opens, and gives the focus back to the button as it closes.
    const more = page.getByRole('button', { name: words.more, exact: true })
    for (const entry of [words.newPage, words.share, words.history, words.assistant]) {
      await more.focus()
      await page.keyboard.press('Enter')
      await page.getByRole('menuitem', { name: entry }).press('Enter')
      await page.getByRole('dialog').waitFor()
      await page.keyboard.press('Escape')
      await page.getByRole('dialog').waitFor({ state: 'detached' })
      await expect.poll(() => more.evaluate(button => button === document.activeElement), { message: entry }).toBe(true)
    }

    // The bar at its fullest: a change to undo, and a save to try again.
    await page.route('**/api/builder/documents/*/draft', route => route.fulfill({ status: 403, json: { detail: 'No.' } }))
    await page.getByRole('button', { name: words.outline, exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: words.add }).click()
    await page.getByRole('dialog').getByRole('option').first().click()
    await page.getByRole('button', { name: words.retry }).waitFor()
    await page.keyboard.press('Escape')
    const failed = await controls(page)
    expect(failed.names).toEqual(expect.arrayContaining([words.undo, words.redo, words.retry, words.publish, words.more]))
    expect([failed.unreachable, failed.height]).toEqual([[], first.height])
    await visitor.close()
  })
})
