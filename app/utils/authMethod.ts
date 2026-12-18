/** A second factor completes the primary sign-in. WebAuthn on its own is a passkey. */
export function authMethod(methods: AllAuthAuthenticationMethod[] = []): string {
  const newestFirst = methods.toSorted((a, b) => a.at - b.at).reverse()
  const primary = newestFirst.find(record => record.method !== 'mfa')
  if (primary?.method === 'socialaccount') return primary.provider
  if (primary?.method === 'code') return 'code'
  const latest = newestFirst[0]
  if (!primary && latest?.method === 'mfa' && latest.type === 'webauthn') return 'passkey'
  return 'email'
}
