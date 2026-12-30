import { createServer } from 'node:http'
import type { Server, ServerResponse } from 'node:http'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { AddressInfo } from 'node:net'
import type { AxeResults } from 'axe-core'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { BUILDER_REFERENCE_CAPS } from '../../shared/constants/builderAssistant'
import type { BuilderAssistantPlan, BuilderAssistantPlanRequest, BuilderAssistantRequest } from '../../shared/schemas/builderAssistant'
import { sendJson } from '../helpers/e2e'
import { editorStoreUpstream, madePage } from './editorStore'
import { DESIGNS, faults } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A new page planned from a design, in a real browser: the pictures are
 * measured, cut and drawn by the browser's own worker, and sent through the
 * production server to a gateway of the test's own.
 */
let storefront: Storefront
let gateway: Server
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

const PLACE = 'GPS 37.9838 N 23.7275 E'
const PLAN: BuilderAssistantPlan = {
  textsAreMine: false,
  sections: [
    { type: 'rich_text', intent: 'Ποιοι είμαστε', textsSeen: ['Από το 1987'], layoutNotes: 'Μία στήλη' },
    { type: 'faq', intent: 'Συχνές απορίες', textsSeen: [], layoutNotes: '' },
    { type: 'cta_banner', intent: 'Πρόσκληση στο κατάστημα', textsSeen: [], layoutNotes: '' },
  ],
  unmatched: [{ what: 'Ένας χάρτης διαδρομών', why: 'Καμία ενότητα δεν δείχνει διαδρομές' }],
}
const BUILT = 'Φτιάχνουμε κεραμικά στο χέρι'

type Asked = (BuilderAssistantPlanRequest | BuilderAssistantRequest) & { host: string }
const asked: Asked[] = []
/** The readings left open, by page, and whether the storefront ended them. */
const held = new Map<string, { ended: boolean }>()

const event = (response: ServerResponse, name: string, data: unknown) => response.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`)

beforeAll(async () => {
  gateway = createServer(async (request, response) => {
    const chunks: Buffer[] = []
    for await (const chunk of request) chunks.push(chunk as Buffer)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as BuilderAssistantPlanRequest | BuilderAssistantRequest
    const turn = { ...body, host: request.headers.host! }
    asked.push(turn)
    response.writeHead(200, { 'Content-Type': 'text/event-stream' })
    if (body.mode === 'plan') {
      event(response, 'tool', { name: 'propose_page_plan', status: 'running' })
      if (body.documentKey.startsWith('page:left')) {
        const reading = { ended: false }
        held.set(`${turn.host}/${body.documentKey}`, reading)
        response.on('close', () => {
          reading.ended = true
        })
        return
      }
      if (body.documentKey.startsWith('page:retried') && asked.filter(({ host, documentKey }) => host === turn.host && documentKey === body.documentKey).length === 1) {
        event(response, 'error', { message: 'x', code: 'plan_invalid' })
        response.end()
        return
      }
      event(response, 'tool', { name: 'propose_page_plan', status: 'done' })
      event(response, 'plan', { ...PLAN, textsAreMine: body.references.textsAreMine })
    }
    else {
      event(response, 'proposal', { draft: { ...body.document.draft, sections: { story: { type: 'rich_text@1', settings: { content: `<p>${BUILT}</p>` } } }, order: ['story'] }, i18n: {} })
    }
    event(response, 'done', {})
    response.end()
  })
  await new Promise<void>(resolve => gateway.listen(0, '127.0.0.1', resolve))
  storefront = await startStorefront({
    gateway: `http://127.0.0.1:${(gateway.address() as AddressInfo).port}`,
    upstream: (req, res, url) => url.pathname === '/api/v1/builder/assistant'
      ? sendJson(res, { available: true, settingsUrl: null, budget: { exhausted: false, resetsAt: '2027-01-01T00:00:00+02:00' } })
      : editorStoreUpstream(req, res, url),
  })
})

afterAll(async () => {
  await storefront?.stop()
  gateway?.closeAllConnections()
  gateway?.close()
})

/** A page's screenshot in JPEG, red at its top and blue below, whose file also says where it was taken. */
async function screenshot(height: number): Promise<Buffer> {
  const page = await storefront.browser.newPage({ viewport: { width: 1200, height: 900 } })
  await page.setContent(`<body style="margin:0;background:blue"><div style="background:red;height:200px"></div><div style="height:${height - 200}px">`)
  const jpeg = await page.screenshot({ type: 'jpeg', fullPage: true })
  await page.close()
  const place = Buffer.from(`Exif\0\0${PLACE}`)
  // An APP1 segment, where a camera writes the place, right after the file's first marker.
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xFF, 0xE1, 0, place.length + 2]), place, jpeg.subarray(2)])
}

