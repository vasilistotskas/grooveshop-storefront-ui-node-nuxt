import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Page } from 'playwright-core'
import type { BuilderNode } from '../../shared/types/builder'
import { elementPages, findings, misfits, node, pageOpener, section } from './elementPages'
import { DESIGNS } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/** The elements that draw what the store has already (its posts, its menus, the sections of the page, its languages, its search), as a visitor gets them in every design. */
const WIDTHS = [320, 390, 768, 1280]
const NEWEST = { mode: 'filter', ordering: 'newest', limit: 3 }
const LONG = 'Ηλεκτροεγκεφαλογραφήματα και δωρεάν αποστολή σε όλη την Ελλάδα '.repeat(3).trim()

const posts = (settings: Record<string, unknown> = {}) => node('blog_posts', { posts: NEWEST, ...settings })
const contents = () => node('page_contents')
const menus = () => [node('store_menu'), node('store_menu', { orientation: 'vertical' }), node('store_menu', { menu: 'footer' })]
const ALL = () => [posts(), posts({ orientation: 'vertical', variant: 'soft' }), contents(), ...menus(), node('language_select'), node('search', { placeholder: 'Τι ψάχνετε;' })]
const text = () => node('text', { content: `<p>${LONG}</p>` })
const held = (heading: string) => node('free_section', { heading }, [text()])
/** A section with a heading that shows a new visitor nothing: what they looked at. */
const seen = () => node('recently_viewed', { heading: 'Είδατε πρόσφατα' })
/** A page of the parts, with two sections more for its contents to lead to. */
const page = (settings: Record<string, unknown> = {}, held = ALL()): Record<string, BuilderNode> => ({
  ...section(held, { heading: 'Αρχή', ...settings }),
  sizes: node('free_section', { heading: 'Μεγέθη' }, Array.from({ length: 12 }, text)),
  returns: node('free_section', { heading: LONG }, Array.from({ length: 12 }, text)),
})
const PAGES: Record<string, () => Record<string, BuilderNode>> = {
  parts: () => page(),
  ink: () => page({ surface: 'ink' }),
  muted: () => page({ surface: 'muted' }),
  narrow: () => page({}, [node('page_grid', { columns: 4 }, ALL().map(held => node('card', { title: 'Κάρτα' }, [held])))]),
  plain: () => section([text()]),
  visits: () => ({ ...section([contents()], { heading: 'Αρχή' }), sizes: held('Μεγέθη'), seen: seen(), returns: held('Επιστροφές') }),
  sparse: () => ({ ...section([contents()]), sizes: held('Μεγέθη'), seen: seen() }),
  bare: () => ({ sizes: held('Μεγέθη'), seen: seen() }),
}

/** What the server asked Django for, by store and path. */
const reads: string[] = []
const upstream = elementPages(PAGES)
let storefront: Storefront
const onPage = pageOpener(() => storefront)
beforeAll(async () => {
  storefront = await startStorefront({ upstream: (req, res, url) => {
    reads.push(`${String(req.headers['x-forwarded-host']).split('.')[0]} ${url.pathname.replace('/api/v1', '')}`)
    return upstream(req, res, url)
  } })
})
afterAll(async () => {
  await storefront?.stop()
})

const until = (check: () => Promise<void>) => vi.waitFor(check, { timeout: 10000, interval: 200 })
const headingAt = (page: Page, name: string) => page.getByRole('heading', { name, exact: true }).evaluate(heading => heading.getBoundingClientRect().top)

describe.each(DESIGNS)('what the server reads for a page in the design %s', (design) => {
  it('is the posts once for two lists of the same rule, and none for a page without them', async () => {
    const postsRead = async (name: string) => {
      const before = reads.length
      const { statusCode, body } = await storefront.request(design, `/${name}`)
      expect(statusCode).toBe(200)
      return [reads.slice(before).filter(read => read === `${design} /blog/post`).length, (body.match(/<article/g) ?? []).length]
    }
    expect(await postsRead('plain')).toEqual([0, 0])
    expect(await postsRead('parts')).toEqual([1, 8])
  })
})

