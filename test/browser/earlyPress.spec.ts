import type { Locator, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeBlogComment } from '../fixtures/blog'
import { sendJson } from '../helpers/e2e'
import { accountStoreUpstream, signIn } from './accountStore'
import { BLOG_PAGES } from './blogStore'
import { answering } from './elementPages'
import { drawn } from './press'
import { productAddress } from './productStore'
import { DESIGNS } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A page the cache keeps is drawn for nobody, and who the visitor is comes
 * after it (#965). A signed-in shopper who presses the account link before
 * that reaches their account, and a guest the sign-in; every other link that
 * asks who they are leads where it says, and whoever has gone on to another
 * page by then stays there.
 */
let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({
    upstream: (req, res, url) => {
      if (/\/blog\/post\/\d+\/comments$/.test(url.pathname)) return sendJson(res, { count: 1, links: { next: null, previous: null }, totalPages: 1, pageSize: 10, pageTotalResults: 1, page: 1, results: [makeBlogComment()] })
      accountStoreUpstream(req, res, url)
    },
  })
})
afterAll(async () => {
  await storefront?.stop()
})

const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: {
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
} as const
type Device = keyof typeof DEVICES
/** Where a design has a link to the account: ekfyseosfyteias's header has none, its phone tab bar does. */
const WITH_LINK: Record<Design, Device[]> = { default: ['desktop', 'phone'], webside: ['desktop', 'phone'], ekfyseosfyteias: ['phone'] }

async function visitorOf(design: Design, device: Device, member: boolean) {
  const visitor = await storefront.browser.newContext({ locale: 'el-GR', ...DEVICES[device] })
  if (member) await signIn(visitor, storefront.url(design, '/'))
  const page = await visitor.newPage()
  page.setDefaultTimeout(15000)
  return { visitor, page }
}
/** Holds what `page` asks at `address` until it is let go. */
async function held(page: Page, address: string) {
  const { promise, resolve } = Promise.withResolvers<true>()
  await page.route(address, async (route) => {
    await promise
    await route.continue()
  })
  return () => resolve(true)
}
const live = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
/** The way to the account as a page drawn for nobody has it: the header's, or the phone's tab. */
const accountLink = (page: Page) => page.locator('a[href^="/account/login"]').filter({ visible: true }).first()
const addressOf = (page: Page) => {
  const { pathname, search, hash } = new URL(page.url())
  return pathname + search + hash
}
/** The heart beside the account: in the header, or a tab of the phone's bar. */
const favouritesLink = (page: Page) => page.getByRole('link', { name: /^(Αγαπημένα|Αποθηκευμένα)$/ }).filter({ visible: true }).first()
/** Where a design has it, and the list it opens. */
const FAVOURITES: Record<Design, { devices: Device[], list: string }> = {
  default: { devices: ['desktop', 'phone'], list: '/account/favourites/products' },
  webside: { devices: ['desktop'], list: '/account/favourites/posts' },
  ekfyseosfyteias: { devices: ['phone'], list: '/account/favourites/products' },
}

/** Opens `address` with the session held, once the page is live; `answer` lets the session go. */
async function openedEarly(page: Page, design: Design, address: string) {
  const answer = await held(page, '**/api/_auth/session')
  await page.goto(storefront.url(design, address))
  await live(page)
  return answer
}
/** Every navigation of the app that has ended from now on: where it led, and whether it was given up. */
async function navigations(page: Page): Promise<(count: number) => Promise<string[]>> {
  await page.evaluate(() => {
    const ended: string[] = []
    Object.assign(window, { ended })
    window.useNuxtApp!().$router.afterEach((to, _from, failure) => {
      ended.push(`${to.path}${failure ? ' given up' : ''}`)
    })
  })
  return async (count) => {
    await page.waitForFunction(count => (window as unknown as { ended: string[] }).ended.length >= count, count)
    await drawn(page)
    return page.evaluate(() => (window as unknown as { ended: string[] }).ended)
  }
}

