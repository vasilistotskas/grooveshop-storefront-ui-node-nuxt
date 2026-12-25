import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DESIGNS, sectionPath } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A linked card of a features grid is one link laid over all of it
 * (`PageSection/CardTitle`): what a press on each part of it follows is what
 * the browser finds at that place, which only a browser can say.
 */
let storefront: Storefront

beforeAll(async () => {
  storefront = await startStorefront()
})

afterAll(async () => {
  await storefront?.stop()
})

describe.concurrent.each(DESIGNS)('a linked card in the design %s', (design) => {
  it.each(['features_grid_cards', 'features_grid_cards_uneven', 'features_grid_cards_magazine', 'features_grid_cards_magazine_uneven'])('follows its link wherever it is pressed but on its own button, %s', async (section) => {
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
      const badge = [...card.querySelectorAll('span')].find(({ textContent }) => textContent?.trim() === 'Νέο')
      return {
        picture: follows(card.querySelector('img')!) === link,
        badge: follows(badge) === link,
        button: follows(own) === own,
      }
    })
    await page.close()

    expect(pressed).toEqual({ picture: true, badge: true, button: true })
  })
})
