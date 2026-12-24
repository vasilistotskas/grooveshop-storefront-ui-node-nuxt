import { createApp, createError, createRouter, defineEventHandler, setResponseStatus, toPlainHandler } from 'h3'
import type { H3Event } from 'h3'
import { createHooks } from 'hookable'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import plugin from '~~/server/plugins/store-redirects'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend } from '~~/test/helpers/nitro'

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

async function answer(path: string, { method = 'GET', askedAs, tenant = validTenantConfig('store.test') }: {
  method?: string
  /** What a layer before the router rewrote `event.path` to. */
  askedAs?: string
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
    if (askedAs) event._path = event.node.req.url = askedAs
  }))
  const router = createRouter()
  router.add('/live', defineEventHandler(() => '<html>live</html>'))
  router.add('/thrown', defineEventHandler(() => createError({ status: 404 })))
  router.add('/broken', defineEventHandler(() => createError({ status: 500 })))
  router.add('/**', defineEventHandler(notFoundPage))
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

  it('carries the query it was asked with, though a layer dropped it', async () => {
    const response = await answer('/old?utm_source=ad&gclid=1', { askedAs: '/old' })

    expect(response.headers.get('location')).toBe('/new?utm_source=ad&gclid=1')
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
})
