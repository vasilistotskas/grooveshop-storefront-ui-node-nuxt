import type { BrowserContext, Page } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { makePendingFlowResponse, makeSessionResponse } from '../fixtures/allauth'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { accountStoreUpstream } from './accountStore'
import { ALLOWS_ADS, ALLOWS_NOTHING, PIXELS, decide, heardBy } from './pixels'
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

/** A visitor of a store of its own, who allows advertising, and the sign-ups the pixels of all their tabs were told of. */
async function visitorOf(design: Design, store: string) {
  const visitor = await storefront.browser.newContext()
  const domain = `${store}.${hostOf(design)}`
  await visitor.addCookies([{ name: '_fbp', value: 'fb.1.1700000000.123', domain, path: '/' }])
  await decide(visitor, design, store, ALLOWS_ADS)
  const { events: signups, loaded } = await heardBy(visitor, ['CompleteRegistration'])
  return { visitor, domain, signups, loaded }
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
  const { visitor, domain, signups, loaded } = await visitorOf('default', 'withdrawn')
  const page = await sendForm(visitor, 'default', 'withdrawn')

  await decide(visitor, 'default', 'withdrawn', ALLOWS_NOTHING)
  await page.reload()
  loaded.clear()
  await enterCode(page)
  await page.waitForLoadState('networkidle')

  expect(said.get(domain)).toEqual([{}, {}])
  expect(reported.get(domain)).toBeUndefined()
  expect([signups, [...loaded]]).toEqual([[], []])
  await visitor.close()
}, 60_000)
