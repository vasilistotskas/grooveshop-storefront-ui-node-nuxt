import type { FrameLocator, Locator } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { editedGroup, editedPage, editorStoreUpstream } from './editorStore'
import { DESIGNS, faults } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'
import type { BuilderDocument } from '../../shared/types/builder'

/**
 * Texts outside a home page's own headings typed over in the real editor and
 * frame: an accordion question, a table cell, a header menu entry and a footer
 * column title, undone and saved, in Greek and in English.
 */
let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront({ upstream: editorStoreUpstream })
})

afterAll(async () => {
  await storefront?.stop()
})

const QUESTION = 'Πότε γίνεται η αποστολή;'
const CELL = 'Δωρεάν'
const HEADER_LABEL = 'Επικοινωνία'
const FOOTER_COL = 'Εταιρεία'
const FOOTER_LINK = 'Σχετικά με εμάς'

const PAGE: BuilderDocument = {
  sections: {
    questions: {
      type: 'faq@3',
      settings: { heading: 'Ερωτήσεις' },
      blocks: {
        'q1': { type: 'faq_item@1', settings: { question: QUESTION, answer: 'Σε δύο εργάσιμες.' } },
        'questions-contactButton': { type: 'button@1', settings: {} },
      },
      blockOrder: ['q1', 'questions-contactButton'],
    },
    free: {
      type: 'free_section@1',
      settings: { heading: 'Χρεώσεις' },
      blocks: {
        tbl: {
          type: 'table@1',
          settings: { caption: 'Αποστολές' },
          blocks: {
            col1: { type: 'table_column@1', settings: { label: 'Κόστος' } },
            row1: { type: 'table_row@1', settings: { cells: { c1: CELL } } },
          },
          blockOrder: ['col1', 'row1'],
        },
      },
      blockOrder: ['tbl'],
    },
  },
  order: ['questions', 'free'],
}

const HEADER: BuilderDocument = {
  sections: {
    hdr: {
      type: 'header_menu@1',
      settings: {},
      blocks: {
        hl1: { type: 'nav_link@3', settings: { label: HEADER_LABEL, to: { route: '/contact' } } },
      },
      blockOrder: ['hl1'],
    },
  },
  order: ['hdr'],
}

const FOOTER: BuilderDocument = {
  sections: {
    ftr: {
      type: 'footer_menu@1',
      settings: {},
      blocks: {
        fc1: {
          type: 'footer_column@3',
          settings: { label: FOOTER_COL },
          blocks: {
            fl1: { type: 'nav_link@3', settings: { label: FOOTER_LINK, to: { route: '/contact' } } },
          },
          blockOrder: ['fl1'],
        },
      },
      blockOrder: ['fc1'],
    },
  },
  order: ['ftr'],
}

const box = (canvas: FrameLocator) => canvas.locator('[data-builder-edited]')
const soon = (check: () => unknown) => vi.waitFor(check, { timeout: 15000, interval: 100 })

async function typeOver(canvas: FrameLocator, target: Locator) {
  await target.dblclick()
  await box(canvas).waitFor({ state: 'attached' })
  return box(canvas)
}

async function openStore(design: Design, query = '') {
  const home = Object.assign(editedPage(design, 'home'), { revision: 1, draft: structuredClone(PAGE), published: structuredClone(PAGE), i18n: {}, saves: [] })
  const header = Object.assign(editedGroup(design, 'header'), { revision: 1, draft: structuredClone(HEADER), published: structuredClone(HEADER), i18n: {}, saves: [] })
  const footer = Object.assign(editedGroup(design, 'footer'), { revision: 1, draft: structuredClone(FOOTER), published: structuredClone(FOOTER), i18n: {}, saves: [] })
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' })
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  await page.goto(storefront.url(design, `/_builder?ticket=once&doc=template:home${query}`))
  await page.getByText('Η προεπισκόπηση σχεδιάζεται…').waitFor({ state: 'detached' })
  const canvas = page.frameLocator('iframe')
  await canvas.locator('[data-builder-node="questions"]').waitFor()
  return { visitor, page, canvas, home, header, footer }
}