describe.concurrent.each(DESIGNS)('the account link of a cached page in the design %s', (design) => {
  describe.each(WITH_LINK[design])('on a %s', (device) => {
    it('takes a signed-in shopper to their account when they press it before the page is live', async () => {
      const { visitor, page } = await visitorOf(design, device, true)
      const letGo = await held(page, '**/_nuxt/*.js')
      await page.goto(storefront.url(design, '/blog'), { waitUntil: 'commit' })
      await accountLink(page).click({ noWaitAfter: true })
      letGo()
      await page.waitForURL(url => url.pathname !== '/blog')
      expect(addressOf(page)).toBe('/account')
      await visitor.close()
    }, 30000)

    it.each([[true, '/account'], [false, '/account/login?next=/blog']])('waits to know who pressed it while the session is read (signed in: %s), then opens %s', async (member, target) => {
      const { visitor, page } = await visitorOf(design, device, member)
      const letGo = await held(page, '**/api/_auth/session')
      const opened = new Set<string>()
      page.on('framenavigated', () => opened.add(addressOf(page)))
      await page.goto(storefront.url(design, '/blog'))
      await live(page)
      await accountLink(page).click()
      letGo()
      await page.waitForURL(url => url.pathname + url.search === target)
      // The sign-in page was never opened on the way to the account.
      expect([...opened]).toEqual(['/blog', target])
      await visitor.close()
    }, 30000)
  })

  it('takes a signed-in shopper at the sign-in page to the page of the account that asked for it', async () => {
    const { visitor, page } = await visitorOf(design, 'desktop', true)
    await page.goto(storefront.url(design, '/account/login?next=/account/orders'))
    expect(addressOf(page)).toBe('/account/orders')
    await visitor.close()
  }, 30000)
})

describe.concurrent.each(DESIGNS)('a press given up for another in the design %s', (design) => {
  const post = BLOG_PAGES['blog-post'].address
  const device = WITH_LINK[design][0]!
  const favourites = FAVOURITES[design].devices[0]!
  const PRESSES: [who: string, member: boolean, what: string, device: Device, link: (page: Page) => Locator, path: string][] = [
    ['a signed-in shopper', true, 'the account link', device, accountLink, '/account/login'],
    ['a guest', false, 'the account link', device, accountLink, '/account/login'],
    ['a signed-in shopper', true, 'their favourites', favourites, favouritesLink, FAVOURITES[design].list],
    ['a guest', false, 'the favourites', favourites, favouritesLink, FAVOURITES[design].list],
  ]

  it.each(PRESSES)('leaves %s (signed in: %s) who pressed %s on the page they pressed next', async (_who, member, _what, device, link, path) => {
    const { visitor, page } = await visitorOf(design, device, member)
    const answer = await openedEarly(page, design, '/blog')
    const ended = await navigations(page)
    await link(page).click()
    await drawn(page)
    await page.locator(`#main-content a[href="${post}"]`).first().click()
    await page.waitForURL(url => url.pathname === post)
    answer()

    expect(await ended(2)).toEqual([post, `${path} given up`])
    expect(addressOf(page)).toBe(post)
    // Drawn as the page it is, and not in the frame of the sign-in it was on the way to.
    expect(await page.evaluate(() => window.useNuxtApp!().$router.currentRoute.value.meta.layout)).toBe('default')
    await visitor.close()
  }, 30000)

  it.each([true, false])('leaves whoever goes a step back where they went, with the step forward still there (signed in: %s)', async (member) => {
    const { visitor, page } = await visitorOf(design, device, member)
    const answer = await openedEarly(page, design, '/blog')
    const ended = await navigations(page)
    await page.locator(`#main-content a[href="${post}"]`).first().click()
    await page.waitForURL(url => url.pathname === post)
    await accountLink(page).click()
    await drawn(page)
    await page.goBack()
    expect(await ended(2)).toEqual([post, '/blog'])
    answer()

    expect(await ended(3)).toEqual([post, '/blog', '/account/login given up'])
    expect(addressOf(page)).toBe('/blog')
    await page.goForward()
    expect(await ended(4)).toEqual([post, '/blog', '/account/login given up', post])
    expect(addressOf(page)).toBe(post)
    await visitor.close()
  }, 30000)

  // Why a guard answers with nothing, never `false`: the router would take back the step it gives up, on to the page ahead.
  it.each([true, false])('leaves whoever steps back into the account and forward again on the page they left (signed in: %s)', async (member) => {
    const { visitor, page } = await visitorOf(design, device, member)
    await page.goto(storefront.url(design, '/blog'))
    await live(page)
    const pathname = member ? '/account' : '/account/login'
    for (const path of [pathname, post, '/blog/categories']) {
      await page.evaluate(path => window.useNuxtApp!().$router.push(path), path)
      await page.waitForURL(url => url.pathname === path)
    }
    await page.goBack()
    await page.waitForURL(url => url.pathname === post)

    // Loaded again, the page knows nobody, and has its steps still.
    const answer = await held(page, '**/api/_auth/session')
    await page.reload()
    await live(page)
    const ended = await navigations(page)
    await page.goBack()
    await drawn(page)
    await page.goForward()
    expect(await ended(1)).toEqual([post])
    answer()

    expect(await ended(2)).toEqual([post, `${pathname} given up`])
    await page.goBack()
    // The step before the page they are on, so nothing moved them on it.
    expect(await ended(3)).toEqual([post, `${pathname} given up`, pathname])
    expect(new URL(page.url()).pathname).toBe(pathname)
    await visitor.close()
  }, 30000)

  it('leaves a signed-in shopper who then pressed the page they are on where they are', async () => {
    const { visitor, page } = await visitorOf(design, device, true)
    const answer = await openedEarly(page, design, '/blog')
    const ended = await navigations(page)
    await accountLink(page).click()
    // Whichever link of the page leads to it (its menu's, its trail's).
    await page.evaluate(() => {
      void window.useNuxtApp!().$router.push('/blog')
    })
    answer()

    expect(await ended(2)).toEqual(['/blog given up', '/account/login given up'])
    expect(addressOf(page)).toBe('/blog')
    await visitor.close()
  }, 30000)
})

