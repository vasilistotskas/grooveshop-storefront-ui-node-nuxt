import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DESIGNS, sectionPath } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A linked card of a features grid is one link laid over all of it
 * (`PageSection/CardTitle`): what a press on each part of it follows is what
 * the browser finds at that place, which only a browser can say.
 */
const SECTIONS = ['features_grid_cards', 'features_grid_cards_framed', 'features_grid_cards_uneven', 'features_grid_cards_magazine', 'features_grid_cards_magazine_uneven']

let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront()
})

afterAll(async () => {
  await storefront?.stop()
})

describe.concurrent.each(DESIGNS)('a linked card in the design %s', (design) => {
  it.each(SECTIONS)('follows its link wherever it is pressed but on its own button, %s', async (section) => {
    const page = await storefront.browser.newPage({ locale: 'el-GR', reducedMotion: 'reduce', viewport: { width: 1280, height: 1000 } })
    await page.goto(storefront.url(design, sectionPath(section)))
    const title = page.locator('#main-content h3:has(a)').first()
    await title.waitFor()

    const pressed = await title.evaluate((heading) => {
      const link = heading.querySelector('a')!
      let card = heading.parentElement!
      while (!card.querySelector('img')) card = card.parentElement!
      card.scrollIntoView({ block: 'center' })
      /** The words of the link a press on the middle of `element` follows. */
      const follows = (element: Element | undefined) => {
        const { x, y, width, height } = element!.getBoundingClientRect()
        return document.elementFromPoint(x + width / 2, y + height / 2)?.closest('a')
      }
      const own = [...card.querySelectorAll('a')].find(other => other !== link)
      const alert = [...card.querySelectorAll('[data-slot=title]')].find(({ textContent }) => textContent?.trim() === 'Μια ειδοποίηση για τους πελάτες')
      const badge = [...card.querySelectorAll('span')].find(({ textContent }) => textContent?.trim() === 'Νέο')
      return {
        picture: follows(card.querySelector('img')!) === link,
        badge: follows(badge) === link,
        alert: follows(alert) === link,
        button: follows(own) === own,
      }
    })
    await page.close()

    expect(pressed).toEqual({ picture: true, badge: true, alert: true, button: true })
  })

  it.each(SECTIONS.flatMap(section => [[section, 1280], [section, 390]] as const))('shows the whole focus line of every card reached with Tab, %s at %i px', async (section, width) => {
    const page = await storefront.browser.newPage({ locale: 'el-GR', reducedMotion: 'reduce', viewport: { width, height: 1000 } })
    await page.goto(storefront.url(design, sectionPath(section)))
    const links = page.locator('#main-content h3 a')
    await links.first().waitFor()
    const cut: string[] = []
    for (const link of await links.all()) {
      // By the keyboard, or the line is not drawn: to the link and back to it.
      await link.focus()
      await page.keyboard.press('Tab')
      await page.keyboard.press('Shift+Tab')
      cut.push(...await link.evaluate((element) => {
        const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(element, '::after')
        if (document.activeElement !== element || outlineStyle === 'none') return ['no line']
        const reach = parseFloat(outlineWidth) + parseFloat(outlineOffset)
        // The box the link is laid over: the card.
        let card = element.parentElement!
        while (getComputedStyle(card).position === 'static') card = card.parentElement!
        const line = card.getBoundingClientRect()
        const outside: string[] = []
        for (let around = card.parentElement; around && around.id !== 'main-content'; around = around.parentElement) {
          if (getComputedStyle(around).overflowY === 'visible') continue
          const clip = around.getBoundingClientRect()
          if (line.top - reach < clip.top - 0.5 || line.bottom + reach > clip.bottom + 0.5) outside.push('clipped')
        }
        // A card beside it is drawn over what leaves its own.
        return reach > 0 ? [...outside, 'outside the card'] : outside
      }))
    }
    await page.close()

    expect(cut).toEqual([])
  })
})
