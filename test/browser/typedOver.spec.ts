import type { FrameLocator, Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { atRest } from './atRest'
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

const LONG = 'Στέλνουμε σε όλη την Ελλάδα με κούριερ. '.repeat(30).trim()
/** A home page to scroll: a section higher than the preview, and one with a question open above the others. */
const TALL: BuilderDocument = {
  sections: {
    hero: HOME.sections.hero!,
    story: { type: 'media_text@5', settings: { heading: 'Πώς ξεκινήσαμε', body: LONG }, blocks: { 'story-image': { type: 'image@1', settings: {} }, 'story-primaryButton': { type: 'button@1', settings: {} } }, blockOrder: ['story-image', 'story-primaryButton'] },
    questions: {
      type: 'faq@3',
      settings: { heading: 'Ερωτήσεις' },
      blocks: {
        'q1': { type: 'faq_item@1', settings: { question: 'Πότε στέλνετε;', answer: 'Σε δύο μέρες.' } },
        'q2': { type: 'faq_item@1', settings: { question: 'Πού στέλνετε;', answer: 'Παντού.' } },
        'q3': { type: 'faq_item@1', settings: { question: 'Πώς πληρώνω;', answer: 'Με κάρτα.' } },
        'questions-contactButton': { type: 'button@1', settings: {} },
      },
      blockOrder: ['q1', 'q2', 'q3', 'questions-contactButton'],
    },
    end: { type: 'media_text@5', settings: { heading: 'Πού είμαστε', body: LONG }, blocks: { 'end-image': { type: 'image@1', settings: {} }, 'end-primaryButton': { type: 'button@1', settings: {} } }, blockOrder: ['end-image', 'end-primaryButton'] },
  },
  order: ['hero', 'story', 'questions', 'end'],
}

/** Opens the editor on the home page of a store, once its preview is drawn; `before` readies the browser. */
async function openEditor(design: Design, query: string, before?: (page: Page) => Promise<unknown>) {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  await visitor.grantPermissions(['clipboard-read', 'clipboard-write'])
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  await before?.(page)
  await page.goto(storefront.url(design, `/_builder?ticket=once&doc=template:home${query}`))
  // The preview comes with that notice over it, and nothing is there yet as the editor starts.
  await page.locator('iframe').waitFor()
  await page.getByText('Η προεπισκόπηση σχεδιάζεται…').waitFor({ state: 'detached' })
  return { visitor, page, canvas: page.frameLocator('iframe') }
}

/** Opens it on a home page as it was saved, with the title of its hero. */
async function openHome(design: Design, query = '', home = HOME, before?: (page: Page) => Promise<unknown>) {
  const saved = Object.assign(editedPage(design, 'home'), { revision: 1, draft: home, published: home, i18n: {}, saves: [] })
  const opened = await openEditor(design, query, before)
  const heading = opened.canvas.locator('[data-builder-node="hero"] h1')
  await heading.waitFor()
  return { ...opened, heading, saved }
}

/** Opens it on the home page to scroll, with what finds, moves and presses its parts. */
async function openTall(design: Design, query: string) {
  const opened = await openHome(design, query, TALL)
  const { page, canvas } = opened
  const frame = (await (await page.locator('iframe').elementHandle())!.contentFrame())!
  const middle = await frame.evaluate(() => window.innerHeight / 2)
  const title = (id: string) => canvas.locator(`[data-builder-node="${id}"] [data-builder-text="/heading"]`)
  const section = (id: string) => canvas.locator(`[data-builder-node="${id}"] > *`).first()
  const scrollTo = async (text: Locator, top: number) => {
    await text.evaluate((element, top) => window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - top, behavior: 'instant' }), top)
    // A store's header may come or go with the scroll.
    await atRest(frame)
  }
  /** Where the page can be pressed, between what the store keeps at the top of the preview and at its foot. */
  const open = () => frame.evaluate(() => {
    const free = (y: number) => document.elementFromPoint(40, y)?.closest('#main-content')
    let [top, foot] = [window.innerHeight / 2, window.innerHeight / 2]
    while (free(top - 1)) top--
    while (free(foot + 1)) foot++
    return { top, foot }
  })
  /** Presses a text, and gives where; `picked` is outlined and everything stands still. */
  const press = async (text: Locator, picked: Locator) => {
    const { x, y, width, height } = (await text.boundingBox())!
    const at = [x + Math.min(width / 2, 60), y + Math.min(height / 2, 12)] as const
    await page.mouse.click(...at)
    await soon(async () => {
      const [outline, drawn] = await Promise.all([page.locator('[data-builder-outline="selected"]').boundingBox(), picked.boundingBox()])
      expect(Math.abs(outline!.y - drawn!.y)).toBeLessThan(1)
      expect(Math.abs(outline!.height - drawn!.height)).toBeLessThan(1)
    })
    await atRest(frame)
    await atRest(page)
    return at
  }
  return { ...opened, frame, middle, title, section, scrollTo, open, press }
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

    // A person's second press comes when the editor has long answered the first: with what it shows of the pick,
    // and with what the pick opened and shut on the page.
    it.each([['a desk', ''], ['a phone', '&device=phone']])('on %s: is the one of the first press, as late as the second comes', async (_frame, query) => {
      const { visitor, page, canvas, saved, title, section, scrollTo, open, middle, press } = await openTall(design, query)
      const question = (at: number) => canvas.locator('[data-builder-node="questions"] [data-builder-text="/question"]').nth(at)
      const item = (at: number) => canvas.locator('[data-builder-node="questions"] [data-builder-items] > *').nth(at)
      /** Types over a text pressed twice, and gives where it stood meanwhile. */
      const pressTwice = async (text: Locator, picked: Locator, words: string) => {
        await page.mouse.move(...await press(text, picked))
        await page.mouse.down({ clickCount: 2 })
        await page.mouse.up({ clickCount: 2 })
        await box(canvas).waitFor({ state: 'attached' })
        expect(await box(canvas).textContent()).toBe(words)
        const stood = await text.boundingBox()
        // The page is drawn again once a text ends, and shows its section then.
        const drawn = page.evaluate(() => new Promise<void>(resolve => window.addEventListener('message', function heard({ data }) {
          if (data.type !== 'drawn') return
          window.removeEventListener('message', heard)
          resolve()
        })))
        await page.keyboard.press('Escape')
        await box(canvas).waitFor({ state: 'detached' })
        await drawn
        return stood
      }

      // Most of the section is under the foot of the preview.
      await scrollTo(title('questions'), (await open()).foot - 40)
      const pressed = await title('questions').boundingBox()
      expect(await pressTwice(title('questions'), section('questions'), 'Ερωτήσεις')).toEqual(pressed)
      // One question opens as it is picked, and shuts the one above it.
      await scrollTo(question(0), middle)
      await press(question(0), item(0))
      await pressTwice(question(2), item(2), 'Πώς πληρώνω;')
      // The toolbar of a section higher than the preview stands in it, where its title is.
      await scrollTo(title('story'), middle)
      await scrollTo(title('story'), (await open()).top)
      await pressTwice(title('story'), section('story'), 'Πώς ξεκινήσαμε')
      expect(saved.saves).toEqual([])
      await visitor.close()
    }, 60000)

    it.each([['a desk', ''], ['a phone', '&device=phone']])('on %s: is in sight once its section is picked in the outline or with a key, wherever it was pressed', async (_frame, query) => {
      const { visitor, page, canvas, frame, title, section, scrollTo, open, press } = await openTall(design, query)
      const top = (text: Locator) => text.evaluate(element => element.getBoundingClientRect().top)

      const { foot } = await open()
      await scrollTo(title('questions'), foot - 40)
      await press(title('questions'), section('questions'))
      expect(await top(title('questions'))).toBeCloseTo(foot - 40, 0)
      await page.getByRole('treeitem', { name: /^Ερωτήσεις/ }).click()
      await soon(async () => expect(await top(title('questions'))).toBeLessThan(foot / 2))

      // The click that Enter makes on a link is at the corner of the page.
      const link = canvas.locator('[data-builder-node="hero-primaryButton"]')
      await scrollTo(link, -200)
      await link.evaluate(element => (element.closest('a') ?? element.querySelector('a'))!.focus({ preventScroll: true }))
      expect(await top(link)).toBeCloseTo(-200, 0)
      await page.keyboard.press('Enter')
      await soon(async () => expect(await top(link)).toBeGreaterThanOrEqual(0))
      await atRest(frame)
      expect(await top(link)).toBeGreaterThanOrEqual((await open()).top - 1)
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
      const { visitor, page, canvas, heading, saved } = await openHome(design, '', HOME, page => page.clock.install())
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
      // A pause goes by, in the page and in the editor, and whatever it said has arrived before a word sent after it.
      await page.clock.runFor(BUILDER_CANVAS_EDIT_PAUSE_MS)
      await canvas.locator('body').evaluate(() => window.parent.postMessage({ type: 'edit', value: 'after the pause' }))
      await soon(() => expect(sent).toHaveLength(2))
      expect(sent).toEqual(['Καλημ', 'after the pause'])
      await keyboard.send('Input.insertText', { text: 'έ' })
      await page.keyboard.type('ρα')
      await page.keyboard.press('Enter')

      await soon(() => expect(settingsOf(saved.draft, 'hero').heading).toBe('Καλημέρα'))
      expect(sent.at(-1)).toBe('Καλημέρα')
      await visitor.close()
    }, 60000)

    it('gives up a letter composed into a full title, and none of the title', async () => {
      const full = `${'Α'.repeat(100)}${'Ω'.repeat(100)}`
      const home = structuredClone(HOME)
      home.sections.hero!.settings.heading = full
      const { visitor, page, canvas, heading, saved } = await openHome(design, '', home)
      const keyboard = await visitor.newCDPSession(page)
      const cursor = () => box(canvas).evaluate(() => {
        const { startContainer, startOffset, collapsed } = getSelection()!.getRangeAt(0)
        return collapsed && startContainer.nodeType === Node.TEXT_NODE && startOffset
      })
      const compose = async (text: string) => {
        await keyboard.send('Input.imeSetComposition', { text: '΄', selectionStart: 1, selectionEnd: 1 })
        await keyboard.send('Input.insertText', { text })
      }

      await typeOver(canvas, heading)
      await page.keyboard.press('Control+Home')
      for (let place = 0; place < 100; place++) await page.keyboard.press('ArrowRight')
      await compose('ά')
      expect(await box(canvas).textContent()).toBe(full)
      expect(await cursor()).toBe(100)
      await page.getByRole('region', { name: 'Προεπισκόπηση' }).getByText('Το κείμενο χωράει έως 200 χαρακτήρες.').waitFor()

      // Over two letters there is room for two, and the cursor is where the next one goes.
      await page.keyboard.press('Shift+ArrowRight')
      await page.keyboard.press('Shift+ArrowRight')
      await compose('άέή')
      expect(await box(canvas).textContent()).toBe(`${'Α'.repeat(100)}άέ${'Ω'.repeat(98)}`)
      expect(await cursor()).toBe(102)
      await page.keyboard.press('Enter')
      await soon(() => expect(settingsOf(saved.draft, 'hero').heading).toBe(`${'Α'.repeat(100)}άέ${'Ω'.repeat(98)}`))
      await visitor.close()
    }, 60000)

    it('keeps the browser\'s own undo when a full title takes no more', async () => {
      const { visitor, page, canvas, heading } = await openHome(design)
      await typeOver(canvas, heading)
      await page.keyboard.press('Control+End')
      await page.keyboard.type('a'.repeat(200 - HEADING.length))
      await page.keyboard.type('b')
      expect(await box(canvas).textContent()).toHaveLength(200)

      await page.keyboard.press('Control+z')
      expect(await box(canvas).textContent()).toBe(HEADING)
      await visitor.close()
    }, 60000)

    it('keeps the height of a line when it is emptied, in a title, a link and a text of several lines', async () => {
      const { visitor, page, canvas } = await openHome(design)
      /** How tall the text is, and the section it stands in. */
      const heights = (text: Locator) => text.evaluate(element => [element, element.closest('section')!].map(part => part.getBoundingClientRect().height))
      const empty = async (text: Locator) => {
        await typeOver(canvas, text)
        await page.keyboard.press('Control+a')
        await page.keyboard.press('Backspace')
        expect(await box(canvas).textContent()).toBe('')
        const emptied = await heights(text)
        await page.keyboard.press('Escape')
        await box(canvas).waitFor({ state: 'detached' })
        return emptied
      }

      // A text of one line takes the room it took, so nothing on the page moves.
      for (const mark of ['hero"] h1', 'hero"] [data-builder-text="/subheading"]', 'hero-primaryButton"]', 'questions-contactButton"]']) {
        const text = canvas.locator(`[data-builder-node="${mark}`)
        const before = await heights(text)
        expect(await empty(text)).toEqual(before)
      }
      const body = canvas.locator('[data-builder-node="story"] p[data-builder-text="/body"]').last()
      const [line] = await heights(body)
      expect((await empty(body))[0]).toBe(line)
      await visitor.close()
    }, 60000)

    it('is a stop of the keyboard at the width that draws it, the words of a form\'s button at the button', async () => {
      const home: BuilderDocument = {
        sections: {
          posts: {
            type: 'blog_posts_grid@5',
            settings: { look: 'bold', heading: 'Τα νέα μας', subheading: 'Κάθε εβδομάδα', posts: { mode: 'filter', ordering: 'newest', limit: 3 } },
            blocks: { 'posts-seeAllButton': { type: 'button@1', settings: {} } },
            blockOrder: ['posts-seeAllButton'],
          },
          news: { type: 'newsletter_signup@3', settings: { heading: 'Newsletter μας', buttonText: 'Εγγραφή' } },
        },
        order: ['posts', 'news'],
      }
      const saved = Object.assign(editedPage(design, 'home'), { revision: 1, draft: home, published: home, i18n: {}, saves: [] })
      const { visitor, page, canvas } = await openEditor(design, '&device=phone&node=template:home/posts')
      const stops = () => canvas.locator('[data-builder-node="posts"] [data-builder-text][tabindex="0"]').evaluateAll(texts => texts.map(text => text.getAttribute('data-builder-text')))
      // A phone draws no line under the heading of a bold band.
      await soon(async () => expect(await stops()).toEqual(['/heading']))
      await page.getByRole('button', { name: 'Υπολογιστής' }).click()
      await soon(async () => expect(await stops()).toEqual(['/heading', '/subheading']))
      await page.getByRole('button', { name: 'Κινητό' }).click()
      await soon(async () => expect(await stops()).toEqual(['/heading']))

      const send = canvas.locator('[data-builder-node="news"] button[type="submit"]')
      await send.focus()
      await page.keyboard.press('Enter')
      await canvas.locator('[data-builder-node="news"] h2[tabindex="0"]').waitFor()
      await page.keyboard.press('Enter')
      await box(canvas).waitFor()
      expect(await box(canvas).textContent()).toBe('Εγγραφή')
      await page.keyboard.press('Control+a')
      await page.keyboard.type('Γράψε με')
      await page.keyboard.press('Enter')
      await soon(() => expect(settingsOf(saved.draft, 'news')).toEqual({ heading: 'Newsletter μας', buttonText: 'Γράψε με' }))
      await visitor.close()
    }, 60000)

    it('is reached, written and left with the keyboard alone, in Greek', async () => {
      const { visitor, page, canvas, heading, saved } = await openHome(design)
      const keyboard = await visitor.newCDPSession(page)
      /** Ctrl with the key of a Latin letter, on a keyboard that types Greek. */
      const greek = async (key: string, code: string) => {
        for (const type of ['rawKeyDown', 'keyUp'] as const) await keyboard.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: code.charCodeAt(3), modifiers: 2 })
      }
      /** Goes on with Tab until the focus in the page is on the text of a setting. */
      const tabTo = async (pointer: string) => {
        const on = () => canvas.locator('body').evaluate(() => document.activeElement?.getAttribute('data-builder-text'))
        for (let press = 0; press < 60 && await on() !== pointer; press++) await page.keyboard.press('Tab')
        expect(await on()).toBe(pointer)
      }

      // The section is chosen in the outline, and its texts are the stops of the page.
      await page.getByRole('treeitem', { name: new RegExp(`^${HEADING}`) }).focus()
      await page.keyboard.press('Enter')
      await canvas.locator('h1[tabindex="0"]').waitFor()
      await tabTo('/heading')
      await page.keyboard.press('Enter')
      await box(canvas).waitFor()
      await page.keyboard.press('Control+a')
      await page.keyboard.type('Νέα')
      await page.keyboard.press('Enter')
      await soon(() => expect(settingsOf(saved.draft, 'hero').heading).toBe('Νέα'))
      expect(await heading.evaluate(element => element === document.activeElement)).toBe(true)

      // The next text is one Tab on; it has several lines, and Tab keeps it.
      await tabTo('/subheading')
      await page.keyboard.press('Enter')
      await box(canvas).waitFor()
      await page.getByRole('region', { name: 'Προεπισκόπηση' }).getByText('Tab ή κλικ έξω από το κείμενο για τέλος').waitFor()
      await page.keyboard.press('Control+End')
      await page.keyboard.press('Enter')
      await page.keyboard.type('γρήγοροι')
      await page.keyboard.press('Tab')
      expect(await box(canvas).count()).toBe(0)
      await soon(() => expect(settingsOf(saved.draft, 'hero').subheading).toBe('Φορτιστές και καλώδια\nγρήγοροι'))

      // Undone from the page and from the editor around it, by the key that types ζ.
      await greek('ζ', 'KeyZ')
      await soon(() => expect(settingsOf(saved.draft, 'hero').subheading).toBe('Φορτιστές και καλώδια'))
      await page.getByRole('treeitem', { name: /^Νέα/ }).focus()
      await greek('ζ', 'KeyZ')
      await soon(() => expect(settingsOf(saved.draft, 'hero').heading).toBe(HEADING))
      await greek('κ', 'KeyK')
      await soon(async () => expect(await page.getByRole('tab', { name: 'Βοηθός' }).getAttribute('aria-selected')).toBe('true'))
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
