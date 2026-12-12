import { describe, expect, it } from 'vitest'
import { createStartupGuard, StartupFailedError } from '~/utils/startupGuard'

describe('createStartupGuard', () => {
  it('stops app:created when the plugin chain was cut on a server-rendered page', () => {
    const guard = createStartupGuard(true)
    const cause = new TypeError('Failed to fetch dynamically imported module')

    guard.onAppError(cause)

    expect(() => guard.onAppCreated()).toThrow(StartupFailedError)
    expect(() => guard.onAppCreated()).toThrow(expect.objectContaining({ cause }))
  })

  it('lets the app mount when every plugin ran', () => {
    const guard = createStartupGuard(true)

    guard.markPluginsRan()

    expect(() => guard.onAppCreated()).not.toThrow()
  })

  it('leaves an error that did not cut the chain to Nuxt', () => {
    const guard = createStartupGuard(true)

    guard.onAppError(new Error('a parallel plugin rejected'))
    guard.markPluginsRan()

    expect(() => guard.onAppCreated()).not.toThrow()
  })

  it('mounts Nuxt\'s error page on a page the server did not render', () => {
    const guard = createStartupGuard(false)

    guard.onAppError(new Error('plugin failed'))

    expect(() => guard.onAppCreated()).not.toThrow()
  })
})