/** An image as the browser reads it: its size, and whether its first row is red. */
const look = (page: Page, data: string) => page.evaluate(async (bytes) => {
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes), char => char.charCodeAt(0))]))
  const context = new OffscreenCanvas(1, 1).getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  const [red, , blue] = context.getImageData(0, 0, 1, 1).data
  return { width: bitmap.width, height: bitmap.height, starts: red! > blue! ? 'red' : 'blue' }
}, data)

const SCREENS = {
  desk: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
} as const

async function openEditor(design: (typeof DESIGNS)[number], screen: keyof typeof SCREENS) {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: SCREENS[screen], reducedMotion: 'reduce' })
  visitor.on('response', response => response.status() >= 400 && faults.add(`browser: ${response.status()} ${response.url()}`))
  visitor.on('weberror', error => faults.add(`browser: ${error.error()}`))
  const page = await visitor.newPage()
  page.setDefaultTimeout(15_000)
  await page.goto(storefront.url(design, '/_builder?ticket=once&doc=template:contact'))
  return { visitor, page }
}

/** Fills "New page" with a design. */
async function newPageFrom(page: Page, screen: keyof typeof SCREENS, address: string, files: { name: string, mimeType: string, buffer: Buffer }[]) {
  if (screen === 'phone') {
    await page.getByRole('button', { name: 'Περισσότερα', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Νέα σελίδα' }).click()
  }
  else {
    await page.getByRole('button', { name: 'Νέα σελίδα' }).click()
  }
  const dialog = page.getByRole('dialog', { name: 'Νέα σελίδα' })
  await dialog.getByLabel('Τίτλος').fill('Η ιστορία μας')
  await dialog.getByLabel('Διεύθυνση').fill(address)
  await dialog.getByRole('radio', { name: /^Εικόνα ή αρχείο HTML/ }).click()
  await dialog.locator('input[type=file]').setInputFiles(files)
  return dialog
}

async function accessible(page: Page, scope: string) {
  await page.evaluate(AXE)
  const { violations } = await page.evaluate(scope => (window as unknown as { axe: { run: (scope: string) => Promise<AxeResults> } }).axe.run(scope), scope)
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html}`)).toEqual([])
}

describe.concurrent.each(DESIGNS)('a page from a design, in the design %s', (design) => {
  it.each(['desk', 'phone'] as const)('is planned, reviewed by keyboard, built and kept, on a %s', async (screen) => {
    const { visitor, page } = await openEditor(design, screen)
    const slug = `story-${screen}`
    const html = '<h1 onclick="alert(1)">Από το 1987</h1>'
    const dialog = await newPageFrom(page, screen, slug, [
      { name: 'home.jpg', mimeType: 'image/jpeg', buffer: await screenshot(9000) },
      { name: 'home.html', mimeType: 'text/html', buffer: Buffer.from(html) },
    ])
    // 4492 of the 5400 rows the picture is drawn with at its narrowest.
    await dialog.getByText(/Στέλνεται το πάνω 83\s?%\. Το κάτω 17\s?% δεν χωράει/).waitFor()
    await accessible(page, '[role=dialog]')
    await dialog.getByRole('button', { name: 'Δημιουργία' }).click()

    const plan = page.getByRole('region', { name: 'Το πλάνο της σελίδας' })
    await plan.waitFor()
    // The dialog left the person in the assistant, which goes on to the plan.
    await vi.waitFor(async () => expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toBe('Το πλάνο της σελίδας'))
    const made = madePage(design, slug)
    expect([made.revision, made.saves]).toEqual([1, [[]]])

    // What left the browser: three tiles inside the caps, in order, drawn anew.
    const { references } = asked.find(turn => turn.documentKey === `page:${slug}` && turn.host.startsWith(`${design}.`)) as BuilderAssistantPlanRequest
    expect(references.html).toBe(html)
    expect(references.textsAreMine).toBe(false)
    expect(references.images.map(({ data }) => Buffer.from(data, 'base64').includes('GPS'))).toEqual([false, false, false])
    const height = BUILDER_REFERENCE_CAPS.imageEdge
    expect(await Promise.all(references.images.map(({ data }) => look(page, data)))).toEqual([
      { width: 720, height, starts: 'red' },
      { width: 720, height, starts: 'blue' },
      { width: 720, height, starts: 'blue' },
    ])

    // By keyboard alone: the last section up, the first one out.
    const names = () => plan.getByRole('heading', { level: 4 }).allInnerTexts()
    const last = (await names()).at(-1)!
    await plan.getByRole('button', { name: `Μετακίνηση πάνω: ${last}` }).focus()
    await page.keyboard.press('Enter')
    await vi.waitFor(async () => expect((await names())[1]).toBe(last))
    const [first] = await names()
    await page.keyboard.press('Enter')
    await vi.waitFor(async () => expect((await names())[0]).toBe(last))
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(`Μετακίνηση κάτω: ${last}`)
    await plan.getByRole('button', { name: `Αφαίρεση: ${first}` }).focus()
    await page.keyboard.press('Enter')
    await vi.waitFor(async () => expect(await names()).toHaveLength(2))
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toMatch(/^Αφαίρεση: /)
    await plan.getByText('Ένας χάρτης διαδρομών: Καμία ενότητα δεν δείχνει διαδρομές').waitFor()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await accessible(page, '[aria-label="Το πλάνο της σελίδας"]')

    await page.getByRole('button', { name: 'Φτιάξτε τη σελίδα' }).click()
    await page.getByRole('button', { name: 'Διατήρηση όλων' }).waitFor()
    const build = asked.findLast(turn => turn.documentKey === `page:${slug}` && turn.host.startsWith(`${design}.`)) as BuilderAssistantRequest
    expect(build.plan!.sections.map(({ type }) => type)).toEqual(['cta_banner', 'faq'])
    expect(made.saves).toEqual([[]])
    await page.getByRole('button', { name: 'Διατήρηση όλων' }).click()
    await vi.waitFor(() => expect(made.saves).toEqual([[], ['story']]), { timeout: 15_000 })
    expect(made.published).toBeUndefined()
    await visitor.close()
  })

  it('stays the one empty page when the design is not read, and a retry plans that one', async () => {
    const { visitor, page } = await openEditor(design, 'desk')
    const dialog = await newPageFrom(page, 'desk', 'retried', [{ name: 'home.jpg', mimeType: 'image/jpeg', buffer: await screenshot(900) }])
    await dialog.getByRole('button', { name: 'Δημιουργία' }).click()

    await page.getByText('Ο βοηθός δεν έβγαλε πλάνο από αυτό το σχέδιο.').waitFor()
    await page.getByRole('button', { name: 'Δοκιμή ξανά' }).click()
    await page.getByRole('region', { name: 'Το πλάνο της σελίδας' }).waitFor()

    expect(madePage(design, 'retried').saves).toEqual([[]])
    await visitor.close()
  })

  it('ends the gateway\'s reading when the person leaves the editor', async () => {
    const { visitor, page } = await openEditor(design, 'desk')
    const dialog = await newPageFrom(page, 'desk', 'left', [{ name: 'home.jpg', mimeType: 'image/jpeg', buffer: await screenshot(900) }])
    await dialog.getByRole('button', { name: 'Δημιουργία' }).click()
    const reading = () => [...held].find(([id]) => id.startsWith(`${design}.`))?.[1]
    await vi.waitFor(() => expect(reading()).toEqual({ ended: false }), { timeout: 15_000 })

    await page.close()

    await vi.waitFor(() => expect(reading()).toEqual({ ended: true }), { timeout: 15_000 })
    await visitor.close()
  })

  it('takes the good file of a drop beside a refused one, and gives a paste to the dialog alone', async () => {
    const { visitor, page } = await openEditor(design, 'desk')
    await page.getByRole('button', { name: 'Βοηθός', exact: true }).first().click()
    await page.getByRole('button', { name: 'Σελίδα από σχέδιο' }).last().click()
    // By its mark: the open dialog takes it away from every role.
    const panel = page.locator('[data-design]')
    await panel.waitFor()
    const dialog = await newPageFrom(page, 'desk', 'dropped', [])
    const picture = (await screenshot(900)).toString('base64')
    const give = (type: 'drop' | 'paste') => dialog.getByRole('button', { name: /^Προσθέστε εικόνες/ }).evaluate((area, { type, picture }) => {
      const files = new DataTransfer()
      files.items.add(new File([Uint8Array.from(atob(picture), char => char.charCodeAt(0))], `${type}.jpg`, { type: 'image/jpeg' }))
      if (type === 'drop') files.items.add(new File(['%PDF'], 'page.pdf', { type: 'application/pdf' }))
      area.dispatchEvent(type === 'drop'
        ? new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: files })
        : new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: files }))
    }, { type, picture })

    await give('drop')
    await dialog.getByText('drop.jpg').waitFor()
    await dialog.getByText(/^page\.pdf: Δεκτά είναι μόνο/).waitFor()
    await give('paste')
    await dialog.getByText('paste.jpg').waitFor()

    expect(await panel.textContent()).not.toContain('paste.jpg')
    await visitor.close()
  })

  it('says that a broken picture does not open, and makes no page of it', async () => {
    const { visitor, page } = await openEditor(design, 'desk')
    const whole = await screenshot(900)
    const dialog = await newPageFrom(page, 'desk', 'broken', [
      { name: 'text.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') },
      { name: 'ok.jpg', mimeType: 'image/jpeg', buffer: whole },
    ])

    await dialog.getByText('text.png: Η εικόνα δεν ανοίγει.').waitFor()
    await dialog.getByText('ok.jpg').waitFor()
    expect(madePage(design, 'broken').revision).toBe(0)
    await visitor.close()
  })
})

it('asks the store for nothing it cannot answer, and nothing fails', () => {
  expect([...faults]).toEqual([])
})
