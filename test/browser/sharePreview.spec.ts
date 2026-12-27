import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PAGE_ANCHORS } from '../../shared/utils/staticLayoutRoutes'
import { sendJson } from '../helpers/e2e'
import { listingStoreUpstream } from './listingStore'
import { DESIGNS, faults, sendSavedPage } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A shared preview (`/_builder/preview/<token>/<page>`) is drawn with one
 * header menu on both the server and the browser: no hydration mismatch, and
 * the menu does not change once the page wakes up, on the first visit or any
 * later one (once the server has cached the store's published menus).
 */
let storefront: Storefront

const SHARE_TOKEN = 'share-preview-menu-token-0000'
const EMPTY_MENUS_TOKEN = 'share-preview-empty-menu-0000'
const UNREAD_TOKEN = 'share-preview-unread-posts-0000'
const PREVIEW_LINK = 'Πρόχειρη επικοινωνία'

const PREVIEW_HEADER = {
  key: 'group:header',
  version: 1,
  sections: {
    menu: {
      type: 'header_menu@1',
      settings: {},
      blocks: {
        contact: { type: 'nav_link@1', settings: { label: PREVIEW_LINK, route: '/contact' } },
      },
      blockOrder: ['contact'],
    },
  },
  order: ['menu'],
}

/** A post only this header's section shows, and Django cannot read. */
const UNREAD_POST = 987_654
const UNREAD_HEADER = {
  ...PREVIEW_HEADER,
  sections: {
    news: { type: 'free_section@1', settings: { heading: 'Νέα' }, blocks: { posts: { type: 'blog_posts@1', settings: { posts: { mode: 'picked', ids: [UNREAD_POST] } } } }, blockOrder: ['posts'] },
    ...PREVIEW_HEADER.sections,
  },
  order: ['news', 'menu'],
}

const CONTACT_PAGE = {
  key: 'template:contact',
  version: 1,
  settings: {},
  sections: { form: { type: `${PAGE_ANCHORS.contact}@1`, settings: {} } },
  order: ['form'],
}

beforeAll(async () => {
  faults.clear()
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      const path = url.pathname.replace('/api/v1', '')
      for (const [token, header] of [[SHARE_TOKEN, PREVIEW_HEADER], [UNREAD_TOKEN, UNREAD_HEADER]] as const) {
        if (path !== `/builder/preview/${token}/contact`) continue
        return sendJson(res, {
          release: 1,
          locale: 'el',
          embeddedVideos: [],
          theme: null,
          groups: { header },
          page: CONTACT_PAGE,
        })
      }
      if (url.search.includes(String(UNREAD_POST))) return sendJson(res, { detail: 'down' }, 503)
      if (path === `/builder/preview/${EMPTY_MENUS_TOKEN}/contact`) {
        return sendSavedPage(res, 'contact', CONTACT_PAGE.sections)
      }
      return listingStoreUpstream(req, res, url)
    },
  })
})

afterAll(async () => {
  await storefront?.stop()
})

const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

const headerNavTexts = (page: Page) =>
  page.locator('header nav').first().locator('a').evaluateAll(links =>
    links.map(link => link.textContent?.trim() ?? '').filter(Boolean),
  )

describe.each(DESIGNS)('in the design %s', (design) => {
  it('keeps what a visitor chose in the accessibility toolbar, and its button, where the design has one', async () => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR' })
    try {
      await visitor.addInitScript(() => localStorage.setItem('a11y-preferences', JSON.stringify({ contrast: true, textScale: 1 })))
      const page = await visitor.newPage()
      await page.goto(storefront.url(design, `/_builder/preview/${SHARE_TOKEN}/contact`))
      await live(page)

      expect({
        classes: await page.evaluate(() => [...document.documentElement.classList].filter(name => name.startsWith('a11y-')).toSorted()),
        buttons: await page.getByRole('button', { name: 'Εργαλεία προσβασιμότητας', exact: true }).count(),
      }).toEqual(design === 'ekfyseosfyteias' ? { classes: ['a11y-contrast', 'a11y-text-1'], buttons: 1 } : { classes: [], buttons: 0 })
    }
    finally {
      await visitor.close()
    }
  })

  it.each(['/cart', '/checkout', '/account', '/sign-in'])('answers 404 for %s, which is somebody\'s own, in every language', async (page) => {
    const answers = await Promise.all(['', '/en'].map(language => storefront.request(design, `${language}/_builder/preview/${SHARE_TOKEN}${page}`)))
    expect(answers.map(({ statusCode }) => statusCode)).toEqual([404, 404])
  })

  it('draws the preview header menu with no hydration mismatch across three visits', async () => {
    const path = `/_builder/preview/${SHARE_TOKEN}/contact`
    for (const visit of [1, 2, 3]) {
      const ssr = await storefront.request(design, path)
      expect(ssr.statusCode, `visit ${visit}`).toBe(200)
      const ssrHeader = ssr.body.match(/<header[\s\S]*?<\/header>/)?.[0] ?? ''
      expect(ssrHeader, `visit ${visit}`).toContain(PREVIEW_LINK)

      const page = await storefront.browser.newPage({ viewport: { width: 1440, height: 900 } })
      const warnings: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'warning' || message.type() === 'error') {
          warnings.push(`${message.type()}: ${message.text()}`)
        }
      })
      page.on('pageerror', error => warnings.push(`pageerror: ${error.message}`))

      await page.goto(storefront.url(design, path))
      await live(page)
      // Hover the header navigation so lazily hydrated menus (`LazyUNavigationMenu`) hydrate too.
      const nav = page.locator('header nav').first()
      if (await nav.isVisible()) await nav.hover()

      expect(warnings, `visit ${visit}`).toEqual([])
      expect(await headerNavTexts(page), `visit ${visit}`).toEqual([PREVIEW_LINK])
      await page.close()
    }
    expect([...faults]).toEqual([])
  })

  it('says that a section around the header could not be read, over the page it draws all the same', async () => {
    const { statusCode, body } = await storefront.request(design, `/_builder/preview/${UNREAD_TOKEN}/contact`)

    expect(statusCode).toBe(200)
    expect(body).toContain('Κάποια στοιχεία δεν φορτώθηκαν')
    expect(body).toContain(PREVIEW_LINK)
    expect((await storefront.request(design, `/_builder/preview/${SHARE_TOKEN}/contact`)).body).not.toContain('Κάποια στοιχεία δεν φορτώθηκαν')
    expect([...faults]).toEqual([])
  })

  it('draws no hydration mismatch and one menu across three visits when the link carries no draft menus', async () => {
    const path = `/_builder/preview/${EMPTY_MENUS_TOKEN}/contact`
    const menusSeen: string[][] = []

    for (const visit of [1, 2, 3]) {
      const page = await storefront.browser.newPage({ viewport: { width: 1440, height: 900 } })
      const warnings: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'warning' || message.type() === 'error') {
          warnings.push(`${message.type()}: ${message.text()}`)
        }
      })
      page.on('pageerror', error => warnings.push(`pageerror: ${error.message}`))

      await page.goto(storefront.url(design, path))
      await live(page)
      const nav = page.locator('header nav').first()
      if (await nav.isVisible()) await nav.hover()

      expect(warnings, `visit ${visit}`).toEqual([])
      menusSeen.push(await headerNavTexts(page))
      await page.close()
    }

    expect(menusSeen[1]).toEqual(menusSeen[0])
    expect(menusSeen[2]).toEqual(menusSeen[0])
    expect([...faults]).toEqual([])
  })
})
