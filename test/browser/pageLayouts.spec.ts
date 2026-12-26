import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Page } from 'playwright-core'
import type { BuilderNode } from '../../shared/types/builder'
import { elementPages, findings, misfits, node, pageOpener, section } from './elementPages'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/** The elements made of Nuxt UI's page components, as a visitor gets them in every design: words beside elements, icons with words, the packages of a service. */
const WIDTHS = [320, 390, 768, 1280]
const LONG = 'Ηλεκτροεγκεφαλογραφήματα και δωρεάν αποστολή σε όλη την Ελλάδα '.repeat(4)
const SENTENCE = LONG.slice(0, 200).trim()
const WORD = SENTENCE.replaceAll(' ', '')

const button = (label: string) => node('button', { label, to: { route: '/products' } })
const feature = (title: string, settings: Record<string, unknown> = {}) => node('page_feature', { title, description: 'Μία γραμμή για αυτό.', icon: 'i-lucide-truck', ...settings })
const table = () => node('table', { caption: 'Χρόνοι' }, [node('table_column', { label: 'Βλάβη' }), node('table_column', { label: 'Ημέρες' }), node('table_row', { cells: { c1: 'Οθόνη', c2: '2' } })])
const sides = (settings: Record<string, unknown> = {}, beside = [table()], words = 'Επισκευές σε δύο μέρες') => node('page_section', { headline: 'Πώς δουλεύει', title: words, description: 'Φέρνετε τη συσκευή.\nΣας παίρνουμε τηλέφωνο.', ...settings },
  [...beside, node('element_slot', {}, [feature('Εγγύηση έξι μηνών'), button('Κλείστε ραντεβού')])])
const plan = (title: string, settings: Record<string, unknown> = {}, buttons = [button('Επιλογή')]) => node('pricing_plan', { title, price: '45 €', billingPeriod: 'ανά συσκευή', billingCycle: 'με ΦΠΑ', description: 'Για ό,τι δεν ανοίγει.', features: 'Έλεγχος\nΚαθαρισμός\nΑναφορά με φωτογραφίες', terms: 'Ακυρώνεται έως την προηγούμενη ημέρα.', ...settings }, buttons)
const plans = (settings: Record<string, unknown> = {}, held = [plan('Βασικό'), plan('Πλήρες', { badge: 'Το πιο δημοφιλές', highlight: true, tagline: 'Μαζί με μεταφορά' }), plan('Μόνο έλεγχος', { price: 'Κατόπιν συμφωνίας', variant: 'soft' })]) => node('pricing_plans', settings, held)
const rows = { orientation: 'vertical' }

const ALL = () => [sides(), sides({ reverse: true }), node('page_grid', { columns: 3 }, [feature('Αποστολή'), feature('Επιστροφές', { to: { route: '/products' } }), feature('Πληρωμή', { orientation: 'vertical' })]), plans(), plans(rows)]
/** What an owner has half filled in: words with nothing beside them, elements without a word, one plan of three. */
const HALF = () => [node('page_section', {}, [table()]), node('page_section', { title: 'Μόνο κείμενο', description: 'Χωρίς τίποτα δίπλα.' }), plans({}, [plan('Συμπληρωμένο'), node('pricing_plan', { title: 'Μόνο όνομα' }), node('pricing_plan')])]
const PAGES: Record<string, () => Record<string, BuilderNode>> = {
  half: () => section(HALF()),
  plain: () => section(ALL(), { heading: 'Υπηρεσίες' }),
  long: () => section([sides({ headline: SENTENCE, description: LONG }, [table()], WORD), feature(WORD, { description: SENTENCE }),
    ...[{}, rows].map(settings => plans(settings, [plan(WORD, { price: 'Κατόπιν συμφωνίας με το κατάστημα', badge: SENTENCE.slice(0, 50).trim(), features: `${SENTENCE}\n${WORD}`, billingPeriod: SENTENCE.slice(0, 50).trim(), billingCycle: WORD.slice(0, 50), tagline: WORD, terms: SENTENCE }), plan(SENTENCE)]))]),
  narrow: () => section([node('page_grid', { columns: 3 }, [sides(), plans(), plans(rows)].map(held => node('card', { title: 'Κάρτα' }, [held])))]),
  ink: () => section(ALL(), { heading: 'Υπηρεσίες', surface: 'ink' }),
  muted: () => section(ALL(), { heading: 'Υπηρεσίες', surface: 'muted' }),
  looks: () => section([plans({}, ['soft', 'subtle', undefined].map(variant => plan('Πακέτο', { variant, highlight: true }))), plans({}, [plan('Μόνο ένα')])]),
}

