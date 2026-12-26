import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Page } from 'playwright-core'
import type { BuilderNode } from '../../shared/types/builder'
import { answering, elementPages, findings, misfits, node, pageOpener, section } from './elementPages'
import { DESIGNS } from './store'
import { chunkOfPackage, startStorefront } from './storefront'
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
  linked: () => section([{}, upright].map(settings => node('marquee', settings, Array.from({ length: 8 }, (_, at) => link(`Σύνδεσμος ${at + 1}`))))),
  // What stands in a slide and moves by itself: a table wider than a phone, and tabs.
  slides: () => section([node('carousel', { label: 'Οδηγός' }, [WIDE, node('tabs', {}, ['Ένα', 'Δύο'].map(label => node('tabs_item', { label, content: `Κείμενο ${label}` }))), card('Τρίτη')])]),
  dotted: () => section([node('carousel', { dots: true, arrows: false }, [card('Πρώτη'), card('Δεύτερη')]), node('text', { content: '<p>Κάτω</p>' })]),
  single: () => section([undefined, 'area'].map(type => chart({ type, legend: false }, ['Ιαν']))),
  ring: () => section([chart({ type: 'donut' }, Array.from({ length: 14 }, (_, at) => `Μέρος ${at + 1}`))]),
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
  it.each(['data', 'moving', 'long', 'narrow', 'slides', 'ring', 'single'].flatMap(name => WIDTHS.map(width => [name, width] as const)))('keep to their place with every word in sight, %s at %i px', async (name, width) => {
    expect(await onPage(design, name, { width }, async (page) => {
      await chartsDrawn(page)
      return misfits(page)
    })).toEqual({ width, past: [], cut: [] })
  })

  it.each((['light', 'dark'] as const).flatMap(scheme => ['data', 'moving', 'colours', 'ink', 'muted', 'slides', 'dotted'].map(name => [name, scheme] as const)))('have no accessibility finding, %s on a %s page', async (name, colorScheme) => {
    expect(await onPage(design, name, { width: 1280, colorScheme }, async (page) => {
      // A list with levels has marked its closed ones.
      await page.waitForFunction(() => !document.querySelector('[role="tree"] ul[hidden=""]'))
      return findings(page)
    })).toEqual([])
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
      await until(async () => expect(await states(page)).toEqual(['paused']))
      return before
    })
    expect(seen).toEqual(['running'])

    const calm = await onPage(design, 'moving', { width: 390 }, page => page.evaluate(() => {
      const [first, ...copies] = [...document.querySelector('[data-slot="content"]')!.parentElement!.children]
      return [first!.getAnimations().length, copies.filter(copy => copy.checkVisibility()).length, [...first!.children].every(held => held.getBoundingClientRect().right <= innerWidth)]
    }))
    expect(calm).toEqual([0, 0, true])
  })

  it('a press made before the row hydrated stops it too', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width: 390, height: 900 } })
    try {
      const page = await visitor.newPage()
      const script = chunkOfPackage('@nuxt/ui/dist/runtime/components/Marquee.vue')
      const held = Promise.withResolvers<undefined>()
      await page.route(url => url.pathname === script, async (route) => {
        await held.promise
        await route.continue()
      })
      await page.goto(storefront.url(design, '/moving'), { waitUntil: 'commit' })
      const button = page.locator('[data-slot="root"]:has(> [data-slot="content"]) + button').first()
      await until(async () => {
        if (await button.innerText() === 'Παύση') await button.click()
        expect(await button.innerText()).toBe('Συνέχεια')
      })
      held.resolve(undefined)
      await page.waitForFunction(() => (window as unknown as { useNuxtApp?: () => { isHydrating: boolean } }).useNuxtApp?.().isHydrating === false)
      await page.waitForLoadState('networkidle')
      expect(await page.evaluate(() => document.querySelector('[data-slot="content"]')!.getAnimations().map(({ playState }) => playState))).toEqual(['paused'])
    }
    finally {
      await visitor.close()
    }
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
    // Under the keyboard the row stands at its start, with no movement at all.
    expect(states).toEqual(['running', 'paused', 'running', undefined])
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

  it.each(['Enter', 'Space'])('a link of a list with levels opens its page at the key %s', async (key) => {
    await onPage(design, 'data', { width: 1280 }, async (page) => {
      await page.locator('[role="tree"] ul[hidden="until-found"]').waitFor({ state: 'attached' })
      await page.locator('[role="tree"] a').first().focus()
      await page.keyboard.press(key)
      await page.waitForURL('**/products')
      expect(new URL(page.url()).pathname).toBe('/products')
    })
  })

  it('the server sends what is in a closed level, which takes no room and no key until it is opened', async () => {
    expect((await storefront.request(design, '/data')).body).toMatch(/<ul [^>]*hidden[^>]*>(?:(?!<\/ul>).)*Μέσα/s)
    const level = await onPage(design, 'data', { width: 1280 }, async (page) => {
      const closed = page.locator('[role="tree"] ul[hidden="until-found"]')
      const before = await closed.evaluate(node => node.getBoundingClientRect().height)
      await page.getByRole('treeitem', { name: 'Κλειστό' }).click()
      await page.getByRole('treeitem', { name: 'Μέσα' }).waitFor()
      return [before, await closed.count()]
    })
    expect(level).toEqual([0, 0])
  })

  it.each([0, 1])('what the keyboard reaches in a moving row is in sight, whole (row %i)', async (row) => {
    await onPage(design, 'linked', { width: 390, reducedMotion: 'no-preference' }, async (page) => {
      const links = page.locator('.overflow-hidden:has(> [data-slot="content"])').nth(row).locator('[data-slot="content"]:first-child a')
      // Its script brings what the keyboard reaches into sight; until then the browser leaves a link that shows in part as it is.
      await answering(page, page.locator('[class~="group/moving"]').nth(row).getByRole('button').last())
      // Well into its movement.
      await links.first().evaluate(node => node.closest('.overflow-hidden')!.querySelectorAll('[data-slot="content"]').forEach(content => content.getAnimations().forEach((moving) => {
        moving.currentTime = 15000
      })))
      await links.first().evaluate(node => (node as HTMLElement).focus({ focusVisible: true } as FocusOptions))
      const seen: boolean[] = []
      for (let at = 0; at < 8; at++) {
        if (at > 0) await page.keyboard.press('Tab')
        seen.push(await links.nth(at).evaluate((node) => {
          const [box, room] = [node, node.closest('.overflow-hidden')!].map(one => one!.getBoundingClientRect())
          return node === document.activeElement && box!.left >= Math.max(room!.left, 0) && box!.right <= room!.right && box!.top >= room!.top - 1 && box!.bottom <= room!.bottom + 1
        }))
      }
      expect(seen).toEqual(Array.from({ length: 8 }, () => true))
    })
  })

  describe('in a carousel', () => {
    const at = (page: Page) => page.evaluate(() => {
      const viewport = document.querySelector('[data-slot="viewport"]')!.getBoundingClientRect()
      return [...document.querySelectorAll('[data-slot="item"][aria-roledescription]')].findIndex(item => Math.abs(item.getBoundingClientRect().left - viewport.left) < 20)
    })
    const started = (page: Page) => page.waitForFunction(() => document.querySelector<HTMLButtonElement>('[data-slot="next"]')?.disabled === false)
    const swipe = async (page: Page, over: string) => {
      await page.locator(over).first().scrollIntoViewIfNeeded()
      const box = (await page.locator(over).first().boundingBox())!
      const [x, y] = [box.x + box.width * 0.85, box.y + box.height / 2]
      const session = await page.context().newCDPSession(page)
      await session.send('Emulation.setTouchEmulationEnabled', { enabled: true })
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      // Past the middle, so the slide changes however fast it was.
      for (let step = 1; step <= 25; step++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - step * box.width * 0.028, y }] })
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }

    it('a table wider than its slide keeps its arrow keys and its swipes', async () => {
      await onPage(design, 'slides', { width: 390 }, async (page) => {
        await started(page)
        const table = page.locator('[data-slot="viewport"] .overflow-x-auto[tabindex="0"]')
        const scrolled = () => table.evaluate(node => node.scrollLeft)
        await table.focus()
        await page.keyboard.press('ArrowRight')
        await until(async () => expect(await scrolled()).toBeGreaterThan(0))
        expect(await at(page)).toBe(0)

        const before = await scrolled()
        await swipe(page, '[data-slot="viewport"] .overflow-x-auto')
        await until(async () => expect(await scrolled()).toBeGreaterThan(before))
        expect(await at(page)).toBe(0)
      })
    })

    it('tabs keep their arrow keys, and the carousel its own; a swipe on anything else moves it', async () => {
      await onPage(design, 'slides', { width: 390 }, async (page) => {
        await started(page)
        await page.getByRole('region', { name: 'Οδηγός' }).focus()
        await page.keyboard.press('ArrowRight')
        await until(async () => expect(await at(page)).toBe(1))
        await page.getByRole('tab', { name: 'Ένα' }).focus()
        await page.keyboard.press('ArrowRight')
        await until(async () => expect(await page.getByRole('tab', { name: 'Δύο' }).getAttribute('aria-selected')).toBe('true'))
        // The arrow to the next slide is off as soon as the last one is chosen, before it is seen to move.
        expect([await at(page), await page.locator('[data-slot="next"]').isDisabled()]).toEqual([1, false])
        await swipe(page, '[data-slot="viewport"] [role="tabpanel"]:not([hidden])')
        await until(async () => expect(await at(page)).toBe(2))
      })
    })

    it('the dots move nothing when they come', async () => {
      const moved = await onPage(design, 'dotted', { width: 390 }, async (page) => {
        await page.locator('[data-slot="dot"]').nth(1).waitFor()
        const [drawn, sent] = await page.evaluate(() => {
          const controls = document.querySelector<HTMLElement>('[data-slot="controls"]')!
          const drawn = controls.getBoundingClientRect().height
          controls.querySelectorAll('[data-slot="dot"]').forEach(dot => dot.remove())
          return [drawn, controls.getBoundingClientRect().height]
        })
        return drawn! - sent!
      })
      expect(moved).toBe(0)
    })
  })

  it('a chart of one point shows it as a dot, a line and an area alike', async () => {
    const dots = await onPage(design, 'single', { width: 390 }, async (page) => {
      await chartsDrawn(page)
      return page.evaluate(() => [...document.querySelectorAll('.ts-chart')].map(chart => [...chart.querySelectorAll('circle')].filter(dot => dot.getBoundingClientRect().width > 3).length))
    })
    expect(dots).toEqual([2, 2])
  })

  it.each((['light', 'dark'] as const).flatMap(scheme => ['data', 'ring', 'muted', 'ink'].map(name => [name, scheme] as const)))('every colour of a chart stands out from its ground by 3:1, %s on a %s page', async (name, colorScheme) => {
    const faint = await onPage(design, name, { width: 1280, colorScheme }, async (page) => {
      await chartsDrawn(page)
      return page.evaluate(() => {
        const brush = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        const rgb = (color: string) => {
          brush.clearRect(0, 0, 1, 1)
          brush.fillStyle = color
          brush.fillRect(0, 0, 1, 1)
          return [...brush.getImageData(0, 0, 1, 1).data]
        }
        const light = (color: string) => rgb(color).slice(0, 3).map(part => part / 255).map(part => part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4).reduce((sum, part, at) => sum + part * [0.2126, 0.7152, 0.0722][at]!, 0)
        const probe = document.createElement('i')
        return [...document.querySelectorAll('.ts-chart')].flatMap((chart) => {
          const root = chart.closest<HTMLElement>('[data-slot="root"]')!
          let ground: Element = root
          while (rgb(getComputedStyle(ground).backgroundColor)[3]! < 255) ground = ground.parentElement!
          root.append(probe)
          const under = light(getComputedStyle(ground).backgroundColor)
          return [...root.style].filter(property => property.startsWith('--ts-chart-')).flatMap((property) => {
            probe.style.color = `var(${property})`
            const drawn = light(getComputedStyle(probe).color)
            const ratio = (Math.max(drawn, under) + 0.05) / (Math.min(drawn, under) + 0.05)
            return ratio < 3 ? [`${property} ${ratio.toFixed(2)}`] : []
          })
        })
      })
    })
    expect(faint).toEqual([])
  })

  it('a moving row leaves the space a merchant chose, also from its end to its start again', async () => {
    const spaces = await onPage(design, 'spaced', { width: 1280, reducedMotion: 'no-preference' }, page => page.evaluate(() => [...document.querySelectorAll('[data-slot="content"]:first-child')].map(row => [getComputedStyle(row).columnGap, getComputedStyle(row.parentElement!).columnGap])))
    expect(spaces).toEqual([['0px', '0px'], ['48px', '48px']])
  })
})
