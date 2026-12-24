import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { BROWSER_ACCEPT, cookieJar, requestWithHost, sendJson } from '../helpers/e2e'
import { makeSessionResponse } from '../fixtures/allauth'
import { validTenantConfig } from '../fixtures/tenantConfig'
import { makeUserDetails } from '../fixtures/user'

/**
 * A signed-in shopper's saved language decides an address that names none,
 * with a redirect while the server renders; an address in a language is left
 * in it (`middleware/saved-language.global.ts`). Only a real server shows the
 * redirect, with the session the browser carries.
 *
 * Registered by test/e2e/storefront.spec.ts; harness: test/helpers/e2e.ts.
 */

const HOST = 'saved-language.localhost'
const AUTH = '/_allauth/app/v1/auth'
/** The fake's accounts: the language each one saved. */
const SAVED = { 8: 'en', 9: 'el' } as const

/** A fake Django for HOST, serving both languages; the sign-in's email picks the account. */
export function savedLanguageUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  if (url.pathname.endsWith('/tenant/resolve') && url.searchParams.get('domain') === HOST) {
    sendJson(res, { ...validTenantConfig(HOST), availableLocales: ['el', 'en'] })
    return true
  }
  if (req.headers['x-forwarded-host'] !== HOST) return false
  const account = /\/user\/account\/(\d+)$/.exec(url.pathname)?.[1]
  if (account) {
    const id = Number(account) as keyof typeof SAVED
    sendJson(res, makeUserDetails({ id, languageCode: SAVED[id] }))
    return true
  }
  const token = req.headers['x-session-token']
  const signedIn = typeof token === 'string' ? Number(token.replace('saved-language-', '')) : 0
  if (url.pathname === `${AUTH}/login` && req.method === 'POST') {
    let body = ''
    req.on('data', (chunk: Buffer) => {
      body += chunk
    })
    req.on('end', () => {
      const id = Number(/user(\d+)@/.exec(body)?.[1])
      sendJson(res, { ...makeSessionResponse({ user: { id } }), meta: { is_authenticated: true, session_token: `saved-language-${id}` } })
    })
    return true
  }
  if (url.pathname === `${AUTH}/session` && signedIn) {
    sendJson(res, makeSessionResponse({ user: { id: signedIn } }))
    return true
  }
  return false
}

export function describeSavedLanguage(): void {
  describe('a signed-in shopper\'s saved language', () => {
    async function signIn(id: keyof typeof SAVED) {
      const jar = cookieJar()
      const response = await requestWithHost('/api/_allauth/app/v1/auth/login', HOST, { 'Content-Type': 'application/json' }, {
        method: 'POST',
        body: JSON.stringify({ email: `user${id}@example.com`, password: 'correct horse battery' }),
      })
      jar.keep(response.headers['set-cookie'])
      expect(response.statusCode).toBe(200)
      return (path: string) => requestWithHost(path, HOST, { ...BROWSER_ACCEPT, Cookie: jar.header() })
    }

    it('redirects an address without a prefix to the saved language, keeping the query', async () => {
      const visit = await signIn(8)

      const response = await visit('/account/settings?tab=profile')

      expect(response.statusCode).toBe(302)
      expect(response.location).toBe('/en/account/settings?tab=profile')
    })

    it.each([
      ['the saved language is the address\'s', 9, '/account/settings', 'el-GR'],
      ['the address names another language than the saved one', 9, '/en/account/settings', 'en-US'],
      ['the address names the saved language', 8, '/en/account/settings', 'en-US'],
    ] as const)('draws the page where %s', async (_case, id, path, language) => {
      const visit = await signIn(id)

      const response = await visit(path)

      expect(response.statusCode).toBe(200)
      expect(/<html[^>]*\slang="([^"]*)"/.exec(response.body)?.[1]).toBe(language)
    })
  })
}
