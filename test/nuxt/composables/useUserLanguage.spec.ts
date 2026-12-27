import { describe, it, expect, vi, beforeEach, onTestFinished } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { setTenant } from '~~/test/helpers/tenant'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
/**
 * Plain `{ value }` holders, not refs: the setup plugin watches
 * `loggedIn` and would run its own sign-in chain (which calls
 * `syncFromUser`) against these mocks whenever a test signs in.
 * That watcher is inert here on purpose: the plugin's sign-in chain is
 * not what these specs test.
 */
const { session } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    session: {
      loggedIn: { value: false },
      user: { value: null as { id: number, languageCode?: string } | null },
      ready: ref(true),
      error: ref<Error | null>(null),
      status: ref('success'),
      fetch: vi.fn(() => Promise.resolve()),
      clear: vi.fn(() => Promise.resolve()),
    },
  }
})

mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useUserSession', () => () => session)

const { surface } = vi.hoisted(() => ({ surface: { value: null as null | 'canvas' } }))
mockNuxtImport('useBuilderSurface', () => () => surface.value)

function signIn(languageCode?: string) {
  session.loggedIn.value = true
  session.user.value = { id: 7, languageCode }
}

/** The `languageCode` field of each account PATCH. */
function savedLanguages() {
  return api.callsTo('/api/user/account/7').map(({ options }) => {
    expect(options.method).toBe('PATCH')
    return (options.body as FormData).get('languageCode')
  })
}

