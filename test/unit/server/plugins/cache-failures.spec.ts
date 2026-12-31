import { createError } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NitroApp } from 'nitropack/types'
import plugin from '~~/server/plugins/cache-failures'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { createTestEvent, log, runNitroPlugin, runWithEvent, useStorage } from '~~/test/helpers/nitro'

/**
 * A cache that fails is never how a request ended (storefront #1026): its storage is a warning, anything else an error
 * line. The built server, with Nitro's cache and evlog, is held to it in `test/browser/cacheFailure.spec.ts`; here are
 * the rules of the plugin.
 */
/** A key as Nitro's cache hands it to `useStorage()`. */
const keyOf = (name: string) => `/cache:nitro/functions:${name}:webside.gr.json`
const REFUSED = 'Command timed out'

const eventOf = (schemaName: string, context: Record<string, unknown> = {}) =>
  createTestEvent({ url: '/api/settings/public', context: { tenant: { ...validTenantConfig(`${schemaName}.gr`), schemaName }, ...context } })

/** The request of a cached route: Nitro puts the cache it runs on its context. */
const cachedRouteEvent = () => eventOf('webside', { cache: { options: { group: 'nitro/handlers', name: 'settingsPublic' } } })

const errorLine = (fields: Record<string, unknown>) => ({
  tag: 'cache',
  message: 'a cache failed outside its storage',
  cache: 'nitro/handlers:settingsPublic',
  path: '/api/settings/public',
  tenantSchema: 'webside',
  tenantName: 'webside.gr',
  ...fields,
})

const warning = (fields: Record<string, unknown>) => ({
  tag: 'cache',
  message: 'a cache failed, the request goes on',
  tenantSchema: 'webside',
  tenantName: 'webside.gr',
  error: REFUSED,
  ...fields,
})

let captureError: ReturnType<typeof vi.fn<NitroApp['captureError']>>
let nitroApp: Pick<NitroApp, 'captureError'>

/** Each test starts an hour after the last: what was warned of a minute ago is not said again. */
let clock = Date.parse('2026-12-31T00:00:00Z')

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(clock += 3_600_000)
  const fail = (key: string) => Promise.reject(key.includes('mistyped') ? new TypeError('not a response') : new Error(REFUSED))
  useStorage().mount('cache', { getItem: fail, setItem: fail, removeItem: fail, hasItem: fail, getKeys: fail })
  captureError = vi.fn<NitroApp['captureError']>()
  nitroApp = await runNitroPlugin(plugin, { captureError })
})

const inRequest = <T>(run: () => T, schemaName = 'webside') => runWithEvent(eventOf(schemaName), run)

