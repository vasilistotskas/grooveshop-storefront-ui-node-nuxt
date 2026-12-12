import { describe, expect, it } from 'vitest'
import { createStartupGuard, StartupFailedError } from '~/utils/startupGuard'

describe('createStartupGuard', () => {
  it('stops app:created when the plugin chain was cut on a server-rendered page', () => {
    const guard = createStartupGuard(true)
    const cause = new TypeError('Failed to fetch dynamically imported module')

    guard.onAppError(cause)

    expect(() => guard.onAppCreated(false)).toThrow(StartupFailedError)
    expect(() => guard.onAppCreated(false)).toThrow(expect.objectContaining({ cause }))
  })

  it('stops app:created when the chain went on past a failure without setting up i18n', () => {
    // A plugin's rejection once `payload.error` is set does not cut the
    // chain: the last plugin runs, and i18n is missing (storefront#609).
    const guard = createStartupGuard(true)
    const cause = new TypeError('Failed to fetch dynamically imported module')

    guard.onAppError(cause)
    guard.markPluginsRan()

    expect(() => guard.onAppCreated(false)).toThrow(expect.objectContaining({ cause }))
  })

  it('lets the app mount when every plugin ran and i18n is set up', () => {
    const guard = createStartupGuard(true)

    guard.markPluginsRan()

    expect(() => guard.onAppCreated(true)).not.toThrow()
  })

  it('leaves an error to Nuxt when every plugin ran and i18n is set up', () => {
    const guard = createStartupGuard(true)

    guard.onAppError(new Error('a parallel plugin rejected'))
    guard.markPluginsRan()

    expect(() => guard.onAppCreated(true)).not.toThrow()
  })

  it('mounts Nuxt\'s error page on a page the server did not render', () => {
    const guard = createStartupGuard(false)

    guard.onAppError(new Error('plugin failed'))

    expect(() => guard.onAppCreated(false)).not.toThrow()
  })
})
