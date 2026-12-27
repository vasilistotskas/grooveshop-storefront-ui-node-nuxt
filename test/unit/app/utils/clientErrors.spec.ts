import { describe, expect, it, vi } from 'vitest'
import {
  MAX_CLIENT_ERROR_REPORTS,
  MAX_ERROR_MESSAGE_LENGTH,
  MAX_ERROR_STACK_FRAMES,
  browserCannotRunPage,
  clientErrorPage,
  createClientErrorReporter,
  createNavigationTarget,
  isBrowserNoise,
  isChunkLoadError,
  isNoResponseError,
  routePatternOf,
  serializeClientError,
} from '~/utils/clientErrors'
import type { ClientErrorLevel, ClientErrorReport } from '~/utils/clientErrors'

function sender() {
  return vi.fn<(level: ClientErrorLevel, report: ClientErrorReport) => void>()
}

/**
 * Browser errors reach the logs once each, with their content: one error
 * can hit several hooks, a failing render repeats, a page must not spend
 * the ingest route's rate limit on one fault, and a native Error is `{}`
 * once JSON-encoded unless it is turned into plain data first.
 */
describe('serializeClientError', () => {
  it('keeps the name, message and stack of a native Error', () => {
    const serialized = serializeClientError(new TypeError('cart is undefined'))

    expect(serialized).toMatchObject({ name: 'TypeError', message: 'cart is undefined' })
    expect(serialized.stack).toContain('cart is undefined')
    expect(JSON.parse(JSON.stringify(serialized))).toEqual(serialized)
  })

  it('bounds the stack to the first frames', () => {
    const error = new Error('deep')
    error.stack = ['Error: deep', ...Array.from({ length: 50 }, (_, i) => `    at fn${i} (https://x.test/a.js:1:${i})`)].join('\n')

    const lines = serializeClientError(error).stack!.split('\n')

    expect(lines).toHaveLength(MAX_ERROR_STACK_FRAMES + 1)
    expect(lines.at(-1)).toContain(`fn${MAX_ERROR_STACK_FRAMES - 1}`)
  })

  it('bounds the message', () => {
    expect(serializeClientError(new Error('x'.repeat(10_000))).message).toHaveLength(MAX_ERROR_MESSAGE_LENGTH)
  })

  it('keeps the status of a NuxtError-like error and nothing else', () => {
    const error = Object.assign(new Error('Page not found'), { status: 404, statusText: 'Not Found', data: { secret: 'x' } })

    const serialized = serializeClientError(error)

    expect(serialized).toMatchObject({ message: 'Page not found', status: 404, statusText: 'Not Found' })
    expect(serialized).not.toHaveProperty('data')
  })

  it('carries the request id of a failed /api response, so the report joins the server and Django lines', () => {
    const error = Object.assign(new Error('Bad Request'), { response: { headers: new Headers({ 'x-request-id': 'req-77' }) } })

    expect(serializeClientError(error)).toMatchObject({ message: 'Bad Request', requestId: 'req-77' })
  })

  it('carries no request id when the response had none', () => {
    const error = Object.assign(new Error('Bad Request'), { response: { headers: new Headers() } })

    expect(serializeClientError(error)).not.toHaveProperty('requestId')
  })

  it('reads a plain error-like object carrying status', () => {
    expect(serializeClientError({ message: 'Boom', status: 500 })).toEqual({ message: 'Boom', status: 500 })
  })

  it('wraps a string', () => {
    expect(serializeClientError('network down')).toEqual({ message: 'network down' })
  })

  it('describes an unknown object and a nullish value', () => {
    expect(serializeClientError({ code: 7 })).toEqual({ message: '{"code":7}' })
    expect(serializeClientError(undefined)).toEqual({ message: 'undefined' })
  })

  it('survives a circular object', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular

    const serialized = serializeClientError(circular)

    expect(serialized.message).toBe('[object Object]')
    expect(() => JSON.stringify(serialized)).not.toThrow()
  })

  it('drops query strings and fragments from URLs in the message and stack', () => {
    const error = new Error('Failed to load https://shop.test/api/cart?token=abc123#frag now')
    error.stack = 'Error: x\n    at f (https://shop.test/_nuxt/a.js?v=secret:1:2)'

    const serialized = serializeClientError(error)

    expect(serialized.message).toBe('Failed to load https://shop.test/api/cart now')
    expect(serialized.stack).toBe('Error: x\n    at f (https://shop.test/_nuxt/a.js:1:2)')
  })
})

