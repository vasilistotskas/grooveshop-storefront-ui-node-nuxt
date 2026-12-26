import { describe, it, expect } from 'vitest'
import trustBadge from '~~/app/blocks/trust_badge.block'
import { upgradeNode } from '~~/shared/builder/upgrade'

/**
 * A trust badge needs a mark (an image or an icon): when an upgrade leaves it
 * with neither, the badge's preset icon takes its place,
 * and the badge still passes its block's rule rather than being left off the
 * page (PR 475 review).
 */
describe('the trust badge’s upgrades', () => {
  const upgrade = ({ settings }: { settings: Record<string, unknown> }) => upgradeNode({ type: 'trust_badge@1', settings }, trustBadge, 'node')

  it('gives a badge whose only mark was an icon off the list its preset icon, and the badge passes its rule', () => {
    const upgraded = upgrade({ settings: { kind: 'custom', label: 'Εγγύηση', icon: 'i-lucide-star' } })

    expect(upgraded.settings).toEqual({ kind: 'custom', label: 'Εγγύηση', icon: 'i-lucide-shield-check' })
    expect(trustBadge.schema.safeParse(upgraded.settings).success).toBe(true)
  })

  it('only leaves out an icon off the list when the badge has a logo too', () => {
    const upgraded = upgrade({ settings: { kind: 'payment', label: 'Visa', image: 7, icon: 'i-lucide-star' } })

    expect(upgraded.settings).toEqual({ kind: 'payment', label: 'Visa', image: 7 })
  })

  it('keeps a listed icon as it is', () => {
    expect(upgrade({ settings: { kind: 'shipping', label: 'ACS', icon: 'i-heroicons-truck' } }).settings).toEqual({ kind: 'shipping', label: 'ACS', icon: 'i-heroicons-truck' })
  })

  it('gives a badge whose only mark was its old picture address its preset icon when the address leaves (storefront 582 review)', () => {
    const upgraded = upgradeNode({ type: 'trust_badge@2', settings: { kind: 'payment', label: 'Visa', imageUrl: 'https://example.com/visa.png' } }, trustBadge, 'node')

    expect(upgraded.settings).toEqual({ kind: 'payment', label: 'Visa', icon: 'i-lucide-shield-check' })
    expect(trustBadge.schema.safeParse(upgraded.settings).success).toBe(true)
  })
})
