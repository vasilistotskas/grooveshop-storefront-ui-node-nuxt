import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { sendJson } from '../helpers/e2e'
import { LOOKS_ONLY, editorStoreUpstream } from './editorStore'
import { DESIGNS, designOf, storeAt } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The page editor's top bar at the widths of a tablet, a laptop and a desk, with
 * the longest a store and a person are called: everything on it lies inside it
 * and nothing over anything else, in every state its parts grow in.
 */
let storefront: Storefront
let gateway: Server

/** 40 characters each. */
const PERSON = 'Μαρία-Ελένη Παπαδοπούλου Χατζηαναστασίου'
const STORE = 'Παπαδόπουλος Ηλεκτρικά Είδη και Φωτισμός'

const WIDTHS = [640, 768, 800, 834, 1024, 1280, 1366, 1440, 1680, 1920]

/** What Django answers a save with; unset, it takes it. */
const saveAnswers = new Map<string, number>()
/** Ends the reading of a design, by the store that asked. */
const readings = new Map<string, () => void>()

function upstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const host = url.searchParams.get('domain') ?? String(req.headers['x-forwarded-host'])
  const design = designOf(host)!
  const refused = saveAnswers.get(design)
  if (url.pathname === '/api/v1/tenant/resolve') return sendJson(res, { ...storeAt(host, design), storeName: STORE })
  if (url.pathname === '/api/v1/builder/assistant') return sendJson(res, { available: true, settingsUrl: null, budget: { exhausted: false, resetsAt: '2027-01-01T00:00:00+02:00' } })
  if (req.method === 'PUT' && refused) return sendJson(res, { detail: 'Not now.' }, refused)
  if (url.pathname === '/api/v1/builder/staff-session') {
    const chunks: Buffer[] = []
    req.on('data', chunk => chunks.push(chunk as Buffer))
    req.on('end', () => {
      const { ticket } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { ticket: string }
      sendJson(res, { token: 'staff-token', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), staff: { id: 7, name: PERSON, role: ticket === LOOKS_ONLY ? 'staff' : 'admin' } })
    })
    return
  }
  editorStoreUpstream(req, res, url)
}

beforeAll(async () => {
  gateway = createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/event-stream' })
    const event = (name: string, data: unknown) => response.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`)
    event('tool', { name: 'propose_page_plan', status: 'running' })
    readings.set(designOf(request.headers.host!)!, () => {
      event('tool', { name: 'propose_page_plan', status: 'done' })
      event('plan', { textsAreMine: false, sections: [{ type: 'faq', intent: 'Συχνές απορίες', textsSeen: [], layoutNotes: '' }], unmatched: [] })
      event('done', {})
      response.end()
    })
  })
  await new Promise<void>(resolve => gateway.listen(0, '127.0.0.1', resolve))
  storefront = await startStorefront({ upstream, gateway: `http://127.0.0.1:${(gateway.address() as AddressInfo).port}` })
})

afterAll(async () => {
  await storefront?.stop()
  gateway?.closeAllConnections()
  gateway?.close()
})

const LANGUAGES = {
  el: {
    prefix: '',
    assistant: 'Βοηθός',
    waiting: 'Βοηθός: ένα πλάνο περιμένει',
    publish: 'Δημοσίευση',
    picker: 'Σελίδα για επεξεργασία',
    admin: 'Διαχειριστής',
    staff: 'Προσωπικό',
    account: `Λογαριασμός: ${PERSON}`,
    saved: 'Αποθηκεύτηκε',
    retrying: 'Χωρίς σύνδεση, νέα προσπάθεια',
    failed: 'Η αποθήκευση απέτυχε',
    retry: 'Δοκιμάστε ξανά',
    addSection: 'Προσθήκη ενότητας: Αυτή η σελίδα',
    textSection: /^Κείμενο/,
    newPage: 'Νέα σελίδα',
    title: 'Τίτλος',
    address: 'Διεύθυνση',
    fromDesign: /^Εικόνα ή αρχείο HTML/,
    create: 'Δημιουργία',
    plan: 'Το πλάνο της σελίδας',
  },
  en: {
    prefix: '/en',
    assistant: 'Assistant',
    waiting: 'Assistant: a plan waits',
    publish: 'Publish',
    picker: 'Page to edit',
    admin: 'Admin',
    staff: 'Staff',
    account: `Account: ${PERSON}`,
    saved: 'Saved',
    retrying: 'Offline, retrying',
    failed: 'Saving failed',
    retry: 'Try again',
    addSection: 'Add a section to This page',
    textSection: /^Text/,
    newPage: 'New page',
    title: 'Title',
    address: 'Address',
    fromDesign: /^A picture or an HTML file/,
    create: 'Create',
    plan: 'The page\'s plan',
  },
} as const

