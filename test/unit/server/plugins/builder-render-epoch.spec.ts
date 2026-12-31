import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { defineEventHandler, setResponseHeader } from 'h3'
import type { H3Event } from 'h3'
import { describe, expect, it, vi } from 'vitest'
import plugin from '~~/server/plugins/builder-render-epoch'
import { moveBuilderEpoch } from '~~/server/utils/builderDocumentPurge'
import { callRoute, createTestEvent, log, runNitroPlugin, useStorage } from '~~/test/helpers/nitro'

/**
 * A page render that was in flight when a builder purge landed read the
 * records the purge dropped, so it must not store its page (storefront #454).
 * The purge moves the store's builder epoch between dropping the data and the
 * pages; a render the page cache would store reads the epoch as it starts and
 * as it answers, and a render that saw it move answers `no-store`, which Nitro's
 * cached handler refuses to store (`isCacheableResponse`, nitropack
 * `runtime/internal/cache`).
 */
const WEBSIDE = 'webside.gr'
const DEMO = 'demo.grooveshop.space'

/** A render the page cache runs: Nitro gives its event `context.cache`. */
function cachedRender(host = WEBSIDE) {
  return createTestEvent({ host, context: { cache: { options: {} } } })
}

/** Where the build's Nitro runtime is: `nitropack` is a dependency of Nuxt's Nitro server, not of the project. */
const nuxtRequire = createRequire(createRequire(import.meta.url).resolve('nuxt/package.json'))
const nitroServerRequire = createRequire(nuxtRequire.resolve('@nuxt/nitro-server/package.json'))
const nitroInternal = join(dirname(nitroServerRequire.resolve('nitropack/package.json')), 'dist/runtime/internal')

/**
 * Nitro's own cached handler, which the unit shim does not model: what requests
 * that share a render get is its business. Only the two modules of a build it
 * imports are stood in for (`vitest.config.mts` inlines it, so they can be).
 */
async function nitroCache(): Promise<Pick<typeof import('nitropack/runtime'), 'defineCachedEventHandler'>> {
  vi.doMock(join(nitroInternal, 'app.mjs'), () => ({ useNitroApp: () => ({ captureError: () => {} }) }))
  vi.doMock(join(nitroInternal, 'storage.mjs'), () => ({ useStorage }))
  return import(join(nitroInternal, 'cache.mjs'))
}

async function render(event: ReturnType<typeof createTestEvent>, during?: () => Promise<void>) {
  const nitroApp = await runNitroPlugin(plugin)
  const ctx = { event, render: () => undefined, response: undefined }
  await nitroApp.hooks.callHook('render:before', ctx)
  await during?.()
  const response: { headers: Record<string, string> } = { headers: { 'content-type': 'text/html;charset=utf-8' } }
  await nitroApp.hooks.callHook('render:response', response, ctx)
  return response
}

