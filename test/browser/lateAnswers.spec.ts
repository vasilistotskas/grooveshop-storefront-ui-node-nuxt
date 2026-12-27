import type { ServerResponse } from 'node:http'
import type { Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makeAllAuthConfig, makeAllAuthSession, makeSessionResponse } from '../fixtures/allauth'
import { makeCart } from '../fixtures/cart'
import { fixtureUuid } from '../fixtures/product'
import { makeUserDetails } from '../fixtures/user'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { DESIGNS, browserStoreUpstream, designOf, faults, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * Who is signed in is what the shopper did last (#874). The answer to a
 * request that began before a sign-in, a sign-out or a change of account comes
 * after it, and carries nobody back in and nobody out.
 */
const AUTH = '/_allauth/app/v1/auth'
const ANNA = 7
const BASIL = 8
const EMAILS: Record<string, number> = { 'anna@example.com': ANNA, 'basil@example.com': BASIL }

/** The sessions allauth knows, by token, and whose each is. */
const live = new Map<string, number>()
/** The API tokens Django takes no more, though their session goes on or nobody has been told. */
const revoked = new Set<string>()
/** The sessions whose next code is wrong. */
const wrongCodes = new Set<string>()
let issued = 0
let visitors = 1
const signedIn = (user: number) => makeSessionResponse({ user: { id: user } })
const notSignedIn = (res: ServerResponse, status: 401 | 410) => sendJson(res, { status, data: { flows: [] }, meta: { is_authenticated: false } }, status)

/** The requests a store holds, by host: until `release`, whatever is asked of `paths` waits, answered as it was asked. */
const holds = new Map<string, { paths: RegExp, waiting: number, held: Promise<void> }>()

const upstream: FakeDjangoHandler = async (req, res, url) => {
  const path = url.pathname.replace('/api/v1', '')
  const token = req.headers['x-session-token'] as string | undefined
  const user = live.get(token ?? '') ?? live.get(String(req.headers.authorization).replace('Bearer access-', ''))
  // A confirmed address ends the old API token before the answer brings the new one.
  if (path === `${AUTH}/email/verify`) revoked.add(String(req.headers.authorization))
  const hold = holds.get(String(req.headers['x-forwarded-host']))
  if (hold?.paths.test(`${req.method} ${path}`)) {
    hold.waiting++
    await hold.held
  }

  if (path === `${AUTH}/login`) {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const who = EMAILS[(JSON.parse(Buffer.concat(chunks).toString()) as { email: string }).email]!
    if (token && !live.has(token)) return notSignedIn(res, 410)
    const fresh = `token-${++issued}`
    live.set(fresh, who)
    return sendJson(res, { ...signedIn(who), meta: { is_authenticated: true, session_token: fresh, access_token: `access-${fresh}` } })
  }
  if (path === `${AUTH}/email/verify`) {
    if (wrongCodes.delete(token!)) return sendJson(res, { status: 400, errors: [{ code: 'incorrect_code', param: 'key', message: 'Incorrect code.' }] }, 400)
    return sendJson(res, { ...signedIn(user!), meta: { is_authenticated: true, access_token: `access-${token}.${++issued}` } })
  }
  if (path === `${AUTH}/session` || path === '/_allauth/app/v1/config') {
    if (token && user === undefined) return notSignedIn(res, 410)
    if (path.endsWith('config')) return sendJson(res, makeAllAuthConfig())
    if (user === undefined) return notSignedIn(res, 401)
    if (req.method !== 'DELETE') return sendJson(res, signedIn(user))
    live.delete(token!)
    return notSignedIn(res, 401)
  }
  if (revoked.has(String(req.headers.authorization))) return sendJson(res, { detail: 'Invalid token.' }, 401)
  if (path === `${AUTH}/sessions`) return sendJson(res, { status: 200, data: [makeAllAuthSession({ is_current: true })] })
  if (path === '/_allauth/app/v1/account/authenticators') return sendJson(res, { status: 200, data: [] })
  if (/^\/user\/account\/\d+$/.test(path)) return sendJson(res, makeUserDetails({ id: Number(path.split('/').at(-1)) }))
  if (path === '/cart') return sendJson(res, makeCart({ uuid: String(req.headers['x-cart-id'] ?? fixtureUuid(9, 1)), items: [] }))
  if (path === '/websocket/ticket') return sendJson(res, { ticket: 'a-ticket', expiresIn: 60 })
  if (path === '/notification/user/unseen_count') return sendJson(res, { count: 0 })
  if (/^\/user\/account\/\d+\/notifications$/.test(path)) return sendJson(res, { count: 0, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: 0, page: 1, results: [] })
  if (path === '/blog/post/7/update_view_count') return sendJson(res, { viewCount: 1 })
  return browserStoreUpstream(req, res, url)
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

type Call = [method: string, path: string, body?: Record<string, string>]
const CART: Call = ['GET', '/api/cart']
const VIEW: Call = ['POST', '/api/blog/posts/7/update-view-count']
const SESSION: Call = ['GET', '/api/_allauth/app/v1/auth/session']
const CONFIG: Call = ['GET', '/api/_allauth/app/v1/config']
const CONFIRM: Call = ['POST', '/api/_allauth/app/v1/auth/email/verify', { key: '123456' }]
const PROFILE: Call = ['PATCH', `/api/user/account/${ANNA}`, { firstName: 'Anna' }]
const HELD = /^(?:GET \/cart|POST \/blog\/post\/7\/update_view_count|GET \/_allauth\/app\/v1\/(?:auth\/session|config)|PATCH \/user\/account\/7)$/

/** Sends a request as a script of the page does: the browser keeps whatever cookies its answer sets, when it comes. */
const send = (page: Page, [method, path, body]: Call) => page.evaluate(async ([method, path, body]) => {
  const form = path!.includes('/user/account/')
  const data = new FormData()
  for (const [name, value] of Object.entries((body ?? {}) as Record<string, string>)) data.append(name, value)
  const answer = await fetch(path as string, {
    method: method as string,
    // Else Chrome holds a sign-out back until a read of the same address has ended, for up to 20 seconds.
    cache: 'no-store',
    ...(body && (form ? { body: data } : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })),
  })
  await answer.text()
  return answer.status
}, [method, path, body] as const)

const signIn = async (page: Page, email: string) =>
  expect(await send(page, ['POST', `/api${AUTH}/login`, { email, password: 'a-test-password' }])).toBe(200)
const signOut = async (page: Page) =>
  expect(await send(page, ['DELETE', `/api${AUTH}/session`])).toBe(401)
/** Whom the storefront takes the browser for, from its cookies alone. */
const whoIs = (page: Page) => page.evaluate(() =>
  fetch('/api/_auth/session').then(answer => answer.json()).then((session: { user?: { id: number } }) => session.user?.id ?? null))

/** Has the app itself read the cart again, as a page does, and say what it found. */
const readCart = (page: Page) => page.evaluate(() => {
  const { _s: stores } = window.useNuxtApp!().$pinia as unknown as { _s: Map<string, { refreshCart: () => Promise<string> }> }
  return stores.get('cart')!.refreshCart()
})
const toldOfTheEnd = (page: Page) => page.getByText('Η συνεδρία έληξε', { exact: true })

/** Holds what the store of `page` asks Django of `paths`, from now until `release`. */
function holdUp(page: Page, paths: RegExp) {
  const { promise: held, resolve } = Promise.withResolvers<undefined>()
  const hold = { paths, waiting: 0, held }
  const { hostname, host } = new URL(page.url())
  const names = [hostname, host]
  for (const name of names) holds.set(name, hold)
  return {
    hold,
    /** Whatever is asked from now on goes through. */
    letThrough: () => names.forEach(name => holds.delete(name)),
    release: () => resolve(undefined),
  }
}

interface Change {
  /** Before: what the shopper is when the slow requests begin. */
  before: (page: Page) => Promise<void>
  late: Record<string, Call>
  /** What the shopper does while they are out. */
  then: (page: Page) => Promise<void>
  after: number | null
}
const CHANGES: Record<string, Change> = {
  'a sign-in': {
    before: async (page) => { await send(page, CART) },
    late: { cart: CART, view: VIEW, session: SESSION, config: CONFIG },
    then: page => signIn(page, 'anna@example.com'),
    after: ANNA,
  },
  'a sign-in after the session before had expired': {
    before: async (page) => {
      await signIn(page, 'anna@example.com')
      live.delete(`token-${issued}`)
    },
    late: { cart: CART, view: VIEW, session: SESSION, config: CONFIG },
    then: async (page) => {
      expect(await send(page, SESSION)).toBe(410)
      await signIn(page, 'anna@example.com')
    },
    after: ANNA,
  },
  'a sign-out': {
    before: page => signIn(page, 'anna@example.com'),
    late: { cart: CART, view: VIEW, session: SESSION, profile: PROFILE },
    then: signOut,
    after: null,
  },
  'a change of account': {
    before: page => signIn(page, 'anna@example.com'),
    late: { cart: CART, view: VIEW, session: SESSION, profile: PROFILE },
    then: async (page) => {
      await signOut(page)
      await signIn(page, 'basil@example.com')
    },
    after: BASIL,
  },
}

describe.each(DESIGNS)('%s', (design: Design) => {
  it.each(Object.entries(CHANGES))('an answer that began before %s leaves the shopper as they are', async (_what, { before, late, then, after }) => {
    const seen: Record<string, number | null> = {}
    for (const [index, [name, call]] of Object.entries(late).entries()) {
      // A store of its own, so nobody else's requests are held.
      const under = `late-${index}-${issued}`
      const visitor = await storefront.browser.newContext()
      await visitor.addCookies([{ name: 'cart-id', value: fixtureUuid(9, ++visitors), domain: `${under}.${hostOf(design)}`, path: '/' }])
      const page = await visitor.newPage()
      await page.goto(storefront.url(design, '/contact', under))
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      await page.waitForLoadState('networkidle')
      await before(page)

      expect(designOf(new URL(page.url()).hostname)).toBe(design)
      const { hold, letThrough, release } = holdUp(page, HELD)
      const answer = send(page, call)
      await expect.poll(() => hold.waiting, { message: `${name} is on its way` }).toBe(1)
      letThrough()

      await then(page)
      expect(await whoIs(page), `${name}, before the late answer`).toBe(after)
      release()
      await answer
      seen[name] = await whoIs(page)
      await visitor.close()
    }
    expect(seen).toEqual(Object.fromEntries(Object.keys(late).map(name => [name, after])))
  }, 60_000)

  /** A page of the store `under`, live, with Anna signed in. */
  async function annasPage(under: string) {
    const visitor = await storefront.browser.newContext()
    const page = await visitor.newPage()
    await page.goto(storefront.url(design, '/contact', under))
    await signIn(page, 'anna@example.com')
    await page.reload()
    await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
    await page.waitForLoadState('networkidle')
    return { visitor, page }
  }

  // Confirming a changed address gives the shopper a new token: Django refuses the
  // old one from the moment it has the code, before it answers and after.
  it('a cart read refused once the token was replaced ends no sign-in, and is read again', async () => {
    const { visitor, page } = await annasPage('replaced')
    const { hold, letThrough, release } = holdUp(page, /^GET \/cart$/)
    const refused = page.waitForResponse(answer => answer.url().endsWith('/api/cart'))
    const read = readCart(page)
    await expect.poll(() => hold.waiting).toBe(1)
    letThrough()

    expect(await send(page, CONFIRM)).toBe(200)
    release()

    expect((await refused).status()).toBe(425)
    expect([await read, await whoIs(page), await toldOfTheEnd(page).count()]).toEqual(['cart', ANNA, 0])
    await visitor.close()
  }, 60_000)

  it('nor does one refused before Django has answered the change', async () => {
    const { visitor, page } = await annasPage('replacing')
    const { hold, letThrough, release } = holdUp(page, /\/email\/verify$/)
    const confirmed = send(page, CONFIRM)
    await expect.poll(() => hold.waiting).toBe(1)
    letThrough()

    const refused = page.waitForResponse(answer => answer.url().endsWith('/api/cart'))
    const read = readCart(page)
    expect((await refused).status()).toBe(425)
    release()

    expect(await confirmed).toBe(200)
    expect([await read, await whoIs(page), await toldOfTheEnd(page).count()]).toEqual(['cart', ANNA, 0])
    await visitor.close()
  }, 60_000)

  it('tells the shopper once that their sign-in has ended, however many calls find out', async () => {
    const { visitor, page } = await annasPage('ended')
    const token = `token-${issued}`
    live.delete(token)
    revoked.add(`Bearer access-${token}`)

    await page.evaluate(async () => {
      const { _s: stores } = window.useNuxtApp!().$pinia as unknown as { _s: Map<string, Record<string, () => Promise<unknown>>> }
      await Promise.all([stores.get('auth')!.setupSession!(), stores.get('cart')!.refreshCart!(), stores.get('auth')!.setupSession!()])
    })

    await toldOfTheEnd(page).first().waitFor()
    expect([await toldOfTheEnd(page).count(), await whoIs(page)]).toEqual([1, null])
    await visitor.close()
  }, 60_000)

  // The connection dropped once the server had done its work, or the page was loaded again before it was drawn.
  it('a browser that never got an answer goes by what the shopper does next', async () => {
    const visitor = await storefront.browser.newContext()
    const page = await visitor.newPage()
    const open = async () => {
      await page.goto(storefront.url(design, '/contact'))
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      await page.waitForLoadState('networkidle')
    }
    /** The request the page would send, whose answer never reaches it. */
    const lost = async ([method, path, body]: Call) => {
      const Cookie = (await visitor.cookies()).map(({ name, value }) => `${name}=${value}`).join('; ')
      const answer = await storefront.request(design, path, { Cookie, 'Content-Type': 'application/json' }, { method, ...(body && { body: JSON.stringify(body) }) })
      return answer.statusCode
    }
    const seen: Record<string, number | null> = {}
    await open()

    await signIn(page, 'anna@example.com')
    live.delete(`token-${issued}`)
    expect(await lost(['GET', '/contact'])).toBe(200)
    await open()
    seen['its session expired, the page loaded again'] = await whoIs(page)

    await signIn(page, 'anna@example.com')
    expect(await lost(['DELETE', `/api${AUTH}/session`])).toBe(401)
    expect(await send(page, ['DELETE', '/api/_auth/session'])).toBe(200)
    seen['a sign-out, then the page\'s clear()'] = await whoIs(page)

    await signIn(page, 'anna@example.com')
    expect(await lost(['POST', `/api${AUTH}/login`, { email: 'basil@example.com', password: 'a-test-password' }])).toBe(200)
    await signIn(page, 'basil@example.com')
    seen['a sign-in, then the same again'] = await whoIs(page)
    await visitor.close()

    expect(seen).toEqual({
      'its session expired, the page loaded again': null,
      'a sign-out, then the page\'s clear()': null,
      'a sign-in, then the same again': BASIL,
    })
  }, 60_000)
})

// Asked during a change, the server cannot say that a sign-in has ended; it says when it can, and the page asks again then.
it('a sign-in that ended as a wrong code was typed is told without another press', async () => {
  const visitor = await storefront.browser.newContext()
  const page = await visitor.newPage()
  await page.goto(storefront.url('default', '/contact', 'judged'))
  await signIn(page, 'anna@example.com')
  await page.reload()
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.waitForLoadState('networkidle')
  const token = `token-${issued}`
  wrongCodes.add(token)
  const { hold, letThrough, release } = holdUp(page, /\/email\/verify$/)
  const typed = send(page, CONFIRM)
  await expect.poll(() => hold.waiting).toBe(1)
  letThrough()

  live.delete(token)
  const refused = page.waitForResponse(answer => answer.url().endsWith('/api/cart'))
  void readCart(page)
  expect((await refused).status()).toBe(425)
  release()
  expect(await typed).toBe(400)

  await toldOfTheEnd(page).waitFor({ timeout: 20_000 })
  expect(await whoIs(page)).toBe(null)
  await visitor.close()
}, 60_000)

it('a sign-in lasts a month, with or without a cart', async () => {
  const visitor = await storefront.browser.newContext()
  const page = await visitor.newPage()
  await page.goto(storefront.url('default', '/contact', 'month'))
  await signIn(page, 'anna@example.com')

  const session = (await visitor.cookies()).find(cookie => cookie.name === 'nuxt-auth-session')!
  await visitor.close()

  expect((session.expires - Date.now() / 1000) / 86_400).toBeCloseTo(30, 1)
})

it('drew every page from what a store has', () => {
  // But for what a page is told that still brings a session allauth has ended, which is what is tried here.
  expect([...faults].filter(fault => !/\b(?:401 Unauthorized|410 Gone)\b/.test(fault))).toEqual([])
})
