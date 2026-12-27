import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Page } from 'playwright-core'
import { makeBadResponse, makePendingFlowResponse } from '../fixtures/allauth'
import { sendJson } from '../helpers/e2e'
import { accountStoreUpstream } from './accountStore'
import { wordOf } from './store'

/**
 * Django's side of the sign-in and sign-up pages for the `browser` project: a
 * password-reset link that works, and an answer for what each form sends.
 */
export const RESET_KEY = '9-a-key-that-was-mailed'
/** The one password, and the one code, that are wrong. */
export const WRONG_PASSWORD = 'a-wrong-password'
export const WRONG_CODE = '000000'

/** The store, by its first word, where a sign-in goes on to its second step. */
export const TWO_STEP = 'two-step'

/** Every page of the two templates, and who opens it: a visitor, one between the two steps of a sign-in (`halfWay`), or a shopper who has to say again that it is them. */
export const SIGN_IN_PAGES = {
  'sign-in': {
    'visitor': [
      '/account/login', '/account/login/code', '/account/login/code/confirm', '/account/password/reset', `/account/password/reset/key/${RESET_KEY}`,
      '/account/verify-email', '/account/provider/callback',
    ],
    'half-way': ['/account/2fa/authenticate/totp', '/account/2fa/authenticate/webauthn', '/account/2fa/authenticate/recovery-codes'],
    'shopper': [
      '/account/reauthenticate', '/account/reauthenticate/code', '/account/reauthenticate/code/confirm',
      '/account/2fa/reauthenticate/totp', '/account/2fa/reauthenticate/webauthn', '/account/2fa/reauthenticate/recovery-codes',
    ],
  },
  'sign-up': {
    'visitor': ['/account/signup', '/account/signup/passkey', '/account/signup/passkey/create', '/account/provider/signup'],
    'half-way': [],
    'shopper': [],
  },
} as const satisfies Record<string, Record<'visitor' | 'half-way' | 'shopper', readonly string[]>>
export type SignInTemplate = keyof typeof SIGN_IN_PAGES

const bodyOf = async (req: IncomingMessage) => {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString()
}

/** Takes `page` between the two steps of a sign-in at the store at `origin`, one of `TWO_STEP`: their pages are reached from the first alone. */
export async function halfWay(page: Page, origin: string): Promise<void> {
  await page.goto(new URL('/account/login', origin).href)
  await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
  await page.locator('main input[type=email]').first().fill('shopper@example.com')
  await page.locator('main input[type=password]').first().fill('a-test-password')
  await page.locator('main button[type=submit]').first().click()
  await page.waitForURL('**/account/2fa/authenticate/*')
}

/** What allauth answers the forms, and for the rest the account's store. */
export function signInStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const call = `${req.method} ${url.pathname.replace('/_allauth/app/v1/auth', '')}`
  if (call === 'GET /password/reset') {
    return req.headers['x-password-reset-key'] === RESET_KEY
      ? sendJson(res, { status: 200, data: { user: { id: 9, display: 'Shopper', email: 'shopper@example.com', has_usable_password: true } }, meta: { is_authenticated: false } })
      : sendJson(res, makeBadResponse({ code: 'invalid_password_reset', param: 'key', message: 'Ο σύνδεσμος δεν ισχύει.' }), 400)
  }
  if (call === 'POST /email/verify' || call === 'POST /code/confirm') {
    return sendJson(res, makeBadResponse({ code: 'incorrect_code', param: call.includes('verify') ? 'key' : 'code', message: 'Λάθος κωδικός.' }), 400)
  }
  if (call === 'POST /code/request') return sendJson(res, makePendingFlowResponse('login_by_code'), 401)
  if (call === 'POST /login' && wordOf(req) === TWO_STEP) return sendJson(res, makePendingFlowResponse('mfa_authenticate', { types: ['totp', 'webauthn', 'recovery_codes'] }), 401)
  if (call !== 'POST /login') return accountStoreUpstream(req, res, url)
  void bodyOf(req).then((body) => {
    if (body.includes(WRONG_PASSWORD)) return sendJson(res, makeBadResponse({ code: 'email_password_mismatch', param: 'password', message: 'Το email ή ο κωδικός είναι λάθος.' }), 400)
    accountStoreUpstream(req, res, url)
  })
}
