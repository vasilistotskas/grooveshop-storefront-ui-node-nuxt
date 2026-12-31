import type { Page } from 'playwright-core'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAllAuthConfig, makeEmailAddress, makeSessionResponse } from '../fixtures/allauth'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { accountStoreUpstream, shopperCookie, signIn } from './accountStore'
import { DESIGNS, faults, sectionPath } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * After the platform's secret key was replaced, Django gives a signed-in session a
 * new name with the first allauth read of it. It says that name once, and answers
 * the old one with 410 from then on. A shopper who opens a page stays signed in,
 * whether the server draws it for them or a cache has it (#1022).
 */
const ALLAUTH = '/_allauth/app/v1'
const SESSION = 'nuxt-auth-session'
const FIRST = 'name-0'

/** The one name allauth knows the session by, and how often the key was replaced since it was last asked. */
let live = FIRST
let replaced = 0
/** What allauth was asked, by which name, and what it said: the new name, or that it knows none. */
let asked: { path: string, name: string | undefined, told?: string }[] = []

const upstream: FakeDjangoHandler = (req, res, url) => {
  if (!url.pathname.startsWith(ALLAUTH)) return accountStoreUpstream(req, res, url)
  const path = url.pathname.slice(ALLAUTH.length)
  if (path === '/auth/login') {
    live = FIRST
    return sendJson(res, { ...makeSessionResponse({ user: { id: 9 } }), meta: { is_authenticated: true, session_token: live, access_token: 'knox' } })
  }
  const name = req.headers['x-session-token'] as string | undefined
  const ask: (typeof asked)[number] = { path, name }
  asked.push(ask)
  if (name && name !== live) {
    ask.told = '410'
    return sendJson(res, { status: 410, data: { flows: [] }, meta: { is_authenticated: false } }, 410)
  }
  if (name && replaced > 0) {
    replaced--
    ask.told = live = `name-${Number(live.split('-')[1]) + 1}`
  }
  const meta = ask.told ? { session_token: ask.told } : {}
  if (path === '/config') return sendJson(res, { ...makeAllAuthConfig(), meta })
  if (path === '/auth/session') {
    const session = makeSessionResponse({ user: { id: 9 } })
    return sendJson(res, { ...session, meta: { ...session.meta, ...meta } })
  }
  if (path === '/account/email') return sendJson(res, { status: 200, data: [makeEmailAddress({ email: 'shopper@example.com' })], meta })
  return accountStoreUpstream(req, res, url)
}

let storefront: Storefront
beforeAll(async () => {
  faults.clear()
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})
beforeEach(() => {
  asked = []
  replaced = 0
})

const sessionCookies = (setCookie: string[] | undefined) => (setCookie ?? []).filter(cookie => cookie.startsWith(`${SESSION}=`))
/** Whom the storefront takes the browser for, from its cookies alone. */
const whoIs = (page: Page) => page.evaluate(() =>
  fetch('/api/_auth/session').then(answer => answer.json()).then((session: { user?: { id: number } }) => session.user?.id ?? null))
/** The page of a cache, and those the server draws for the shopper: one that reads the session, one that reads more of allauth. */
const PAGES = ['/contact', '/account', '/account/email']

describe.each(DESIGNS)('%s', (design: Design) => {
  it.each(PAGES)('a shopper who opens %s first stays signed in, and allauth is never asked by the old name', async (path) => {
    const visitor = await storefront.browser.newContext()
    const page = await visitor.newPage()
    await signIn(visitor, storefront.url(design, '/'))
    asked = []
    replaced = 1

    // The last allauth reads of a page come once the browser is idle.
    const last = Promise.all(['auth/sessions', 'account/authenticators'].map(read => page.waitForResponse(answer => answer.url().endsWith(`${ALLAUTH}/${read}`))))
    await page.goto(storefront.url(design, path))
    expect((await last).map(answer => answer.status())).toEqual([200, 200])

    expect(replaced, 'the session was renamed').toBe(0)
    expect(asked[0]).toEqual({ path: '/auth/session', name: FIRST, told: 'name-1' })
    expect(asked.slice(1).filter(({ name }) => name !== 'name-1')).toEqual([])
    expect([await whoIs(page), new URL(page.url()).pathname]).toEqual([9, path])
    expect(await page.getByText('Η συνεδρία έληξε', { exact: true }).count()).toBe(0)
    await visitor.close()
  }, 60_000)

  // The key was replaced twice, so two reads of one render are each given a name.
  it('a page the server draws carries the last name its reads were given, once, and is kept nowhere', async () => {
    const cookie = await shopperCookie(storefront.url(design, '/'))
    asked = []
    replaced = 2

    const answer = await storefront.request(design, '/account', { Cookie: cookie })

    expect(answer.statusCode).toBe(200)
    expect(asked.filter(({ told }) => told).map(({ told }) => told)).toEqual(['name-1', 'name-2'])
    const given = sessionCookies(answer.headers['set-cookie'])
    expect(given).toHaveLength(1)
    expect(answer.headers['cache-control']).toBe('private, no-store')

    asked = []
    const next = await storefront.request(design, `/api${ALLAUTH}/auth/session`, { Cookie: given[0]!.split(';')[0]! })
    expect([next.statusCode, asked]).toEqual([200, [{ path: '/auth/session', name: 'name-2' }]])
  }, 60_000)

  it.each(['/contact', '/account/login'])('a visitor without a session is given none at %s', async (path) => {
    const answer = await storefront.request(design, path)

    expect([answer.statusCode, sessionCookies(answer.headers['set-cookie'])]).toEqual([200, []])
  })

  it('a page of the cache gives nobody a session, not even who had it drawn', async () => {
    const cookie = await shopperCookie(storefront.url(design, '/'))
    asked = []
    replaced = 1

    const answers = [await storefront.request(design, sectionPath('faq'), { Cookie: cookie }), await storefront.request(design, sectionPath('faq'))]

    // Said to be of the cache by the header that lets the edge keep it.
    expect(answers.map(({ statusCode, headers }) => [statusCode, headers['cloudflare-cdn-cache-control'], sessionCookies(headers['set-cookie'])]))
      .toEqual(answers.map(() => [200, expect.stringContaining('max-age='), []]))
    expect(asked.filter(({ name }) => name)).toEqual([])
  })

  it('a sign-in that has really ended is told so at once, on a page the server draws', async () => {
    const cookie = await shopperCookie(storefront.url(design, '/'))
    live = 'of-nobody'

    const answer = await storefront.request(design, '/account', { Cookie: cookie })

    const given = sessionCookies(answer.headers['set-cookie'])
    expect(given.length).toBeGreaterThan(0)
    expect(given.filter(one => !one.startsWith(`${SESSION}=;`))).toEqual([])
  })
})

it('drew every page from what a store has', () => {
  // But for the sign-in that had ended, which is what is tried last.
  expect([...faults].filter(fault => !/\b410\b/.test(fault))).toEqual([])
})
