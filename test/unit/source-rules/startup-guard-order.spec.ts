import { describe, expect, it } from 'vitest'
import { readSource } from '../../helpers/sourceText'

/**
 * The start-up guard works only at both ends of the plugin chain
 * (`app/utils/startupGuard.ts`, storefront#609): its `app:created` hook must
 * be added before `nuxt:router`'s (`enforce: 'pre'`, order -20), and the plugin
 * that tells it the chain ran must come after every Nuxt and module plugin
 * (Nuxt's last band, `nuxt-post-all`, is 30). Its `app:created` hook also
 * hands it whether the i18n plugin provided `$i18n`: a chain that went on past
 * a failure runs its last plugin all the same.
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

  it('tells the guard at app:created whether i18n is set up', () => {
    expect(readSource('app/plugins/startup-guard.client.ts')).toMatch(
      /nuxtApp\.hook\('app:created', \(\) => guard\.onAppCreated\(Boolean\(nuxtApp\.\$i18n\)\)\)/,
    )
  })
})
