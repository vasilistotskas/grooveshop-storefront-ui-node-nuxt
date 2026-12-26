import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makePendingFlowResponse, makeSessionResponse } from '../fixtures/allauth'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { accountStoreUpstream } from './accountStore'
import { DESIGNS, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A sign-up is counted once by Meta and TikTok, when its code is entered: the
 * pixel's event carries the id of Django's own, which only the answer to the
 * code says. So a page loaded again between the form and the code, which a
 * phone does by itself, or the code entered in another tab, changes nothing.
 */
const AUTH = '/_allauth/app/v1/auth'
const PIXELS = { metaPixelId: '1234567890', tiktokPixelId: 'TIKTOK123' }
/** The categories of the banner of this build, as `test/e2e/signupConsent.ts` names them, and the services of the store. */
const DECISION = {
  ncc_c: ['n', 'functionality_storage', 'ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage', 'personalization_storage'].join(''),
  ncc_s: 'Meta~TikTok',
}
const ALLOWS_ADS = 'n~ad_storage'
const WITHDRAWN = 'n'

/** What Django reported to Meta, by the store, and what each sign-up request said of advertising. */
const reported = new Map<string, string[]>()
const said = new Map<string, Record<string, unknown>[]>()
let events = 0

const upstream: FakeDjangoHandler = async (req, res, url) => {
  const host = String(req.headers['x-forwarded-host'] ?? url.searchParams.get('domain')).split(':')[0]!
  const path = url.pathname
  const token = req.headers['x-session-token']
  const asked = `${req.method} ${path.replace(AUTH, '')}`
  const adHeaders = () => Object.fromEntries(Object.entries(req.headers).filter(([name]) => /^x-(?:consent|meta)-/.test(name)))
  const pending = { ...makePendingFlowResponse('verify_email'), meta: { is_authenticated: false, session_token: 'signing-up' } }

  if (path === '/api/v1/tenant/resolve') {
    const end = res.end.bind(res)
    res.end = ((body: string) => end(JSON.stringify({ ...JSON.parse(body), ...PIXELS }))) as typeof res.end
    return accountStoreUpstream(req, res, url)
  }
  if (asked === 'POST /signup') {
    said.set(host, [adHeaders()])
    return sendJson(res, pending, 401)
  }
  if (asked === 'GET /session' && token === 'signing-up') return sendJson(res, pending, 401)
  if (asked === 'POST /email/verify') {
    said.get(host)!.push(adHeaders())
    const id = req.headers['x-consent-ads'] === 'granted' ? String(++events).padStart(32, 'a') : undefined
    if (id) reported.set(host, [...(reported.get(host) ?? []), id])
    const session = makeSessionResponse({ user: { id: 9 } })
    return sendJson(res, { ...session, meta: { is_authenticated: true, session_token: 'a-shopper', access_token: 'a-shopper', signed_up: true, ...(id && { signed_up_event_id: id }) } })
  }
  return accountStoreUpstream(req, res, url)
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

/** The vendors' scripts, as far as a queued call reaching them: each tells `received` and nothing leaves this machine. */
const META = `{
  const take = (...call) => window.received('Meta', JSON.stringify(call))
  const queued = window.fbq.queue.splice(0)
  window.fbq.callMethod = take
  for (const call of queued) take(...call)
}`
const TIKTOK = `{
  const take = call => window.received('TikTok', JSON.stringify([...call]))
  const queued = window.ttq.splice(0)
  window.ttq.push = take
  for (const call of queued) take(call)
}`

/** A visitor of a store of its own, who allows advertising, and the sign-ups the pixels of all their tabs were told of. */
async function visitorOf(design: Design, store: string) {
  const visitor = await storefront.browser.newContext()
  const domain = `${store}.${hostOf(design)}`
  const decide = (enabled: string) => visitor.addCookies(Object.entries({ ...DECISION, ncc_e: enabled, _fbp: 'fb.1.1700000000.123' })
    .map(([name, value]) => ({ name, value, domain, path: '/' })))
  await decide(ALLOWS_ADS)
  const signups: unknown[] = []
  const loaded = new Set<string>()
  await visitor.exposeFunction('received', (vendor: string, call: string) => {
    const [command, name, , options] = JSON.parse(call) as [string, string, unknown, { eventID?: string }?]
    loaded.add(vendor)
    if (command === 'track' && name === 'CompleteRegistration') signups.push(vendor === 'Meta' ? [vendor, options?.eventID] : [vendor])
  })
  await visitor.route('https://connect.facebook.net/**', route => route.fulfill({ contentType: 'text/javascript', body: META }))
  await visitor.route('https://analytics.tiktok.com/**', route => route.fulfill({ contentType: 'text/javascript', body: TIKTOK }))
  return { visitor, domain, decide, signups, loaded }
}

const hydrated = (page: Page) => page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)

async function sendForm(visitor: BrowserContext, design: Design, store: string): Promise<Page> {
  const page = await visitor.newPage()
  page.setDefaultTimeout(15_000)
  await page.goto(storefront.url(design, '/account/signup', store))
  await hydrated(page)
  const form = page.locator('main form', { has: page.locator('input[type=password]') })
  await form.locator('input[type=email]').fill('new@example.com')
  for (const password of await form.locator('input[type=password]').all()) await password.fill('S3cure-pass-phrase!')
  await form.getByRole('checkbox', { name: /όρους/i }).click()
  await form.locator('button[type=submit]').click()
  await page.waitForURL('**/account/verify-email*')
  return page
}

async function enterCode(page: Page): Promise<void> {
  await hydrated(page)
  const boxes = page.locator('main input[autocomplete="one-time-code"]')
  await boxes.first().click()
  await page.keyboard.type('482913')
  await page.waitForURL(url => /\/account\/?$/.test(url.pathname))
}

describe.each(DESIGNS)('%s', (design) => {
  it('counts a sign-up once, under the id Django gave, though the page was loaded again before the code', async () => {
    const { visitor, domain, signups, loaded } = await visitorOf(design, 'again')
    const page = await sendForm(visitor, design, 'again')
    await expect.poll(() => [...loaded].sort()).toEqual(['Meta', 'TikTok'])
    expect(signups).toEqual([])

    await page.reload()
    await enterCode(page)

    await expect.poll(() => signups.length).toBe(2)
    const [id] = reported.get(domain)!
    expect(signups.sort()).toEqual([['Meta', id], ['TikTok']])
    expect(said.get(domain)).toEqual([{}, { 'x-consent-ads': 'granted', 'x-meta-fbp': 'fb.1.1700000000.123' }])
    await visitor.close()
  }, 60_000)
})

it('counts it once when the code is entered in another tab', async () => {
  const { visitor, domain, signups } = await visitorOf('default', 'tab')
  await sendForm(visitor, 'default', 'tab')

  const other = await visitor.newPage()
  await other.goto(storefront.url('default', '/account/verify-email', 'tab'))
  await enterCode(other)

  await expect.poll(() => signups.length).toBe(2)
  const [id] = reported.get(domain)!
  expect(signups.sort()).toEqual([['Meta', id], ['TikTok']])
  await visitor.close()
}, 60_000)

it('tells nobody of a sign-up whose visitor no longer allows advertising at the code', async () => {
  const { visitor, domain, decide, signups, loaded } = await visitorOf('default', 'withdrawn')
  const page = await sendForm(visitor, 'default', 'withdrawn')

  await decide(WITHDRAWN)
  await page.reload()
  loaded.clear()
  await enterCode(page)
  await page.waitForLoadState('networkidle')

  expect(said.get(domain)).toEqual([{}, {}])
  expect(reported.get(domain)).toBeUndefined()
  expect([signups, [...loaded]]).toEqual([[], []])
  await visitor.close()
}, 60_000)
