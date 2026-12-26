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
    await library.getByRole('option', { name: /^Ελεύθερη ενότητα/ }).click()
    await library.waitFor({ state: 'detached' })
    await preview.getByRole('link', { name: 'Δείτε τα προϊόντα' }).waitFor()

    await page.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    await library.getByRole('option', { name: /^Κάρτα/ }).click()
    await library.waitFor({ state: 'detached' })
    // It arrives empty, a note for each part, and takes its words from the form.
    await preview.locator('[data-slot="body"]').getByText('Κενό στοιχείο').waitFor()
    await page.getByRole('textbox', { name: 'Τίτλος', exact: true }).fill('Τίτλος κάρτας')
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

  it('opens on the preview the tab that is being filled, and takes an element in it', async () => {
    const saved = editedPage(design, 'offers')
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:offers'))
    const preview = page.frameLocator('iframe').locator('#main-content').first()
    const library = page.getByRole('dialog')
    const holds = page.getByRole('region', { name: 'Τι περιέχει' })
    const openTab = () => preview.getByRole('tab').evaluateAll(tabs => tabs.map(tab => tab.getAttribute('aria-selected')))

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await library.getByRole('option', { name: /^Ελεύθερη ενότητα/ }).click()
    await library.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    await library.getByRole('option', { name: /^Καρτέλες/ }).click()
    await library.waitFor({ state: 'detached' })
    await preview.getByRole('tab').first().waitFor()
    expect(await openTab()).toEqual(['true', 'false'])

    await holds.getByRole('button', { name: 'Καρτέλα', exact: true }).nth(1).click()
    await vi.waitFor(async () => expect(await openTab()).toEqual(['false', 'true']), { timeout: 15000 })
    // Pressing the name of a tab on the preview picks it. While one is picked, the bar of its actions leaves the other free; an element inside would bring the bar over the names.
    await preview.getByRole('tab').first().click()
    await vi.waitFor(async () => expect(await openTab()).toEqual(['true', 'false']), { timeout: 15000 })
    await preview.getByRole('tab').nth(1).click()
    await vi.waitFor(async () => expect(await openTab()).toEqual(['false', 'true']), { timeout: 15000 })

    await holds.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    await library.getByRole('option', { name: /^Badge/ }).click()
    await library.waitFor({ state: 'detached' })
    await preview.getByRole('tabpanel').getByText('Νέο', { exact: true }).waitFor()
    expect(await openTab()).toEqual(['false', 'true'])

    await vi.waitFor(() => {
      const { sections, order } = saved.draft!
      const tabs = Object.values(sections[order.at(-1)!]!.blocks!).find(({ type }) => type === 'tabs@1')!
      expect(tabs.blockOrder!.map(id => Object.values(tabs.blocks![id]!.blocks ?? {}).map(({ type }) => type))).toEqual([[], ['badge@1']])
    }, { timeout: 15000 })
    await visitor.close()
  })

  it('takes a ready form, which the preview shows and never sends', async () => {
    const saved = editedPage(design, 'loyalty-program')
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const sent: string[] = []
    page.on('request', request => request.url().includes('/api/forms') && sent.push(request.url()))
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:loyalty-program'))
    const preview = page.frameLocator('iframe').locator('#main-content').first()
    const library = page.getByRole('dialog')

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await library.getByRole('option', { name: /^Ελεύθερη ενότητα/ }).click()
    await library.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    await library.getByRole('option', { name: /^Φόρμα: ζήτηση προσφοράς/ }).click()
    await library.waitFor({ state: 'detached' })
    await preview.getByLabel('Τι χρειάζεστε;').waitFor()

    const form = () => {
      const { sections, order } = saved.draft!
      return Object.values(sections[order.at(-1)!]!.blocks!).find(({ type }) => type === 'form@1')!
    }
    await vi.waitFor(() => expect(form().blockOrder!.map(id => form().blocks![id]!.type)).toEqual(['textarea@1', 'input_number@1', 'input_date@1', 'input@1', 'input@1', 'input@1', 'button@1']), { timeout: 15000 })
    // Filled in, so that only its being a preview stops it.
    await preview.getByLabel('Τι χρειάζεστε;').fill('Μια στέγη')
    await preview.getByLabel('Ονοματεπώνυμο').fill('Μαρία Π.')
    await preview.getByLabel('Email').fill('maria@example.com')
    await preview.getByRole('button', { name: 'Ζητήστε προσφορά' }).click()
    // A press on the preview picks what it is on, and its frame (`sandbox`) lets no form be submitted: without both, the form itself refuses.
    await preview.locator('form').evaluate(form => form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true })))
    await preview.getByText('Αυτή είναι προεπισκόπηση.').waitFor()
    expect(sent).toEqual([])
    await visitor.close()
  })

  it('brings into view on the preview the slide that is picked', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:contact'))
    const preview = page.frameLocator('iframe').locator('#main-content').first()
    const library = page.getByRole('dialog')
    const inSight = () => preview.locator('[data-slot="viewport"]').evaluate((viewport) => {
      const room = viewport.getBoundingClientRect()
      return [...viewport.querySelectorAll('[data-slot="item"]')].map(item => Math.abs(item.getBoundingClientRect().left - room.left) < 20)
    })

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await library.getByRole('option', { name: /^Ελεύθερη ενότητα/ }).click()
    await library.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    await library.getByRole('option', { name: /^Καρουζέλ/ }).click()
    await library.waitFor({ state: 'detached' })
    await preview.locator('[data-slot="viewport"]').waitFor()
    await vi.waitFor(async () => expect(await inSight()).toEqual([true, false, false]), { timeout: 15000 })

    await page.getByRole('region', { name: 'Τι περιέχει' }).getByRole('button', { name: 'Κάρτα', exact: true }).nth(2).click()
    await vi.waitFor(async () => expect(await inSight()).toEqual([false, false, true]), { timeout: 15000 })
    // The outline of what is picked follows it.
    await vi.waitFor(async () => expect(await page.locator('[data-builder-outline="selected"]').count()).toBe(1), { timeout: 15000 })
    await visitor.close()
  })

  it('a table takes eight columns and says why it takes no ninth, and starts with nothing written in it', async () => {
    const saved = editedPage(design, 'withdrawal')
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:withdrawal'))
    const library = page.getByRole('dialog')
    const holds = page.getByRole('region', { name: 'Τι περιέχει' })
    /** From a column back to its table: the section in the outline, then the table in what it holds. */
    const back = async () => {
      await page.getByRole('treeitem', { name: /^Ελεύθερη ενότητα/ }).click()
      await holds.getByRole('button', { name: 'Πίνακας', exact: true }).click()
    }

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await library.getByRole('option', { name: /^Ελεύθερη ενότητα/ }).click()
    await library.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    await library.getByRole('option', { name: /^Πίνακας/ }).click()
    await library.waitFor({ state: 'detached' })
    for (let column = 3; column <= 8; column++) {
      await holds.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
      await library.getByRole('option', { name: /^Στήλη/ }).click()
      await library.waitFor({ state: 'detached' })
      await back()
    }
    await holds.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    const ninth = library.getByRole('option', { name: /^Στήλη/ })
    await ninth.waitFor()
    expect([await ninth.getAttribute('aria-disabled'), await ninth.textContent()]).toEqual(['true', expect.stringContaining('Ένας πίνακας έχει έως 8 στήλες, γιατί κάθε γραμμή έχει 8 κείμενα.')])

    await vi.waitFor(() => {
      const { sections, order } = saved.draft!
      const table = Object.values(sections[order.at(-1)!]!.blocks!).find(({ type }) => type === 'table@1')!
      expect(Object.values(table.blocks!).map(({ type, settings }) => [type, settings]).filter(([type]) => type === 'table_column@1')).toEqual(Array.from({ length: 8 }, () => ['table_column@1', {}]))
    }, { timeout: 15000 })
    await visitor.close()
  })

  it('opens on the preview the window that is being filled, and a button for it follows it through a copy, its removal and an undo', async () => {
    const saved = editedPage(design, 'gift-cards')
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:gift-cards'))
    const frame = page.frameLocator('iframe')
    const preview = frame.locator('#main-content').first()
    const library = page.getByRole('dialog')
    const window = frame.getByRole('dialog', { name: /^(Χωρίς όνομα|Οδηγός μεγεθών)$/ })
    const outlined = (name: RegExp) => page.getByRole('treeitem', { name })
    const add = async (name: RegExp) => {
      await page.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
      await library.getByRole('option', { name }).click()
      await library.waitFor({ state: 'detached' })
    }
    const until = (check: () => void | Promise<void>) => vi.waitFor(check, { timeout: 15000 })

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await library.getByRole('option', { name: /^Ελεύθερη ενότητα/ }).click()
    await library.waitFor({ state: 'detached' })
    // Added, it is picked, so it is open to be filled, and what is typed is typed: the preview takes no focus.
    await add(/^Παράθυρο/)
    await window.waitFor()
    // Nothing is made up: it says what is missing, and that nobody sees it yet.
    await preview.getByRole('button', { name: 'Δείτε περισσότερα: δεν φαίνεται ακόμη στη σελίδα, συμπληρώστε το' }).waitFor()
    const title = page.getByRole('textbox', { name: /^Τίτλος/ }).first()
    await title.click()
    await title.pressSequentially('Οδηγός μεγεθών')
    await frame.getByRole('dialog', { name: 'Οδηγός μεγεθών', exact: true }).waitFor()
    expect(await title.inputValue()).toBe('Οδηγός μεγεθών')
    await add(/^Badge/)
    await window.getByText('Νέο', { exact: true }).waitFor()

    // Its closing button leaves it, for its own button; a press on that opens it again, and one on the page behind leaves it too.
    // Pressed once the toolbar of what was added stands on the preview, as a person finds it: it keeps off that button.
    await page.getByRole('toolbar', { name: 'Ενέργειες για: Νέο' }).nth(1).waitFor()
    await window.locator('[data-slot="close"]').click()
    await window.waitFor({ state: 'detached' })
    await preview.getByRole('button', { name: 'Δείτε περισσότερα', exact: true }).click()
    await window.waitFor()
    await preview.getByRole('link', { name: 'Δείτε τα προϊόντα' }).click()
    await window.waitFor({ state: 'detached' })

    // The section's button opens it, picked by its title.
    await page.getByLabel('Τι κάνει', { exact: true }).click()
    await page.getByRole('option', { name: 'Ανοίγει ένα παράθυρο της σελίδας' }).click()
    await page.getByLabel('Ποιο παράθυρο').click()
    await page.getByRole('option', { name: 'Οδηγός μεγεθών' }).click()
    const section = (at: number) => {
      const { sections, order } = saved.draft!
      const { blocks = {}, blockOrder = [] } = sections[order.filter(id => sections[id]!.type.startsWith('free_section@'))[at]!] ?? {}
      const idOf = (type: string) => blockOrder.find(id => blocks[id]!.type.startsWith(`${type}@`))
      return { window: idOf('modal'), opens: (blocks[idOf('button')!]?.settings.action as { window?: string } | undefined)?.window }
    }
    await until(() => expect(section(0).opens).toBe(section(0).window))
    expect(section(0).window).toBeTruthy()

    await outlined(/^Ελεύθερη ενότητα/).first().focus()
    await page.keyboard.press('Enter')
    await page.getByRole('toolbar', { name: 'Ενέργειες για: Ελεύθερη ενότητα' }).first().getByRole('button', { name: 'Αντιγραφή', exact: true }).click()
    await until(() => expect(section(1).window).toBeTruthy())
    expect(section(1).window).not.toBe(section(0).window)
    expect([section(0).opens, section(1).opens]).toEqual([section(0).window, section(1).window])

    // Without its window the button says so on the preview, until the window is back.
    await preview.getByRole('button', { name: 'Δείτε περισσότερα' }).last().click()
    await window.waitFor()
    await page.getByRole('toolbar', { name: /^Ενέργειες για: Οδηγός μεγεθών/ }).first().getByRole('button', { name: 'Αφαίρεση', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Αφαίρεση', exact: true }).click()
    await preview.getByText(/δεν ανοίγει τίποτα/).waitFor()
    await until(() => expect(section(1).window).toBeUndefined())
    await page.getByRole('button', { name: 'Αναίρεση' }).first().click()
    await preview.getByText(/δεν ανοίγει τίποτα/).waitFor({ state: 'detached' })
    await until(() => expect(section(1).opens).toBe(section(1).window))
    await visitor.close()
  })
})
