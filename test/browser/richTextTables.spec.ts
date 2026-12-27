import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Page } from 'playwright-core'
import { editedPage, editorStoreUpstream } from './editorStore'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'
import type { Design } from './store'

/**
 * Tables in a Text section of the page editor, each design's editor once:
 * keyboard navigation (Tab moves between cells and leaves the field from the
 * last cell; Escape jumps out to the toolbar), the table in the preview and
 * under the top bar's undo, and on a phone in the dark the caret below a last
 * table and horizontal scrolling in the table's own box. The editor's table
 * styles stay in the editor's own stylesheet.
 */
let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

/** The contact page of a design in the editor; its saved page has one Text section. */
async function openEditor(design: Design, width: number, height: number, colorScheme: 'light' | 'dark' = 'light') {
  editedPage(design, 'contact')
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width, height }, colorScheme, reducedMotion: 'reduce' })
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:contact'))
  return { visitor, page }
}

/** Puts a table after the text the section holds. */
async function insertTable(page: Page) {
  const textbox = page.getByRole('textbox', { name: 'Περιεχόμενο' })
  await textbox.click()
  await page.keyboard.press('Control+End')
  await page.getByRole('button', { name: 'Πίνακας' }).click()
  await page.getByRole('menuitem', { name: 'Εισαγωγή πίνακα' }).click()
  await vi.waitFor(async () => expect(await textbox.locator('tr').count()).toBe(3), { timeout: 10000 })
  return textbox
}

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

  it('is drawn in the preview, and the top bar undoes and redoes it', async () => {
    const { visitor, page } = await openEditor('ekfyseosfyteias', 1440, 900)
    await page.getByRole('treeitem', { name: 'Κείμενο' }).click()
    const textbox = await insertTable(page)

    const preview = page.frameLocator('iframe').locator('#main-content .article')
    const rows = async () => [await preview.locator('.rich-table tr').count(), await textbox.locator('tr').count()]
    await vi.waitFor(async () => expect(await rows()).toEqual([3, 3]), { timeout: 15000 })

    await page.getByRole('button', { name: 'Αναίρεση', exact: true }).click()
    await vi.waitFor(async () => expect(await rows()).toEqual([0, 0]), { timeout: 15000 })

    await page.getByRole('button', { name: 'Επανάληψη', exact: true }).click()
    await vi.waitFor(async () => expect(await rows()).toEqual([3, 3]), { timeout: 15000 })

    await visitor.close()
  })

  it('shows the caret below a last table in the dark, and scrolls in its own box, on a phone', async () => {
    const { visitor, page } = await openEditor('webside', 390, 844, 'dark')
    await page.getByRole('button', { name: 'Δομή σελίδας', exact: true }).click()
    await page.getByRole('treeitem', { name: 'Κείμενο' }).click()
    await page.getByRole('button', { name: 'Ρυθμίσεις', exact: true }).click()
    const textbox = await insertTable(page)

    // Down from the last cell: nothing is below the table, so TipTap draws a caret of its own.
    for (let step = 0; step < 8; step++) await page.keyboard.press('Tab')
    await page.keyboard.press('ArrowDown')
    const caret = textbox.locator('.ProseMirror-gapcursor')
    // An element with no box of its own: the line is its ::after.
    await caret.waitFor({ state: 'attached' })
    const colours = await caret.evaluate((el) => {
      const probe = el.closest('[data-slot="content"]')!.appendChild(document.createElement('span'))
      probe.style.color = 'var(--ui-border-inverted)'
      const token = getComputedStyle(probe).color
      probe.remove()
      return { dark: document.documentElement.classList.contains('dark'), shown: getComputedStyle(el).display, drawn: getComputedStyle(el, '::after').borderTopColor, token }
    })
    expect(colours).toEqual({ dark: true, shown: 'block', drawn: colours.token, token: colours.token })
    await page.keyboard.type('κάτω')
    expect(await textbox.locator('.tableWrapper + p').textContent()).toBe('κάτω')

    for (let column = 0; column < 3; column++) {
      await textbox.locator('th').first().click()
      await page.getByRole('button', { name: 'Πίνακας' }).click()
      await page.getByRole('menuitem', { name: 'Προσθήκη στήλης δεξιά' }).click()
    }
    await textbox.locator('th').first().click()
    for (let cell = 0; cell < 6; cell++) {
      await page.keyboard.type(`Στήλη-δοκιμής-${cell + 1}`)
      if (cell < 5) await page.keyboard.press('Tab')
    }

    expect(await textbox.evaluate((el) => {
      const wrapper = el.querySelector<HTMLElement>('.tableWrapper')!
      const root = el.closest<HTMLElement>('[data-slot="root"]')!
      return {
        cellBorder: getComputedStyle(wrapper.querySelector('td')!).borderTopWidth,
        wrapperOverflows: wrapper.scrollWidth > wrapper.clientWidth,
        rootFits: root.scrollWidth <= root.clientWidth + 1 && root.getBoundingClientRect().right <= window.innerWidth,
        pageFits: document.documentElement.scrollWidth <= window.innerWidth,
      }
    })).toEqual({ cellBorder: '1px', wrapperOverflows: true, rootFits: true, pageFits: true })

    await visitor.close()
  })

  it('puts none of the editor\'s table styles on a page of the shop', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url('default', '/'))
    await page.locator('#main-content').waitFor()

    const css = await page.evaluate(() => [...document.styleSheets].flatMap(sheet => [...sheet.cssRules].map(rule => rule.cssText)).join('\n'))
    // The page's own table box is there, so the rules were read.
    expect(css).toContain('.rich-table')
    expect(['tableWrapper', 'selectedCell', 'gapcursor'].filter(name => css.includes(name))).toEqual([])

    await visitor.close()
  })
})
