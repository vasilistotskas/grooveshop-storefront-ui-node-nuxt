import type { FrameLocator, Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS, faults } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'
import { BUILDER_CANVAS_EDIT_PAUSE_MS } from '../../shared/constants/builderEditor'
import type { BuilderDocument } from '../../shared/types/builder'

/**
 * A text of a store's home page typed over where it stands, in the real editor
 * and the real page in its frame: what only a browser does is here (the
 * cursor, the keys, a paste from the clipboard, a letter being composed). What
 * is decided in between is in `test/nuxt/builder/canvasTextEdit.spec.ts`.
 */
let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

const HEADING = 'Ενέργεια για όλη τη μέρα'
const BODY = 'Πρώτη παράγραφος.\n\nΔεύτερη με έμφαση.'
const HOME: BuilderDocument = {
  sections: {
    hero: {
      type: 'hero_banner@5',
      settings: { heading: HEADING, subheading: 'Φορτιστές και καλώδια' },
      blocks: { 'hero-primaryButton': { type: 'button@1', settings: { label: 'Αγορά', to: { route: '/products' } } }, 'hero-secondaryButton': { type: 'button@1', settings: {} }, 'hero-image': { type: 'image@1', settings: {} } },
      blockOrder: ['hero-primaryButton', 'hero-secondaryButton', 'hero-image'],
    },
    story: {
      type: 'media_text@5',
      settings: { heading: 'Η ιστορία μας', body: BODY, emphasis: 'έμφαση', look: 'magazine' },
      blocks: { 'story-image': { type: 'image@1', settings: {} }, 'story-primaryButton': { type: 'button@1', settings: {} } },
      blockOrder: ['story-image', 'story-primaryButton'],
    },
    questions: {
      type: 'faq@3',
      settings: {},
      blocks: { 'q1': { type: 'faq_item@1', settings: { question: 'Πότε έρχεται;', answer: 'Σε δύο μέρες.' } }, 'questions-contactButton': { type: 'button@1', settings: {} } },
      blockOrder: ['q1', 'questions-contactButton'],
    },
  },
  order: ['hero', 'story', 'questions'],
}
/** The section's own words for its link to the contact page, drawn while the button has none. */
const CONTACT = 'Επικοινώνησε μαζί μας'

/** Opens the editor on a home page as it was saved, once its preview shows it. */
async function openHome(design: Design, query = '') {
  const saved = Object.assign(editedPage(design, 'home'), { revision: 1, draft: HOME, published: HOME, i18n: {}, saves: [] })
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  await visitor.grantPermissions(['clipboard-read', 'clipboard-write'])
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  await page.goto(storefront.url(design, `/_builder?ticket=once&doc=template:home${query}`))
  const canvas = page.frameLocator('iframe')
  await page.getByText('Η προεπισκόπηση σχεδιάζεται…').waitFor({ state: 'detached' })
  const heading = canvas.locator('[data-builder-node="hero"] h1')
  await heading.waitFor()
  return { visitor, page, canvas, heading, saved }
}

const box = (canvas: FrameLocator) => canvas.locator('[data-builder-edited]')
/** Presses a text twice, and waits for the box it is typed in. */
async function typeOver(canvas: FrameLocator, text: Locator): Promise<Locator> {
  await text.dblclick()
  await box(canvas).waitFor({ state: 'attached' })
  return box(canvas)
}
const settingsOf = (document: BuilderDocument | undefined, id: string) => document?.sections[id]?.settings ?? {}
const soon = (check: () => unknown) => vi.waitFor(check, { timeout: 15000, interval: 100 })

/** Puts a page's fragment on the clipboard, as copying from another site does. */
const copyHtml = (page: Page, html: string, text: string) => page.evaluate(async ([html, text]) => {
  await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html!], { type: 'text/html' }), 'text/plain': new Blob([text!], { type: 'text/plain' }) })])
}, [html, text])