describe.concurrent.each(DESIGNS)('a link that asks who the visitor is, pressed early in the design %s', (design) => {
  const { devices, list } = FAVOURITES[design]
  it.each(devices.flatMap(device => [[device, true, list], [device, false, `/account/login?next=${list}`]] as const))('opens the favourites on a %s, or the sign-in that leads there (signed in: %s)', async (device, member, target) => {
    const { visitor, page } = await visitorOf(design, device, member)
    const answer = await openedEarly(page, design, '/blog')
    await favouritesLink(page).click()
    answer()
    await page.waitForURL(url => url.pathname !== '/blog')
    expect(addressOf(page)).toBe(target)
    await visitor.close()
  }, 30000)

  /** What invites a guest to sign in from the page itself, and the place it brings them back to. */
  const INVITATIONS: [what: string, address: string, link: RegExp, place: string][] = [
    ['to write a review', productAddress('offered'), /^Συνδέσου για να γράψεις κριτική$/, '#reviews'],
    ...(design === 'webside'
      ? [['to collect a product\'s points', productAddress('offered'), /πόντους/, '#main-content']] as [string, string, RegExp, string][]
      : [
          ['to join the programme', '/loyalty-program', /^Γίνε μέλος/, '#main-content'],
          ['to sign in to the programme', '/loyalty-program', /^Σύνδεση|^Συνδέσου|^Έχω/, '#main-content'],
        ] as [string, string, RegExp, string][]),
  ]
  it.each(INVITATIONS)('brings a signed-in shopper back to the place of the invitation %s', async (_what, address, name, place) => {
    for (const early of ['before the page is live', 'while the session is read'] as const) {
      const { visitor, page } = await visitorOf(design, 'desktop', true)
      const press = () => page.locator('#main-content').getByRole('link', { name }).first().click({ noWaitAfter: true })
      if (early === 'before the page is live') {
        const letGo = await held(page, '**/_nuxt/*.js')
        await page.goto(storefront.url(design, address), { waitUntil: 'commit' })
        await press()
        letGo()
      }
      else {
        const answer = await openedEarly(page, design, address)
        await press()
        answer()
      }
      await page.waitForURL(url => url.pathname + url.hash !== address)
      expect(addressOf(page), early).toBe(address + place)
      await visitor.close()
    }
  }, 40000)

  it('reads a session that could not be read once more, before it takes anyone for a guest', async () => {
    const { visitor, page } = await visitorOf(design, WITH_LINK[design][0]!, true)
    // The first reading alone is lost, as a phone's connection loses one.
    await page.route('**/api/_auth/session', route => route.abort('connectionreset'), { times: 1 })
    const failed = page.waitForEvent('requestfailed', request => request.url().endsWith('/api/_auth/session'))
    await page.goto(storefront.url(design, '/blog'))
    await live(page)
    await failed
    await accountLink(page).click()
    await page.waitForURL(url => url.pathname !== '/blog')
    expect(addressOf(page)).toBe('/account')
    await visitor.close()
  }, 30000)

  // ekfyseosfyteias shows no comments.
  it.runIf(design !== 'ekfyseosfyteias')('opens the reply to a comment once, however often it is tapped meanwhile', async () => {
    const { visitor, page } = await visitorOf(design, 'desktop', true)
    const answer = await openedEarly(page, design, BLOG_PAGES['blog-post'].address)
    const reply = page.getByRole('button', { name: 'Απάντηση', exact: true })
    // The comments answer once they are in sight, each in its own time.
    await reply.scrollIntoViewIfNeeded()
    await answering(page, reply)
    await reply.click()
    await reply.click()
    answer()
    await page.waitForFunction(() => window.useNuxtApp!().payload.state['$snuxt-session']?.user)
    const form = page.locator('[id^="reply-comment-form"]')
    await form.waitFor()
    await drawn(page)
    expect(await form.count()).toBe(1)
    await visitor.close()
  }, 30000)
})
