import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { BuilderNode } from '../../shared/types/builder'
import { editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS, sendSavedPage } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * An icon of the builder's whole set, from the picker to the visitor: found and
 * chosen in the editor, drawn in the server's HTML and on a page a visitor
 * clicks to, without a request of its own.
 */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

const holding = (blocks: Record<string, BuilderNode>): Record<string, BuilderNode> =>
  ({ section: { type: 'free_section@1', settings: {}, blocks, blockOrder: Object.keys(blocks) } })
const PAGES: Record<string, Record<string, BuilderNode>> = {
  'with-usual-icons': {
    ...holding({ usual: { type: 'icon@1', settings: { name: 'i-lucide-shield-check', size: 64 } } }),
    text: {
      type: 'rich_text@1',
      settings: {
        content: '<details class="mce-accordion"><summary>Περισσότερα</summary><p>Κείμενο</p></details>'
          + '<iframe src="https://www.youtube.com/embed/eIiZ-JHL5aw"></iframe>',
      },
    },
  },
  'with-other-icons': holding({
    cake: { type: 'icon@1', settings: { name: 'i-lucide-cake', size: 64 } },
    unknown: { type: 'badge@1', settings: { label: 'Χωρίς εικονίδιο', icon: 'i-lucide-no-such-icon' } },
  }),
}

let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      const slug = url.pathname.split('/builder/published/')[1] ?? ''
      return Object.hasOwn(PAGES, slug) ? sendSavedPage(res, slug, PAGES[slug]!) : editorStoreUpstream(req, res, url)
    },
  })
})

afterAll(async () => {
  await storefront?.stop()
})

/** Whether the first icon found is painted: its mask is in the page. */
const painted = (icon: Locator) => icon.first().evaluate(node => getComputedStyle(node).maskImage.startsWith('url('))

/** The names a page asks the server to draw, from now on. */
function askedBy(page: Page): string[] {
  const asked: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('_nuxt_icon')) asked.push(request.url())
  })
  return asked
}

