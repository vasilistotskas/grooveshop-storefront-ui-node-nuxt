import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Page } from 'playwright-core'
import type { BuilderNode } from '../../shared/types/builder'
import { elementPages, findings, misfits, node, pageOpener, section } from './elementPages'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The elements that show data a merchant typed (a table, a chart, a tree, the
 * bars) and the ones that move (a carousel, a moving row), as a visitor gets
 * them in every design.
 */
const WIDTHS = [320, 390, 768, 1280]
const COLOURS = [undefined, 'secondary', 'success', 'info', 'warning', 'error', 'neutral']
const LONG = 'Ηλεκτροεγκεφαλογραφήματα και δωρεάν αποστολή σε όλη την Ελλάδα '.repeat(4)
const SENTENCE = LONG.slice(0, 200).trim()
const WORD = SENTENCE.replaceAll(' ', '')

const cells = (texts: string[]) => ({ cells: Object.fromEntries(texts.map((text, at) => [`c${at + 1}`, text])) })
const table = (columns: string[], rows: string[][]) => node('table', { caption: 'Μετρήσεις' }, [...columns.map((label, at) => node('table_column', { label, ...(at > 0 && { align: 'end' }) })), ...rows.map(row => node('table_row', cells(row)))])
const SIZES = table(['Μέγεθος', 'Στήθος', 'Μέση'], [['S', '88 cm', '70 cm'], ['M', '92 cm', '74 cm']])
const WIDE = table(Array.from({ length: 8 }, (_, at) => `Στήλη ${at + 1}`), [Array.from({ length: 8 }, () => 'Κείμενο')])
const chart = (settings: Record<string, unknown> = {}, names = ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ']) => node('chart', { ariaLabel: 'Πωλήσεις ανά μήνα', ...settings }, [
  node('chart_series', { label: 'Πωλήσεις' }), node('chart_series', { label: 'Επιστροφές', color: 'warning' }),
  ...names.map((label, at) => node('chart_point', { label, values: { v1: 1000 + at * 250.5, v2: 40 - at * 10 } })),
])
const tree = (names = ['Μεγέθη', 'Υλικά']) => node('tree', { label: 'Οδηγός' }, [
  node('tree_item', { label: names[0], defaultExpanded: true, icon: 'i-lucide-shield-check' }, [node('tree_item', { label: names[1], to: { route: '/products' } }), node('tree_item', { label: 'Χωρίς σελίδα' })]),
  node('tree_item', { label: 'Κλειστό' }, [node('tree_item', { label: 'Μέσα' })]),
])
const progress = (settings: Record<string, unknown> = {}) => node('progress', { label: 'Συγκεντρώθηκαν', modelValue: 62, ...settings })
const shares = (settings: Record<string, unknown> = {}, names = ['Βαμβάκι', 'Ελαστάνη']) => node('progress_group', { status: true, ...settings }, names.map((label, at) => node('progress_group_item', { label, value: at === 0 ? 80 : 20, ...(at > 0 && { color: 'info' }) })))
const link = (label: string) => node('link', { label, to: { route: '/products' } })
const marquee = (settings: Record<string, unknown> = {}) => node('marquee', settings, [node('badge', { label: 'Νέα συλλογή' }), link('Προσφορές'), node('user', { name: 'Άννα', to: { route: '/products' } })])
const card = (title: string) => node('card', { title }, [node('button', { label: 'Δείτε', to: { route: '/products' } })])
const carousel = (settings: Record<string, unknown> = {}) => node('carousel', { label: 'Προτάσεις', ...settings }, ['Πρώτη', 'Δεύτερη', 'Τρίτη', 'Τέταρτη'].map(card))
const upright = { orientation: 'vertical' }

