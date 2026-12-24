import { localizedPath } from '~~/shared/i18n/localeFromPath'

/**
 * A signed-in shopper's saved language decides an address without a language
 * prefix (`useUserLanguage().savedLanguageFor`). Decided while the server
 * renders, so the page is drawn once, in that language. A page cached for
 * every visitor is rendered signed out: there the browser switches after
 * hydration (`plugins/setup.ts`).
 */
export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.client) return
  const code = useUserLanguage().savedLanguageFor(to.path)
  if (!code) return
  return navigateTo(localizedPath(code, to.path) + to.fullPath.slice(to.path.length), { redirectCode: 302 })
})
