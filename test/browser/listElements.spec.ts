import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { staticChildId } from '../../shared/builder/staticParts'
import type { BuilderNode } from '../../shared/types/builder'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { DESIGNS, browserStoreUpstream, sendSavedPage } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The elements drawn from a list a merchant fills, as a visitor gets them in
 * every design: as wide as their place on any screen, every word in sight,
 * readable in every colour, and worked with the keyboard.
 */
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const WIDTHS = [320, 390, 768, 1280]
const COLOURS = [undefined, 'secondary', 'success', 'info', 'warning', 'error', 'neutral']

const WORDS = 'Ηλεκτροεγκεφαλογραφήματα και δωρεάν αποστολή σε όλη την Ελλάδα '.repeat(4)

let nodes = 0
const node = (type: string, settings: Record<string, unknown> = {}, held: BuilderNode[] = []): BuilderNode => {
  const blocks = held.map((block): [string, BuilderNode] => [`n${++nodes}`, block])
  return { type: `${type}@1`, settings, ...(blocks.length > 0 && { blocks: Object.fromEntries(blocks), blockOrder: blocks.map(([id]) => id) }) }
}
/** A card is saved with its foot, whose id follows from the card's. */
const footed = (id: string, own: BuilderNode): BuilderNode => {
  const blocks = Object.fromEntries(Object.entries(own.blocks ?? {}).map(([childId, child]) => [childId, footed(childId, child)]))
  const foot = own.type === 'card@1' ? { [staticChildId(id, 'footer')]: node('element_slot') } : {}
  return { ...own, blocks: { ...blocks, ...foot }, blockOrder: [...own.blockOrder ?? [], ...Object.keys(foot)] }
}
const section = (held: BuilderNode[], settings: Record<string, unknown> = {}): Record<string, BuilderNode> => ({ section: footed('section', node('free_section', settings, held)) })
const text = (words: string) => node('text', { content: `<p>${words}</p>` })
const button = () => node('button', { label: 'Δείτε τα προϊόντα', to: { route: '/products' } })

const NAMES = ['Υλικά', 'Μεγέθη και μετρήσεις', 'Αποστολή', 'Επιστροφές', 'Εγγύηση']
const tabs = (settings: Record<string, unknown> = {}, names = NAMES) => node('tabs', settings, names.map(label => node('tabs_item', { label, content: `Κείμενο: ${label}`, icon: 'i-lucide-shield-check' }, [button()])))
const accordion = (settings: Record<string, unknown> = {}, names = NAMES) => node('accordion', settings, names.map(label => node('accordion_item', { label, content: `Κείμενο: ${label}` }, [button()])))
const stepper = (settings: Record<string, unknown> = {}, names = NAMES.slice(0, 4), content = true) => node('stepper', settings, names.map(title => node('stepper_item', { title, description: 'Μία γραμμή για αυτό', ...(content && { content: `Κείμενο: ${title}` }) })))
const timeline = (settings: Record<string, unknown> = {}, names = NAMES.slice(0, 4)) => node('timeline', settings, names.map(title => node('timeline_item', { date: 'Μάρτιος 2026', title, description: 'Μία γραμμή για αυτό', icon: 'i-lucide-shield-check' }, [button()])))
const LISTS = { accordion, stepper, tabs, timeline }
const upright = { orientation: 'vertical' }
const across = { orientation: 'horizontal' }

/** A small label as long as it may be, in words and in one. */
const LABELS = [WORDS.slice(0, 48).trim(), 'Ω'.repeat(50)]
const badged = (settings: Record<string, unknown> = {}) => node('tabs', settings, LABELS.map(badge => node('tabs_item', { label: 'Υλικά', badge, content: 'Κείμενο' })))
const SCALES = Array.from({ length: 5 }, (_, at) => `Καρτέλα ${at + 1}`)