describe.concurrent.each(DESIGNS)('an icon outside the usual ones, in the design %s', (design: Design) => {
  it('is drawn in the server\'s HTML, beside a name that does not exist, and a page without one carries nothing of it', async () => {
    const { statusCode, body } = await storefront.request(design, '/with-other-icons')
    const usual = await storefront.request(design, '/with-usual-icons')

    expect(statusCode).toBe(200)
    expect(body).toMatch(/\.i-lucide\\:cake\)?\s*\{[^}]*--svg/)
    expect(body).toContain('Χωρίς εικονίδιο')
    expect(body).not.toContain('no-such-icon')
    // Its name in the payload is what `keepIconDrawings` writes.
    expect(body).toContain('"lucide:cake"')
    expect(usual.body).toMatch(/\.i-lucide\\:shield-check\)?\s*\{[^}]*--svg/)
    expect(usual.body).not.toContain('"lucide:')
  })

  it('is there on a page the visitor opens, and on one they click to, and the browser asks for none', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    const asked = askedBy(page)
    const cake = page.locator('#main-content .i-lucide\\:cake')

    await page.goto(storefront.url(design, '/with-other-icons'))
    expect(await painted(cake)).toBe(true)

    await page.goto(storefront.url(design, '/with-usual-icons'))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    await page.evaluate(() => void window.useNuxtApp!().$router.push('/with-other-icons'))
    await cake.first().waitFor({ state: 'attached' })
    await vi.waitFor(async () => expect(await painted(cake)).toBe(true), { timeout: 5000 })
    await page.getByText('Χωρίς εικονίδιο').first().waitFor()

    expect(asked).toEqual([])
    await visitor.close()
  })

  it('is found by a Greek word and chosen with the keyboard in the editor, whose preview draws it', async () => {
    const saved = editedPage(design, 'feedback')
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:feedback'))
    const preview = page.frameLocator('iframe').locator('#main-content').first()
    const dialog = page.getByRole('dialog')

    await page.getByRole('button', { name: 'Προσθήκη ενότητας: Αυτή η σελίδα' }).click()
    await dialog.getByRole('option', { name: /^Ελεύθερη ενότητα/ }).click()
    await dialog.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    await dialog.getByRole('option', { name: /^Εικονίδιο Ένα μικρό σύμβολο/ }).click()
    await dialog.waitFor({ state: 'detached' })

    const trigger = page.getByRole('button', { name: /^Αλλαγή εικονιδίου: Εικονίδιο/ })
    await trigger.click()
    const options = dialog.getByRole('option')
    await options.first().waitFor()
    expect(await dialog.getByRole('group').evaluateAll(groups => groups.map(group => group.getAttribute('aria-label')))).toEqual(['Συνηθισμένα', 'Όλα τα άλλα'])

    // The end of what is drawn brings more.
    const before = await options.count()
    await options.last().scrollIntoViewIfNeeded()
    await vi.waitFor(async () => expect(await options.count()).toBeGreaterThan(before), { timeout: 5000 })

    await page.evaluate(AXE)
    const wrong = () => page.evaluate(async () => {
      const { violations } = await (window as unknown as { axe: { run: (on: string, options: object) => Promise<{ violations: { id: string, nodes: { html: string }[] }[] }> } })
        .axe.run('[role="dialog"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })
      return violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html.slice(0, 200)}`)
    })
    expect(await wrong()).toEqual([])

    const search = dialog.getByRole('textbox', { name: /^Αναζήτηση/ })
    await search.fill('καλαθι')
    await vi.waitFor(async () => expect((await options.first().innerText()).trim()).toBe('Καλάθι αγορών'))
    await search.fill('τούρτα')
    await vi.waitFor(async () => expect((await options.first().innerText()).trim()).toBe('Cake'))
    expect(await wrong()).toEqual([])

    // No room is lost sideways on a phone.
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().right <= window.innerWidth)).toBe(true)
    await page.setViewportSize({ width: 1440, height: 900 })

    await search.press('ArrowDown')
    await page.keyboard.press('Enter')
    await dialog.waitFor({ state: 'detached' })
    await vi.waitFor(() => expect(Object.values(saved.draft!.sections[saved.draft!.order.at(-1)!]!.blocks!).at(-1)).toMatchObject({ type: 'icon@1', settings: { name: 'i-lucide-cake' } }), { timeout: 15000 })
    await vi.waitFor(async () => expect(await painted(preview.locator('.i-lucide\\:cake'))).toBe(true), { timeout: 15000 })
    expect(await page.getByRole('button', { name: 'Αλλαγή εικονιδίου: Εικονίδιο, Cake' }).evaluate(node => node === document.activeElement)).toBe(true)

    // Reopened, it is on the icon chosen, in view.
    await page.getByRole('button', { name: 'Αλλαγή εικονιδίου: Εικονίδιο, Cake' }).click()
    const chosen = dialog.getByRole('option', { selected: true })
    await vi.waitFor(async () => expect(await chosen.evaluate((node) => {
      const { top, bottom } = node.getBoundingClientRect()
      const list = node.closest('[role="listbox"]')!.getBoundingClientRect()
      return [node.textContent!.trim(), top >= list.top && bottom <= list.bottom]
    })).toEqual(['Cake', true]), { timeout: 5000 })

    await visitor.close()
  })
})

describe.each(DESIGNS)('icon colours in %s', (design: Design) => {
  it('keeps the builder icon, a link and the cart close button in the text colour in high contrast', async () => {
    const page = await storefront.browser.newPage({ locale: 'el-GR', reducedMotion: 'reduce' })
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, '/with-usual-icons'))
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

    if (design === 'ekfyseosfyteias') {
      await page.getByRole('button', { name: 'Εργαλεία προσβασιμότητας' }).click()
      await page.getByRole('button', { name: 'Υψηλή αντίθεση' }).click()
      await page.locator('html.a11y-contrast').waitFor()
      await page.keyboard.press('Escape')
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
    }

    const close = page.getByRole('dialog').getByRole('button', { name: 'Κλείσιμο', exact: true })
    for (const forcedColors of ['none', 'active'] as const) {
      if (forcedColors === 'none' && design !== 'ekfyseosfyteias') continue
      await page.emulateMedia({ forcedColors })
      expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(forcedColors === 'active')
      await checkIcon(page.locator('#main-content .i-lucide\\:shield-check'))
      await checkIcon(page.locator('a .i-mdi\\:facebook:visible').first())
      await checkIcon(page.locator('details.mce-accordion > summary'), '::after')
      if (forcedColors === 'active') await checkIcon(page.locator('.embed-facade__play'), '::after')

      await page.evaluate(() => {
        window.useNuxtApp!().payload.state['$scart-drawer:open'] = true
      })
      await checkIcon(close.locator('.i-lucide\\:x'))
      await close.click()
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
    }
    await page.close()
  })
})

/** A mask alone leaves the icon invisible when its fill is the colour of the page. */
async function checkIcon(icon: Locator, pseudo?: '::after') {
  await icon.waitFor()
  const { shape, fill, text } = await icon.evaluate((node, pseudo) => {
    const style = getComputedStyle(node, pseudo)
    return {
      shape: style.maskImage.startsWith('url(') || style.clipPath.startsWith('polygon('),
      fill: style.backgroundColor,
      text: getComputedStyle(pseudo ? node : node.parentElement!).color,
    }
  }, pseudo)
  expect(shape, icon.toString()).toBe(true)
  expect.soft(fill, icon.toString()).toBe(text)
}