describe.concurrent.each(DESIGNS)('every other text typed over, in the design %s', (design) => {
  describe('in turn', { concurrent: false }, () => {
    it('types over, undoes and saves an accordion question, a table cell, a header entry and a footer title in Greek', async () => {
      const { visitor, page, canvas, home, header, footer } = await openStore(design)

      // 1. Accordion question (faq_item /question)
      const question = canvas.locator('[data-builder-text="/question"]').first()
      await typeOver(canvas, question)
      await page.keyboard.press('Control+a')
      await page.keyboard.type('Πότε παραδίδετε;')
      await page.keyboard.press('Enter')
      await soon(() => expect(home.draft!.sections.questions!.blocks!.q1!.settings.question).toBe('Πότε παραδίδετε;'))
      await page.keyboard.press('Control+z')
      await soon(() => expect(home.draft!.sections.questions!.blocks!.q1!.settings.question).toBe(QUESTION))
      await typeOver(canvas, question)
      await page.keyboard.press('Control+a')
      await page.keyboard.type('Χρόνος παράδοσης;')
      await page.keyboard.press('Enter')
      await soon(() => expect(home.draft!.sections.questions!.blocks!.q1!.settings.question).toBe('Χρόνος παράδοσης;'))

      // 2. Table cell (table_row /cells/c1 — multiline field, so Tab finishes it)
      const cell = canvas.locator('[data-builder-node="row1"][data-builder-text="/cells/c1"]').first()
      await typeOver(canvas, cell)
      await page.keyboard.press('Control+a')
      await page.keyboard.type('3 €')
      await page.keyboard.press('Tab')
      await soon(() => expect((home.draft!.sections.free!.blocks!.tbl!.blocks!.row1!.settings.cells as Record<string, string>).c1).toBe('3 €'))
      await page.keyboard.press('Control+z')
      await soon(() => expect((home.draft!.sections.free!.blocks!.tbl!.blocks!.row1!.settings.cells as Record<string, string>).c1).toBe(CELL))

      // 3. Header menu entry (nav_link /label in group:header)
      const headerLink = canvas.locator('[data-builder-node="hl1"] [data-builder-text="/label"], [data-builder-node="hl1"][data-builder-text="/label"]').locator('visible=true').first()
      await typeOver(canvas, headerLink)
      await page.keyboard.press('Control+a')
      await page.keyboard.type('Μίλησέ μας')
      await page.keyboard.press('Enter')
      await soon(() => expect(header.draft!.sections.hdr!.blocks!.hl1!.settings.label).toBe('Μίλησέ μας'))
      await page.keyboard.press('Control+z')
      await soon(() => expect(header.draft!.sections.hdr!.blocks!.hl1!.settings.label).toBe(HEADER_LABEL))

      // 4. Footer column title (or footer link in ekfyseosfyteias, whose footer has one fixed column heading)
      const isEkf = design === 'ekfyseosfyteias'
      const footerTarget = isEkf
        ? canvas.locator('[data-builder-node="fl1"] [data-builder-text="/label"], [data-builder-node="fl1"][data-builder-text="/label"]').locator('visible=true').first()
        : canvas.locator('[data-builder-node="fc1"][data-builder-text="/label"], [data-builder-node="fc1"] > [data-builder-text="/label"]').locator('visible=true').first()
      const readFooterGreek = () => isEkf
        ? footer.draft!.sections.ftr!.blocks!.fc1!.blocks!.fl1!.settings.label
        : footer.draft!.sections.ftr!.blocks!.fc1!.settings.label
      const nextFooterGreek = isEkf ? 'Ποιοι είμαστε' : 'Πληροφορίες'
      const origFooterGreek = isEkf ? FOOTER_LINK : FOOTER_COL
      await typeOver(canvas, footerTarget)
      await page.keyboard.press('Control+a')
      await page.keyboard.type(nextFooterGreek)
      await page.keyboard.press('Enter')
      await soon(() => expect(readFooterGreek()).toBe(nextFooterGreek))
      await page.keyboard.press('Control+z')
      await soon(() => expect(readFooterGreek()).toBe(origFooterGreek))
      await visitor.close()
    }, 60000)

    it('writes English translations into each document without touching the Greek draft', async () => {
      const { visitor, page, canvas, home, header, footer } = await openStore(design, '&locale=en')

      const question = canvas.locator('[data-builder-text="/question"]').first()
      await typeOver(canvas, question)
      await page.keyboard.type('When do you ship?')
      await page.keyboard.press('Enter')
      await soon(() => expect(home.i18n.en?.q1?.['/question']).toBe('When do you ship?'))
      expect(home.draft!.sections.questions!.blocks!.q1!.settings.question).toBe(QUESTION)

      const cell = canvas.locator('[data-builder-node="row1"][data-builder-text="/cells/c1"]').first()
      await typeOver(canvas, cell)
      await page.keyboard.type('Free')
      await page.keyboard.press('Tab')
      await soon(() => expect(home.i18n.en?.row1?.['/cells/c1']).toBe('Free'))
      expect((home.draft!.sections.free!.blocks!.tbl!.blocks!.row1!.settings.cells as Record<string, string>).c1).toBe(CELL)

      const headerLink = canvas.locator('[data-builder-node="hl1"] [data-builder-text="/label"], [data-builder-node="hl1"][data-builder-text="/label"]').locator('visible=true').first()
      await typeOver(canvas, headerLink)
      await page.keyboard.type('Contact')
      await page.keyboard.press('Enter')
      await soon(() => expect(header.i18n.en?.hl1?.['/label']).toBe('Contact'))
      expect(header.draft!.sections.hdr!.blocks!.hl1!.settings.label).toBe(HEADER_LABEL)

      const isEkf = design === 'ekfyseosfyteias'
      const footerTarget = isEkf
        ? canvas.locator('[data-builder-node="fl1"] [data-builder-text="/label"], [data-builder-node="fl1"][data-builder-text="/label"]').locator('visible=true').first()
        : canvas.locator('[data-builder-node="fc1"][data-builder-text="/label"], [data-builder-node="fc1"] > [data-builder-text="/label"]').locator('visible=true').first()
      const footerNodeId = isEkf ? 'fl1' : 'fc1'
      const nextFooterEn = isEkf ? 'About us' : 'Company'
      const origFooterGreek = isEkf ? FOOTER_LINK : FOOTER_COL
      const readFooterGreek = () => isEkf
        ? footer.draft!.sections.ftr!.blocks!.fc1!.blocks!.fl1!.settings.label
        : footer.draft!.sections.ftr!.blocks!.fc1!.settings.label
      await typeOver(canvas, footerTarget)
      await page.keyboard.type(nextFooterEn)
      await page.keyboard.press('Enter')
      await soon(() => expect(footer.i18n.en?.[footerNodeId]?.['/label']).toBe(nextFooterEn))
      expect(readFooterGreek()).toBe(origFooterGreek)
      await visitor.close()
    }, 60000)
  })
})

it('asks the store for nothing it cannot answer, and nothing fails', () => {
  expect([...faults]).toEqual([])
})
