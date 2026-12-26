import { describe, it, expect } from 'vitest'
import * as z from 'zod'
import { BUILDER_ICONS, BUILDER_ICON_PATTERN, BUILDER_ICON_SETS, builderIconBundleName, builderIconOf } from '~~/shared/builder/icons'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderField } from '~~/shared/builder/fields'
import { blockSettingsJsonSchema } from '~~/shared/builder/jsonSchema'

/**
 * The icons the stores use most, and the shape of an icon setting. Each entry
 * has the name the icon bundle reads (`labels.spec.ts` holds it named in both
 * languages), and a name a store saved with a colon, `i-<set>:<name>`, finds
 * its entry. Which names exist is `builderIcons.spec.ts`'s.
 */

/**
 * Every icon the three production stores had published on 2026-11-13, read
 * from Django's public `builder/published` of webside, demo and fyteia, and
 * the shield the staging home picked: the list must hold each, or its node
 * would lose its icon on upgrade.
 */
const PUBLISHED_2026_11_13 = [
  'i-heroicons-arrow-uturn-left',
  'i-heroicons-briefcase',
  'i-heroicons-building-storefront',
  'i-heroicons-chat-bubble-left-right',
  'i-heroicons-information-circle',
  'i-heroicons-lifebuoy',
  'i-heroicons-light-bulb',
  'i-heroicons-lock-closed',
  'i-heroicons-rectangle-group',
  'i-heroicons-shield-check',
  'i-heroicons-shopping-bag',
  'i-heroicons-sparkles',
  'i-heroicons-truck',
  'i-lucide-shield',
]

describe('BUILDER_ICONS', () => {
  it('is held whole by an icon setting', () => {
    expect(BUILDER_ICONS.filter(icon => !builderField.icon().safeParse(icon).success)).toEqual([])
  })

  it('holds every icon the stores had published, as they saved it', () => {
    expect(PUBLISHED_2026_11_13.filter(name => !BUILDER_ICONS.some(icon => icon === name))).toEqual([])
  })

  it('holds each icon once, from one of its sets', () => {
    expect(new Set(BUILDER_ICONS).size).toBe(BUILDER_ICONS.length)
    for (const icon of BUILDER_ICONS) expect(BUILDER_ICON_SETS.some(set => icon.startsWith(`i-${set}-`))).toBe(true)
  })
})

describe('an icon setting', () => {
  it.each([
    ['i-lucide-cake', true],
    ['i-lucide-no-such-icon', true],
    ['i-lucide:shield', false],
    ['i-mdi-home', false],
    ['i-lucide-', false],
    ['i-lucide-Cake', false],
    ['i-lucide-cake"><script>', false],
    [`i-lucide-${'a'.repeat(60)}`, false],
    ['', false],
  ])('of %s is read: %s', (name, read) => {
    expect(builderField.icon().safeParse(name).success).toBe(read)
  })

  it('says in its schema where its names are listed, and lists none itself', () => {
    const { properties } = blockSettingsJsonSchema(z.object({ icon: builderField.icon() })) as { properties: Record<string, unknown> }

    expect(properties.icon).toEqual({ type: 'string', maxLength: 64, pattern: BUILDER_ICON_PATTERN.source, format: 'builder-icon', description: expect.stringContaining('i-lucide-<name>') })
  })

  it('is listed by the block that has it, wherever it is', () => {
    const { icons } = defineBlock({
      type: 'icon_places', purpose: 'A block for a test.', version: 1, kinds: ['block'],
      schema: z.object({ icon: builderField.icon().optional(), avatar: z.strictObject({ icon: builderField.icon().optional() }), rows: z.array(z.strictObject({ mark: builderField.icon() })), label: builderField.text(10) }),
    })

    expect(icons).toEqual(['/icon', '/avatar/icon', '/rows/*/mark'])
  })
})

describe('builderIconBundleName', () => {
  // The bundle splits at the colon: a set with a hyphen in its name must keep it.
  it.each([
    ['i-lucide-shield-check', 'i-lucide:shield-check'],
    ['i-heroicons-chat-bubble-left-right', 'i-heroicons:chat-bubble-left-right'],
    ['i-fa6-solid-network-wired', 'i-fa6-solid:network-wired'],
  ] as const)('names %s as %s', (icon, bundled) => {
    expect(builderIconBundleName(icon)).toBe(bundled)
  })
})

describe('builderIconOf', () => {
  it.each([
    ['i-lucide-shield', 'i-lucide-shield'],
    ['i-lucide:shield', 'i-lucide-shield'],
    ['i-heroicons:chat-bubble-left-right', 'i-heroicons-chat-bubble-left-right'],
    ['i-fa6-solid:shield', 'i-fa6-solid-shield'],
    ['i-lucide-star', undefined],
  ])('reads %s as %s', (name, entry) => {
    expect(builderIconOf(name)).toBe(entry)
  })
})
