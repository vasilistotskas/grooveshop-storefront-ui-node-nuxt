/**
 * An article read counts for the store's reading reward: from the browser, for
 * a signed-in customer of a store that gives points for it, once for each of
 * the shop's days in a tab.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { createLoyaltySettingsMock } from '~~/test/helpers/loyaltySettings'
import { makeLoyaltySettings, makeReadingStreak } from '~~/test/fixtures/loyalty'
import { setTenantFeatures } from '~~/test/helpers/tenant'
import { failWith } from '~~/test/helpers/api'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const settings = createLoyaltySettingsMock()
mockNuxtImport('useLoyaltySettings', () => () => settings.use)

const surface = vi.hoisted(() => ({ value: null as string | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.value)

// The full surface: the app's auth plugin reads it at boot.
const session = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return reactive({
    userId: null as number | null,
    /** The first reading of the session failed. */
    error: null as Error | null,
    /** What reading it again does. */
    read: (() => Promise.resolve()) as () => Promise<void>,
  })
})
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: computed(() => session.userId !== null),
  user: computed(() => (session.userId === null ? null : { id: session.userId })),
  session: computed(() => ({})),
  ready: computed(() => true),
  error: computed(() => session.error),
  status: computed(() => (session.error ? 'error' : 'success')),
  fetch: () => session.read(),
  clear: () => Promise.resolve(),
}))

const READ = '/api/loyalty/streak/read'
const sent = () => api.callsTo(READ)
const POSTED = { url: READ, options: expect.objectContaining({ method: 'POST' }) }

/** The composable as a post page holds it, made once when the page is opened. */
async function openPage() {
  let report!: () => Promise<void>
  await mountSuspended(defineComponent({
    setup() {
      report = useReadingStreak().report
      return () => h('div')
    },
  }), { route: false })
  return report
}

/** Noon in Athens of `day`. */
const at = (day: string) => vi.setSystemTime(new Date(`${day}T10:00:00Z`))

beforeEach(() => {
  clearNuxtState('reading-streak')
  vi.useFakeTimers({ toFake: ['Date'] })
  at('2026-03-10')
  settings.reset()
  settings.data.value = makeLoyaltySettings({ streakPoints: 50 })
  setTenantFeatures({ loyalty: true })
  surface.value = null
  session.userId = 7
  session.error = null
  session.read = () => Promise.resolve()
  api.routes({ [READ]: makeReadingStreak({ readToday: true }) })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useReadingStreak', () => {
  it('tells the store of the first article read today', async () => {
    const report = await openPage()

    await report()

    expect(sent()).toEqual([POSTED])
  })

  it.each([
    ['a guest', () => { session.userId = null }],
    ['a store without loyalty', () => { setTenantFeatures({ loyalty: false }) }],
    ['a store that gives no points for reading', () => { settings.data.value = makeLoyaltySettings({ streakPoints: 0 }) }],
    ['settings that cannot be read', () => { settings.data.value = null }],
    ['the editor\'s preview', () => { surface.value = 'canvas' }],
  ])('tells nothing for %s', async (_case, arrange) => {
    arrange()
    const report = await openPage()

    await report()

    expect(sent()).toEqual([])
  })

  it('tells nothing to a shopper who signed out between opening the post and reading it', async () => {
    const report = await openPage()
    session.userId = null

    await report()

    expect(sent()).toEqual([])
  })

  it('counts a shopper who signed in after the post opened, as a cached page learns who reads', async () => {
    session.userId = null
    const report = await openPage()
    session.userId = 7

    await report()

    expect(sent()).toEqual([POSTED])
  })

  it('reads again a session that could not be read, and the read counts', async () => {
    session.userId = null
    session.error = new Error('session unreachable')
    session.read = () => {
      session.userId = 7
      session.error = null
      return Promise.resolve()
    }
    const report = await openPage()

    await report()

    expect(sent()).toEqual([POSTED])
  })

  it('tells nothing while the session still cannot be read', async () => {
    session.userId = null
    session.error = new Error('session unreachable')
    const report = await openPage()

    await report()

    expect(sent()).toEqual([])
  })

  it('sends one for a day, however many articles are read', async () => {
    const first = await openPage()
    await first()
    const second = await openPage()

    await second()

    expect(sent()).toHaveLength(1)
  })

  it('sends one for two articles read while the first is still being sent', async () => {
    api.routes({ [READ]: () => new Promise(() => {}) })
    const report = await openPage()

    void report()
    void report()
    await flushPromises()

    expect(sent()).toHaveLength(1)
  })

  it('sends again on the shop\'s next day, whatever day it is for the visitor', async () => {
    const report = await openPage()
    // 23:59 in Athens, afternoon of the same date in New York.
    vi.setSystemTime(new Date('2026-03-10T21:59:00Z'))
    await report()

    // 00:01 of the 11th in Athens: still the 10th in New York.
    vi.setSystemTime(new Date('2026-03-10T22:01:00Z'))
    await report()

    expect(sent()).toHaveLength(2)
  })

  it('counts the next account that reads in the same tab', async () => {
    const report = await openPage()
    await report()
    session.userId = 8

    await report()

    expect(sent()).toHaveLength(2)
  })

  it.each([
    ['an unverified address', 403],
    ['a reward switched off', 404],
  ])('ends it for the shop\'s day at %s (%i), and asks again the next', async (_case, status) => {
    api.routes({ [READ]: failWith(status) })
    const report = await openPage()
    await expect(report()).resolves.toBeUndefined()
    await report()
    expect(sent()).toHaveLength(1)
    at('2026-03-11')

    await report()

    expect(sent()).toHaveLength(2)
  })

  it('keeps the next account\'s day when the one before fails late', async () => {
    let fail!: (error: unknown) => void
    api.routes({ [READ]: () => new Promise((_resolve, reject) => {
      fail = reject
    }) })
    const report = await openPage()
    const first = report()
    await flushPromises()
    const failTheFirst = fail
    session.userId = 8
    api.routes({ [READ]: makeReadingStreak({ readToday: true }) })
    await report()

    failTheFirst(Object.assign(new Error('500'), { statusCode: 500 }))
    await first
    await report()

    expect(sent()).toHaveLength(2)
  })

  it('tries again with the next article after a failure of ours', async () => {
    api.routes({ [READ]: failWith(500) })
    const report = await openPage()
    await expect(report()).resolves.toBeUndefined()
    api.routes({ [READ]: makeReadingStreak({ readToday: true }) })

    await report()
    await report()

    expect(sent()).toHaveLength(2)
  })
})
