import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { applyData, dataSites } from '~~/shared/builder/data'
import { upgradeLeavingOut } from '~~/shared/builder/defaultUpgrades'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderField } from '~~/shared/builder/fields'
import { upgradeIntoParts } from '~~/shared/builder/partUpgrades'
import { formatPointer, parsePointer } from '~~/shared/builder/pointers'
import { staticChildId } from '~~/shared/builder/staticParts'
import type { BuilderDocument } from '~~/shared/types/builder'
import type { DataResolution } from '~~/shared/types/builderData'

describe('RFC 6901 builder pointers', () => {
  it('parses and formats empty and simple pointers', () => {
    expect(parsePointer('')).toEqual([])
    expect(formatPointer([])).toBe('')
    expect(parsePointer('/a/b')).toEqual(['a', 'b'])
    expect(formatPointer(['a', 'b'])).toBe('/a/b')
    expect(formatPointer(['items', 0, 'label'])).toBe('/items/0/label')
  })

  it('decodes ~1 before ~0 so ~01 becomes ~1 and round-trips escaped keys', () => {
    expect(parsePointer('/~01')).toEqual(['~1'])
    expect(parsePointer('/a~1b/c~0d')).toEqual(['a/b', 'c~d'])

    const segments = ['a/b', 'c~d', '~1', '~0', '']
    const formatted = formatPointer(segments)
    expect(formatted).toBe('/a~1b/c~0d/~01/~00/')
    expect(parsePointer(formatted)).toEqual(segments)
  })

  it.each(['a', 'a/b', ' /a'])('refuses %j, which is not a JSON pointer', (bad) => {
    expect(() => parsePointer(bad)).toThrow(/not a JSON pointer/)
  })

  it('reads and removes escaped keys in upgrade steps', () => {
    const move = upgradeIntoParts({
      primary: { type: 'button@1', settings: { label: '/a~1b', to: '/c~0d' } },
    })
    const moved = move(
      { settings: { 'a/b': 'Go', 'c~d': { route: '/products' }, 'keep': 1 } },
      { id: 'card-1' },
    )
    expect(moved.settings).toEqual({ keep: 1 })
    expect(moved.blocks?.[staticChildId('card-1', 'primary')]).toEqual({
      type: 'button@1',
      settings: { label: 'Go', to: { route: '/products' } },
    })

    const drop = upgradeLeavingOut(['/a~1b', '/c~0d'])
    expect(drop({ settings: { 'a/b': 'x', 'c~d': 'y', 'keep': 1 } }).settings).toEqual({ keep: 1 })
  })

  it('reads and applies a data setting whose key contains / or ~', () => {
    const block = defineBlock({
      type: 'featured',
      purpose: 'A block for a test.',
      version: 1,
      kinds: ['section'],
      schema: z.object({
        'a/b': builderField.ref('product', { onMissing: 'hide' }),
        'c~d': builderField.ref('category', { onMissing: 'empty' }),
      }),
    })
    const registry = new Map([[block.type, block]])
    const doc: BuilderDocument = {
      sections: { s1: { type: 'featured@1', settings: { 'a/b': 7, 'c~d': 9 } } },
      order: ['s1'],
    }

    const sites = dataSites(doc, registry)
    expect(sites.map(site => ({ pointer: site.pointer, value: site.value }))).toEqual([
      { pointer: '/a~1b', value: 7 },
      { pointer: '/c~0d', value: 9 },
    ])

    const resolution: DataResolution = {
      records: {
        product: new Map([[7, { id: 7 }]]),
        category: new Map([[9, { id: 9 }]]),
        blogPost: new Map(),
        blogCategory: new Map(),
        media: new Map(),
        promotion: new Map(),
      },
      queries: new Map(),
    }
    const applied = applyData(doc, registry, resolution)
    expect(applied.document.sections.s1?.settings).toEqual({
      'a/b': { status: 'ok', value: { id: 7 } },
      'c~d': { status: 'ok', value: { id: 9 } },
    })
  })
})
