import { describe, expect, it } from 'vitest'
import { withoutDisabledActions } from '~~/shared/builder/actions'
import { dataSites } from '~~/shared/builder/data'
import { BUILDER_ACTION_FEATURES } from '~~/shared/constants/builder'
import { nuxtUiBlocks } from '~~/shared/builder/nuxt-ui/blocks'
import type { BuilderDocument } from '~~/shared/types/builder'
import type { StoreFeatureName } from '~~/shared/utils/storeFeature'
import cases from '~~/test/fixtures/builder/action-cases.json'

const button = nuxtUiBlocks.find(({ type }) => type === 'button')!

/** What a button may hold, by the vectors Django holds the same catalogue to (`action-cases.json`, pinned there). */
describe('a button\'s settings', () => {
  it.each(cases)('$name: $valid', ({ settings, valid }) => {
    expect(button.schema.safeParse(settings).success).toBe(valid)
  })

  it('names its action, and the records it acts on as data Django checks', () => {
    expect(button.actions).toEqual(['/action'])
    expect(button.data).toEqual({
      '/avatar/src': { field: 'ref', kind: 'media', onMissing: 'empty' },
      '/action/product': { field: 'ref', kind: 'product', onMissing: 'empty' },
      '/action/promotion': { field: 'ref', kind: 'promotion', onMissing: 'empty' },
    })
  })
})

describe('withoutDisabledActions', () => {
  const registry = new Map([[button.type, button]])
  const documentWith = (action: Record<string, unknown>): BuilderDocument => ({
    sections: { band: { type: 'band@1', settings: {}, blocks: { part: { type: 'button@1', settings: { label: 'Πάρε το', action } } } } },
    order: ['band'],
  })
  const actionIn = (document: BuilderDocument) => document.sections.band!.blocks!.part!.settings

  const ACTIONS = { addToCart: { product: 5 }, addToFavourites: { product: 5 }, copyCode: { promotion: 3 } } as const
  const needs = Object.entries(BUILDER_ACTION_FEATURES).flatMap(([kind, features]) => features.map(feature => [kind as keyof typeof ACTIONS, feature as StoreFeatureName] as const))

  it.each(needs)('leaves %s nothing to act on, and nothing to read, for a store with %s off', (kind, off) => {
    const document = withoutDisabledActions(documentWith({ kind, ...ACTIONS[kind] }), registry, feature => feature !== off)

    expect(actionIn(document)).toEqual({ label: 'Πάρε το', action: { kind } })
    expect(dataSites(document, registry)).toEqual([])
  })

  it.each(Object.entries(ACTIONS))('leaves %s alone for a store that has what it needs', (kind, target) => {
    const document = documentWith({ kind, ...target })
    const needed: readonly StoreFeatureName[] = BUILDER_ACTION_FEATURES[kind as keyof typeof ACTIONS]

    expect(withoutDisabledActions(document, registry, feature => needed.includes(feature))).toEqual(document)
  })
})
