import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PAGE_ANCHORS } from '../../shared/utils/staticLayoutRoutes'
import { sendJson } from '../helpers/e2e'
import { listingStoreUpstream } from './listingStore'
import { PAGE_LIMIT_MS, followRequests, inTime } from './inTime'
import { DESIGNS, faults, sendSavedPage } from './store'
import type { Design } from './store'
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
const REFUSED_TOKEN = 'share-preview-expired-link-0000'
const PRODUCT_TOKEN = 'share-preview-of-a-product-0000'
const PREVIEW_LINK = 'Πρόχειρη επικοινωνία'

/** The three links of the menu these stores published (`store.ts`). */
const PUBLISHED_MENUS = [['Σύνδεσμος', 'Σύνδεσμος', 'Σύνδεσμος']]
/** The menu of a header nobody set: ekfyseosfyteias's has none. */
const STANDARD_MENUS: Record<Design, string[][]> = {
  default: [['Κατάστημα', 'Προσφορές', 'Blog', 'Δωροκάρτες', 'Επιβράβευση']],
  webside: [['Κατάστημα', 'Blog', 'Προσφορές', 'Δωροκάρτες']],
  ekfyseosfyteias: [],
}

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

/** How often Django was asked for each link. */
const asked = new Map<string, number>()
/** Done once Django is asked for the product a template is shown on. It answers the link only then: a page that asks for the two in turn stands still. */
let productAsked = Promise.withResolvers<true>()

