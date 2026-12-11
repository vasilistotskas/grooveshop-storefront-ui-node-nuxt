import { describe, expect, it } from 'vitest'
import { createStartupGuard, StartupFailedError } from '~/utils/startupGuard'

describe('createStartupGuard', () => {
  it('stops app:created when a server-rendered app failed to start', () => {
    const guard = createStartupGuard(true)

    guard.onAppError()

    expect(() => guard.onAppCreated()).toThrow(StartupFailedError)
  })

  it('lets a server-rendered app that started mount', () => {
    const guard = createStartupGuard(true)

    expect(() => guard.onAppCreated()).not.toThrow()
  })

  it('lets an error after app:created reach the error page as before', () => {
    const guard = createStartupGuard(true)

    guard.onAppCreated()
    guard.onAppError()

    expect(() => guard.onAppCreated()).not.toThrow()
  })

  it('mounts the error page on a page the server did not render', () => {
    const guard = createStartupGuard(false)

    guard.onAppError()

    expect(() => guard.onAppCreated()).not.toThrow()
  })
})