describe('server/plugins/builder-render-epoch', () => {
  it('leaves a render alone when no purge landed during it', async () => {
    await moveBuilderEpoch(WEBSIDE)

    const response = await render(cachedRender())

    expect(response.headers).toEqual({ 'content-type': 'text/html;charset=utf-8' })
  })

  it('marks a render no-store when a purge of its store landed during it', async () => {
    const response = await render(cachedRender(), () => moveBuilderEpoch(WEBSIDE))

    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.headers['content-type']).toBe('text/html;charset=utf-8')
  })

  it('marks it no-store for a store that had no epoch yet', async () => {
    await useStorage('cache').clear()

    const response = await render(cachedRender(), () => moveBuilderEpoch(WEBSIDE))

    expect(response.headers['cache-control']).toBe('no-store')
  })

  it('ignores a purge of another store', async () => {
    const response = await render(cachedRender(), () => moveBuilderEpoch(DEMO))

    expect(response.headers['cache-control']).toBeUndefined()
  })

  it('answers no-store when the storage could not be read as it started and can be as it answers: a purge may have landed', async () => {
    const getItem = vi.spyOn(useStorage(), 'getItem').mockRejectedValueOnce(new Error('redis down'))

    const response = await render(cachedRender())

    expect(response.headers['cache-control']).toBe('no-store')
    expect(response.headers['content-type']).toBe('text/html;charset=utf-8')
    getItem.mockRestore()
  })

  it('leaves a render alone while the storage stays unreadable: nothing can store it', async () => {
    const getItem = vi.spyOn(useStorage(), 'getItem').mockRejectedValue(new Error('redis down'))

    const response = await render(cachedRender())

    expect(response.headers).toEqual({ 'content-type': 'text/html;charset=utf-8' })
    getItem.mockRestore()
  })

  it('says the storage is unreadable once a minute for a store, not once a render', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Past what the tests above said.
    vi.setSystemTime(Date.now() + 3_600_000)
    const getItem = vi.spyOn(useStorage(), 'getItem').mockRejectedValue(new Error('redis down'))
    const warning = (host: string) => ({ tag: 'builder-epoch', message: 'builder epoch unreadable, the render goes on', host, error: 'redis down' })

    await render(cachedRender())
    await render(cachedRender())
    await render(cachedRender(DEMO))

    expect(log.warn.mock.calls).toEqual([[warning(WEBSIDE)], [warning(DEMO)]])
    getItem.mockRestore()
    vi.useRealTimers()
  })

  it('answers no-store when the shared storage cannot be read as it answers', async () => {
    const storage = useStorage()
    const real = storage.getItem.bind(storage)
    const getItem = vi.spyOn(storage, 'getItem')
      .mockImplementationOnce(real)
      .mockRejectedValueOnce(new Error('redis down'))

    const response = await render(cachedRender())

    expect(response.headers['cache-control']).toBe('no-store')
    getItem.mockRestore()
  })

  it('ignores a render the page cache does not store', async () => {
    const response = await render(createTestEvent({ host: WEBSIDE }), () => moveBuilderEpoch(WEBSIDE))

    expect(response.headers['cache-control']).toBeUndefined()
  })
})

describe('requests that share a render while the shared storage fails', () => {
  it('all get that one render: a page is not rendered once for each of them', async () => {
    const { defineCachedEventHandler } = await nitroCache()
    const nitroApp = await runNitroPlugin(plugin)
    const drawn = Promise.withResolvers<string>()
    /** What Nitro's renderer does around a page: the two hooks, then their headers on the response. */
    const renderer = vi.fn(async (event: H3Event) => {
      const ctx = { event, render: () => undefined, response: undefined }
      const response: { headers: Record<string, string> } = { headers: {} }
      await nitroApp.hooks.callHook('render:before', ctx)
      const body = await drawn.promise
      await nitroApp.hooks.callHook('render:response', response, ctx)
      for (const [name, value] of Object.entries(response.headers)) setResponseHeader(event, name, value)
      return body
    })
    const page = defineCachedEventHandler(defineEventHandler(renderer), { maxAge: 60, swr: true, getKey: () => 'page' })
    const reads = vi.spyOn(useStorage(), 'getItem').mockRejectedValue(new Error('redis down'))
    vi.spyOn(useStorage(), 'setItem').mockRejectedValue(new Error('redis down'))
    // Nitro says each failed read and write on the console.
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const answers = Array.from({ length: 5 }, () => callRoute(page, { url: '/blog', headers: { host: WEBSIDE } }))
    // Each has looked for the page and not found it, so it waits for the render under way.
    await vi.waitFor(() => expect(reads.mock.calls.filter(([key]) => String(key).endsWith('page.json'))).toHaveLength(5))
    drawn.resolve('<p>the page</p>')

    expect((await Promise.all(answers)).map(answer => answer.body)).toEqual(Array.from({ length: 5 }, () => '<p>the page</p>'))
    expect(renderer).toHaveBeenCalledOnce()
  })
})
