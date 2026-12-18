import { describe, expect, it } from 'vitest'
import { authMethod } from '~/utils/authMethod'

describe('authMethod', () => {
  const password = { method: 'password', at: 1 } as const
  const google = { method: 'socialaccount', at: 2, provider: 'google', uid: '123' } as const
  const key = { method: 'mfa', type: 'webauthn', at: 3 } as const
  const totp = { method: 'mfa', type: 'totp', at: 3 } as const

  it.each<[AllAuthAuthenticationMethod[] | undefined, string]>([
    [undefined, 'email'],
    [[], 'email'],
    [[password], 'email'],
    [[{ method: 'password_reset', at: 2, email: 'a@example.com' }], 'email'],
    [[google, password], 'google'],
    [[{ ...google, provider: 'github' }], 'github'],
    [[password, { method: 'code', at: 2, email: 'a@example.com' }], 'code'],
    [[key], 'passkey'],
    [[password, key], 'email'],
    [[google, totp], 'google'],
    [[password, totp], 'email'],
  ])('maps %j to %s', (methods, expected) => {
    expect(authMethod(methods)).toBe(expected)
  })
})
