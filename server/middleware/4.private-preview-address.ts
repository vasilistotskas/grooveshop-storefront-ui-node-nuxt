import { defineEventHandler, sendRedirect } from 'nuxt/server'
import { localeFromPath, localizedPath } from '~~/shared/i18n/localeFromPath'

/** A path as the router reads it, or `undefined` for one that is no text. */
function decoded(path: string): string | undefined {
  try {
    return decodeURIComponent(path)
  }
  catch {
    return undefined
  }
}

/**
 * A private page's preview has one spelling (`privatePreviewPath`): the server's
 * router reads `%63art` as `cart`, the browser's app does not, and a page they
 * disagree on is drawn by one and not started by the other. An encoded spelling
 * is sent to the plain one.
 */
export default defineEventHandler((event) => {
  // As it was asked for (`server/plugins/store-redirects.ts`): `event.url` has it half decoded.
  const asked = event.context.askedUrl ?? ''
  const pathname = asked.split('?', 1)[0]!
  if (!pathname.includes('%')) return
  const path = decoded(pathname)
  const key = path === undefined ? undefined : privatePreviewOf(path)
  if (path === undefined || !key) return
  return sendRedirect(event, `${localizedPath(localeFromPath(path), privatePreviewPath(key)!)}${asked.slice(pathname.length)}`, 302)
})
