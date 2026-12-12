import { describe, expect, it } from 'vitest'
import { readSource } from '../../helpers/sourceText'

/**
 * The start-up guard works only at both ends of the plugin chain
 * (`app/utils/startupGuard.ts`, storefront#609): it reads whether the server
 * rendered an error at its setup, so it must run before `nuxt:router`
 * (`enforce: 'pre'`, order -20), whose first navigation can set one, and the
 * plugin that tells it the chain ran must come after every Nuxt and module
 * plugin (Nuxt's last band, `nuxt-post-all`, is 30). It decides at
 * `app:beforeMount`, after the router's second navigation in its own
 * `app:created` hook.
 */
function orderOf(path: string): number {
  const match = /^\s*order:\s*(-?\d+),/m.exec(readSource(path))
  if (!match) throw new Error(`${path} declares no order`)
  return Number(match[1])
}

describe('start-up guard plugin order', () => {
  it('adds the guard before the router plugin', () => {
    expect(orderOf('app/plugins/startup-guard.client.ts')).toBeLessThan(-20)
  })

  it('marks the chain complete after every Nuxt and module plugin', () => {
    expect(orderOf('app/plugins/startup-complete.client.ts')).toBeGreaterThan(30)
  })

  it('reads the server-rendered error before the router plugin and the client error at app:beforeMount', () => {
    const source = readSource('app/plugins/startup-guard.client.ts')
    expect(source).toContain('createStartupGuard(Boolean(nuxtApp.payload.serverRendered && !nuxtApp.payload.error))')
    expect(source).toContain(`nuxtApp.hook('app:beforeMount', () => guard.onBeforeMount(Boolean(nuxtApp.payload.error)))`)
  })
})
