import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type SupportedLocale } from '~~/i18n/locales'
import { localeFromPath } from '~~/shared/i18n/localeFromPath'
import { servedLocale } from '~~/shared/i18n/tenantLocales'

/** The saves of a page, one after another: the last one the account gets is the last one chosen. */
const saves = new WeakMap<object, Promise<unknown>>()

/**
 * Single entry point for changing the user's preferred language.
 *
 * Wraps `useI18n().setLocale()` so that:
 * 1. the UI switches immediately (i18n cookie `i18n_redirected` is written
 *    by @nuxtjs/i18n when `detectBrowserLanguage.useCookie` is true),
 * 2. the authenticated user's `language_code` on the Django backend is
 *    kept in sync (PATCH → `/api/user/account/{id}`) so the next email is
 *    rendered under `translation.override(user.language_code)`.
 *
 * Use this composable from any place that lets the user change language
 * (header switcher, account settings, onboarding, etc.) — do NOT call
 * `useI18n().setLocale()` directly in user-facing code. A switch that is a
 * link to the page in the other language saves with `saveLanguage`.
 *
 * `useI18n()` is resolved lazily inside each method rather than at
 * composable-call time so that callers like `plugins/setup.ts` — which
 * runs before the @nuxtjs/i18n module plugin has finished wiring up
 * `$i18n` during SSR — can still instantiate us without crashing
 * prerender.
 */
export function useUserLanguage() {
  const nuxtApp = useNuxtApp()
  const { user, loggedIn, error: unread, fetch } = useUserSession()
  const signedIn = useSignedIn()
  /**
   * The language chosen here that the account does not have: not yet, or not at
   * all when it could not be saved. `by` is the shopper, once the page knows
   * them. For as long as it stands the saved language does not decide.
   */
  const unsaved = useState<{ code: SupportedLocale, by?: number } | null>('language-unsaved', () => null)
  /** A save whose outcome the session does not show: it failed, which Django may have written all the same, or the session could not be read after it. */
  const unconfirmed = useState('language-unconfirmed', () => false)

  const isSupported = (code: string): code is SupportedLocale =>
    (SUPPORTED_LOCALES as readonly string[]).includes(code)

  const setLanguage = async (code: string): Promise<boolean> => {
    if (!isSupported(code)) return false

    // ``useI18n()`` is a setup-scope composable — throws "Must be
    // called at the top of a setup function" when invoked inside
    // async callbacks (e.g. ``watch`` bodies in ``plugins/setup.ts``
    // after an ``await``). ``useNuxtApp().$i18n`` is the
    // plugin-registered instance and is safe to read at any point in
    // the app lifecycle.
    const { $i18n } = useNuxtApp()
    // Before the page changes: the session can arrive while it does.
    unsaved.value = { code }
    await $i18n.setLocale(code)

    return saveLanguage(code)
  }

  /**
   * Keeps `code` as the signed-in shopper's language, without switching the
   * page: a switch that is a plain link saves with it. Nothing for a visitor,
   * which is said only once the session is known. It waits for the save before
   * it, so that what the account is compared with is what it has by then.
   */
  const saveLanguage = (code: SupportedLocale): Promise<boolean> => {
    unsaved.value = { code }
    const save = Promise.allSettled([saves.get(nuxtApp)]).then(() => persist(code))
    saves.set(nuxtApp, save)
    return save
  }

  const persist = async (code: SupportedLocale): Promise<boolean> => {
    const member = await signedIn()
    // Another language was chosen while this one waited: that one is kept.
    if (unsaved.value?.code !== code) return true
    if (!member || !user.value?.id || (user.value.languageCode === code && !unconfirmed.value)) {
      unsaved.value = null
      return true
    }
    unsaved.value = { code, by: user.value.id }
    unconfirmed.value = true
    try {
      const form = new FormData()
      form.append('languageCode', code)
      await $api(`/api/user/account/${user.value.id}`, {
        method: 'PATCH',
        body: form,
      })
      await fetch()
      unconfirmed.value = Boolean(unread.value)
      // Another may have been chosen meanwhile, and waits for its turn.
      if (unsaved.value?.code === code) unsaved.value = null
      return true
    }
    catch (error) {
      log.error({ action: 'useUserLanguage:persist', code, error })
      return false
    }
  }

  /**
   * The signed-in shopper's saved `language_code`, when `path` should be
   * shown in it: an address with a language prefix names its own language
   * (a link opened on purpose), and one without shows the saved one where
   * the store serves it. `null` when the address stays as it is, and in the
   * page editor's preview, which is not the shopper's visit.
   */
  const savedLanguageFor = (path: string): SupportedLocale | null => {
    const stored = user.value?.languageCode
    if (!loggedIn.value || !stored || !isSupported(stored) || stored === DEFAULT_LOCALE) return null
    if (localeFromPath(path) !== DEFAULT_LOCALE || useBuilderSurface() === 'canvas') return null
    return servedLocale(stored, useTenantStore().config) === stored ? stored : null
  }

  /**
   * Shows the current page in the saved language (`savedLanguageFor`), after
   * a sign-in in the browser. A server render does it with a redirect
   * instead (`middleware/saved-language.global.ts`), so nothing is redrawn.
   * A language the shopper has just chosen here comes before the saved one.
   */
  const syncFromUser = async (): Promise<void> => {
    if (unsaved.value && (unsaved.value.by === undefined || unsaved.value.by === user.value?.id)) return
    const code = savedLanguageFor(useRouter().currentRoute.value.path)
    if (!code) return
    // See note above — ``useNuxtApp().$i18n`` is the async-safe
    // accessor; ``useI18n()`` here crashes when called after awaits
    // have detached the callback from the setup scope.
    await useNuxtApp().$i18n.setLocale(code)
  }

  return { setLanguage, saveLanguage, savedLanguageFor, syncFromUser }
}
