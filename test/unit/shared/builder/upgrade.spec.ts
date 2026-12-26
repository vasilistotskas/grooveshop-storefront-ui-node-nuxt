import { describe, expect, it } from 'vitest'
import { formatVersionedType, parseVersionedType, upgradeNode } from '~~/shared/builder/upgrade'
import type { BuilderNode, UpgradeStep } from '~~/shared/types/builder'

const rename = (at: string, to: string): UpgradeStep[] => [{ do: 'rename', at: `/${at}`, to: `/${to}` }]

describe('parseVersionedType', () => {
  it('splits <type>@<version>', () => {
    expect(parseVersionedType('hero_banner@12')).toEqual({ type: 'hero_banner', version: 12 })
  })

  it.each(['hero', 'hero@', '@1', 'hero@0', 'hero@01', 'hero@1.5', 'Hero@1', 'hero@1@2'])('rejects %j', (type) => {
    expect(parseVersionedType(type)).toBeUndefined()
  })

  it('round-trips with formatVersionedType', () => {
    expect(parseVersionedType(formatVersionedType('faq', 3))).toEqual({ type: 'faq', version: 3 })
  })
})

describe('upgradeNode', () => {
  const v1: BuilderNode = { type: 'promo@1', settings: { heading: 'Sale', keep: true } }

  it('returns a node that is already current as it is', () => {
    const current: BuilderNode = { type: 'promo@2', settings: { title: 'Sale' } }

    expect(upgradeNode(current, { type: 'promo', version: 2 }, 'node')).toBe(current)
  })

  it('applies the step from the node\'s version and names the current version', () => {
    const step = rename('heading', 'title')

    expect(upgradeNode(v1, { type: 'promo', version: 2, upgrade: { 1: step } }, 'node')).toEqual({
      type: 'promo@2',
      settings: { keep: true, title: 'Sale' },
    })
  })

  it('applies every step from the node\'s version up, in order, and no earlier one', () => {
    const upgrade = { 1: rename('zero', 'one'), 2: rename('one', 'two'), 3: rename('two', 'three') }

    expect(upgradeNode({ type: 'promo@2', settings: { zero: 'stays', one: 'moves' } }, { type: 'promo', version: 4, upgrade }, 'node'))
      .toEqual({ type: 'promo@4', settings: { zero: 'stays', three: 'moves' } })
  })

  it('carries the rest of the node through: disabled, children and their order', () => {
    const node: BuilderNode = {
      type: 'promo@1',
      disabled: true,
      settings: { heading: 'x' },
      blocks: { a: { type: 'promo_item@1', settings: {} } },
      blockOrder: ['a'],
    }

    expect(upgradeNode(node, { type: 'promo', version: 2, upgrade: { 1: rename('heading', 'title') } }, 'node')).toEqual({
      type: 'promo@2',
      disabled: true,
      settings: { title: 'x' },
      blocks: { a: { type: 'promo_item@1', settings: {} } },
      blockOrder: ['a'],
    })
  })

  it('gives each node its own copy of what a `set` states', () => {
    const definition = { type: 'promo', version: 2, upgrade: { 1: [{ do: 'set' as const, at: '/posts' as const, value: { limit: 10 } }] } }
    const first = upgradeNode({ type: 'promo@1', settings: {} }, definition, 'a')

    ;(first.settings.posts as { limit: number }).limit = 99

    expect(upgradeNode({ type: 'promo@1', settings: {} }, definition, 'b').settings).toEqual({ posts: { limit: 10 } })
  })

  it('is pure: the node it was given stays untouched', () => {
    const node: BuilderNode = { type: 'promo@1', settings: { prompt: { text: 'a', title: 'b' } }, blocks: {}, blockOrder: [] }
    const before = structuredClone(node)

    const upgraded = upgradeNode(node, { type: 'promo', version: 2, upgrade: { 1: [{ do: 'drop', at: '/prompt/text' }, { do: 'part', slot: 'foot', type: 'button@1', settings: {} }] } }, 'node')

    expect(node).toEqual(before)
    expect(upgraded.settings).toEqual({ prompt: { title: 'b' } })
  })

  it.each([
    ['a type that is not <type>@<version>', { type: 'promo', settings: {} }, 'malformed_type'],
    ['another block', { type: 'other@1', settings: {} }, 'type_mismatch'],
    ['a version newer than the build', { type: 'promo@3', settings: {} }, 'newer_version'],
    ['a version no step reaches', { type: 'promo@1', settings: {} }, 'no_upgrade_path'],
  ] as const)('refuses %s', (_, node, code) => {
    expect(() => upgradeNode(node, { type: 'promo', version: 2 }, 'node')).toThrow(expect.objectContaining({ name: 'BlockUpgradeError', code }))
  })
})