describe('isChunkLoadError', () => {
  it.each([
    ['Chrome', 'Failed to fetch dynamically imported module: https://webside.gr/_nuxt/_n9QJarV-bb04afbc.js'],
    ['Firefox', 'error loading dynamically imported module: https://webside.gr/_nuxt/a.js'],
    ['Safari', 'Importing a module script failed.'],
    ['Vite CSS preload', 'Unable to preload CSS for /_nuxt/entry.css'],
    ['webpack', 'Loading chunk 12 failed.'],
  ])('recognises %s', (_browser, message) => {
    expect(isChunkLoadError({ message })).toBe(true)
  })

  it('recognises a ChunkLoadError by name', () => {
    expect(isChunkLoadError({ name: 'ChunkLoadError', message: 'anything' })).toBe(true)
  })

  it('does not treat ordinary errors as chunk errors', () => {
    expect(isChunkLoadError({ name: 'TypeError', message: 'cart is undefined' })).toBe(false)
    expect(isChunkLoadError({ message: 'Failed to fetch' })).toBe(false)
  })
})

// Production, 2026-10-16: Safari's "Load failed" and "A network error
// occurred." reached the logs at error level, as did 13 ResizeObserver
// notices and 7 from Android in-app browsers in three days.
describe('isNoResponseError', () => {
  it.each([
    ['Chrome', 'Failed to fetch'],
    ['Firefox', 'NetworkError when attempting to fetch resource.'],
    ['Safari', 'Load failed'],
    ['Safari, NetworkError', 'A network error occurred.'],
  ])('recognises %s', (_browser, message) => {
    expect(isNoResponseError({ message })).toBe(true)
  })

  it('needs the whole message, not a mention of one', () => {
    expect(isNoResponseError({ message: 'Failed to fetch the cart summary: 500' })).toBe(false)
    expect(isNoResponseError({ message: 'Image load failed' })).toBe(false)
  })
})

describe('browserCannotRunPage', () => {
  const page = (importMap: boolean) => ({ querySelector: (selector: string) => importMap && selector === 'script[type="importmap"]' ? {} : null })

  it('is true for a page with an import map in a browser that reads none', () => {
    // Safari 16.0–16.3: `supports` exists and says no.
    expect(browserCannotRunPage(page(true), { supports: type => type !== 'importmap' })).toBe(true)
    // Safari before 16: no `supports` at all.
    expect(browserCannotRunPage(page(true), {})).toBe(true)
  })

  it('is false where the browser reads import maps, or the page has none', () => {
    expect(browserCannotRunPage(page(true), { supports: () => true })).toBe(false)
    expect(browserCannotRunPage(page(false), {})).toBe(false)
  })
})

describe('isBrowserNoise', () => {
  it.each([
    ['ResizeObserver loop completed with undelivered notifications.'],
    ['ResizeObserver loop limit exceeded'],
    ['Error invoking postMessage: Java object is gone'],
  ])('recognises "%s"', (message) => {
    expect(isBrowserNoise({ message })).toBe(true)
  })

  it('does not swallow an error that only mentions one', () => {
    expect(isBrowserNoise({ message: 'Cannot read properties of undefined (reading \'observe\')' })).toBe(false)
    expect(isBrowserNoise({ message: 'postMessage target origin mismatch' })).toBe(false)
  })
})

