import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { AxeResults } from 'axe-core'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { editorStoreUpstream } from './editorStore'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A new page picked from the editor's designs by keyboard, and looked at as
 * the store draws it: the preview is the store's own page in a frame, which
 * only a browser draws.
 */
let storefront: Storefront
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

beforeAll(async () => {
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

describe.concurrent.each(DESIGNS)('a new page in the design %s', (design) => {
  // On a phone the bar has it behind one button.
  it.each([
    ['a desk', { width: 1440, height: 900 }, (page: Page) => page.getByRole('button', { name: 'Νέα σελίδα' }).click()],
    ['a phone', { width: 390, height: 844 }, async (page: Page) => {
      await page.getByRole('button', { name: 'Περισσότερα', exact: true }).click()
      await page.getByRole('menuitem', { name: 'Νέα σελίδα' }).click()
    }],
  ] as const)('starts from a design, picked by keyboard and drawn by the store, on %s', async (_screen, viewport, openNewPage) => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15_000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:contact'))

    await openNewPage(page)
    const dialog = page.getByRole('dialog', { name: 'Νέα σελίδα' })
    const starts = dialog.getByRole('radiogroup', { name: 'Ξεκινήστε από' })
    await starts.getByRole('radio', { name: /^Κενή σελίδα/ }).focus()
    // The last design is before the first: the arrows go round.
    // Held until it is picked: the group picks what an arrow reaches only while the key is down.
    await page.keyboard.down('ArrowUp')
    const visit = starts.getByRole('radio', { name: /^Επίσκεψη στο κατάστημα/ })
    await vi.waitFor(async () => expect(await visit.isChecked()).toBe(true), { timeout: 5000 })
    await page.keyboard.up('ArrowUp')
    expect(await visit.evaluate(element => element === document.activeElement)).toBe(true)

    await page.evaluate(AXE)
    const { violations } = await page.evaluate(() => (window as unknown as { axe: { run: (scope: string) => Promise<AxeResults> } }).axe.run('[role=dialog]'))
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html}`)).toEqual([])

    await dialog.getByRole('button', { name: 'Δείτε το στο κατάστημά σας' }).click()
    const drawn = page.getByRole('dialog', { name: 'Επίσκεψη στο κατάστημα' }).frameLocator('iframe').locator('#main-content')
    await drawn.getByRole('heading', { level: 1, name: 'Επισκέψου μας' }).waitFor()
    await drawn.getByRole('heading', { name: 'Πριν έρθεις' }).waitFor()

    expect(await page.getByRole('region', { name: 'Προεπισκόπηση' }).last().textContent()).not.toContain('Αρχική σελίδα')

    // Back to the dialog as it was left.
    await page.getByRole('button', { name: 'Πίσω στη νέα σελίδα' }).click()
    await starts.waitFor()
    expect(await visit.isChecked()).toBe(true)
    await visitor.close()
  })

  it('says a preview that failed was not drawn, shows no other page in its place, and draws it on another try', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15_000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:contact'))
    await page.getByRole('button', { name: 'Νέα σελίδα' }).click()
    await page.getByRole('radio', { name: /^Μια υπηρεσία/ }).click()
    await page.route('**/api/builder/preview', route => route.fulfill({ status: 500, json: { statusCode: 500 } }))
    await page.getByRole('button', { name: 'Δείτε το στο κατάστημά σας' }).click()

    const preview = page.getByRole('dialog', { name: 'Μια υπηρεσία' })
    await preview.getByRole('alert').getByText('Η προεπισκόπηση δεν σχεδιάστηκε').waitFor()
    expect(await preview.locator('iframe').isVisible()).toBe(false)
    expect(await preview.textContent()).not.toContain('Δείχνει την τελευταία εκδοχή')

    await page.unroute('**/api/builder/preview')
    await preview.getByRole('button', { name: 'Δοκιμή ξανά' }).click()
    await preview.frameLocator('iframe').getByRole('heading', { level: 1, name: 'Το όνομα της υπηρεσίας' }).waitFor()
    expect(await preview.locator('iframe').isVisible()).toBe(true)
    await visitor.close()
  })
})
