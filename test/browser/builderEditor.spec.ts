import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { OLD_TEXT, editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS, faults } from './store'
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

/** What the page shows of the store's section and the form, top to bottom. */
const drawn = (page: Pick<Page, 'locator'>) => page.locator('#main-content').evaluate((main, text) =>
  [...main.querySelectorAll('form, p')].flatMap(node => node.tagName === 'FORM' ? ['form'] : node.textContent === text ? ['text'] : []), OLD_TEXT)

async function openEditor(design: Design, name = 'contact', drawnFirst = ['text', 'form']) {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  await page.goto(storefront.url(design, `/_builder?ticket=once&doc=template:${name}`))
  const preview = page.frameLocator('iframe')
  const inPreview = (expected: string[]) => vi.waitFor(async () => expect(await drawn(preview)).toEqual(expected), { timeout: 20000, interval: 200 })
  await inPreview(drawnFirst)
  return { visitor, page, inPreview }
}

describe.concurrent.each(DESIGNS)('the contact page in the editor, in the design %s', (design) => {
  it('opens an old page with its form, which moves, is published, and comes back from a new start by undo', async () => {
    const saved = editedPage(design, 'contact')
    const { visitor, page, inPreview } = await openEditor(design)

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
    await page.getByRole('button', { name: /^Ρυθμίσεις σελίδας/ }).click()
    await page.getByRole('button', { name: 'Ξεκινήστε από την αρχική μορφή' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Ξεκινήστε ξανά' }).click()
    await inPreview(['form'])
    await page.getByRole('dialog').waitFor({ state: 'detached' })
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
    await page.getByRole('dialog').getByRole('button', { name: /^Κείμενο/ }).click()
    await vi.waitFor(() => expect([saved.revision, saved.saves.map(order => order.length)]).toEqual([1, [2]]), { timeout: 15000 })
    expect(saved.saves[0]![0]).toBe('withdrawal_form')

    await visitor.close()
    // Each page is saved by the test that opens it: the one only looked at was never created.
    expect(editedPage(design, 'feedback').revision).toBe(0)
  })
})