describe('createClientErrorReporter', () => {
  it('sends a plain-data report tagged with where the error surfaced, with Vue hint', () => {
    const send = sender()

    createClientErrorReporter(send)('vue-error', new TypeError('cart is undefined'), 'render function')

    expect(send).toHaveBeenCalledExactlyOnceWith('error', {
      action: 'client:vue-error',
      error: expect.objectContaining({ name: 'TypeError', message: 'cart is undefined' }),
      info: 'render function',
    })
  })

  it('reports a real error at error level, whichever hook', () => {
    const send = sender()
    const report = createClientErrorReporter(send)

    report('window-error', new Error('a'))
    report('unhandled-rejection', 'b')
    report('app-error', { message: 'c', status: 500 })

    expect(send.mock.calls.map(([level]) => level)).toEqual(['error', 'error', 'error'])
  })

  it('reports a chunk download failure at warn level, from any hook', () => {
    const send = sender()
    const report = createClientErrorReporter(send)

    report('chunk-error', new Error('boom'))
    report('vue-error', new TypeError('Failed to fetch dynamically imported module: https://x.test/a.js'), 'https://vuejs.org/error-reference/#runtime-13')
    report('app-error', { message: 'Importing a module script failed.', status: 500 })

    expect(send.mock.calls.map(([level]) => level)).toEqual(['warn', 'warn', 'warn'])
  })

  it('reports a request that got no response at warn level', () => {
    const send = sender()
    const report = createClientErrorReporter(send)

    report('unhandled-rejection', new TypeError('Load failed'))
    report('unhandled-rejection', Object.assign(new Error('A network error occurred.'), { name: 'NetworkError' }))

    expect(send.mock.calls.map(([level]) => level)).toEqual(['warn', 'warn'])
  })

  // The shape `pageError` gives them: a link to a product that is gone pages nobody.
  it('reports a page that turned the visitor away at warn, and one whose read failed on our side at error', () => {
    const send = sender()
    const report = createClientErrorReporter(send)

    report('app-error', { message: 'gone', status: 404, fatal: true })
    report('app-error', { message: 'unread, no connection', status: 503, fatal: true, cause: new Error('[GET] "/api/x": <no response> Failed to fetch', { cause: new TypeError('Failed to fetch') }) })
    report('app-error', { message: 'unread, our side', status: 503, fatal: true, cause: { message: 'Bad Gateway', status: 502 } })
    report('unhandled-rejection', { message: 'a call answered 404', status: 404 })

    expect(send.mock.calls.map(([level, { error }]) => [error.message, level])).toEqual([
      ['gone', 'warn'],
      ['unread, no connection', 'warn'],
      ['unread, our side', 'error'],
      ['a call answered 404', 'error'],
    ])
  })

  it('reports every error at warn, flagged, from a browser that cannot run the page', () => {
    const send = sender()
    const report = createClientErrorReporter(send, { unsupportedBrowser: true })

    report('app-error', { message: 'Module specifier, \'#entry\' does not start with "/", "./", or "../".', status: 500 })
    report('app-error', { message: 'H().$routeBaseName is not a function', status: 500 })

    expect(send.mock.calls.map(([level, entry]) => [level, entry.unsupportedBrowser])).toEqual([['warn', true], ['warn', true]])
  })

  it('reports what follows a start broken by the connection at warn, naming what broke it', () => {
    const send = sender()
    const chunk = new TypeError('Failed to fetch dynamically imported module: https://store.test/_nuxt/i18n.js')
    const report = createClientErrorReporter(send, { startupError: () => chunk })

    report('app-error', chunk)
    report('app-error', new Error('i18n context is not initialized.'))

    expect(send.mock.calls.map(([level, entry]) => [level, entry.error.message, entry.startupError?.message])).toEqual([
      ['warn', chunk.message, undefined],
      ['warn', 'i18n context is not initialized.', chunk.message],
    ])
  })

  it('keeps an error from outside the start at its own level, naming what broke the start', () => {
    const send = sender()
    const chunk = new TypeError('Failed to fetch dynamically imported module: https://store.test/_nuxt/i18n.js')
    const report = createClientErrorReporter(send, { startupError: () => chunk })

    report('window-error', new TypeError('cart is undefined'))
    report('unhandled-rejection', new Error('boom'))

    expect(send.mock.calls.map(([level, entry]) => [level, entry.startupError?.message])).toEqual([
      ['error', chunk.message],
      ['error', chunk.message],
    ])
  })

  it('keeps what follows a start broken by our own code at error, naming what broke it', () => {
    const send = sender()
    const ours = new TypeError('cart is undefined')
    const report = createClientErrorReporter(send, { startupError: () => ours })

    report('app-error', new Error('The app could not start in this browser'))

    expect(send.mock.calls.map(([level, entry]) => [level, entry.startupError?.message])).toEqual([['error', 'cart is undefined']])
  })

  it('names no cause once the app has started', () => {
    const send = sender()
    const report = createClientErrorReporter(send, { startupError: () => undefined })

    report('vue-error', new Error('render failed'))

    expect(send.mock.calls[0]).toEqual(['error', expect.not.objectContaining({ startupError: expect.anything() })])
  })

  it('does not report browser noise at all', () => {
    const send = sender()
    const report = createClientErrorReporter(send)

    report('window-error', 'ResizeObserver loop completed with undelivered notifications.')
    report('window-error', new Error('Error invoking postMessage: Java object is gone'))

    expect(send).not.toHaveBeenCalled()
  })

  it('reports the same error once, whichever hooks it reaches', () => {
    const send = sender()
    const report = createClientErrorReporter(send)
    const error = new Error('mount failed')

    report('vue-error', error)
    report('app-error', error)
    report('vue-error', error)

    expect(send).toHaveBeenCalledOnce()
  })

  it('treats errors with different messages as distinct', () => {
    const send = sender()
    const report = createClientErrorReporter(send)

    report('window-error', new Error('first'))
    report('window-error', new Error('second'))
    report('unhandled-rejection', 'network down')

    expect(send.mock.calls.map(([, entry]) => entry.action)).toEqual([
      'client:window-error',
      'client:window-error',
      'client:unhandled-rejection',
    ])
  })

  it('stops after the per-page cap of distinct reports', () => {
    const send = sender()
    const report = createClientErrorReporter(send)

    for (let i = 0; i < MAX_CLIENT_ERROR_REPORTS + 5; i++) {
      report('window-error', new Error(`error ${i}`))
    }

    expect(send).toHaveBeenCalledTimes(MAX_CLIENT_ERROR_REPORTS)
  })

  it('still sends the report when naming its page fails', () => {
    const send = sender()
    const report = createClientErrorReporter(send, {
      page: () => {
        throw new TypeError('route is null')
      },
    })

    report('app-error', new Error('the error to report'))

    expect(send).toHaveBeenCalledExactlyOnceWith('error', {
      action: 'client:app-error',
      error: expect.objectContaining({ message: 'the error to report' }),
    })
  })

  it('names the page the error surfaced on, read when it is reported', () => {
    const send = sender()
    let page = { route: '/products/:id()/:slug()' }
    const report = createClientErrorReporter(send, { page: () => page })

    report('vue-error', new Error('first'))
    page = { route: '/cart' }
    report('vue-error', new Error('second'))

    expect(send.mock.calls.map(([, entry]) => entry.route)).toEqual(['/products/:id()/:slug()', '/cart'])
  })
})

