import { expect, vi } from 'vitest'
import type { ApiRouteHandler } from './api'
import { createApiMock, failWith } from './api'

export function signOutMocks() {
  const api = createApiMock()
  const add = vi.fn()
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }

  async function checkSignOut(status: number, click: () => Promise<void>) {
    const path = '/api/_allauth/app/v1/auth/session'
    const explicit = useState<boolean>('auth:userInitiatedLogout')
    explicit.value = false
    let flagged: boolean | undefined
    const session: ApiRouteHandler = (_, options) => {
      if (options.method !== 'DELETE') return {}
      flagged = explicit.value
      return failWith(status, { status })()
    }
    api.routes({ [path]: session })
    await click()

    expect(api.callsTo(path).filter(call => call.options.method === 'DELETE')).toHaveLength(1)
    expect(flagged).toBe(true)
    if (status === 401) {
      expect(log.error).not.toHaveBeenCalled()
      expect(add).not.toHaveBeenCalled()
    }
    else {
      expect(add).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        id: 'auth:sign-out',
        title: useNuxtApp().$i18n.t('account_nav.sign_out_error'),
        color: 'error',
      }))
    }
  }

  return { api, add, log, checkSignOut }
}
