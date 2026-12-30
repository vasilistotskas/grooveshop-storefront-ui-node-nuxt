import type { FrameLocator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { atRest } from './atRest'
import { editedGroup, editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS, faults } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'
import type { BuilderDocument, BuilderNode } from '../../shared/types/builder'

/**
 * A text of every family typed over in the real editor and frame: of a section,
 * of an item of its list, of a table, of a form, of a menu that opens, and of
 * the store's menus in the header, on a phone and in the footer. Most stand in
 * something that acts at a press, a key or the pointer over it: nothing of that
 * happens while they are typed. What the keys and the cursor do in a text is in
 * `typedOver.spec.ts`; that every text can be typed over, in
 * `test/nuxt/builder/canvasTexts.spec.ts`.
 */
let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

const node = (type: string, settings: Record<string, unknown>, blocks?: Record<string, BuilderNode>): BuilderNode =>
  ({ type, settings, ...(blocks && { blocks, blockOrder: Object.keys(blocks) }) })
const link = (label: string) => node('nav_link@3', { label, to: { route: '/contact' } })
const section = (id: string, own: BuilderNode): BuilderDocument => ({ sections: { [id]: own }, order: [id] })

const PAGE: BuilderDocument = {
  sections: {
    offer: node('cta_banner@5', { heading: 'Έλα μαζί μας', description: 'Κάθε μέρα' }, { 'offer-button': node('button@1', { label: 'Δες', to: { route: '/products' } }) }),
    questions: node('faq@3', { heading: 'Ερωτήσεις' }, {
      'q1': node('faq_item@1', { question: 'Πότε στέλνετε;', answer: 'Σε δύο μέρες.' }),
      'questions-contactButton': node('button@1', {}),
    }),
    free: node('free_section@1', { heading: 'Χρεώσεις' }, {
      prices: node('table@1', { caption: 'Αποστολές' }, { col: node('table_column@1', { label: 'Κόστος' }), row: node('table_row@1', { cells: { c1: 'Δωρεάν' } }) }),
      menu: node('dropdown_menu@1', {}, { 'menu-trigger': node('button@1', { label: 'Περισσότερα' }), 'entry': node('dropdown_menu_item@1', { label: 'Προϊόντα', to: { route: '/products' } }), 'other': node('dropdown_menu_item@1', { label: 'Προσφορές', to: { route: '/offers' } }) }),
      ask: node('form@1', { name: 'Ερώτηση' }, { 'agree': node('checkbox@1', { label: 'Συμφωνώ' }), 'ask-submitButton': node('button@1', { label: 'Στείλε' }) }),
    }),
  },
  order: ['offer', 'questions', 'free'],
}
const GROUPS = {
  header: section('bar', node('header_menu@1', {}, { bar1: link('Επικοινωνία') })),
  mobile: section('phone', node('mobile_menu@1', {}, { phone1: link('Κάλεσέ μας') })),
  footer: section('foot', node('footer_menu@1', {}, { company: node('footer_column@3', { label: 'Εταιρεία' }, { foot1: link('Για εμάς') }) })),
}

const soon = (check: () => unknown) => vi.waitFor(check, { timeout: 15000, interval: 100 })
const box = (canvas: FrameLocator) => canvas.locator('[data-builder-edited]')
/** Where the text of a node is drawn in sight. */
const textOf = (canvas: FrameLocator, id: string, pointer: string) =>
  canvas.locator(`[data-builder-node="${id}"][data-builder-text="${pointer}"], [data-builder-node="${id}"] [data-builder-text="${pointer}"]`).locator('visible=true').first()

/** Opens the editor on the home page with the node `picked`, everything as it was saved. */
async function openEditor(design: Design, picked: string, query = '') {
  const asSaved = (stored: ReturnType<typeof editedPage>, document: BuilderDocument) =>
    Object.assign(stored, { revision: 1, draft: structuredClone(document), published: structuredClone(document), i18n: {}, saves: [] })
  const saved = {
    home: asSaved(editedPage(design, 'home'), PAGE),
    header: asSaved(editedGroup(design, 'header'), GROUPS.header),
    mobile: asSaved(editedGroup(design, 'mobile'), GROUPS.mobile),
    footer: asSaved(editedGroup(design, 'footer'), GROUPS.footer),
  }
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  await page.goto(storefront.url(design, `/_builder?ticket=once&doc=template:home&node=${picked}${query}`))
  // The preview comes with that notice over it, and nothing is there yet as the editor starts.
  await page.locator('iframe').waitFor()
  await page.getByText('Η προεπισκόπηση σχεδιάζεται…').waitFor({ state: 'detached' })
  const canvas = page.frameLocator('iframe')
  await canvas.locator('[data-builder-node="questions"]').waitFor()
  return { visitor, page, canvas, saved }
}

/** What acts on the page the canvas shows: where it is, what is open and what is ticked. */
const stateOf = async (page: Page, canvas: FrameLocator) => ({
  address: await canvas.locator('body').evaluate(() => location.pathname),
  editing: new URL(page.url()).searchParams.get('doc'),
  open: await canvas.locator('[aria-expanded]').evaluateAll(elements => elements.map(element => element.getAttribute('aria-expanded'))),
  ticked: await canvas.locator('[role="checkbox"]').evaluateAll(elements => elements.map(element => element.getAttribute('aria-checked'))),
})

/**
 * Types over a text: a word, the pointer over what the text stands in, a space
 * and another word. The typing goes on through all of it, and what the text
 * stands in did nothing.
 */
async function typeOver(page: Page, canvas: FrameLocator, id: string, pointer: string, [first, second]: [string, string], end: 'Enter' | 'Tab' = 'Enter') {
  const text = textOf(canvas, id, pointer)
  await text.dblclick()
  await box(canvas).waitFor({ state: 'attached' })
  const before = await stateOf(page, canvas)
  await page.keyboard.press('Control+a')
  await page.keyboard.type(first)
  const { x, y, width, height } = (await text.boundingBox())!
  await page.mouse.move(x + width / 2 + 1, y + height / 2)
  await page.mouse.move(x + 2, y + height / 2 + 1)
  await page.mouse.move(x + width / 2, y - 60)
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.keyboard.press('Space')
  await page.keyboard.type(second)
  expect(await box(canvas).textContent(), `${id}${pointer}`).toBe(`${first} ${second}`)
  await atRest(page)
  expect(await stateOf(page, canvas), `${id}${pointer}`).toEqual(before)
  await page.keyboard.press(end)
  await box(canvas).waitFor({ state: 'detached' })
}

const settingsOf = (stored: { draft?: BuilderDocument }, ...path: string[]) => {
  const [first, ...rest] = path
  return rest.reduce((at, id) => at.blocks![id]!, stored.draft!.sections[first!]!).settings
}

describe.concurrent.each(DESIGNS)('a text of every family typed over, in the design %s', (design) => {
  describe('in turn', { concurrent: false }, () => {
    /** The footer of this design names no column: its links are the texts it has. */
    const footer = design === 'ekfyseosfyteias' ? ['foot', 'company', 'foot1'] : ['foot', 'company']

    it('on the page: a section, a question, a cell, a field and an entry of a menu', async () => {
      const { visitor, page, canvas, saved } = await openEditor(design, 'template:home/offer')

      await typeOver(page, canvas, 'offer', '/heading', ['Έλα', 'κοντά'])
      await soon(() => expect(settingsOf(saved.home, 'offer').heading).toBe('Έλα κοντά'))
      await typeOver(page, canvas, 'questions', '/question', ['Πότε', 'φτάνει;'])
      await soon(() => expect(settingsOf(saved.home, 'questions', 'q1').question).toBe('Πότε φτάνει;'))
      await typeOver(page, canvas, 'row', '/cells/c1', ['3', '€'], 'Tab')
      await soon(() => expect(settingsOf(saved.home, 'free', 'prices', 'row').cells).toEqual({ c1: '3 €' }))
      await typeOver(page, canvas, 'agree', '/label', ['Ναι', 'συμφωνώ'])
      await soon(() => expect(settingsOf(saved.home, 'free', 'ask', 'agree').label).toBe('Ναι συμφωνώ'))

      // The menu opens as it is picked, and gives the focus to the entry the pointer is on.
      await canvas.getByRole('button', { name: 'Περισσότερα' }).click()
      await textOf(canvas, 'entry', '/label').waitFor()
      await typeOver(page, canvas, 'entry', '/label', ['Όλα', 'μαζί'])
      await soon(() => expect(settingsOf(saved.home, 'free', 'menu', 'entry').label).toBe('Όλα μαζί'))

      // One step of the undo history, as every text is.
      await page.keyboard.press('Control+z')
      await soon(() => expect(settingsOf(saved.home, 'free', 'menu', 'entry').label).toBe('Προϊόντα'))
      await visitor.close()
    }, 60000)

    it('in the store\'s menus: the header and the footer on a desk, the phone\'s own on a phone', async () => {
      const desk = await openEditor(design, 'group:mobile/phone1')
      // A desk has no button for it, so it stays shut.
      await desk.canvas.locator('[data-builder-node="bar1"]').locator('visible=true').first().waitFor()
      await atRest(desk.page)
      expect(await desk.canvas.locator('[data-builder-node="phone1"]').locator('visible=true').count()).toBe(0)
      await typeOver(desk.page, desk.canvas, 'bar1', '/label', ['Μίλησέ', 'μας'])
      await soon(() => expect(settingsOf(desk.saved.header, 'bar', 'bar1').label).toBe('Μίλησέ μας'))
      await typeOver(desk.page, desk.canvas, footer.at(-1)!, '/label', ['Ποιοι', 'είμαστε'])
      await soon(() => expect(settingsOf(desk.saved.footer, ...footer).label).toBe('Ποιοι είμαστε'))
      await desk.visitor.close()

      const phone = await openEditor(design, 'group:mobile/phone1', '&device=phone')
      await typeOver(phone.page, phone.canvas, 'phone1', '/label', ['Πάρε', 'μας'])
      await soon(() => expect(settingsOf(phone.saved.mobile, 'phone', 'phone1').label).toBe('Πάρε μας'))
      // Still open as the page is redrawn with it, and shut by a pick of something else.
      await phone.canvas.getByText('Πάρε μας').locator('visible=true').first().waitFor()
      await phone.page.getByRole('treeitem', { name: /^Έλα μαζί μας/ }).click()
      await phone.canvas.locator('[data-builder-node="phone1"]').locator('visible=true').first().waitFor({ state: 'detached' })
      await typeOver(phone.page, phone.canvas, 'foot1', '/label', ['Ποιοι', 'είμαστε'])
      await soon(() => expect(settingsOf(phone.saved.footer, 'foot', 'company', 'foot1').label).toBe('Ποιοι είμαστε'))
      await phone.visitor.close()
    }, 60000)

    it('writes the language being edited, each text in its own document, and leaves the store\'s own alone', async () => {
      const { visitor, page, canvas, saved } = await openEditor(design, 'template:home/offer', '&locale=en')

      await typeOver(page, canvas, 'questions', '/question', ['Ships', 'when?'])
      await typeOver(page, canvas, 'row', '/cells/c1', ['Free', 'now'], 'Tab')
      await typeOver(page, canvas, 'bar1', '/label', ['Contact', 'us'])
      await typeOver(page, canvas, footer.at(-1)!, '/label', ['Our', 'shop'])

      await soon(() => expect([saved.home, saved.header, saved.footer].map(({ i18n }) => i18n.en)).toEqual([
        { q1: { '/question': 'Ships when?' }, row: { '/cells/c1': 'Free now' } },
        { bar1: { '/label': 'Contact us' } },
        { [footer.at(-1)!]: { '/label': 'Our shop' } },
      ]))
      expect([saved.home, saved.header, saved.footer].map(({ draft }) => draft)).toEqual([PAGE, GROUPS.header, GROUPS.footer])
      await visitor.close()
    }, 60000)
  })
})

it('asks the store for nothing it cannot answer, and nothing fails', () => {
  expect([...faults]).toEqual([])
})
