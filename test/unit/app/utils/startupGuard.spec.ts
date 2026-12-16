import { describe, expect, it } from 'vitest'
import { createStartupGuard, StartupFailedError } from '~/utils/startupGuard'

describe('createStartupGuard', () => {
  it('stops app:beforeMount when the plugin chain was cut on a rendered page', () => {
    const guard = createStartupGuard(true)
    const cause = new TypeError('Failed to fetch dynamically imported module')

    guard.onAppError(cause)

    expect(() => guard.onBeforeMount(false)).toThrow(StartupFailedError)
    expect(() => guard.onBeforeMount(false)).toThrow(expect.objectContaining({ cause }))
  })

  it('stops app:beforeMount when the client set an error while the chain ran to its end', () => {
    // The router's first navigation failed to load a chunk (`showError`):
    // later plugin rejections no longer cut the chain (storefront#609).
    const guard = createStartupGuard(true)
    const cause = new TypeError('Failed to fetch dynamically imported module')

    guard.onAppError(cause)
    guard.markPluginsRan()

    expect(() => guard.onBeforeMount(true)).toThrow(expect.objectContaining({ cause }))
  })

  it('lets the app mount when every plugin ran and the client set no error', () => {
    const guard = createStartupGuard(true)

    guard.onAppError(new Error('a parallel plugin rejected'))
    guard.markPluginsRan()

    expect(() => guard.onBeforeMount(false)).not.toThrow()
  })

  it('names the first error as what broke the start, until the app mounts', () => {
    const cause = new TypeError('Failed to fetch dynamically imported module')
    const failed = createStartupGuard(true)
    const started = createStartupGuard(true)

    expect(failed.startupError()).toBeUndefined()
    for (const guard of [failed, started]) {
      guard.onAppError(cause)
      guard.onAppError(new Error('i18n context is not initialized'))
      guard.markPluginsRan()
      expect(guard.startupError()).toBe(cause)
    }

    expect(() => failed.onBeforeMount(true)).toThrow(StartupFailedError)
    expect(failed.startupError()).toBe(cause)
    started.onBeforeMount(false)
    expect(started.startupError()).toBeUndefined()
  })

  it('leaves a page the server rendered as an error, or did not render, to Nuxt', () => {
    const guard = createStartupGuard(false)

    guard.onAppError(new Error('plugin failed'))

    expect(() => guard.onBeforeMount(true)).not.toThrow()
  })
})