describe('server/plugins/cache-failures', () => {
  it('answers a failed read of Nitro as a miss and warns with the cache and the store', async () => {
    const entry = await inRequest(() => useStorage().getItem(keyOf('builderTheme')))

    expect(entry).toBeNull()
    expect(log.warn.mock.calls).toEqual([[warning({ cache: 'nitro/functions:builderTheme' })]])
  })

  it.each([
    ['nuxt:icon', '/cache:nuxt:icon:lucide_heart.json'],
    ['ai-ready:llms-txt-files', '/cache:ai-ready:llms-txt-files:store.json'],
  ])('takes a module\'s own cache, %s, for one of Nitro\'s', async (cache, key) => {
    await expect(inRequest(() => useStorage().getItem(key))).resolves.toBeNull()

    expect(log.warn.mock.calls).toEqual([[warning({ cache })]])
  })

  it('takes a failed write of Nitro as an entry not kept', async () => {
    await expect(inRequest(() => useStorage().setItem(keyOf('redirectMap'), {}))).resolves.toBeUndefined()

    expect(log.warn.mock.calls).toEqual([[warning({ cache: 'nitro/functions:redirectMap' })]])
  })

  it('takes a failed removal of Nitro as an entry not removed', async () => {
    await expect(inRequest(() => useStorage().removeItem(keyOf('redirectMap')))).resolves.toBeUndefined()

    expect(log.warn.mock.calls).toEqual([[warning({ cache: 'nitro/functions:redirectMap' })]])
  })

  it('warns of a failure that has no request, without a store', async () => {
    await useStorage().getItem(keyOf('builderTheme'))

    expect(log.warn.mock.calls).toEqual([[warning({
      cache: 'nitro/functions:builderTheme',
      tenantSchema: undefined,
      tenantName: undefined,
    })]])
  })

  it('leaves every other key to fail for its caller, unsaid', async () => {
    await expect(inRequest(() => useStorage('cache').getItem('ratelimit:webside.gr'))).rejects.toThrow(REFUSED)
    await expect(inRequest(() => useStorage('cache').setItem('builder-epoch:webside.gr', '1'))).rejects.toThrow(REFUSED)
    // As the purge removes an entry of Nitro's (`purge.post.ts`): it must hear that the entry is still there.
    await expect(inRequest(() => useStorage('cache').removeItem('nitro:handlers:settingsPublic:webside.gr.json'))).rejects.toThrow(REFUSED)

    expect(log.warn).not.toHaveBeenCalled()
  })

  it('says it once a minute for a store, however many reads fail', async () => {
    const read = (name: string) => inRequest(() => useStorage().getItem(keyOf(name)))

    await read('builderTheme')
    await read('redirectMap')
    vi.advanceTimersByTime(59_999)
    await read('builderTheme')
    expect(log.warn).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    await read('redirectMap')
    expect(log.warn.mock.calls.map(([fields]) => (fields as { cache: string }).cache))
      .toEqual(['nitro/functions:builderTheme', 'nitro/functions:redirectMap'])
  })

  it('says it for each store, and for a fault of another kind', async () => {
    await inRequest(() => useStorage().getItem(keyOf('builderTheme')))
    await inRequest(() => useStorage().getItem(keyOf('builderTheme')), 'ekfyseosfyteias')
    await inRequest(() => useStorage().getItem(keyOf('mistyped')))

    expect(log.warn.mock.calls.map(([fields]) => [(fields as { tenantSchema: string }).tenantSchema, (fields as { error: string }).error]))
      .toEqual([['webside', REFUSED], ['ekfyseosfyteias', REFUSED], ['webside', 'not a response']])
  })

  it('logs each refresh that failed as an error with its stack, and keeps it from the request', () => {
    const event = cachedRouteEvent()
    const [first, second] = [new Error('Service Unavailable'), new Error('Service Unavailable')]

    nitroApp.captureError(first, { event, tags: ['cache'] })
    nitroApp.captureError(second, { event, tags: ['cache'] })

    expect(captureError).not.toHaveBeenCalled()
    expect(log.warn).not.toHaveBeenCalled()
    expect(log.error.mock.calls).toEqual([[errorLine({ error: first })], [errorLine({ error: second })]])
  })

  it('logs a refresh the client\'s doing failed, a record that is gone, as a warning', () => {
    const gone = createError({ statusCode: 404 })

    nitroApp.captureError(gone, { event: cachedRouteEvent(), tags: ['cache'] })

    expect(log.error).not.toHaveBeenCalled()
    expect(log.warn.mock.calls).toEqual([[errorLine({ error: gone })]])
  })

  it('logs the failed refresh of a cached function, which hands no request over, with the request in progress', () => {
    const error = new Error('boom')

    inRequest(() => nitroApp.captureError(error, { tags: ['cache'] }))

    expect(log.error.mock.calls).toEqual([[errorLine({ cache: undefined, error })]])
  })

  it.each([
    ['one that ends a request', ['request']],
    ['one of another reason', ['unhandledRejection']],
    ['one with no tag', undefined],
  ])('captures %s as before', (_, tags) => {
    const error = new Error('boom')
    const context = { event: eventOf('webside'), tags }

    nitroApp.captureError(error, context)

    expect(captureError.mock.calls).toEqual([[error, context]])
    expect(log.warn).not.toHaveBeenCalled()
    expect(log.error).not.toHaveBeenCalled()
  })
})
