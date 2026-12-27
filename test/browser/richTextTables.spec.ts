import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Tables in a Text section of the page editor: keyboard navigation (Tab moves
 * between cells and leaves the field from the last cell; Escape jumps out to
 * the toolbar) and horizontal scrolling inside the table's own box on a phone,
 * both in the editor and on the rendered page of every design.
 */
let storefront: Storefront

const WIDE_TABLE = '<table><tbody>'
  + '<tr><th scope="col"><p>Κατηγορία προϊόντος</p></th><th scope="col"><p>Πλάτος συσκευασίας</p></th><th scope="col"><p>Ύψος συσκευασίας</p></th><th scope="col"><p>Βάρος αποστολής</p></th><th scope="col"><p>Χρόνος παράδοσης</p></th><th scope="col"><p>Κόστος αποστολής</p></th></tr>'
  + '<tr><td><p>Φορτιστές ταξιδίου</p></td><td><p>120 mm</p></td><td><p>85 mm</p></td><td><p>340 g</p></td><td><p>1–2 εργάσιμες</p></td><td><p>3,50 €</p></td></tr>'
  + '</tbody></table>'

beforeAll(async () => {
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

describe('tables in a Text section', () => {
  it('navigates cells by keyboard, leaves the field from the last cell and on Escape, and scrolls wide tables in the editor', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)

    await page.goto(storefront.url('default', '/_builder?ticket=once&doc=template:contact'))
    await page.getByRole('treeitem', { name: 'Κείμενο' }).waitFor()
    await page.getByRole('treeitem', { name: 'Κείμενο' }).click()

    const textbox = page.getByRole('textbox', { name: 'Περιεχόμενο' })
    await textbox.waitFor()

    // Insert a table from the toolbar using the keyboard alone.
    const tableButton = page.getByRole('button', { name: 'Πίνακας' })
    await tableButton.focus()
    await page.keyboard.press('Enter')
    const insertItem = page.getByRole('menuitem', { name: 'Εισαγωγή πίνακα' })
    await insertItem.waitFor()
    await insertItem.press('Enter')

    await vi.waitFor(async () => expect(await textbox.locator('tr').count()).toBe(3), { timeout: 10000 })

    // Type in the first cell, Tab through all 9 cells of the 3x3 table, then
    // press Tab once more from the last cell: focus leaves the field instead
    // of adding a fourth row.
    await page.keyboard.type('Μέγεθος')
    for (let step = 0; step < 8; step++) {
      await page.keyboard.press('Tab')
    }
    await page.keyboard.type('42')
    expect(await textbox.locator('th').first().textContent()).toBe('Μέγεθος')
    expect(await textbox.locator('td').last().textContent()).toBe('42')

    await page.keyboard.press('Tab')
    const focusedAfterLastCell = await textbox.evaluate(el => el.contains(document.activeElement))
    expect(focusedAfterLastCell).toBe(false)
    expect(await textbox.locator('tr').count()).toBe(3)

    // Focus back inside the table and press Escape: focus jumps out to the toolbar.
    await textbox.locator('th').first().click()
    expect(await textbox.evaluate(el => el.contains(document.activeElement))).toBe(true)
    await page.keyboard.press('Escape')
    const focusedAfterEscape = await textbox.evaluate(el => el.contains(document.activeElement))
    expect(focusedAfterEscape).toBe(false)

    // A wide table scrolls inside `.tableWrapper` without widening the editor.
    for (let col = 0; col < 3; col++) {
      await tableButton.click()
      await page.getByRole('menuitem', { name: 'Προσθήκη στήλης δεξιά' }).click()
    }
    await textbox.locator('th').first().click()
    for (let cell = 0; cell < 6; cell++) {
      await page.keyboard.type(`Στήλη-δοκιμής-${cell + 1}`)
      if (cell < 5) await page.keyboard.press('Tab')
    }

    const editorScroll = await textbox.evaluate((el) => {
      const wrapper = el.querySelector<HTMLElement>('.tableWrapper')!
      const root = el.closest<HTMLElement>('[data-slot="root"]')!
      return {
        wrapperOverflows: wrapper.scrollWidth > wrapper.clientWidth,
        rootFits: root.scrollWidth <= root.clientWidth + 1,
      }
    })
    expect(editorScroll).toEqual({ wrapperOverflows: true, rootFits: true })

    await visitor.close()
  })

  it.concurrent.each(DESIGNS)('draws a wide table inside a scrolling .rich-table box on a phone in %s without widening the page', async (design) => {
    const saved = editedPage(design, 'feedback')
    const doc = {
      sections: { text: { type: 'rich_text@1', settings: { title: 'Μεγέθη', content: WIDE_TABLE } } },
      order: ['text'],
    }
    saved.revision = 1
    saved.draft = doc
    saved.published = doc

    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)

    await page.goto(storefront.url(design, '/feedback'))
    const box = page.locator('#main-content .article .rich-table').first()
    await box.waitFor()

    const layout = await box.evaluate(el => ({
      role: el.getAttribute('role'),
      tabindex: el.getAttribute('tabindex'),
      scrolls: el.scrollWidth > el.clientWidth,
      pageFits: document.documentElement.scrollWidth <= window.innerWidth,
      headers: [...el.querySelectorAll('th')].length,
      cells: [...el.querySelectorAll('td')].length,
    }))

    expect(layout).toEqual({
      role: 'group',
      tabindex: '0',
      scrolls: true,
      pageFits: true,
      headers: 6,
      cells: 6,
    })

    await visitor.close()
  })
})
