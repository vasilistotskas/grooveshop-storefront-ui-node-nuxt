import { createApp, createError, createRouter, defineEventHandler, setResponseHeader, setResponseStatus, toPlainHandler } from 'h3'
import type { H3Event } from 'h3'
import { createHooks } from 'hookable'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import plugin from '~~/server/plugins/store-redirects'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, log, useStorage } from '~~/test/helpers/nitro'

/**
 * Both doors a 404 leaves Nitro by: a page's is rendered and returned (the
 * renderer's inline error page), one that is thrown reaches `onError`. The
 * app is wired to the hooks as Nitro wires it.
 */
const MAP = {
  '/old': { to: '/new', permanent: true },
  '/old.jpg': { to: '/img/new.jpg', permanent: false },
  '/live': { to: '/elsewhere', permanent: true },
  '/api/old': { to: '/new', permanent: true },
  '/bad': { to: '//elsewhere.test', permanent: true },
}

/** What the renderer does with a page that is not there. */
const notFoundPage = (event: H3Event) => {
  setResponseStatus(event, 404)
  return '<html>not found</html>'
}

async function answer(path: string, { method = 'GET', rewritten, tenant = validTenantConfig('store.test') }: {
  method?: string
  /** What the router's wrapper rewrites the URL to before a cached page renders (`tracking-params.ts`). */
  rewritten?: string
  tenant?: ReturnType<typeof validTenantConfig> | null
} = {}) {
  const hooks = createHooks()
  const handleError = vi.fn(() => undefined)
  const app = createApp({
    onRequest: event => hooks.callHook('request', event),
    onBeforeResponse: (event, response) => hooks.callHook('beforeResponse', event, response),
    onError: handleError,
  })
  await plugin({ hooks, h3App: app } as never)

  app.use(defineEventHandler((event) => {
    event.context.tenantHost = 'store.test'
    if (tenant) event.context.tenant = tenant
    // As `0.tenant.ts` leaves a path it lets through: no store looked up.
    else event.context.tenantResult = Promise.resolve({ type: 'not_found', config: null })
  }))
  const router = createRouter()
  router.add('/live', defineEventHandler(() => '<html>live</html>'))
  router.add('/thrown', defineEventHandler(() => createError({ status: 404 })))
  router.add('/broken', defineEventHandler(() => createError({ status: 500 })))
  router.add('/**', defineEventHandler((event) => {
    if (rewritten) event._path = event.node.req.url = rewritten
    // The 404 page Nitro's cache would have validated.
    setResponseHeader(event, 'etag', 'W/"gone"')
    setResponseHeader(event, 'last-modified', 'Thu, 24 Dec 2026 10:00:00 GMT')
    return notFoundPage(event)
  }))
  app.use(router)

  const response = await toPlainHandler(app)({ method, path, headers: {} })
  return {
    status: response.status,
    headers: new Headers(response.headers),
    body: String(response.body ?? ''),
    handleError,
  }
}

describe('server/plugins/store-redirects', () => {
  beforeEach(() => {
    backend.reply(MAP)
  })

  it.each(['GET', 'HEAD'])('answers a %s of a page that is not found with the store\'s redirect', async (method) => {
    const response = await answer('/Old/', { method })

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('/new')
    expect(response.headers.get('cache-control')).toBe('private, max-age=3600')
    expect(response.body).toBe('')
  })

  it('answers a temporary one as 302, whatever kind of file the address names', async () => {
    const response = await answer('/old.jpg')

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/img/new.jpg')
  })

  it('carries the query it was asked with, though the router dropped it', async () => {
    const response = await answer('/old?utm_source=ad&gclid=1', { rewritten: '/old' })

    expect(response.headers.get('location')).toBe('/new?utm_source=ad&gclid=1')
  })

  it('reads the address as it was sent, so an encoded ? is part of it', async () => {
    backend.reply({ '/a?b': { to: '/encoded', permanent: true }, '/a': { to: '/plain', permanent: true } })

    const response = await answer('/a%3Fb')

    expect(response.headers.get('location')).toBe('/encoded')
  })

  it('drops what would let the 404 page be revalidated', async () => {
    const response = await answer('/old')

    expect(response.headers.get('etag')).toBeNull()
    expect(response.headers.get('last-modified')).toBeNull()
  })

  it('looks up the store of a path the tenant middleware let through', async () => {
    const hooks = createHooks()
    const app = createApp({
      onRequest: event => hooks.callHook('request', event),
      onBeforeResponse: (event, response) => hooks.callHook('beforeResponse', event, response),
    })
    await plugin({ hooks, h3App: app } as never)
    app.use(defineEventHandler((event) => {
      event.context.tenantHost = 'store.test'
      event.context.tenantResult = Promise.resolve({ type: 'ok', config: validTenantConfig('store.test') })
      return notFoundPage(event)
    }))
    backend.reply({ '/readme.md': { to: '/new', permanent: true } })

    const response = await toPlainHandler(app)({ method: 'GET', path: '/readme.md', headers: {} })

    expect(response.status).toBe(301)
  })

  it('never answers a page that exists', async () => {
    const response = await answer('/live')

    expect(response.status).toBe(200)
    expect(response.body).toBe('<html>live</html>')
    expect(backend.requests).toHaveLength(0)
  })

  it('redirects a thrown 404 without handing it to the error handler', async () => {
    const hooked = await answer('/thrown')
    expect(hooked.status).toBe(404)
    expect(hooked.handleError).toHaveBeenCalledOnce()

    backend.reply({ '/thrown': { to: '/new', permanent: true } })
    const response = await answer('/thrown')

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('/new')
    expect(response.headers.get('cache-control')).toBe('private, max-age=3600')
    expect(response.handleError).not.toHaveBeenCalled()
  })

  it('leaves a server error alone and asks nothing', async () => {
    const response = await answer('/broken')

    expect(response.status).toBe(500)
    expect(response.handleError).toHaveBeenCalledOnce()
    expect(backend.requests).toHaveLength(0)
  })

  it.each([
    ['a POST', '/old', { method: 'POST' }],
    ['the app\'s own API', '/api/old', {}],
    ['a request that names no store', '/old', { tenant: null }],
    ['a path no store has', '/platform-favicon/old', {}],
  ] as const)('leaves %s not found and asks nothing', async (_what, path, options) => {
    const response = await answer(path, options)

    expect(response.status).toBe(404)
    expect(response.headers.get('location')).toBeNull()
    expect(backend.requests).toHaveLength(0)
  })

  it('never leaves the store, whatever the map says', async () => {
    const response = await answer('/bad')

    expect(response.status).toBe(404)
    expect(response.headers.get('location')).toBeNull()
  })

  it('leaves the page not found when the redirects cannot be read', async () => {
    backend.reply(new Response('', { status: 500 }))

    const response = await answer('/old')

    expect(response.status).toBe(404)
    expect(response.body).toBe('<html>not found</html>')
  })

  it('says once a minute that the storage cannot give them, not for each page that is not there', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.spyOn(useStorage(), 'getItem').mockRejectedValue(new Error('Command timed out'))
    const line = { tag: 'redirects', message: 'the redirects of the store could not be read, the page stays not found', error: 'Command timed out' }

    await answer('/old')
    await answer('/gone')
    expect(log.warn.mock.calls).toEqual([[line]])

    vi.advanceTimersByTime(60_000)
    await answer('/old')
    expect(log.warn.mock.calls).toEqual([[line], [line]])
    vi.useRealTimers()
  })
})