/** What of the bar does not fit at the window's width, and what it has let go of to fit. */
const bar = (page: Page, picker: string, shortens: string[]) => page.locator('header').first().evaluate((header, { person, store, picker, shortens }) => {
  const outer = header.getBoundingClientRect()
  // A text for a screen reader alone is a box of one pixel.
  const box = (node: Element) => {
    const rect = node.getBoundingClientRect()
    return rect.width > 1 && rect.height > 1 ? rect : undefined
  }
  const CONTROLS = 'a, button, [role="combobox"]'
  const all = [...header.querySelectorAll<HTMLElement>('*')]
  const texts = all.filter(node => [...node.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent!.trim()))
  const name = (node: Element) => node.getAttribute('aria-label') || node.textContent!.trim() || node.tagName
  const items = [...new Set([...header.querySelectorAll<HTMLElement>(CONTROLS), ...texts])].filter(box)
  const outside = items.filter((node) => {
    const rect = box(node)!
    return rect.left < outer.left - 0.5 || rect.right > outer.right + 0.5 || rect.top < outer.top - 0.5 || rect.bottom > outer.bottom + 0.5
  })
  const over = items.flatMap((first, index) => items.slice(index + 1).flatMap((second) => {
    if (first.contains(second) || second.contains(first)) return []
    const a = box(first)!
    const b = box(second)!
    const meet = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5
    return meet ? [`${name(first)} / ${name(second)}`] : []
  }))
  // A text that may be too long for its place ends in an ellipsis; every other is whole.
  const cut = texts.filter(node => box(node) && node.scrollWidth > node.clientWidth + 1
    && !([store, ...shortens].includes(node.textContent!.trim()) && getComputedStyle(node).textOverflow === 'ellipsis')
    && !node.closest(`[aria-label="${picker}"]`))
  const assistant = header.querySelector('[aria-keyshortcuts="Meta+K Control+K"]')
  const where = (node: Element) => {
    const rect = box(node)!
    return `${name(node)} (x ${Math.round(rect.left)} to ${Math.round(rect.right)}, y ${Math.round(rect.top)} to ${Math.round(rect.bottom)})`
  }
  // Every control's middle, top to bottom: a step of more than half a control starts another row.
  const middles = [...header.querySelectorAll(CONTROLS)].flatMap((node) => {
    const rect = box(node)
    return rect ? [(rect.top + rect.bottom) / 2] : []
  }).sort((a, b) => a - b)
  const storeName = texts.find(node => node.textContent!.trim() === store && box(node))
  const status = header.querySelector('[role="status"] span:last-child')
  return {
    rows: middles.filter((middle, index) => index === 0 || middle - middles[index - 1]! > 16).length,
    store: storeName ? box(storeName)!.width : undefined,
    status: Boolean(status && box(status) && status.scrollWidth <= status.clientWidth),
    outside: outside.map(where),
    over,
    cut: cut.map(name),
    person: texts.some(node => node.textContent!.trim() === person && box(node)),
    keys: [...header.querySelectorAll('kbd')].some(box),
    assistant: assistant ? [...assistant.querySelectorAll('span')].filter(node => !node.children.length && box(node) && !node.closest('kbd')).map(node => node.textContent!.trim()).filter(Boolean) : [],
  }
}, { person: PERSON, store: STORE, picker, shortens })

/** Every width: all of it fits, and what gives way goes in its order, the name first. */
async function expectFits(page: Page, language: keyof typeof LANGUAGES, state: string, staff = false) {
  const texts = LANGUAGES[language]
  // The person's name and role are the longest; the save status only where it says more than "saved".
  const shortens = [PERSON, texts.admin, texts.staff, texts.retrying, texts.failed]
  const wrong: string[] = []
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 })
    const { rows, store, status, outside, over, cut, person, keys, assistant } = await bar(page, texts.picker, shortens)
    const say = (problem: string) => wrong.push(`${width}: ${problem}`)
    // One line on a laptop or a desk; narrower, the buttons that change the page have a line of their own.
    if (rows !== (width < 1024 ? 2 : 1)) say(`the bar is ${rows} rows`)
    // Enough of the store's name to know it by.
    if (store !== undefined && store < 128) say(`the store's name has ${Math.round(store)}px`)
    // On one line, the save status is whole for as long as the store's name has room to give.
    if (width >= 1024 && !staff && !status && store! > 129) say(`the save status gave way before the store's name, which has ${Math.round(store!)}px`)
    // Narrower, the assistant is its icon: the buttons' line has no room for more.
    if (width < 1024 && (keys || assistant.length)) say('the assistant shows its text or its shortcut')
    outside.forEach(item => say(`outside the bar: ${item}`))
    over.forEach(pair => say(`one over another: ${pair}`))
    cut.forEach(text => say(`cut: ${text}`))
    if (!staff) {
      if (person && !keys) say('the shortcut gave way before the name')
      if (keys && !assistant.includes(texts.assistant)) say('the assistant\'s text gave way before its shortcut')
      assistant.filter(text => text !== texts.assistant).forEach(text => say(`the assistant's button shows: ${text}`))
      const publish = (await page.locator('header').first().getByRole('button', { name: texts.publish, exact: true }).innerText()).trim()
      if (publish !== texts.publish) say(`Publish shows: ${publish}`)
    }
    // With all the room of a desk, nothing has given way.
    if (width === 1920 && (!person || keys === staff)) say(`at a desk's width the name or the shortcut is not shown`)
  }
  expect.soft(wrong, state).toEqual([])
}

