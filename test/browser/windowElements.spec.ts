import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Locator, Page } from 'playwright-core'
import type { BuilderNode } from '../../shared/types/builder'
import { elementPages, findings, misfits, node, opening, pageOpener, section, under, withoutScripts } from './elementPages'
import { DESIGNS } from './store'
import { chunkOf, startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * What opens at a press on a page a merchant made: windows, a box beside its
 * button, a menu, more under it. As a visitor gets them in every design: with
 * a mouse, a finger or the keyboard, on any screen, and at no cost to the page
 * until they are asked for.
 */
const WIDTHS = [320, 390, 768, 1280]
const WORDS = 'Ηλεκτροεγκεφαλογραφήματα και δωρεάν αποστολή σε όλη την Ελλάδα '.repeat(4)
const LONG = WORDS.slice(0, 200).trim()
const UNBROKEN = LONG.replaceAll(' ', '')

const text = (words: string) => node('text', { content: `<p>${words}</p>` })
const lines = (count: number) => Array.from({ length: count }, (_, at) => text(`Γραμμή ${at + 1}`))
const link = (label = 'Δείτε τα προϊόντα') => node('button', { label, to: { route: '/products' } })
const opens = (label: string, window: string) => node('button', { label, action: { kind: 'openWindow', window } })
const item = (label: string) => node('dropdown_menu_item', { label, description: 'Μία γραμμή για αυτό', icon: 'i-lucide-shield-check', to: { route: '/products' } })
const tabs = (held: BuilderNode) => node('tabs', {}, [node('tabs_item', { label: 'Πρώτη', content: 'Κείμενο καρτέλας' }), node('tabs_item', { label: 'Δεύτερη' }, [held])])

/** Every one of them, each with `label` on its button and `words` everywhere else. */
const all = (label: string, words: string, held = [text(words), link(label.slice(0, 100))]) => [
  opening('modal', label.slice(0, 100), { title: words, description: words }, held, [link(label.slice(0, 100))]),
  opening('modal', label.slice(0, 99), { title: words, fullscreen: true }, held),
  ...[{}, { side: 'left' }, { side: 'bottom' }, { side: 'top', inset: true }].map((settings, at) => opening('slideover', label.slice(0, 98 - at), { title: words, ...settings }, held)),
  opening('popover', label.slice(0, 90), { arrow: true }, held),
  opening('dropdown_menu', label.slice(0, 89), {}, [item(words), item(words)]),
  opening('collapsible', label.slice(0, 88), {}, held),
]
const PAGES: Record<string, () => Record<string, BuilderNode>> = {
  plain: () => ({
    ...section([
      opens('Οδηγός μεγεθών', 'sizes'), opens('Λείπει', 'gone'), opens('Κρυφό', 'hidden'), opens('Κενό', 'empty'),
      opening('slideover', undefined, { title: 'Παράδοση' }, [text('Σε δύο ημέρες'), opens('Και τα μεγέθη', 'sizes')]),
      opening('popover', 'Τι καλύπτει;', {}, [text('Δύο χρόνια εγγύηση'), opens('Μεγέθη από το πλαίσιο', 'sizes')]),
      opening('dropdown_menu', 'Οδηγοί', {}, [item('Πλύσιμο'), item('Επιστροφές')]),
      opening('collapsible', 'Περισσότερα', {}, [text('Το υπόλοιπο κείμενο')]),
    ], { heading: 'Παράθυρα' }, 'first'),
    ...section([
      tabs(under('sizes', opening('modal', 'Μεγέθη', { title: 'Μεγέθη σε εκατοστά' }, [text('S, M και L'), opens('Ξανά το ίδιο', 'sizes'), under('inner', opening('modal', 'Πώς μετράμε', { title: 'Πώς μετράμε' }, [text('Με μεζούρα')]))]))),
      { ...under('hidden', opening('modal', 'Κρυμμένο', { title: 'Κρυφό' }, [text('Κάτι')])), disabled: true },
      under('empty', opening('modal', 'Άδειο', { title: 'Κενό' }, [node('image')])),
    ], {}, 'second'),
  }),
  long: () => section(all(LONG, LONG)),
  unbroken: () => section(all(UNBROKEN, UNBROKEN)),
  tall: () => section(all('Ψηλό', 'Ψηλό', lines(30))),
  // Far down the page, each with a way back to its top.
  far: () => section([...lines(40), ...['modal', 'popover'].map(type => opening(type, `Με σύνδεσμο: ${type}`, type === 'modal' ? { title: 'Σύνδεσμοι' } : {}, [node('text', { content: '<p><a href="#main-content">Στην αρχή</a></p>' })]))]),
  // A way back to a heading, from a window in a window.
  deep: () => ({
    ...section([link('Πρώτο'), node('badge', { label: 'x' })], { heading: 'Αρχή' }, 'first'),
    ...section([...lines(40), opening('modal', 'Έξω', { title: 'Έξω' }, [opening('modal', 'Μέσα', { title: 'Μέσα' }, [node('text', { content: '<p><a href="#main-content">Στην αρχή</a></p>' })])])], {}, 'second'),
  }),
  home: () => section([...lines(40), opening('dropdown_menu', 'Με σύνδεσμο: menu', {}, [node('dropdown_menu_item', { label: 'Στην αρχή', to: { route: '/' } })])]),
  // Below the first screen a section answers nothing until the visitor nears it.
  below: () => ({
    ...section(lines(60), {}, 'first'),
    ...section([opening('collapsible', 'Περισσότερα', {}, [text('Βρέθηκε στο περιεχόμενο')]), node('accordion', {}, [node('accordion_item', { label: 'Τίτλος', content: 'Βρέθηκε στον τίτλο' })])], {}, 'second'),
    faq: node('faq', { heading: 'Ερωτήσεις' }, [node('faq_item', { question: 'Πρώτη', answer: 'Ανοιχτή' }), node('faq_item', { question: 'Δεύτερη', answer: 'Βρέθηκε στην απάντηση' })]),
  }),
  open: () => section([opening('collapsible', 'Ανοιχτό', { defaultOpen: true }, [text('Από την αρχή')])]),
  answers: () => section([1, undefined].map(defaultValue => node('accordion', { defaultValue }, [node('accordion_item', { label: defaultValue ? 'Ανοιχτή απάντηση' : 'Κλειστή απάντηση' }, [opening('collapsible', 'Μέσα στην απάντηση', {}, [text(defaultValue ? 'Βαθιά στην ανοιχτή' : 'Βαθιά στην κλειστή')])])]))),
}
let storefront: Storefront
const onPage = pageOpener(() => storefront)
beforeAll(async () => {
  storefront = await startStorefront({ upstream: elementPages(PAGES) })
})
afterAll(async () => {
  await storefront?.stop()
})

const until = (check: () => Promise<void>) => vi.waitFor(check, { timeout: 10000, interval: 100 })
/** A button of the page, also while a window over it hides the page from a screen reader. */
const press = (page: Page, name: string) => page.locator('#main-content').getByRole('button', { name, exact: true, includeHidden: true })
/** What is open over the page, by its name: a store's own menu waits closed in the page as a dialog too. */
const shown = (page: Page) => page.locator('[role="dialog"], [role="menu"]').evaluateAll(all => all.filter(one => one.checkVisibility()).map(one => document.getElementById(one.getAttribute('aria-labelledby')!)!.textContent!.trim()))
/** Once a button answers: Vue marks an element whose listeners it attached (`_vei`), each element's own script in its time. */
const answering = async (page: Page, button: Locator) => {
  await page.waitForFunction(element => Object.getOwnPropertySymbols(element!).some(({ description }) => description === '_vei'), await button.elementHandle())
}
/** Presses until it is answered: each element is started by its own script. */
async function openBy(page: Page, button: Locator, key = 'Enter'): Promise<void> {
  await until(async () => {
    if ((await shown(page)).length === 0) await button.press(key)
    await vi.waitFor(async () => expect((await shown(page)).length).toBe(1), { timeout: 1000, interval: 50 })
  })
}
const focused = (page: Page) => page.evaluate(() => document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!.trim())
const inside = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[role="dialog"], [role="menu"]')].some(one => one.contains(document.activeElement)))

describe.concurrent.each(DESIGNS)('what opens at a press, in the design %s', (design) => {
  it('leaves a window, a box and a menu out of the server\'s page, and keeps what a collapsible hides in it, closed', async () => {
    const page = withoutScripts((await storefront.request(design, '/plain')).body)

    expect(['S, M και L', 'Σε δύο ημέρες', 'Δύο χρόνια εγγύηση', 'Πλύσιμο', 'Το υπόλοιπο κείμενο'].map(words => page.includes(words))).toEqual([false, false, false, false, true])
    expect(page).toMatch(/hidden="until-found"[^>]*data-state="closed"|data-state="closed"[^>]*hidden="until-found"/)
  })

  it('opens a window from its own button and from another section, by name, and gives the focus back', async () => {
    await onPage(design, 'plain', { width: 1280 }, async (page) => {
      const asked: string[] = []
      page.on('request', request => asked.push(new URL(request.url()).pathname))
      const button = press(page, 'Οδηγός μεγεθών')
      expect([await button.getAttribute('aria-haspopup'), await button.getAttribute('aria-expanded')]).toEqual(['dialog', 'false'])

      expect(asked).not.toContain(chunkOf('components/PageSection/Window.vue'))
      // Its section may not be live yet: such a press does nothing, and a person presses again.
      await until(async () => {
        if ((await shown(page)).length === 0) await button.click()
        await vi.waitFor(async () => expect(await shown(page)).toEqual(['Μεγέθη σε εκατοστά']), { timeout: 1000, interval: 50 })
      })
      expect(asked).toContain(chunkOf('components/PageSection/Window.vue'))
      await until(async () => expect(await focused(page)).toBe('Κλείσιμο'))
      expect(await button.getAttribute('aria-expanded')).toBe('true')
      // A button for the window it stands in would do nothing.
      expect(await page.getByRole('button', { name: 'Ξανά το ίδιο' }).count()).toBe(0)

      // A window from a window: Escape closes the one on top alone.
      await page.getByRole('button', { name: 'Πώς μετράμε' }).press('Enter')
      await until(async () => expect(await shown(page)).toEqual(['Μεγέθη σε εκατοστά', 'Πώς μετράμε']))
      await page.keyboard.press('Escape')
      await until(async () => expect(await shown(page)).toEqual(['Μεγέθη σε εκατοστά']))
      await until(async () => expect(await focused(page)).toBe('Πώς μετράμε'))
      // A press beside it closes it.
      await page.mouse.click(20, 450)
      await until(async () => expect(await shown(page)).toEqual([]))
      await until(async () => expect(await focused(page)).toBe('Οδηγός μεγεθών'))

      await page.getByRole('tab', { name: 'Δεύτερη' }).click()
      await press(page, 'Μεγέθη').press('Space')
      await until(async () => expect(await shown(page)).toEqual(['Μεγέθη σε εκατοστά']))
      await page.getByRole('button', { name: 'Κλείσιμο', exact: true }).click()
      await until(async () => expect(await focused(page)).toBe('Μεγέθη'))
    })
  })

  it('draws no button for a window that is gone, hidden or empty, nor a window\'s own that is hidden', async () => {
    await onPage(design, 'plain', { width: 1280 }, async (page) => {
      const names = (await page.locator('#main-content section').first().getByRole('button').allInnerTexts()).map(name => name.trim())
      expect(names).toEqual(['Οδηγός μεγεθών', 'Τι καλύπτει;', 'Οδηγοί', 'Περισσότερα'])
      expect(await page.locator('#main-content').getByText(/Κρυμμένο|Άδειο|Παράδοση/).count()).toBe(0)
    })
  })

  it('opens a box and a menu by the keyboard, a window from the box, and closes them again', async () => {
    await onPage(design, 'plain', { width: 1280 }, async (page) => {
      await openBy(page, press(page, 'Τι καλύπτει;'))
      await until(async () => expect(await shown(page)).toEqual(['Τι καλύπτει;']))
      await until(async () => expect(await inside(page)).toBe(true))
      await page.keyboard.press('Tab')
      expect(await focused(page)).toBe('Μεγέθη από το πλαίσιο')
      await page.keyboard.press('Enter')
      await until(async () => expect(await shown(page)).toContain('Μεγέθη σε εκατοστά'))
      await page.keyboard.press('Escape')
      await until(async () => expect(await focused(page)).toBe('Μεγέθη από το πλαίσιο'))
      await page.keyboard.press('Escape')
      await until(async () => expect([await shown(page), await focused(page)]).toEqual([[], 'Τι καλύπτει;']))

      await openBy(page, press(page, 'Οδηγοί'), 'ArrowDown')
      await until(async () => expect(await shown(page)).toEqual(['Οδηγοί']))
      await until(async () => expect(await focused(page)).toContain('Πλύσιμο'))
      await page.keyboard.press('ArrowDown')
      expect(await focused(page)).toContain('Επιστροφές')
      expect(await page.getByRole('menuitem').evaluateAll(links => links.map(one => [one.tagName, one.getAttribute('href')]))).toEqual([['A', '/products'], ['A', '/products']])
      await page.keyboard.press('Enter')
      await page.waitForURL(/\/products$/)
      expect(await shown(page)).toEqual([])
    })
  })

  it('shows more under its button and hides it again, open from the start where the merchant says so', async () => {
    await onPage(design, 'plain', {}, async (page) => {
      const more = page.getByText('Το υπόλοιπο κείμενο')
      expect(await more.isVisible()).toBe(false)
      await answering(page, press(page, 'Περισσότερα'))
      await press(page, 'Περισσότερα').click()
      await until(async () => expect([await more.isVisible(), await press(page, 'Περισσότερα').getAttribute('aria-expanded')]).toEqual([true, 'true']))
      await press(page, 'Περισσότερα').click()
      await until(async () => expect(await more.isVisible()).toBe(false))
    })
    await onPage(design, 'open', {}, async page => expect(await page.getByText('Από την αρχή').isVisible()).toBe(true))
  })

  it.each([['Ανοιχτή', 'Βαθιά στην ανοιχτή'], ['Κλειστή', 'Βαθιά στην κλειστή']])('opens for the browser\'s own search what a collapsible hides, with the answer around it: %s', async (answer, words) => {
    await onPage(design, 'answers', {}, async (page) => {
      const found = page.getByText(words)
      await until(async () => {
        await found.evaluate(words => words.closest('[hidden]')?.dispatchEvent(new Event('beforematch', { bubbles: true })))
        await page.waitForTimeout(200)
        expect(await found.isVisible()).toBe(true)
      })
      expect(await press(page, `${answer} απάντηση`).getAttribute('aria-expanded')).toBe('true')
    })
  })

  it.each([['modal', 'far'], ['popover', 'far'], ['menu', '#main-content']])('follows a link in a %s to another place of the same page, twice', async (type, address) => {
    await onPage(design, address, { width: 1280 }, async (page) => {
      const button = press(page, `Με σύνδεσμο: ${type}`)
      // The second time the address does not change.
      for (const time of [1, 2]) {
        await button.scrollIntoViewIfNeeded()
        const before = await page.evaluate(() => window.scrollY)
        expect(before).toBeGreaterThan(400)
        await openBy(page, button)
        await page.locator('[role="dialog"]:visible, [role="menu"]').getByText('Στην αρχή').click()
        if (type === 'menu' && time === 2) break
        await until(async () => expect(await shown(page)).toEqual([]))
        await until(async () => expect(await page.evaluate(() => window.scrollY)).toBeLessThan(200))
        // Longer than a window takes to leave, which is when the focus comes back.
        await page.waitForTimeout(500)
        expect(await page.evaluate(() => window.scrollY), `time ${time}`).toBeLessThan(200)
        if (type === 'menu') continue
        // The keyboard is where the link led, with nothing drawn around it.
        expect(await page.evaluate(() => [document.activeElement!.id, getComputedStyle(document.activeElement!).outlineStyle])).toEqual(['main-content', 'none'])
        await page.keyboard.press('Tab')
        expect(await page.evaluate(() => document.querySelector('#main-content')!.hasAttribute('tabindex'))).toBe(false)
      }
      await until(async () => expect(await shown(page)).toEqual([]))
    })
  })

  it('closes every window around a link to another place of the page, twice, and goes on from there', async () => {
    await onPage(design, 'deep', { width: 1280 }, async (page) => {
      for (const time of [1, 2]) {
        await press(page, 'Έξω').scrollIntoViewIfNeeded()
        await openBy(page, press(page, 'Έξω'))
        await page.getByRole('button', { name: 'Μέσα', exact: true }).press('Enter')
        await until(async () => expect(await shown(page)).toEqual(['Έξω', 'Μέσα']))
        await page.getByText('Στην αρχή').press('Enter')
        await until(async () => expect(await shown(page), `time ${time}`).toEqual([]))
        await page.waitForTimeout(500)
        expect(await page.evaluate(() => [window.scrollY < 200, document.activeElement!.id])).toEqual([true, 'main-content'])
        await page.keyboard.press('Tab')
        expect(await focused(page)).toBe('Πρώτο')
      }
    })
  })

  it('says so when the script of a window cannot be had, and leaves the page alone until the button is pressed', async () => {
    await onPage(design, 'plain', { width: 1280 }, async (page) => {
      let loads = 0
      page.on('load', () => loads++)
      await page.route(`**${chunkOf('components/PageSection/Window.vue')}`, route => route.abort())
      const button = press(page, 'Οδηγός μεγεθών')
      await button.hover()
      await button.focus()
      await page.waitForTimeout(500)
      expect(loads).toBe(0)

      // The page is loaded again once, as for any script that is gone; then it says so.
      await button.click()
      await until(async () => expect(loads).toBe(1))
      await until(async () => {
        await button.click()
        await page.getByText('Δεν άνοιξε', { exact: true }).first().waitFor({ timeout: 1000 })
      })
      expect([loads, await button.isEnabled()]).toEqual([1, true])
      // Said once, however often it is pressed.
      for (let again = 0; again < 3; again++) {
        await button.click()
        await until(async () => expect(await button.isEnabled()).toBe(true))
      }
      expect(await page.locator('[data-slot="title"]').getByText('Δεν άνοιξε', { exact: true }).count()).toBe(1)
    })
  })

  it('opens what the browser\'s search found before the section answers, and says it is open', async () => {
    await onPage(design, 'below', { width: 1280 }, async (page) => {
      for (const [words, name] of [['Βρέθηκε στο περιεχόμενο', 'Περισσότερα'], ['Βρέθηκε στον τίτλο', 'Τίτλος'], ['Βρέθηκε στην απάντηση', 'Δεύτερη']] as const) {
        const found = page.getByText(words)
        // As the browser does: it tells the page, shows the place, and goes there.
        await found.evaluate((node) => {
          const place = node.closest('[hidden]')!
          place.dispatchEvent(new Event('beforematch', { bubbles: true }))
          place.removeAttribute('hidden')
        })
        await found.scrollIntoViewIfNeeded()
        await until(async () => expect([name, await press(page, name).getAttribute('aria-expanded'), await found.isVisible()]).toEqual([name, 'true', true]))
        await press(page, name).click()
        await until(async () => expect([name, await press(page, name).getAttribute('aria-expanded'), await found.isVisible()]).toEqual([name, 'false', false]))
      }
    })
  })

  it.each(WIDTHS)('fits a screen of %i px with every text as long as it may be, closed and open', async (width) => {
    for (const name of ['long', 'unbroken', 'tall']) {
      await onPage(design, name, { width }, async (page) => {
        expect(await misfits(page), name).toEqual({ width, past: [], cut: [] })
        const buttons = page.locator('#main-content section button')
        // The last one shows more in its place, and stays open.
        const count = await buttons.count()
        expect(count).toBe(9)
        for (let at = 0; at < count; at++) {
          if (at === count - 1) {
            await buttons.nth(at).press('Enter')
            break
          }
          await openBy(page, buttons.nth(at))
          const wrong = await page.locator('[role="dialog"], [role="menu"]').evaluateAll(all => all.filter(one => one.checkVisibility()).flatMap((one) => {
            const { left, right, top, bottom } = one.getBoundingClientRect()
            const past = left < -0.5 || right > innerWidth + 0.5 || top < -0.5 || bottom > innerHeight + 0.5 ? [`${one.getAttribute('role')} at ${[left, top, right, bottom].map(Math.round).join()}`] : []
            const cut = [...one.querySelectorAll<HTMLElement>('p, h2, [data-slot="label"], [data-slot="itemLabel"], [data-slot="itemDescription"]')].filter(words => getComputedStyle(words).display !== 'inline' && words.scrollWidth > words.clientWidth + 1).map(words => words.outerHTML.slice(0, 120))
            const close = one.querySelector('[data-slot="close"]')?.getBoundingClientRect()
            const title = one.querySelector('[data-slot="title"]')
            const words = title && document.createRange()
            words?.selectNodeContents(title!)
            const over = close && words && [...words.getClientRects()].some(line => line.right > close.left && line.bottom > close.top && line.top < close.bottom) ? ['the title runs under the closing button'] : []
            return [...past, ...cut, ...over]
          }))
          expect(wrong, `${name} ${at}`).toEqual([])
          await page.keyboard.press('Escape')
          await until(async () => expect(await shown(page)).toEqual([]))
        }
        await until(async () => expect(await buttons.nth(count - 1).getAttribute('aria-expanded')).toBe('true'))
        expect(await misfits(page), name).toEqual({ width, past: [], cut: [] })
      })
    }
  })

  it.each(['light', 'dark'] as const)('has no accessibility finding, closed or open, %s', async (colorScheme) => {
    for (const [name, width] of [['plain', 1280], ['tall', 390]] as const) {
      await onPage(design, name, { width, colorScheme }, async (page) => {
        expect(await findings(page), name).toEqual([])
        const buttons = page.locator('#main-content section button[aria-haspopup]:visible')
        const count = await buttons.count()
        expect(count).toBeGreaterThan(2)
        for (let at = 0; at < count; at++) {
          await openBy(page, buttons.nth(at))
          expect(await findings(page, '[role="dialog"]:not([hidden]), [role="menu"]'), `${name} ${at}`).toEqual([])
          await page.keyboard.press('Escape')
          await until(async () => expect(await shown(page)).toEqual([]))
        }
      })
    }
  })

  it('stands over the store\'s bars, its cookie notice and its chat, which are there again once it closes', async () => {
    await onPage(design, 'plain', { width: 390 }, async (page) => {
      const places = [[195, 20], [195, 880], [360, 800], [30, 860]] as const
      const at = () => page.evaluate(points => points.map(([x, y]) => {
        const top = document.elementFromPoint(x, y)!
        return top.closest('[role="dialog"]')?.checkVisibility() || top.matches('[data-slot="overlay"]') ? 'window' : 'page'
      }), places)
      expect(await at()).toEqual(places.map(() => 'page'))
      await press(page, 'Οδηγός μεγεθών').click()
      await until(async () => expect(await at()).toEqual(places.map(() => 'window')))
      await page.keyboard.press('Escape')
      await until(async () => expect(await at()).toEqual(places.map(() => 'page')))
    })
  })

  it('does not move for a visitor who asked for less motion', async () => {
    await onPage(design, 'plain', { width: 390 }, async (page) => {
      await press(page, 'Οδηγός μεγεθών').click()
      await until(async () => expect(await shown(page)).toEqual(['Μεγέθη σε εκατοστά']))
      const moving = await page.locator('[role="dialog"]:visible').evaluate(one => Number.parseFloat(getComputedStyle(one).animationDuration))
      expect(moving).toBeLessThan(0.01)
    })
  })
})
