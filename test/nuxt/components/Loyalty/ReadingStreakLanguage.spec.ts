import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import LoyaltyReadingStreak from '~/components/Loyalty/ReadingStreak.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { makeReadingStreak, makeSummary } from '~~/test/fixtures/loyalty'

/**
 * The badge's name is Django's, in the language of the request: after a
 * language switch the card, on the real `useLoyalty`, shows the other one's,
 * whatever was still on its way.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('useRequestApi', () => () => api)
mockNuxtImport('$api', () => api)

// The full surface: the app's auth plugin reads it at boot.
const session = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    loggedIn: ref(true),
    user: ref(null),
    session: ref(null),
    ready: ref(true),
    error: ref(null),
    fetch: () => Promise.resolve(),
    clear: () => Promise.resolve(),
  }
})
mockNuxtImport('useUserSession', () => () => session)

/** Django's answer, by what the store named the badge in each language. */
function named(names: { el: string | null, en: string | null }) {
  api.routes({
    '/api/loyalty/summary': () => makeSummary({
      streak: makeReadingStreak({ badge: names[useNuxtApp().$i18n.locale.value] }),
    }),
  })
}

async function speak(locale: 'el' | 'en') {
  await useNuxtApp().$i18n.setLocale(locale)
  await flushPromises()
}

beforeEach(() => {
  clearNuxtData()
  setTenant({ availableLocales: ['el', 'en'] })
  setTenantFeatures({ loyalty: true })
})

afterEach(async () => {
  await speak('el')
})

async function mountCard() {
  const wrapper = await mountSuspended(LoyaltyReadingStreak, { route: false })
  await flushPromises()
  return wrapper
}

describe('Loyalty/ReadingStreak after a language switch', () => {
  it('names the badge in the new language', async () => {
    named({ el: 'Διαβάζω καθημερινά', en: 'Daily reader' })
    const wrapper = await mountCard()
    expect(wrapper.get('label').text()).toBe('Να φαίνεται το σήμα «Διαβάζω καθημερινά» δίπλα στα σχόλιά μου')

    await speak('en')

    expect(wrapper.get('label').text()).toBe('Show the badge “Daily reader” beside my comments')
  })

  it('names it in the new language when the first summary was still on its way', async () => {
    const greek = Promise.withResolvers<undefined>()
    api.routes({
      '/api/loyalty/summary': async () => {
        const locale = useNuxtApp().$i18n.locale.value
        if (locale === 'el') await greek.promise
        return makeSummary({
          streak: makeReadingStreak({ badge: locale === 'el' ? 'Διαβάζω καθημερινά' : 'Daily reader' }),
        })
      },
    })
    const wrapper = await mountCard()

    await speak('en')
    greek.resolve(undefined)
    await flushPromises()

    expect(wrapper.get('label').text()).toBe('Show the badge “Daily reader” beside my comments')
  })

  it.each([
    ['has been answered', false],
    ['is still on its way', true],
  ])('keeps the new name and the saved choice when the save is answered after a switch whose summary %s', async (_, held) => {
    const names = { el: 'Διαβάζω καθημερινά', en: 'Daily reader' }
    const save = Promise.withResolvers<undefined>()
    const english = Promise.withResolvers<undefined>()
    let saved = false
    api.routes({
      '/api/loyalty/summary': async () => {
        const locale = useNuxtApp().$i18n.locale.value
        // Read when asked, as Django does: what was saved by then.
        const answer = makeSummary({
          streak: makeReadingStreak({ badge: names[locale], showBadge: saved }),
        })
        if (held && locale === 'en' && !saved) await english.promise
        return answer
      },
      '/api/loyalty/streak/badge': async () => {
        await save.promise
        saved = true
        return makeReadingStreak({ badge: names.el, showBadge: true })
      },
    })
    const wrapper = await mountCard()
    await wrapper.get('[role="switch"]').trigger('click')

    await speak('en')
    save.resolve(undefined)
    await flushPromises()
    english.resolve(undefined)
    await flushPromises()

    expect(wrapper.get('label').text()).toBe('Show the badge “Daily reader” beside my comments')
    expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('true')
  })

  it('drops the switch in a language with no name for the badge, and brings it back', async () => {
    named({ el: 'Διαβάζω καθημερινά', en: null })
    const wrapper = await mountCard()
    expect(wrapper.find('[role="switch"]').exists()).toBe(true)

    await speak('en')
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)

    await speak('el')
    expect(wrapper.find('[role="switch"]').exists()).toBe(true)
  })
})