describe('routePatternOf', () => {
  it('is the deepest matched record\'s path, never the concrete path that may carry a token', () => {
    expect(routePatternOf({ matched: [{ path: '/account' }, { path: '/account/password/reset/key/:key()' }] }))
      .toBe('/account/password/reset/key/:key()')
  })

  it('is undefined when no route matched', () => {
    expect(routePatternOf({ matched: [] })).toBeUndefined()
  })
})

describe('createNavigationTarget', () => {
  const route = (fullPath: string, pattern: string) => ({ fullPath, matched: [{ path: pattern }] })

  it('holds the target from the start of a navigation until it lands', () => {
    const target = createNavigationTarget()
    const to = route('/cart/recover/abc', '/cart/recover/:uuid()')

    target.start(to)
    expect(target.pattern()).toBe('/cart/recover/:uuid()')
    expect(target.fullPath()).toBe('/cart/recover/abc')

    target.settle(to)
    expect(target.pattern()).toBeUndefined()
    expect(target.fullPath()).toBeUndefined()
  })

  it('is not cleared by an earlier navigation that settles after a later one started', () => {
    const target = createNavigationTarget()
    const earlier = route('/blog', '/blog')
    const later = route('/cart', '/cart')

    target.start(earlier)
    target.start(later)
    target.settle(earlier)

    expect(target.pattern()).toBe('/cart')
  })

  it('heads nowhere once its navigation threw, and still names it for the reports', () => {
    const target = createNavigationTarget()
    const earlier = route('/blog', '/blog')
    const to = route('/cart/recover/abc', '/cart/recover/:uuid()')

    target.start(to)
    target.fail(earlier)
    expect(target.fullPath()).toBe('/cart/recover/abc')

    target.fail(to)
    expect(target.fullPath()).toBeUndefined()
    expect(target.pattern()).toBe('/cart/recover/:uuid()')
  })

  it('leads to the latest navigation, else to the page on screen, and nowhere else once the visitor stays', () => {
    const target = createNavigationTarget()
    const here = route('/blog', '/blog')
    const earlier = route('/cart', '/cart')
    const later = route('/cart', '/cart')
    const leads = () => [here, earlier, later].map(at => target.leadsTo(at, here))
    expect(leads()).toEqual([true, false, false])

    target.start(earlier)
    expect(leads()).toEqual([false, true, false])
    target.start(later)
    expect(leads()).toEqual([false, false, true])
    target.stay()
    expect(leads()).toEqual([true, false, false])
  })

  it('tells two navigations to the same URL apart', () => {
    const target = createNavigationTarget()
    const earlier = route('/cart', '/cart')
    const later = route('/cart', '/cart')

    target.start(earlier)
    target.start(later)
    target.settle(earlier)
    expect(target.pattern()).toBe('/cart')

    target.settle(later)
    expect(target.pattern()).toBeUndefined()
  })
})

describe('clientErrorPage', () => {
  const at = (fullPath: string, pattern?: string) => ({ fullPath, matched: pattern ? [{ path: pattern }] : [] })

  it('names only the page shown when nothing is navigating', () => {
    expect(clientErrorPage(at('/cart', '/cart'), at('/cart', '/cart'), undefined)).toEqual({ route: '/cart' })
  })

  it('names the target of a navigation that has not landed', () => {
    expect(clientErrorPage(at('/', '/'), at('/', '/'), '/newsletter/confirm/:token()'))
      .toEqual({ route: '/', navigatingTo: '/newsletter/confirm/:token()' })
  })

  it('names the router\'s route while the new page sets up and the previous one is still shown', () => {
    expect(clientErrorPage(at('/', '/'), at('/info/a-page', '/info/:slug()'), undefined))
      .toEqual({ route: '/', navigatingTo: '/info/:slug()' })
  })

  it('leaves out a page no route matched', () => {
    expect(clientErrorPage(at('/nowhere'), at('/nowhere'), undefined)).toEqual({})
  })
})