const long = [WORDS.slice(0, 200).trim(), WORDS.slice(0, 200).trim().replaceAll(' ', ''), ...NAMES]
const PAGES: Record<string, () => Record<string, BuilderNode>> = {
  plain: () => section([tabs(), tabs({ variant: 'link' }), tabs(upright), accordion({ defaultValue: 1 }), stepper(), stepper(upright), timeline(), timeline(across)]),
  long: () => section([tabs({}, long), tabs(upright, long), tabs({ variant: 'link' }, long), accordion({ defaultValue: 1 }, long), stepper({}, long), stepper(upright, long), timeline({}, long), timeline(across, long)]),
  badged: () => section([badged(), badged({ variant: 'link' }), badged(upright)]),
  // Three steps in five tabs, and in the last of six steps.
  nested: () => section([
    node('tabs', {}, SCALES.map(label => node('tabs_item', { label }, [stepper({}, NAMES.slice(0, 3))]))),
    node('stepper', {}, ['1', '2', '3', '4', '5', '6'].map(title => node('stepper_item', { title }, [stepper({}, NAMES.slice(0, 3), false)]))),
  ]),
  // What a narrow place on a desk makes of them.
  narrow: () => section([node('page_grid', { columns: 4 }, [stepper({}, NAMES.slice(0, 4), false), timeline(across), tabs(upright), accordion()].map(list => node('card', { title: 'Κάρτα' }, [list])))]),
  colours: () => section(COLOURS.flatMap(color => [tabs({ color }), tabs({ color, variant: 'link' }), stepper({ color, defaultValue: 2 }), timeline({ color, defaultValue: 2 })])),
  ink: () => section(Object.values(LISTS).map(list => list({ defaultValue: 2 })), { surface: 'ink' }),
  muted: () => section(Object.values(LISTS).map(list => list({ defaultValue: 2 })), { surface: 'muted' }),
  spaced: () => section([
    ...['none', 'xl'].map(gap => node('page_columns', { columns: 1, style: { base: { gap } } }, [text(`πάνω στήλη ${gap}`), text(`κάτω στήλη ${gap}`)])),
    ...['none', 'xl'].map(gap => node('tabs', { style: { content: { gap } } }, [node('tabs_item', { label: 'Όνομα' }, [text(`πάνω καρτέλα ${gap}`), text(`κάτω καρτέλα ${gap}`)])])),
    ...['none', 'xl'].map(gap => node('accordion', { defaultValue: 1, style: { body: { gap } } }, [node('accordion_item', { label: 'Τίτλος' }, [text(`πάνω τίτλος ${gap}`), text(`κάτω τίτλος ${gap}`)])])),
  ]),
  half: () => section([node('tabs', {}, [node('tabs_item', { label: 'Μόνο όνομα' })]), node('accordion', {}, [node('accordion_item', {})]), node('stepper'), node('timeline', {}, [node('timeline_item', { icon: 'i-lucide-shield-check' })])]),
}
const upstream: FakeDjangoHandler = (req, res, url) => {
  const page = PAGES[url.pathname.match(/\/builder\/published\/([\w-]+)$/)?.[1] ?? '']
  if (page) sendSavedPage(res, 'page', page())
  else browserStoreUpstream(req, res, url)
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

/** Opens a page of `PAGES` once it answers a press, runs `look` in it and closes it. */
async function onPage<T>(design: Design, name: string, { width = 390, colorScheme = 'light' as 'light' | 'dark' }, look: (page: Page) => Promise<T>): Promise<T> {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width, height: 900 }, colorScheme, reducedMotion: 'reduce' })
  try {
    const page = await visitor.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(storefront.url(design, `/${name}`), { waitUntil: 'load' })
    await page.waitForFunction(() => (window as unknown as { useNuxtApp?: () => { isHydrating: boolean } }).useNuxtApp?.().isHydrating === false)
    return await look(page)
  }
  finally {
    await visitor.close()
  }
}

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const findings = async (page: Page): Promise<string[]> => {
  await page.evaluate(AXE)
  return page.evaluate(async given => (await (window as unknown as { axe: { run: (scope: string, options: object) => Promise<{ violations: { id: string, nodes: { html: string, failureSummary: string }[] }[] }> } }).axe
    .run('#main-content', given)).violations.flatMap(({ id, nodes }) => nodes.map(({ html, failureSummary }) => `${id}: ${html.slice(0, 200)} ${failureSummary.slice(0, 220)}`)), { runOnly: TAGS })
}

