import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/** A section composed of single elements, as store staff make one: added, given an element, and the element dressed, with the preview showing each step. */
let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

describe.concurrent.each(DESIGNS)('a free section in the editor, in the design %s', (design) => {
  it('arrives with a text and a button, takes an element, and dresses it in a step of the design\'s own', async () => {
    const saved = editedPage(design, 'feedback')
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:feedback'))
    const preview = page.frameLocator('iframe').locator('#main-content').first()

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    const library = page.getByRole('dialog')
    await library.getByRole('button', { name: /^Ελεύθερη ενότητα/ }).click()
    await library.waitFor({ state: 'detached' })
    await preview.getByRole('link', { name: 'Δείτε τα προϊόντα' }).waitFor()

    await page.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    await library.getByRole('button', { name: /^Κάρτα/ }).click()
    await library.waitFor({ state: 'detached' })
    const title = preview.getByText('Τίτλος κάρτας', { exact: true })
    await title.waitFor()

    // What few change is closed under the rest.
    await page.getByText('Περισσότερες ρυθμίσεις', { exact: true }).click()
    await page.getByLabel('Κενό μέσα').click()
    await page.getByRole('option', { name: 'Κανένα', exact: true }).click()

    const holds = () => {
      const { sections, order } = saved.draft!
      const section = sections[order.at(-1)!]!
      return section.blockOrder!.map(id => section.blocks![id]!).map(({ type, settings }) => [type, settings.style])
    }
    await vi.waitFor(() => expect(holds()).toEqual([['text@1', undefined], ['button@1', undefined], ['card@1', { root: { padding: 'none' } }]]), { timeout: 15000 })
    await vi.waitFor(async () => expect(await title.evaluate(node => getComputedStyle(node.closest('[data-slot="root"]')!).padding)).toBe('0px'), { timeout: 15000 })

    await visitor.close()
  })
})
