import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import ErrorShell from '~/error.vue'
import { refuseSessionStorage } from '~~/test/helpers/sessionStorage'
import { setTenant } from '~~/test/helpers/tenant'
import { LOCALE_PROPERTIES } from '~~/i18n/locales'
import { renderedHtmlAttributes } from '~~/test/helpers/htmlAttributes'

const ErrorBodyStub = defineComponent({
  name: 'ErrorBodyStub',
  setup: () => () => h('div', { 'data-error-body': '' }),
})

mockNuxtImport('resolvePage', () => () => ErrorBodyStub)

/**
 * The error page renders outside `app.vue`, so `setupPageHeader` never
 * runs for it: the document of a 404 still needs the language and its
 * direction, as every other page has them.
 */
describe('error.vue', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let reloadMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    sessionStorage.clear()
    setTenant()
    fetchMock = vi.fn(() => Promise.resolve(new Response('', { status: 404 })))
    vi.stubGlobal('fetch', fetchMock)
    reloadMock = vi.spyOn(window.location, 'reload').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
    useNuxtApp().isHydrating = false
  })

  it('declares the language and the direction of a 404 page', async () => {
    const locale = useNuxtApp().$i18n.locale.value as keyof typeof LOCALE_PROPERTIES

    expect(await renderedHtmlAttributes(ErrorShell, { error: { status: 404, statusText: 'Page not found' } })).toEqual({
      lang: LOCALE_PROPERTIES[locale].language,
      dir: LOCALE_PROPERTIES[locale].dir,
    })
  })

  it('asks the server once on a client-side 404 and follows a redirect', async () => {
    fetchMock.mockResolvedValueOnce({ type: 'opaqueredirect', status: 0 } as Response)

    const wrapper = await mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 404, statusText: 'Page not found' }) },
    })
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(window.location.href, {
      method: 'HEAD',
      redirect: 'manual',
      signal: expect.any(AbortSignal),
    })
    expect(reloadMock).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-error-body]').exists()).toBe(false)
  })

  it('keeps the store 404 when the server has no redirect for the address', async () => {
    const wrapper = await mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 404, statusText: 'Page not found' }) },
    })
    await flushPromises()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(reloadMock).not.toHaveBeenCalled()
    expect(wrapper.find('[data-error-body]').exists()).toBe(true)
  })

  it('keeps the store 404 when the redirect check fails', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    const wrapper = await mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 404, statusText: 'Page not found' }) },
    })
    await flushPromises()

    expect(reloadMock).not.toHaveBeenCalled()
    expect(wrapper.find('[data-error-body]').exists()).toBe(true)
  })

  it('does not check redirects for a non-404 error', async () => {
    const wrapper = await mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 503, statusText: 'Service unavailable' }) },
    })
    await flushPromises()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(wrapper.find('[data-error-body]').exists()).toBe(true)
  })

  it('loads a page the server failed on once more, and then shows the error', async () => {
    const show = () => mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 503, statusText: 'Service unavailable' }) },
    })
    await show()
    expect(reloadMock).toHaveBeenCalledTimes(1)

    const again = await show()
    expect(reloadMock).toHaveBeenCalledTimes(1)
    expect(again.find('[data-error-body]').exists()).toBe(true)
  })

  it('does not load it again in a browser that cannot note that it did, which would never end', async () => {
    refuseSessionStorage()
    const wrapper = await mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 503, statusText: 'Service unavailable' }) },
    })

    expect(reloadMock).not.toHaveBeenCalled()
    expect(wrapper.find('[data-error-body]').exists()).toBe(true)
  })

  it('does not check redirects again when hydrating a server-rendered 404', async () => {
    useNuxtApp().isHydrating = true

    const wrapper = await mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 404, statusText: 'Page not found' }) },
    })
    await flushPromises()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(reloadMock).not.toHaveBeenCalled()
    expect(wrapper.find('[data-error-body]').exists()).toBe(true)
  })

  it('shows the store 404 when the server does not answer in time', async () => {
    const limit = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(limit.signal)
    fetchMock.mockImplementationOnce((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init!.signal!.addEventListener('abort', () => reject(new DOMException('Timed out', 'TimeoutError')))
    }))

    const wrapper = await mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 404, statusText: 'Page not found' }) },
    })
    await flushPromises()
    expect(wrapper.find('[data-error-body]').exists()).toBe(false)

    limit.abort()
    await flushPromises()

    expect(reloadMock).not.toHaveBeenCalled()
    expect(wrapper.find('[data-error-body]').exists()).toBe(true)
  })

  it('shows the store 404 while a slow server thinks, and still follows its redirect', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    let answer!: (response: Response) => void
    fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => {
      answer = resolve
    }))

    const wrapper = await mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 404, statusText: 'Page not found' }) },
    })
    vi.advanceTimersByTime(599)
    await nextTick()
    expect(wrapper.find('[data-error-body]').exists()).toBe(false)
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(wrapper.find('[data-error-body]').exists()).toBe(true)
    expect(reloadMock).not.toHaveBeenCalled()

    answer({ type: 'opaqueredirect', status: 0 } as Response)
    vi.useRealTimers()
    await flushPromises()
    expect(reloadMock).toHaveBeenCalledTimes(1)
  })

  it('aborts an in-flight redirect check and does not reload if unmounted', async () => {
    let resolveFetch!: (response: Response) => void
    let capturedSignal: AbortSignal | undefined
    fetchMock.mockImplementationOnce((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined
      return new Promise<Response>((resolve) => {
        resolveFetch = resolve
      })
    })

    const wrapper = await mountSuspended(ErrorShell, {
      route: false,
      props: { error: createError({ status: 404, statusText: 'Page not found' }) },
    })
    await flushPromises()

    expect(capturedSignal?.aborted).toBe(false)
    wrapper.unmount()
    expect(capturedSignal?.aborted).toBe(true)

    resolveFetch({ type: 'opaqueredirect', status: 0 } as Response)
    await flushPromises()
    expect(reloadMock).not.toHaveBeenCalled()
  })
})