beforeAll(async () => {
  faults.clear()
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      const path = url.pathname.replace('/api/v1', '')
      const token = path.match(/^\/builder\/preview\/([^/]+)\//)?.[1]
      if (token) asked.set(token, (asked.get(token) ?? 0) + 1)
      if (token === REFUSED_TOKEN) return sendJson(res, { code: 'preview_link_expired', detail: 'Preview link expired.' }, 404)
      if (path === '/product' && url.searchParams.get('ordering') === '-createdAt') productAsked.resolve(true)
      if (token === PRODUCT_TOKEN) {
        void productAsked.promise.then(() => sendSavedPage(res, 'product', { main: { type: `${PAGE_ANCHORS.product}@1`, settings: {} } }))
        return
      }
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

/** The links of every menu in the header, a list for each. */
const headerMenus = (page: Page) =>
  page.locator('header nav:visible').evaluateAll(menus =>
    menus.map(menu => [...menu.querySelectorAll('a')].map(link => link.textContent.trim()).filter(Boolean)),
  )

/** The menus of a page at `path` once it is awake, and what the browser complained of. */
const visit = (design: Design, path: string, name: string) => inTime(`${design} ${path}, ${name}`, PAGE_LIMIT_MS, async ({ at, open }) => {
  const page = await storefront.browser.newPage({ viewport: { width: 1440, height: 900 } })
  try {
    followRequests(page, open)
    const said: string[] = []
    page.on('console', message => ['warning', 'error'].includes(message.type()) && said.push(`${message.type()}: ${message.text()}`))
    page.on('pageerror', error => said.push(`pageerror: ${error.message}`))
    at('loading')
    await page.goto(storefront.url(design, path))
    at('waking up')
    await live(page)
    const menus = await headerMenus(page)
    // A menu that waits to be pointed at (`LazyUNavigationMenu`) wakes up too, and may complain then.
    const menu = page.locator('header nav:visible').first()
    if (await menu.isVisible()) await menu.hover()
    return { said, menus }
  }
  finally {
    await page.close()
  }
})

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
    for (const name of ['visit 1', 'visit 2', 'visit 3']) {
      const ssr = await storefront.request(design, path)
      expect(ssr.statusCode, name).toBe(200)
      expect(ssr.body.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '', name).toContain(PREVIEW_LINK)

      expect(await visit(design, path, name), name).toEqual({ said: [], menus: [[PREVIEW_LINK]] })
    }
    expect([...faults]).toEqual([])
  })

  it.each([
    ['one that shows a page', SHARE_TOKEN],
    ['one that shows nothing any more', REFUSED_TOKEN],
  ])('asks Django once for a link, %s', async (_link, token) => {
    asked.clear()
    await visit(design, `/_builder/preview/${token}/contact`, 'the only visit')
    expect(asked.get(token)).toBe(1)
  })

  it('leaves the link for the store with a page of its own, and asks for the link again on the way back', async () => {
    asked.clear()
    await inTime(`${design} out of a link and back`, PAGE_LIMIT_MS, async ({ at, open }) => {
      const page = await storefront.browser.newPage({ viewport: { width: 1440, height: 900 } })
      try {
        followRequests(page, open)
        const link = `/_builder/preview/${SHARE_TOKEN}/contact`
        at('opening the link')
        await page.goto(storefront.url(design, link))
        await live(page)
        at('leaving for the store')
        await page.locator('header nav').getByRole('link', { name: PREVIEW_LINK }).first().click()
        await page.waitForURL(url => url.pathname === '/contact')
        await live(page)
        expect(await headerMenus(page)).toEqual(PUBLISHED_MENUS)
        // The store's page runs what counts visits, which must not read the link's token.
        expect(await page.evaluate(() => document.referrer)).toBe(storefront.url(design, '/'))

        at('going back')
        await page.goBack()
        await page.waitForURL(url => url.pathname === link)
        await live(page)
        expect(await headerMenus(page)).toEqual([[PREVIEW_LINK]])
      }
      finally {
        await page.close()
      }
    })
    expect(asked.get(SHARE_TOKEN)).toBe(2)
  })

  it('asks for the link again when the browser gives the page back as it was left', async () => {
    asked.clear()
    await inTime(`${design} a link given back`, PAGE_LIMIT_MS, async ({ at, open }) => {
      const page = await storefront.browser.newPage()
      try {
        followRequests(page, open)
        await page.goto(storefront.url(design, `/_builder/preview/${SHARE_TOKEN}/contact`))
        await live(page)
        at('coming back to it')
        const again = page.waitForEvent('load')
        // Playwright starts Chrome without the memory it keeps such pages in, so the page is told what Chrome would tell it.
        await page.evaluate(() => void window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
        await again
      }
      finally {
        await page.close()
      }
    })
    expect(asked.get(SHARE_TOKEN)).toBe(2)
  })

  it.each([
    ['before its scripts are there', false],
    ['once it is awake, a way without a link too', true],
  ])('stays in the frame an assistant shows it in when a link to the store is pressed, %s', async (_when, awake) => {
    await inTime(`${design} a framed link`, PAGE_LIMIT_MS, async ({ at, open }) => {
      // The assistant's page is of the internet to Chrome, which asks before one reaches this machine.
      const visitor = await storefront.browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['local-network-access'] })
      try {
        const page = await visitor.newPage()
        followRequests(page, open)
        const link = storefront.url(design, `/_builder/preview/${SHARE_TOKEN}/contact`)
        const outside = 'https://assistant.localhost/'
        await page.route(outside, route => route.fulfill({ contentType: 'text/html', body: `<iframe src="${link}" width="1400" height="800"></iframe>` }))
        if (!awake) await page.route('**/_nuxt/**/*.js', route => route.abort())
        const gone: string[] = []
        page.on('request', request => request.isNavigationRequest() && gone.push(request.url()))
        at('loading')
        await page.goto(outside)
        const framed = page.frame({ url: link })!
        if (awake) await framed.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
        at('pressing a link of its menu')
        await framed.locator('header nav').getByRole('link', { name: PREVIEW_LINK }).first().click()
        if (awake) await framed.evaluate(() => window.useNuxtApp!().$router.push('/search?query=usb'))
        // Asked after it, so a page the press had led to would have been asked for by the time this is answered.
        await framed.evaluate(async address => void await fetch(address), link)
        expect(gone).toEqual([outside, link])
        expect(page.frames().map(frame => frame.url())).toEqual([outside, link])
        expect(await framed.locator('header nav').getByRole('link', { name: PREVIEW_LINK }).first().isVisible()).toBe(true)
      }
      finally {
        await visitor.close()
      }
    })
  })

  it('asks for the product a template is shown on beside the link, not after it', async () => {
    productAsked = Promise.withResolvers<true>()
    const answer = await inTime(`${design} a product's template`, PAGE_LIMIT_MS, () => storefront.request(design, `/_builder/preview/${PRODUCT_TOKEN}/product`))
    expect(answer.statusCode).toBe(200)
  })

  it('says that a section around the header could not be read, over the page it draws all the same', async () => {
    const { statusCode, body } = await storefront.request(design, `/_builder/preview/${UNREAD_TOKEN}/contact`)

    expect(statusCode).toBe(200)
    expect(body).toContain('Κάποια στοιχεία δεν φορτώθηκαν')
    expect(body).toContain(PREVIEW_LINK)
    expect((await storefront.request(design, `/_builder/preview/${SHARE_TOKEN}/contact`)).body).not.toContain('Κάποια στοιχεία δεν φορτώθηκαν')
    expect([...faults]).toEqual([])
  })

  it('draws the design\'s standard menu with no hydration mismatch across three visits when the link carries no draft menus', async () => {
    for (const name of ['visit 1', 'visit 2', 'visit 3']) {
      expect(await visit(design, `/_builder/preview/${EMPTY_MENUS_TOKEN}/contact`, name), name)
        .toEqual({ said: [], menus: STANDARD_MENUS[design] })
    }
    expect([...faults]).toEqual([])
  })
})