let storefront: Storefront
const onPage = pageOpener(() => storefront)
beforeAll(async () => {
  storefront = await startStorefront({ upstream: elementPages(PAGES) })
})
afterAll(async () => {
  await storefront?.stop()
})

/** The two sides of every `page_section`, as places on the page. */
const places = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-slot="container"]:has(> [data-slot="wrapper"])')].map((container) => {
  const [words, beside] = [...container.children].map(side => side.getBoundingClientRect())
  return beside!.top >= words!.bottom ? 'under' : beside!.left >= words!.right ? 'words left' : beside!.right <= words!.left ? 'words right' : 'over each other'
}))
/** How many plans stand in the first row of each group of them. */
const across = (page: Page) => page.evaluate(() => [...new Set([...document.querySelectorAll('[data-slot="priceWrapper"]')].map(price => price.closest('[data-slot="root"]')!.parentElement!))]
  .map(group => [...group.children].filter(plan => Math.abs(plan.getBoundingClientRect().top - group.firstElementChild!.getBoundingClientRect().top) < 2).length))

/** How much of a `page_section` each of its sides takes, of the sides that are there, in hundredths. */
const taken = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-orientation="horizontal"] > [data-slot="container"]')].map((container) => {
  const { width } = container.getBoundingClientRect()
  return [...container.children].map(side => side.getBoundingClientRect()).filter(side => side.height > 0).map(side => Math.round(side.width / width * 100))
}))
/** The width of each plan on the page. */
const planWidths = (page: Page) => page.locator('#main-content [data-slot="priceWrapper"]').evaluateAll(all => all.map(price => Math.round(price.closest('[data-slot="root"]')!.getBoundingClientRect().width)))

describe.concurrent.each(DESIGNS)('the page layouts in the design %s', (design) => {
  it.each(['plain', 'long', 'narrow', 'looks'].flatMap(name => WIDTHS.map(width => [name, width] as const)))('keep to their place with every word in sight, %s at %i px', async (name, width) => {
    expect(await onPage(design, name, { width }, misfits)).toEqual({ width, past: [], cut: [] })
  })

  it.each((['light', 'dark'] as const).flatMap(scheme => ['plain', 'ink', 'muted', 'looks'].map(name => [name, scheme] as const)))('have no accessibility finding, %s on a %s page', async (name, colorScheme) => {
    expect(await onPage(design, name, { width: 1280, colorScheme }, findings)).toEqual([])
  })

  it('stand side by side where there is room, and one under the other, words first, where there is none', async () => {
    expect(await onPage(design, 'plain', { width: 1280 }, places)).toEqual(['words left', 'words right'])
    expect(await onPage(design, 'plain', { width: 390 }, places)).toEqual(['under', 'under'])
    expect(await onPage(design, 'narrow', { width: 1280 }, places)).toEqual(['under'])
  })

  it('give the one side that has something the whole width, and a plan that is the only one filled in the width of one', async () => {
    expect(await onPage(design, 'half', { width: 1280 }, taken)).toEqual([[100], [100]])
    expect(await onPage(design, 'half', { width: 1280 }, planWidths)).toEqual([448])
  })

  it('put as many plans in a row as have room, or one under the other where the owner says so', async () => {
    expect(await onPage(design, 'plain', { width: 1280 }, across)).toEqual([3, 1])
    expect(await onPage(design, 'plain', { width: 390 }, across)).toEqual([1, 1])
  })

  it('give the button of a plan the width of the plan', async () => {
    const widths = await onPage(design, 'plain', { width: 1280 }, page => page.getByRole('link', { name: 'Επιλογή' }).evaluateAll(all => all.map(link => Math.round(link.parentElement!.getBoundingClientRect().width - link.getBoundingClientRect().width))))
    expect(widths).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('leave the page one h1 and its headings in order', async () => {
    const levels = await onPage(design, 'plain', { width: 1280 }, page => page.locator('#main-content').locator('h1, h2, h3, h4, h5, h6').evaluateAll(all => all.map(({ tagName }) => Number(tagName[1]))))
    expect(levels.filter(level => level === 1).length).toBeLessThanOrEqual(1)
    expect(levels.filter((level, at) => at > 0 && level > levels[at - 1]! + 1)).toEqual([])
    // Words with a title hold their features one level lower; plans and features in a grid stand beside them.
    expect(levels.slice(-14)).toEqual([2, 3, 4, 3, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3])
  })
})
