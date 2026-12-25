import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { BROWSER_ACCEPT, requestWithHost, sendJson } from '../helpers/e2e'

/**
 * Which status does a share link answer with, in the server HTML?
 *
 * The page sets it with `setResponseStatus` in its server-only branch, and a
 * component test mounts with `import.meta.server` false, so only a real SSR
 * render shows it: an expired or malformed link is a 404, a Django that
 * cannot answer is a 503 (a crawler or a proxy must not take either for a page).
 *
 * Registered by test/e2e/storefront.spec.ts, on the dev server every e2e
 * suite shares; the harness is test/helpers/e2e.ts.
 */

const HOST = 'share-preview.localhost'
const TOKEN_EXPIRED = 'ZXhwaXJlZC1saW5rLXRva2VuLTEyMzQ1Njc4OTA'
const TOKEN_DOWN = 'ZG93bi1saW5rLXRva2VuLTEyMzQ1Njc4OTAxMjM0'
const EXPIRED_TEXT = 'Ο σύνδεσμος δεν ισχύει πια'
const UNAVAILABLE_TEXT = 'Η προεπισκόπηση δεν φορτώθηκε'

/** Django's answer for a share token: 404 `preview_link_expired` for one, 503 for the other; `false` for every other request, so the page-render stub answers it. */
export function sharePreviewUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  if (req.headers['x-forwarded-host'] !== HOST) return false
  if (url.pathname === `/api/v1/builder/preview/${TOKEN_EXPIRED}/home`) {
    sendJson(res, { code: 'preview_link_expired', detail: 'Preview link expired.' }, 404)
    return true
  }
  if (url.pathname === `/api/v1/builder/preview/${TOKEN_DOWN}/home`) {
    sendJson(res, { detail: 'Service unavailable.' }, 503)
    return true
  }
  return false
}

export function describeSharePreview(): void {
  describe('a share link, rendered on the server', () => {
    it.each([
      { name: 'a token with a shape no link has', token: 'short', status: 404, text: EXPIRED_TEXT },
      { name: 'a link Django says has expired', token: TOKEN_EXPIRED, status: 404, text: EXPIRED_TEXT },
      { name: 'a Django that answers 503', token: TOKEN_DOWN, status: 503, text: UNAVAILABLE_TEXT },
    ])('answers $name with $status and its own words', async ({ token, status, text }) => {
      const response = await requestWithHost(`/_builder/preview/${token}/home`, HOST, BROWSER_ACCEPT)

      expect(response.statusCode).toBe(status)
      expect(response.body).toContain(text)
      expect(response.body).not.toContain(status === 404 ? UNAVAILABLE_TEXT : EXPIRED_TEXT)
    })

    it.each([
      ['/_builder/preview/tok', '?page=search&query=USB-C', '/search?query=USB-C'],
      ['/en/_builder/preview/tok', '?page=about', '/about'],
      ['/_builder/preview/tok', '', '/home'],
      ['/_builder/preview/tok', '?page=//evil.example', '/%2F%2Fevil.example'],
    ])('moves %s%s to the address of its page', async (path, query, page) => {
      const response = await requestWithHost(`${path}${query}`, HOST, BROWSER_ACCEPT)

      expect([response.statusCode, response.headers.location]).toEqual([302, `${path}${page}`])
    })
  })
}