async function openEditor(design: Design, language: keyof typeof LANGUAGES, ticket = 'once') {
  const visitor = await storefront.browser.newContext({ locale: language === 'el' ? 'el-GR' : 'en-US', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const page = await visitor.newPage()
  page.setDefaultTimeout(15_000)
  await page.goto(storefront.url(design, `${LANGUAGES[language].prefix}/_builder?ticket=${ticket}&doc=template:contact`))
  await page.locator('header').first().getByText(PERSON).waitFor({ state: 'attached' })
  return { visitor, page }
}

const status = (page: Page, text: string) => page.locator('header').first().getByRole('status').filter({ hasText: text })

// One after another: the stores of a design share their pages and what a save is answered.
describe.each(DESIGNS)('the editor\'s top bar in the design %s', (design) => {
  it.each(['el', 'en'] as const)('fits at every width as its parts grow, in %s', async (language) => {
    const texts = LANGUAGES[language]
    const { visitor, page } = await openEditor(design, language)
    const header = page.locator('header').first()
    await header.getByRole('button', { name: texts.publish, exact: true }).and(page.locator(':enabled')).waitFor()
    await status(page, texts.saved).waitFor({ state: 'attached' })
    await expectFits(page, language, 'as it opens')

    await page.setViewportSize({ width: 1440, height: 900 })
    saveAnswers.set(design, 503)
    await page.getByRole('button', { name: texts.addSection }).click()
    await page.getByRole('dialog').getByRole('option', { name: texts.textSection }).first().click()
    await status(page, texts.retrying).waitFor({ state: 'attached' })
    await expectFits(page, language, 'offline')

    saveAnswers.set(design, 403)
    await status(page, texts.failed).waitFor({ state: 'attached' })
    await expectFits(page, language, 'after a failed save')

    // Where their texts are cut short or left to the icons, the status and Retry say them in a tooltip.
    await page.setViewportSize({ width: 1024, height: 900 })
    await status(page, texts.failed).hover()
    await page.getByRole('tooltip').filter({ hasText: texts.failed }).waitFor({ state: 'attached' })
    // Moved there, not jumped: one event is lost while the pointer counts as on its way to the open tooltip.
    const retry = (await header.getByRole('button', { name: texts.retry }).boundingBox())!
    await page.mouse.move(retry.x + retry.width / 2, retry.y + retry.height / 2, { steps: 12 })
    await page.getByRole('tooltip').filter({ hasText: texts.retry }).waitFor({ state: 'attached' })

    saveAnswers.delete(design)
    await header.getByRole('button', { name: texts.retry }).click()
    await status(page, texts.saved).waitFor({ state: 'attached' })

    await page.setViewportSize({ width: 1440, height: 900 })
    await header.getByRole('button', { name: texts.newPage }).click()
    const dialog = page.getByRole('dialog', { name: texts.newPage })
    await dialog.getByLabel(texts.title).fill('Η ιστορία μας')
    await dialog.getByLabel(texts.address).fill(`bar-${language}`)
    await dialog.getByRole('radio', { name: texts.fromDesign }).click()
    await dialog.locator('input[type=file]').setInputFiles([{ name: 'home.html', mimeType: 'text/html', buffer: Buffer.from('<h1>Από το 1987</h1>') }])
    await dialog.getByRole('button', { name: texts.create }).click()
    await dialog.waitFor({ state: 'detached' })
    await vi.waitFor(() => expect(readings.has(design)).toBe(true), { timeout: 15_000 })
    await expectFits(page, language, 'while the assistant reads')

    readings.get(design)!()
    readings.delete(design)
    await page.getByRole('region', { name: texts.plan }).waitFor()
    await expectFits(page, language, 'with a plan waiting')

    // The shortcut's button shows the same word, and says the rest by its name and its tooltip.
    await page.setViewportSize({ width: 1920, height: 900 })
    const assistant = header.getByRole('button', { name: texts.waiting, exact: true })
    expect((await assistant.locator('span').allInnerTexts()).join(' ')).not.toContain(texts.waiting)
    await assistant.hover()
    await page.getByRole('tooltip').filter({ hasText: texts.waiting }).waitFor({ state: 'attached' })

    // Where the name has given way, the account's menu says it.
    await page.setViewportSize({ width: 1024, height: 900 })
    await header.getByRole('button', { name: texts.account }).click()
    await page.getByRole('menu').getByText(PERSON).waitFor()

    await visitor.close()
  })

  it.each(['el', 'en'] as const)('fits at every width for who only looks, in %s', async (language) => {
    const { visitor, page } = await openEditor(design, language, LOOKS_ONLY)
    await page.locator('header').first().getByRole('button', { name: LANGUAGES[language].account }).waitFor()
    await expectFits(page, language, 'looking', true)

    // On a tablet the bar has no name, so the account's menu says it.
    await page.setViewportSize({ width: 768, height: 900 })
    await page.locator('header').first().getByRole('button', { name: LANGUAGES[language].account }).click()
    await page.getByRole('menu').getByText(PERSON).waitFor()
    await visitor.close()
  })
})