/** What is wider than the page or cut inside its own box, named. */
const misfits = (page: Page) => page.evaluate(() => ({
  width: document.documentElement.scrollWidth,
  past: [...document.querySelectorAll('#main-content section *')].filter(node => !node.closest('.sr-only') && node.checkVisibility() && (node.getBoundingClientRect().right > innerWidth + 0.5 || node.getBoundingClientRect().left < -0.5)).map(node => node.outerHTML.slice(0, 160)).slice(0, 5),
  cut: [...document.querySelectorAll<HTMLElement>('#main-content section :is([data-slot="label"], [data-slot="title"], [data-slot="description"], [data-slot="date"], p)')]
    .filter(node => !node.closest('.sr-only') && node.checkVisibility() && node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline').map(node => node.outerHTML.slice(0, 160)).slice(0, 5),
}))

/** Until an element has started: each is answered by its own script. Not `expect.poll`, which loses its test where several run side by side. */
const until = (check: () => Promise<void>) => vi.waitFor(check, { timeout: 10000, interval: 200 })

describe.concurrent.each(DESIGNS)('the list elements in the design %s', (design) => {
  it.each(['plain', 'long', 'narrow'].flatMap(name => WIDTHS.map(width => [name, width] as const)))('fit their place with every word in sight, %s at %i px', async (name, width) => {
    expect(await onPage(design, name, { width }, misfits)).toEqual({ width, past: [], cut: [] })
  })

  it.each(WIDTHS)('keep the small label of a tab inside it, whatever its length, %i px', async (width) => {
    const { fit, outside } = await onPage(design, 'badged', { width }, async page => ({ fit: await misfits(page), outside: await page.evaluate(() => {
      const leaves = (inner: Element, outer: Element) => {
        const [one, other] = [inner, outer].map(node => node.getBoundingClientRect()) as [DOMRect, DOMRect]
        return one.left < other.left || one.right > other.right || one.top < other.top || one.bottom > other.bottom
      }
      // Its words in its frame, and the frame in the tab.
      return [...document.querySelectorAll('[data-slot="trailingBadge"]')].filter(badge => leaves(badge.firstElementChild!, badge) || leaves(badge, badge.closest('[role="tab"]')!)).length
    }) }))

    expect({ fit, outside }).toEqual({ fit: { width, past: [], cut: [] }, outside: 0 })
  })

  it('stand by the number of their own, whatever they are in', async () => {
    const rows = await onPage(design, 'nested', { width: 768 }, page => page.evaluate(() => [...document.querySelectorAll('[data-slot="content"] [data-slot="header"]')].filter(list => list.checkVisibility())
      .map(list => new Set([...list.querySelectorAll('[data-slot="item"]')].map(item => Math.round(item.getBoundingClientRect().top))).size)))

    expect(rows).toEqual([1, 1])
  })

  it('press a step anywhere on it, with a hand to show it, and not one that has nothing to open', async () => {
    const page = await onPage(design, 'plain', { width: 1280 }, async (page) => {
      const step = page.getByRole('group').first().locator('[data-slot="item"]').filter({ hasText: 'Επιστροφές' })
      await until(async () => {
        await step.getByText('Μία γραμμή για αυτό').click()
        expect(await page.getByText('Βήμα 4 από 4: Επιστροφές').count()).toBe(1)
      })
      return [await step.evaluate(node => getComputedStyle(node).cursor), await step.locator('[data-slot="trigger"]').evaluate(node => [getComputedStyle(node).cursor, node === document.activeElement])]
    })
    expect(page).toEqual(['pointer', ['pointer', true]])

    const still = await onPage(design, 'narrow', { width: 1280 }, page => page.locator('[data-slot="item"]:has([data-slot="trigger"]:disabled)').first().evaluate(node => getComputedStyle(node).cursor))
    expect(still).not.toBe('pointer')
  })

  it('are opened by the browser\'s own search in the page, and closed ones are passed over by the keyboard', async () => {
    const found = await onPage(design, 'plain', { width: 1280 }, async (page) => {
      const hidden = () => page.evaluate(() => [...document.querySelectorAll('[role="tabpanel"], [data-held]')].filter(panel => panel.hasAttribute('hidden')).map(panel => `${panel.getAttribute('hidden')} ${panel.getAttribute('tabindex')}`))
      await until(async () => expect([...new Set(await hidden())]).toEqual(['until-found null']))
      // A jump to a place in a closed panel opens it as a find of the browser's own search does: a script cannot make that search.
      const words = ['Κείμενο: Εγγύηση', 'Κείμενο: Επιστροφές']
      const opened = []
      for (const [at, selector] of ['[role="tabpanel"]', '[data-held]'].entries()) {
        const panel = page.locator(selector).filter({ hasText: words[at] }).first()
        const before = await panel.getAttribute('hidden')
        await panel.evaluate((node, id) => {
          node.querySelector('p')!.id = id
          location.hash = id
        }, `found-${at}`)
        await until(async () => expect(await panel.getAttribute('hidden')).toBeNull())
        opened.push([before, await panel.isVisible()])
      }
      return opened
    })
    expect(found).toEqual([['until-found', true], ['until-found', true]])
  })

  it('stand one under the other where their place is narrow, a phone or a card on a desk, and side by side where it is wide', async () => {
    const rows = (page: Page) => page.evaluate(() => [...document.querySelectorAll('#main-content [data-orientation="horizontal"]:has(> [data-slot="header"], > [data-slot="item"])')]
      .map(list => new Set([...list.querySelectorAll('[data-slot="item"]')].map(item => Math.round(item.getBoundingClientRect().top))).size))

    expect(await onPage(design, 'plain', { width: 1280 }, rows)).toEqual([1, 1])
    expect(await onPage(design, 'plain', { width: 390 }, rows)).toEqual([4, 4])
    expect(await onPage(design, 'narrow', { width: 1280 }, rows)).toEqual([4, 4])
  })

  it.each((['light', 'dark'] as const).flatMap(scheme => ['plain', 'colours', 'ink', 'muted'].map(name => [name, scheme] as const)))('have no accessibility finding, %s on a %s page', async (name, colorScheme) => {
    expect(await onPage(design, name, { width: 1280, colorScheme }, findings)).toEqual([])
  })

  it('are worked with the keyboard: arrows open the tabs, Enter a title and a step', async () => {
    const seen = await onPage(design, 'plain', { width: 1280 }, async (page) => {
      const panel = () => page.locator('[role="tabpanel"]:not([hidden])').first().innerText()
      const title = page.getByRole('button', { name: 'Αποστολή', exact: true }).first()
      const step = page.getByRole('group').getByRole('button', { name: '4. Επιστροφές' }).first()
      // Each is answered once its own script has started.
      const answers = (element: Locator, key: string, answered: () => Promise<boolean>) => until(async () => {
        if (await answered()) return
        await element.focus()
        await page.keyboard.press(key)
        expect(await answered()).toBe(true)
      })
      await answers(page.getByRole('tab', { name: 'Υλικά' }).first(), 'ArrowRight', async () => (await panel()).includes('Κείμενο: Μεγέθη'))
      await answers(title, 'Enter', async () => await title.getAttribute('aria-expanded') === 'true')
      await answers(step, 'Enter', async () => await page.getByText('Βήμα 4 από 4: Επιστροφές').count() === 1)
      return page.getByText('Κείμενο: Επιστροφές').locator('visible=true').count()
    })

    expect(seen).toBe(1)
  })

  it('keep what is closed in the page the server sends', async () => {
    const { body: html } = await storefront.request(design, '/plain')
    expect(NAMES.slice(0, 4).filter(name => !html.includes(`Κείμενο: ${name}`))).toEqual([])
  })

  it('leave the space a merchant chose between the elements of a tab, a title and a flowing column', async () => {
    const spaces = await onPage(design, 'spaced', { width: 390 }, page => page.evaluate(() => {
      const at = (words: string) => [...document.querySelectorAll('#main-content .article')].find(node => node.textContent === words)!.getBoundingClientRect()
      return ['στήλη', 'καρτέλα', 'τίτλος'].map(place => ['none', 'xl'].map(step => Math.round(at(`κάτω ${place} ${step}`).top - at(`πάνω ${place} ${step}`).bottom)))
    }))

    expect(spaces).toEqual([[0, 48], [0, 48], [0, 48]])
  })

  it('draw no band where all are half filled', async () => {
    expect(await onPage(design, 'half', {}, page => page.locator('#main-content [data-slot="root"], #main-content section.py-12').count())).toBe(0)
  })
})
