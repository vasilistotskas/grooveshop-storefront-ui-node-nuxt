import { describe, expect, it } from 'vitest'
import { readSource } from '../../helpers/sourceText'

/**
 * The start-up guard works only at both ends of the plugin chain
 * (`app/utils/startupGuard.ts`, storefront#609): its `app:created` hook must
 * be added before `nuxt:router`'s (`enforce: 'pre'`, order -20), and the plugin
 * that tells it the chain ran must come after every Nuxt and module plugin
 * (Nuxt's last band, `nuxt-post-all`, is 30).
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
})