// The designs side by side; the tests of one share its saved page, so each waits for the last.
describe.concurrent.each(DESIGNS)('a text of the home page typed over, in the design %s', (design) => {
  describe('in turn', { concurrent: false }, () => {
    it.each([['a desk', ''], ['a phone', '&device=phone']])('on %s: typed through a redraw, saved, undone, and left as it was by Esc', async (_frame, query) => {
      const { visitor, page, canvas, heading, saved } = await openHome(design, query)
      const previews: string[] = []
      page.on('response', response => response.url().endsWith('/api/builder/preview') && previews.push(response.url()))

      await typeOver(canvas, heading)
      expect(await box(canvas).textContent()).toBe(HEADING)
      expect(await box(canvas).getAttribute('aria-label')).toBe('Επεξεργασία κειμένου: Επικεφαλίδα')
      // Nothing of the editor is over the text, and it says how it ends.
      const note = await page.getByRole('region', { name: 'Προεπισκόπηση' }).getByText('Enter για τέλος').boundingBox()
      expect(note!.y + note!.height).toBeLessThan(900)
      expect(await page.locator('[data-builder-outline], [data-builder-insert]').count()).toBe(0)

      // A pause sends what is typed: the outline has it, and the page's redraw waits.
      await page.keyboard.press('Control+a')
      await page.keyboard.type('Νέα ενέργεια')
      await page.getByRole('treeitem', { name: /^Νέα ενέργεια/ }).waitFor()
      await soon(() => expect(previews.length).toBeGreaterThan(0))
      await page.keyboard.type(' κάθε μέρα')
      expect(await box(canvas).textContent()).toBe('Νέα ενέργεια κάθε μέρα')
      await page.keyboard.press('Enter')
      expect(await box(canvas).count()).toBe(0)
      await soon(() => expect(settingsOf(saved.draft, 'hero').heading).toBe('Νέα ενέργεια κάθε μέρα'))
      expect(await heading.innerText()).toBe('Νέα ενέργεια κάθε μέρα')

      // The keyboard is still in the page: one undo takes all of it back.
      await page.keyboard.press('Control+z')
      await soon(async () => expect(await heading.innerText()).toBe(HEADING))
      await soon(() => expect(settingsOf(saved.draft, 'hero').heading).toBe(HEADING))
      expect(await page.getByRole('button', { name: 'Αναίρεση' }).first().isDisabled()).toBe(true)

      // Enter on the text last pressed; Esc after a pause leaves nothing behind.
      await page.keyboard.press('Enter')
      await box(canvas).waitFor()
      await page.keyboard.type('!!')
      await page.getByRole('treeitem', { name: new RegExp(`^${HEADING}!!`) }).waitFor()
      await page.keyboard.press('Escape')
      expect(await heading.innerText()).toBe(HEADING)
      await page.getByRole('treeitem', { name: new RegExp(`^${HEADING}(?!!)`) }).waitFor()
      expect(await page.getByRole('button', { name: 'Αναίρεση' }).first().isDisabled()).toBe(true)
      await visitor.close()
    }, 60000)

    it('starts a link that has the section\'s own words empty, and goes nowhere at a press in it', async () => {
      const { visitor, page, canvas, saved } = await openHome(design)
      const link = canvas.getByText(CONTACT)

      await typeOver(canvas, link)
      expect(await box(canvas).textContent()).toBe('')
      expect(await box(canvas).getAttribute('aria-placeholder')).toBe(CONTACT)
      await page.keyboard.type('Γράψε μας')
      await box(canvas).click()
      await page.keyboard.press('End')
      await page.keyboard.type(' εδώ')
      await page.keyboard.press('Enter')

      await soon(() => expect(saved.draft!.sections.questions!.blocks!['questions-contactButton']!.settings).toEqual({ label: 'Γράψε μας εδώ' }))
      await canvas.getByRole('link', { name: 'Γράψε μας εδώ' }).waitFor()
      expect(new URL(page.url()).searchParams.get('doc')).toBe('template:home')
      await visitor.close()
    }, 60000)

    it('writes the language being edited, and leaves the store\'s own alone', async () => {
      const { visitor, page, canvas, heading, saved } = await openHome(design, '&locale=en')

      await typeOver(canvas, heading)
      // Nothing is translated yet: the page draws the Greek, which is only the hint.
      expect(await box(canvas).textContent()).toBe('')
      expect(await box(canvas).getAttribute('aria-placeholder')).toBe(HEADING)
      await page.keyboard.type('Energy all day')
      await page.keyboard.press('Enter')

      await soon(() => expect(saved.i18n).toEqual({ en: { hero: { '/heading': 'Energy all day' } } }))
      expect(settingsOf(saved.draft, 'hero').heading).toBe(HEADING)
      await soon(async () => expect(await heading.innerText()).toBe('Energy all day'))
      await visitor.close()
    }, 60000)

    it('waits for a letter being composed, and keeps it', async () => {
      const { visitor, page, canvas, heading, saved } = await openHome(design)
      const sent: string[] = []
      await page.exposeFunction('heard', (value: string) => sent.push(value))
      await page.evaluate(() => window.addEventListener('message', ({ data }) => data.type === 'edit' && (window as unknown as { heard: (value: string) => void }).heard(data.value)))
      await typeOver(canvas, heading)
      await page.keyboard.press('Control+a')
      await page.keyboard.type('Καλημ')
      await soon(() => expect(sent).toEqual(['Καλημ']))

      const keyboard = await visitor.newCDPSession(page)
      await keyboard.send('Input.imeSetComposition', { text: '΄', selectionStart: 1, selectionEnd: 1 })
      expect(await box(canvas).textContent()).toBe('Καλημ΄')
      // A timer of a pause's length, set in the page now, runs after any the page itself had set for the half letter.
      await canvas.locator('body').evaluate((_, pause) => new Promise(resolve => setTimeout(resolve, pause)), BUILDER_CANVAS_EDIT_PAUSE_MS)
      expect(sent).toEqual(['Καλημ'])
      await keyboard.send('Input.insertText', { text: 'έ' })
      await page.keyboard.type('ρα')
      await page.keyboard.press('Enter')

      await soon(() => expect(settingsOf(saved.draft, 'hero').heading).toBe('Καλημέρα'))
      expect(sent.at(-1)).toBe('Καλημέρα')
      await visitor.close()
    }, 60000)
  })
})