describe('useUserLanguage', () => {
  let setLocale: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    session.loggedIn.value = false
    session.user.value = null
    session.ready.value = true
    clearNuxtState(['language-unsaved', 'language-unconfirmed'])
    surface.value = null
    // The real setLocale also navigates to the locale's prefix; the
    // composable's contract ends at asking for the switch.
    setLocale = vi.spyOn(useNuxtApp().$i18n, 'setLocale').mockResolvedValue(undefined)
  })

  describe('setLanguage', () => {
    it('refuses a locale the build does not ship', async () => {
      signIn('el')

      await expect(useUserLanguage().setLanguage('fr')).resolves.toBe(false)

      expect(setLocale).not.toHaveBeenCalled()
      expect(savedLanguages()).toEqual([])
    })

    it('switches the UI for a visitor without saving anything', async () => {
      await expect(useUserLanguage().setLanguage('en')).resolves.toBe(true)

      expect(setLocale).toHaveBeenCalledExactlyOnceWith('en')
      expect(api).not.toHaveBeenCalled()
    })

    it('saves the new language on the account and refreshes the session', async () => {
      signIn('el')

      await expect(useUserLanguage().setLanguage('en')).resolves.toBe(true)

      expect(setLocale).toHaveBeenCalledExactlyOnceWith('en')
      expect(savedLanguages()).toEqual(['en'])
      expect(session.fetch).toHaveBeenCalledOnce()
    })

    it('does not save a language the account already has', async () => {
      signIn('en')

      await expect(useUserLanguage().setLanguage('en')).resolves.toBe(true)

      expect(setLocale).toHaveBeenCalledExactlyOnceWith('en')
      expect(savedLanguages()).toEqual([])
      expect(session.fetch).not.toHaveBeenCalled()
    })

    it('reports a failed save, after switching the UI', async () => {
      signIn('el')
      api.routes({
        '/api/user/account/7': () => {
          throw new Error('500')
        },
      })

      await expect(useUserLanguage().setLanguage('en')).resolves.toBe(false)

      expect(setLocale).toHaveBeenCalledExactlyOnceWith('en')
      expect(session.fetch).not.toHaveBeenCalled()
    })
  })

  describe('saveLanguage', () => {
    it('saves on the account without switching the page', async () => {
      signIn('el')

      await expect(useUserLanguage().saveLanguage('en')).resolves.toBe(true)

      expect(savedLanguages()).toEqual(['en'])
      expect(setLocale).not.toHaveBeenCalled()
    })

    it('waits to know who chose it, and saves only what they chose last', async () => {
      session.ready.value = false
      const { saveLanguage } = useUserLanguage()
      const chosen = [saveLanguage('en'), saveLanguage('el')]
      await flushPromises()
      expect(savedLanguages()).toEqual([])

      signIn('en')
      session.ready.value = true
      await expect(Promise.all(chosen)).resolves.toEqual([true, true])
      expect(savedLanguages()).toEqual(['el'])
    })

    describe('when another is chosen while a save is under way', () => {
      /** Django's answers to the saves, let go one by one; each accepted one is in the session once it is read again. */
      const answers = () => {
        const waiting: PromiseWithResolvers<object>[] = []
        api.routes({ '/api/user/account/7': () => (waiting[waiting.push(Promise.withResolvers()) - 1]!).promise })
        session.fetch.mockImplementation(async () => {
          session.user.value = { id: 7, languageCode: String(savedLanguages().at(-1)) }
        })
        return waiting
      }

      it('saves the last one, though it is the one the account had', async () => {
        signIn('en')
        const waiting = answers()
        const { saveLanguage } = useUserLanguage()
        // The header's switch and the footer's are two of these.
        const chosen = [saveLanguage('el')]
        await vi.waitFor(() => expect(waiting).toHaveLength(1))
        chosen.push(useUserLanguage().saveLanguage('en'))
        await flushPromises()
        // One after another: the first is still on its way.
        expect(savedLanguages()).toEqual(['el'])

        waiting[0]!.resolve({})
        await vi.waitFor(() => expect(waiting).toHaveLength(2))
        waiting[1]!.resolve({})
        await expect(Promise.all(chosen)).resolves.toEqual([true, true])
        expect(savedLanguages()).toEqual(['el', 'en'])
      })

      it('keeps the saved language from deciding until the last one is saved', async () => {
        setTenant({ availableLocales: ['el', 'en'] })
        signIn('el')
        const waiting = answers()
        const { saveLanguage, syncFromUser } = useUserLanguage()
        const chosen = [saveLanguage('en')]
        await vi.waitFor(() => expect(waiting).toHaveLength(1))
        chosen.push(saveLanguage('el'))
        waiting[0]!.resolve({})
        await vi.waitFor(() => expect(waiting).toHaveLength(2))
        await syncFromUser()
        expect(setLocale).not.toHaveBeenCalled()

        waiting[1]!.resolve({})
        await Promise.all(chosen)
      })

      it.each([
        ['the save before it failed', () => Promise.reject(new Error('504')), null],
        ['the session could not be read after the save before it', () => Promise.resolve({}), new Error('The connection dropped')],
      ])('saves it when %s, which the account may have all the same', async (_case, answer, unread) => {
        onTestFinished(() => {
          session.error.value = null
        })
        signIn('en')
        api.routes({ '/api/user/account/7': answer })
        session.fetch.mockImplementation(async () => {
          session.error.value = unread
        })
        const { saveLanguage } = useUserLanguage()
        await saveLanguage('el')
        await saveLanguage('en')
        expect(savedLanguages()).toEqual(['el', 'en'])
      })
    })

    it('saves nothing for a visitor', async () => {
      await expect(useUserLanguage().saveLanguage('en')).resolves.toBe(true)

      expect(api).not.toHaveBeenCalled()
    })
  })

  describe('savedLanguageFor', () => {
    beforeEach(() => {
      setTenant({ availableLocales: ['el', 'en'] })
    })

    it('answers the saved language for an address that names none', () => {
      signIn('en')

      expect(useUserLanguage().savedLanguageFor('/account/settings')).toBe('en')
    })

    // A link opened in a language on purpose stays in it.
    it.each(['el', 'en'])('leaves an address with a language prefix as it is, saved %s', (saved) => {
      signIn(saved)

      expect(useUserLanguage().savedLanguageFor('/en/account/settings')).toBeNull()
    })

    // The editor's preview is not the shopper's visit.
    it('leaves the page editor\'s preview as it is', () => {
      surface.value = 'canvas'
      signIn('en')

      expect(useUserLanguage().savedLanguageFor('/account/settings')).toBeNull()
    })

    it('leaves the address as it is where the store does not serve the saved language', () => {
      setTenant({ availableLocales: ['el'] })
      signIn('en')

      expect(useUserLanguage().savedLanguageFor('/account/settings')).toBeNull()
    })
  })

  describe('syncFromUser', () => {
    it('switches the UI to the language stored on the account', async () => {
      setTenant({ availableLocales: ['el', 'en'] })
      signIn('en')

      await useUserLanguage().syncFromUser()

      expect(setLocale).toHaveBeenCalledExactlyOnceWith('en')
    })

    // A shopper chose Greek before the page knew them, or could not have it saved.
    it('leaves the language just chosen alone until it is saved, and after a save that failed', async () => {
      setTenant({ availableLocales: ['el', 'en'] })
      session.ready.value = false
      const answer = Promise.withResolvers<never>()
      api.routes({ '/api/user/account/7': () => answer.promise })
      const { saveLanguage, syncFromUser } = useUserLanguage()
      const saved = saveLanguage('el')
      signIn('en')
      await syncFromUser()
      session.ready.value = true
      await vi.waitFor(() => expect(savedLanguages()).toEqual(['el']))
      await syncFromUser()
      answer.reject(new Error('503'))
      await expect(saved).resolves.toBe(false)
      await syncFromUser()
      expect(setLocale).not.toHaveBeenCalled()

      // Another shopper's saved language decides for them.
      session.user.value = { id: 8, languageCode: 'en' }
      await syncFromUser()
      expect(setLocale).toHaveBeenCalledExactlyOnceWith('en')
    })

    it('follows the saved language of a visitor who chose one and then signed in', async () => {
      setTenant({ availableLocales: ['el', 'en'] })
      const { saveLanguage, syncFromUser } = useUserLanguage()
      await saveLanguage('el')
      signIn('en')
      await syncFromUser()
      expect(setLocale).toHaveBeenCalledExactlyOnceWith('en')
    })

    it.each([
      ['a signed-out visitor', () => { session.user.value = { id: 7, languageCode: 'en' } }],
      ['an account with no stored language', () => signIn(undefined)],
      ['a stored language the build does not ship', () => signIn('de')],
      ['the language already shown', () => signIn(useNuxtApp().$i18n.locale.value)],
    ])('leaves the UI alone for %s', async (_case, arrange) => {
      arrange()

      await useUserLanguage().syncFromUser()

      expect(setLocale).not.toHaveBeenCalled()
    })
  })
})
