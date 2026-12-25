import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { gzipSync } from 'node:zlib'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS } from './store'
import type { Storefront } from './storefront'
import { startStorefront } from './storefront'
import { ELEMENTS, ONE_PATH, UI_DOCUMENT, UI_PATH, uiStoreUpstream } from './uiElements'

/**
 * The spike of storefront #886: generated Nuxt UI elements on the production
 * build, drawn by one renderer, used by keyboard, and edited in the editor's
 * one form. Its measurements go to the file `UI_SPIKE_REPORT` names.
 */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const report: Record<string, unknown> = {}
let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: (req, res, url) => url.pathname.includes('/builder/published/ui-') ? uiStoreUpstream(req, res, url) : editorStoreUpstream(req, res, url) })
})
afterAll(async () => {
  await storefront?.stop()
  if (process.env.UI_SPIKE_REPORT) writeFileSync(process.env.UI_SPIKE_REPORT, JSON.stringify(report, null, 1))
})

async function open(path: string, design: (typeof DESIGNS)[number] = 'default') {
  const context = await storefront.browser.newContext({ locale: 'el-GR', reducedMotion: 'reduce' })
  const page = await context.newPage()
  const complaints: string[] = []
  const files: { url: string, size: number }[] = []
  page.on('console', message => /hydrat|mismatch|\[Vue warn\]/i.test(message.text()) && complaints.push(message.text()))
  page.on('pageerror', error => complaints.push(error.message))
  page.on('response', async (response) => {
    if (/\/_nuxt\/.*\.(?:js|css)$/.test(new URL(response.url()).pathname)) files.push({ url: response.url(), size: gzipSync(await response.body()).length })
  })
  await page.goto(storefront.url(design, path), { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  return { context, page, complaints, files }
}

const axe = async (page: Page) => {
  await page.evaluate(AXE)
  return page.evaluate(async () => (await (window as unknown as { axe: { run: (on: string) => Promise<{ violations: { id: string, nodes: { target: string[] }[] }[] }> } }).axe.run('#main-content')).violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.target.join(' ')}`))
}

describe('generated elements on a page', () => {
  it('are in the HTML the server sends, the closed parts too', async () => {
    const { body } = await storefront.request('default', UI_PATH)
    for (const text of ['Περιγραφή', 'Απλό κείμενο μέσα στην καρτέλα', 'Κάρτα μέσα σε καρτέλα', 'Μέσα σε 14 ημέρες', 'Οδηγός μεγεθών', 'Δημοφιλές', 'Δωρεάν αποστολή', 'Στήθος', 'Το email σας']) expect(body, text).toContain(text)
  })

  it.each(DESIGNS)('work by keyboard, without a hydration complaint, in the design %s', async (design) => {
    const { context, page, complaints } = await open(UI_PATH, design)
    const main = page.locator('#main-content')
    await main.getByRole('tab', { name: 'Περιγραφή' }).focus()
    await page.keyboard.press('ArrowRight')
    await main.getByRole('tabpanel').getByText('Κάρτα μέσα σε καρτέλα').waitFor()
    await main.getByRole('button', { name: 'Πώς το επιστρέφω;' }).press('Enter')
    await main.getByText('Μέσα σε 14 ημέρες').waitFor()
    const trigger = main.getByRole('button', { name: 'Οδηγός μεγεθών' })
    await trigger.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Οδηγός μεγεθών' })
    await dialog.getByText('Μέσα στο παράθυρο').waitFor()
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'detached' })
    expect(await trigger.evaluate(node => node === document.activeElement)).toBe(true)
    expect((await main.getByRole('table', { name: 'Μεγέθη' }).getByRole('row').allInnerTexts()).filter(Boolean)).toEqual(['Μέγεθος\tΣτήθος', 'S\t90', 'M\t96'])
    await main.getByLabel('Το email σας').fill('a@example.com')
    report[`axe ${design}`] = await axe(page)
    expect(complaints).toEqual([])
    await context.close()
  })

  it('cost a page only what it uses', async () => {
    const weigh = async (path: string) => {
      const { context, files } = await open(path)
      await context.close()
      const sum = (kind: string) => files.filter(({ url }) => url.endsWith(kind)).reduce((total, { size }) => total + size, 0)
      return { js: sum('.js'), css: sum('.css'), files: files.length }
    }
    const text = await weigh('/section-rich-text')
    const plain = await weigh('/ui-plain')
    report['text page'] = text
    report['one badge'] = plain
    for (const type of Object.keys(ELEMENTS)) {
      const own = await weigh(ONE_PATH(type))
      report[type] = { js: own.js, overTextPage: own.js - text.js, css: own.css, files: own.files }
    }
    report['all seven'] = await weigh(UI_PATH)
    // A page without a generated element loads none of them.
    expect(text.files).toBeLessThan(plain.files)
  })

  it('are drawn by the server in little time', async () => {
    const time = async (path: string) => {
      const times: number[] = []
      for (let at = 0; at < 25; at++) {
        const from = performance.now()
        await storefront.request('default', `${path}?builder-canvas=${at}`)
        times.push(performance.now() - from)
      }
      return times.slice(5).toSorted((a, b) => a - b)[10]!.toFixed(1)
    }
    report['server ms, median'] = { text: await time('/section-rich-text'), badge: await time('/ui-plain'), allSeven: await time(UI_PATH) }
    expect((await storefront.request('default', UI_PATH)).statusCode).toBe(200)
  })
})

describe('generated elements in the editor', () => {
  it('are added, edited and dressed in the one form, and saved as Django takes them', async () => {
    const saved = editedPage('default', 'contact')
    Object.assign(saved, { draft: structuredClone(UI_DOCUMENT), published: undefined })
    const context = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    const problems: string[] = []
    page.on('pageerror', error => problems.push(error.message))
    await page.goto(storefront.url('default', '/_builder?ticket=once&doc=template:contact'))
    const preview = page.frameLocator('iframe').locator('#main-content')
    await preview.getByRole('tab', { name: 'Περιγραφή' }).click()
    // A click on a drawn element opens its form.
    const items = page.getByRole('region', { name: 'Τι περιέχει' })
    await items.first().getByRole('button', { name: 'Προσθήκη: Καρτέλα' }).click()
    await vi.waitFor(async () => expect(await preview.getByRole('tab').count()).toBe(3), { timeout: 15000 })
    await items.first().getByRole('button', { name: 'Περιγραφή', exact: true }).click()
    await page.getByLabel('Ετικέτα').first().fill('Τι είναι')
    await preview.getByRole('tab', { name: 'Τι είναι' }).waitFor()
    // An element of its own inside the tab, from the library.
    await items.first().getByRole('button', { name: 'Προσθήκη στοιχείου' }).click()
    await page.getByRole('dialog').getByRole('button', { name: /^Kbd|^Πλήκτρο/ }).click()
    await page.getByLabel('Τιμή').first().fill('Ctrl')
    await preview.getByRole('tabpanel').getByText('Ctrl').waitFor()
    // Its look, part by part, in tokens.
    await page.getByRole('button', { name: /^Περισσότερες ρυθμίσεις/ }).click()
    await page.getByRole('group', { name: 'Εμφάνιση' }).getByLabel('Εσωτερικό κενό').click()
    await page.getByRole('option', { name: 'Lg' }).click()
    await vi.waitFor(async () => expect(await preview.getByText('Ctrl').getAttribute('class')).toContain('p-6'), { timeout: 15000 })
    await vi.waitFor(() => expect(JSON.stringify(saved.draft)).toContain('"padding":"lg"'), { timeout: 15000 })
    report['saved draft'] = saved.draft
    expect(problems).toEqual([])
    await context.close()
  })
})