// One after the other: a browser has one clipboard.
describe.each(DESIGNS)('a paste over a text of the home page, in the design %s', (design) => {
  it('takes a paste as text alone, stops at the limit, and takes lines where the text has several', async () => {
    const { visitor, page, canvas, heading, saved } = await openHome(design)
    await copyHtml(page, '<b onclick="alert(1)">Έντονα</b><img src=x onerror=alert(1)>', 'Έντονα\nγράμματα')

    await typeOver(canvas, heading)
    await page.keyboard.press('Control+a')
    await page.keyboard.press('Control+v')
    expect(await box(canvas).innerHTML()).toBe('Έντονα γράμματα')
    await page.keyboard.press('Control+a')
    await copyHtml(page, 'x', 'Α'.repeat(1000))
    await heading.locator('[data-builder-edited]').click()
    await page.keyboard.press('Control+a')
    await page.keyboard.press('Control+v')
    await page.getByRole('region', { name: 'Προεπισκόπηση' }).getByText(/^Το κείμενο χωράει έως \d+ χαρακτήρες\.$/).waitFor()
    const most = (await box(canvas).textContent())!.length
    await page.keyboard.type('Β')
    expect(await box(canvas).textContent()).toBe('Α'.repeat(most))
    await page.keyboard.press('Escape')

    // The body is drawn as paragraphs with strong words: it is typed over whole.
    const story = canvas.locator('[data-builder-node="story"]')
    await typeOver(canvas, story.getByText('Δεύτερη με'))
    expect(await box(canvas).evaluate(element => element.textContent)).toBe(BODY)
    await page.keyboard.press('Control+End')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Τρίτη.')
    await story.locator('h2').click()
    await soon(() => expect(settingsOf(saved.draft, 'story').body).toBe(`${BODY}\nΤρίτη.`))
    await soon(async () => expect(await story.locator('strong').first().innerText()).toBe('έμφαση'))
    expect(settingsOf(saved.draft, 'hero').heading).toBe(HEADING)
    await visitor.close()
  }, 60000)
})

it('asks the store for nothing it cannot answer, and nothing fails', () => {
  expect([...faults]).toEqual([])
})