describe.concurrent.each(DESIGNS)('the parts of the store in the design %s', (design) => {
  it.each(['parts', 'narrow'].flatMap(name => WIDTHS.map(width => [name, width] as const)))('keep to their place with every word in sight, %s at %i px', async (name, width) => {
    expect(await onPage(design, name, { width }, misfits)).toEqual({ width, past: [], cut: [] })
  })

  it.each((['light', 'dark'] as const).flatMap(scheme => ['parts', 'ink', 'muted'].map(name => [name, scheme] as const)))('have no accessibility finding, %s on a %s page', async (name, colorScheme) => {
    expect(await onPage(design, name, { width: 1280, colorScheme }, findings)).toEqual([])
  })

  // The link of a post lies over its words, which hides them from the check: without it they are judged too.
  it.each((['light', 'dark'] as const).flatMap(scheme => ['parts', 'ink', 'muted'].map(name => [name, scheme] as const)))('have posts whose words read on their ground, %s on a %s page', async (name, colorScheme) => {
    expect(await onPage(design, name, { width: 1280, colorScheme }, async (page) => {
      await page.locator('#main-content article > a').evaluateAll(all => all.forEach(link => link.remove()))
      return findings(page)
    })).toEqual([])
  })

  it('lead from the contents to a section, whose heading is in sight under the header', async () => {
    await onPage(design, 'parts', { width: 1280 }, async (page) => {
      await page.getByRole('navigation', { name: 'Σε αυτή τη σελίδα' }).getByRole('link', { name: 'Μεγέθη' }).click()
      await until(async () => {
        const top = await headingAt(page, 'Μεγέθη')
        expect(top).toBeGreaterThan(60)
        expect(top).toBeLessThan(400)
      })
      expect(new URL(page.url()).hash).toBe('#section-sizes')
    })
  })

  // A link to a box of no height goes nowhere.
  it('lead only to the sections that show something', async () => {
    await onPage(design, 'visits', { width: 1280 }, async (page) => {
      const links = page.getByRole('navigation', { name: 'Σε αυτή τη σελίδα' }).getByRole('link')
      await until(async () => expect(await links.allInnerTexts()).toEqual(['Μεγέθη', 'Επιστροφές']))
      // Nor does its box keep a gap of the page's grid.
      await until(async () => expect(await page.locator('#section-seen').evaluate(box => getComputedStyle(box).display)).toBe('none'))
    })
    // A list of one is no list, and the band that held it goes with it: the page is the one without it.
    const bands = (page: Page) => page.locator('#main-content section').count()
    const without = await onPage(design, 'bare', { width: 1280 }, bands)
    await onPage(design, 'sparse', { width: 1280 }, async (page) => {
      await until(async () => expect(await bands(page)).toBe(without))
      expect(await page.locator('#main-content nav').count()).toBe(0)
    })
  })

  it('keep the picture of a post beside its title in half a desk, and over it on a phone', async () => {
    const placed = (width: number) => onPage(design, 'parts', { width }, page => page.locator('#main-content article[data-orientation="horizontal"]').first().evaluate((post) => {
      const [picture, words] = ['header', 'body'].map(slot => post.querySelector(`[data-slot="${slot}"]`)!.getBoundingClientRect())
      return words!.left >= picture!.right ? 'beside' : 'under'
    }))
    expect([await placed(620), await placed(320)]).toEqual(['beside', 'under'])
  })

  it('lead nowhere that answers with a wrong address', async () => {
    const hrefs = await onPage(design, 'parts', { width: 1280 }, page => page.locator('#main-content nav a, #main-content article a').evaluateAll(all => [...new Set(all.map(link => link.getAttribute('href')!))]))
    expect(hrefs.filter(href => !/^(?:\/|#section-|https:)/.test(href) || href.includes('undefined'))).toEqual([])
    expect(hrefs.length).toBeGreaterThan(5)
  })

  it('change the language from the page, staying at the same part of it', async () => {
    await onPage(design, 'parts#section-sizes', { width: 1280 }, async (page) => {
      const main = page.locator('#main-content')
      const link = main.locator('a[hreflang="en"]')
      if (await link.count() > 0) {
        // The server knows no part of an address: the link names it once it is live.
        await link.scrollIntoViewIfNeeded()
        await until(async () => expect(await link.getAttribute('href')).toBe('/en/parts#section-sizes'))
        await link.click()
      }
      else {
        await main.getByRole('button', { name: /Αλλαγή γλώσσας/ }).click()
        await page.getByRole('option', { name: 'English' }).click()
      }
      await page.waitForURL('**/en/parts#section-sizes')
      expect(await page.locator('html').getAttribute('lang')).toMatch(/^en/)
    })
  })
})
