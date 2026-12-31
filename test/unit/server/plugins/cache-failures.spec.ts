import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NitroApp } from 'nitropack/types'
import plugin from '~~/server/plugins/cache-failures'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { createTestEvent, log, runNitroPlugin, runWithEvent, useStorage } from '~~/test/helpers/nitro'

/**
 * A cache that fails is a warning of its own, never how a request ended (storefront #1026). The built server, with
 * Nitro's cache and evlog, is held to it in `test/browser/cacheFailure.spec.ts`; here are the rules of the plugin.
 */
/** A key as Nitro's cache hands it to `useStorage()`. */
const keyOf = (name: string) => `/cache:nitro/functions:${name}:webside.gr.json`
const REFUSED = 'Command timed out'

const eventOf = (schemaName: string, context: Record<string, unknown> = {}) =>
  createTestEvent({ context: { tenant: { ...validTenantConfig(`${schemaName}.gr`), schemaName }, ...context } })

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

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const fail = () => Promise.reject(new Error(REFUSED))
  useStorage().mount('cache', { getItem: fail, setItem: fail, hasItem: fail, getKeys: fail })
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

  it('takes a failed write of Nitro as an entry not kept', async () => {
    await expect(inRequest(() => useStorage().setItem(keyOf('redirectMap'), {}))).resolves.toBeUndefined()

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
    nitroApp.captureError(new TypeError('not a response'), { event: eventOf('webside'), tags: ['cache'] })

    expect(log.warn.mock.calls.map(([fields]) => [(fields as { tenantSchema: string }).tenantSchema, (fields as { error: string }).error]))
      .toEqual([['webside', REFUSED], ['ekfyseosfyteias', REFUSED], ['webside', 'not a response']])
  })

  it('keeps what else Nitro tags `cache` from the request, with the cache the request runs', () => {
    const event = eventOf('webside', { cache: { options: { group: 'nitro/handlers', name: 'settingsPublic' } } })

    nitroApp.captureError(new Error(REFUSED), { event, tags: ['cache'] })

    expect(captureError).not.toHaveBeenCalled()
    expect(log.warn.mock.calls).toEqual([[warning({ cache: 'nitro/handlers:settingsPublic' })]])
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
  })
})