const PAGES: Record<string, () => Record<string, BuilderNode>> = {
  data: () => section([SIZES, WIDE, chart(), chart({ type: 'bar', stacked: true }), chart({ type: 'area', curve: 'monotone' }), chart({ type: 'donut' }), tree(), progress(), progress(upright), shares(), shares(upright)]),
  moving: () => section([marquee(), marquee(upright), carousel(), carousel({ dots: true, columns: 3 }), carousel({ autoplay: true, loop: true }), carousel(upright),
    node('page_logos', { title: 'Μάρκες', marquee: true }, [node('page_logo', { src: 1, alt: 'Acme' }), node('page_logo', { src: 1, alt: 'Volt' })])]),
  long: () => section([table([SENTENCE, WORD], [[SENTENCE, WORD]]), chart({ type: 'bar' }, [SENTENCE, WORD]), tree([SENTENCE, WORD]), progress({ label: WORD }), shares({}, [SENTENCE, WORD]), carousel({ label: SENTENCE })]),
  narrow: () => section([node('page_grid', { columns: 4 }, [WIDE, chart(), carousel({ columns: 4 }), marquee()].map(held => node('card', { title: 'Κάρτα' }, [held])))]),
  colours: () => section(COLOURS.flatMap(color => [progress({ color }), shares({ color })])),
  ink: () => section([SIZES, chart(), tree(), progress(), shares(), marquee(), carousel({ dots: true })], { surface: 'ink' }),
  muted: () => section([SIZES, chart(), tree(), progress(), shares(), marquee(), carousel({ dots: true })], { surface: 'muted' }),
  hovered: () => section([marquee({ pauseOnHover: true })]),
  spaced: () => section(['none', 'xl'].map(gap => node('marquee', { style: { content: { gap } } }, ['α', 'β'].map(label => node('badge', { label: `${label} ${gap}` }))))),
}

let storefront: Storefront
const onPage = pageOpener(() => storefront)
beforeAll(async () => {
  storefront = await startStorefront({ upstream: elementPages(PAGES) })
})
afterAll(async () => {
  await storefront?.stop()
})

const chartsDrawn = (page: Page) => page.waitForFunction(() => [...document.querySelectorAll('.ts-chart')].every(chart => chart.closest('[data-slot="root"]')!.hasAttribute('data-measured')))
/** Until an element has started: each is answered by its own script. */
const until = (check: () => Promise<void>) => vi.waitFor(check, { timeout: 10000, interval: 200 })

