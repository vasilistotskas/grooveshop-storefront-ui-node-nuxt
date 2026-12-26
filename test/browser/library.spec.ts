import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { AxeResults } from 'axe-core'
import { devices } from 'playwright-core'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/** What the library of the editor adds, found as store staff look for it: by a word, with the keyboard, and on a phone. */
let storefront: Storefront
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const { defaultBrowserType: _, ...phone } = devices['iPhone 15']!

beforeAll(async () => {
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

/** What axe finds wrong in the open dialog. */
async function wrongIn(page: Page): Promise<string[]> {
  await page.evaluate(AXE)
  const { violations } = await page.evaluate(() => (window as unknown as { axe: { run: (on: string, options: object) => Promise<AxeResults> } })
    .axe.run('[role="dialog"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }))
  return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html.slice(0, 200)}`))
}

describe.concurrent.each(DESIGNS)('the library of the editor, in the design %s', (design) => {
  it('adds a section and then an element by a word and Enter, and lists the last one on top', async () => {
    const saved = editedPage(design, 'offers')
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:offers'))
    const library = page.getByRole('dialog')
    const field = library.getByRole('textbox', { name: 'Αναζήτηση' })
    const options = library.getByRole('option')
    /** The row Enter takes, as a screen reader is told of it. */
    const current = () => field.evaluate(input => document.getElementById(input.getAttribute('aria-activedescendant') ?? '')?.textContent ?? '')

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await options.first().waitFor()
    expect(await wrongIn(page)).toEqual([])
    // Typed at once: the search has the focus. No accents, and a word of its description.
    await page.keyboard.type('κενη ενοτητα')
    await vi.waitFor(async () => expect(await current()).toContain('Ελεύθερη ενότητα'), { timeout: 5000 })
    await page.keyboard.press('Enter')
    await library.waitFor({ state: 'detached' })

    const add = page.getByRole('button', { name: 'Προσθήκη στοιχείου' })
    await add.click()
    await options.first().waitFor()
    expect(await library.getByRole('group').evaluateAll(groups => groups.map(group => group.firstElementChild?.textContent?.trim()))).toEqual(expect.arrayContaining(['Κείμενα και ετικέτες', 'Κουμπιά και σύνδεσμοι', 'Αριθμοί και πίνακες']))
    // In one go, as a paste: the palette holds back a list that comes within 16 ms of the last (its `refThrottled`), and
    // marks the first row again as it draws it. Letter by letter, an arrow key pressed before that is undone, and
    // nothing in the page tells it is over; one change is drawn at once, with nothing held back.
    await page.keyboard.insertText('photo')
    await vi.waitFor(async () => expect(await current()).toContain('Μια φωτογραφία, με σύνδεσμο αν θέλετε.'), { timeout: 5000 })
    await page.keyboard.press('ArrowDown')
    await vi.waitFor(async () => expect(await current()).not.toContain('Μια φωτογραφία, με σύνδεσμο αν θέλετε.'), { timeout: 5000 })
    await page.keyboard.press('ArrowUp')
    await vi.waitFor(async () => expect(await current()).toContain('Μια φωτογραφία, με σύνδεσμο αν θέλετε.'), { timeout: 5000 })
    await page.keyboard.press('Enter')
    await library.waitFor({ state: 'detached' })
    await vi.waitFor(() => {
      const { sections, order } = saved.draft!
      const section = sections[order.at(-1)!]!
      expect(section.blockOrder!.map(id => section.blocks![id]!.type)).toEqual(['text@1', 'button@1', 'image@1'])
    }, { timeout: 15000 })

    await page.getByRole('treeitem', { name: /^Ελεύθερη ενότητα/ }).click()
    await add.click()
    await options.first().waitFor()
    expect(await library.getByRole('group').first().textContent()).toMatch(/^\s*Τελευταία που βάλατε\s*Εικόνα/)
    await page.keyboard.press('Escape')
    await library.waitFor({ state: 'detached' })
    await visitor.close()
  })

  it('fills a phone\'s screen, and takes a tap', async () => {
    const saved = editedPage(design, 'gift-cards')
    const visitor = await storefront.browser.newContext({ ...phone, locale: 'el-GR', reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:gift-cards'))
    const library = page.getByRole('dialog', { name: 'Προσθήκη ενότητας' })

    await page.getByRole('button', { name: 'Δομή σελίδας', exact: true }).tap()
    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).tap()
    await library.getByRole('option').first().waitFor()
    const { width, height } = page.viewportSize()!
    await vi.waitFor(async () => expect(await library.boundingBox()).toEqual({ x: 0, y: 0, width, height }), { timeout: 5000 })
    // Nothing is cut at the side: every line of every row wraps.
    expect(await library.getByRole('option').evaluateAll(rows => rows.flatMap(row => [row, ...row.querySelectorAll('span')]).filter(node => node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline').map(node => node.textContent))).toEqual([])
    expect(await wrongIn(page)).toEqual([])

    await library.getByRole('textbox', { name: 'Αναζήτηση' }).fill('χαρτης')
    await library.getByRole('option', { name: /^Χάρτης τοποθεσίας/ }).tap()
    await library.waitFor({ state: 'detached' })
    await vi.waitFor(() => expect(Object.values(saved.draft!.sections).map(({ type }) => type)).toContain('location_map@2'), { timeout: 15000 })
    await visitor.close()
  })
})