describe.concurrent.each(DESIGNS)('the data elements in the design %s', (design) => {
  it.each(['data', 'moving', 'long', 'narrow'].flatMap(name => WIDTHS.map(width => [name, width] as const)))('keep to their place with every word in sight, %s at %i px', async (name, width) => {
    expect(await onPage(design, name, { width }, async (page) => {
      await chartsDrawn(page)
      return misfits(page)
    })).toEqual({ width, past: [], cut: [] })
  })

  it.each((['light', 'dark'] as const).flatMap(scheme => ['data', 'moving', 'colours', 'ink', 'muted'].map(name => [name, scheme] as const)))('have no accessibility finding, %s on a %s page', async (name, colorScheme) => {
    expect(await onPage(design, name, { width: 1280, colorScheme }, findings)).toEqual([])
  })

  it('a table wider than a phone scrolls in its own place, by the keyboard too', async () => {
    const tables = (page: Page) => page.evaluate(() => [...document.querySelectorAll('table[data-slot="base"]')]
      .map(table => table.closest('.overflow-x-auto')!).map(box => [box.scrollWidth > box.clientWidth, box.getAttribute('role'), box.getAttribute('aria-label'), box.getAttribute('tabindex')]))

    await onPage(design, 'data', { width: 390 }, page => until(async () => expect(await tables(page)).toEqual([[false, null, null, null], [true, 'region', 'Μετρήσεις', '0']])))
  })

  it('a chart is as wide as its place, and gives its numbers at a press', async () => {
    const [sizes, numbers] = await onPage(design, 'data', { width: 390 }, async (page) => {
      await chartsDrawn(page)
      const sizes = await page.evaluate(() => [...document.querySelectorAll('.ts-chart')].map(chart => Math.round(chart.getBoundingClientRect().width) === Math.round(chart.closest('[data-slot="root"]')!.getBoundingClientRect().width)))
      await page.getByText('Δείτε τους αριθμούς').first().click()
      return [sizes, await page.locator('details[open] tbody tr').first().innerText()] as const
    })

    expect(sizes).toEqual([true, true, true, true])
    expect(numbers.split(/\s+/)).toEqual(['Ιαν', '1.000', '40'])
  })

  it.each(['light', 'dark'] as const)('the texts of a chart are drawn in full in the colour of a quiet text, %s', async (colorScheme) => {
    const texts = await onPage(design, 'data', { width: 1280, colorScheme }, async (page) => {
      await chartsDrawn(page)
      return page.evaluate(() => {
        const quiet = getComputedStyle(document.querySelector('details')!).color
        return [...new Set([...document.querySelectorAll('.ts-chart text')].map(text => `${getComputedStyle(text).fill === quiet} ${getComputedStyle(text).fillOpacity}`))]
      })
    })
    expect(texts).toEqual(['true 1'])
  })

  it('a moving row moves, stops at its button, and stands whole and still for who asked for less motion', async () => {
    const states = (page: Page) => page.evaluate(() => document.querySelector('[data-slot="content"]')!.getAnimations().map(({ playState }) => playState))
    const seen = await onPage(design, 'moving', { width: 390, reducedMotion: 'no-preference' }, async (page) => {
      const before = await states(page)
      const button = page.locator('[data-slot="root"]:has(> [data-slot="content"]) + button').first()
      await until(async () => {
        if (await button.innerText() === 'Παύση') await button.click()
        expect(await button.innerText()).toBe('Συνέχεια')
      })
      expect(await states(page)).toEqual(['paused'])
      return before
    })
    expect(seen).toEqual(['running'])

    const calm = await onPage(design, 'moving', { width: 390 }, page => page.evaluate(() => {
      const [first, ...copies] = [...document.querySelector('[data-slot="content"]')!.parentElement!.children]
      return [first!.getAnimations().length, copies.filter(copy => copy.checkVisibility()).length, [...first!.children].every(held => held.getBoundingClientRect().right <= innerWidth)]
    }))
    expect(calm).toEqual([0, 0, true])
  })

  it('a moving row stops under the mouse where the merchant asks for it, and while something in it has the keyboard', async () => {
    const states = await onPage(design, 'hovered', { width: 1280, reducedMotion: 'no-preference' }, async (page) => {
      const row = page.locator('[data-slot="content"]').first()
      const state = () => row.evaluate(node => node.getAnimations().map(({ playState }) => playState)[0])
      const before = await state()
      await row.locator('..').hover()
      const under = await state()
      await page.mouse.move(0, 0)
      const after = await state()
      await row.locator('a').first().focus()
      return [before, under, after, await state()]
    })
    expect(states).toEqual(['running', 'paused', 'running', 'paused'])
  })

  it('the keyboard meets what a moving row holds once', async () => {
    const stops = (page: Page) => page.evaluate(() => {
      const row = document.querySelector('[data-slot="content"]')!.parentElement!
      return [[...row.querySelectorAll('a')].filter(link => link.tabIndex >= 0).length, row.querySelectorAll('[inert]').length]
    })
    await onPage(design, 'moving', { width: 1280 }, page => until(async () => expect(await stops(page)).toEqual([2, 0])))
  })

  it('a carousel shows one slide on a phone and as many as chosen on a desk, and moves at its arrows', async () => {
    const inSight = (page: Page, at: number) => page.evaluate((index) => {
      const viewport = document.querySelectorAll('[data-slot="viewport"]')[index]!
      const box = viewport.getBoundingClientRect()
      return [...viewport.querySelectorAll('[data-slot="item"]')].filter(item => item.getBoundingClientRect().left >= box.left - 20 && item.getBoundingClientRect().right <= box.right + 1).map(item => item.textContent.trim().split(/\s|Δείτε/)[0])
    }, at)
    expect(await onPage(design, 'moving', { width: 390 }, page => inSight(page, 1))).toHaveLength(1)
    expect(await onPage(design, 'moving', { width: 1280 }, page => inSight(page, 1))).toHaveLength(3)

    await onPage(design, 'moving', { width: 390 }, async (page) => {
      expect(await inSight(page, 0)).toEqual(['Πρώτη'])
      // The arrow answers once the carousel has started.
      await page.locator('[data-slot="next"]').first().click()
      await until(async () => expect(await inSight(page, 0)).toEqual(['Δεύτερη']))
    })
  })

  it('a moving row leaves the space a merchant chose, also from its end to its start again', async () => {
    const spaces = await onPage(design, 'spaced', { width: 1280, reducedMotion: 'no-preference' }, page => page.evaluate(() => [...document.querySelectorAll('[data-slot="content"]:first-child')].map(row => [getComputedStyle(row).columnGap, getComputedStyle(row.parentElement!).columnGap])))
    expect(spaces).toEqual([['0px', '0px'], ['48px', '48px']])
  })
})
