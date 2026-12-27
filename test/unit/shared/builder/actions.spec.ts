import { describe, expect, it } from 'vitest'
import { actionAvailable, pageTakesAction, withoutRefusedActions } from '~~/shared/builder/actions'
import { dataSites } from '~~/shared/builder/data'
import { BUILDER_ACTION_FEATURES, BUILDER_ACTION_TARGETS } from '~~/shared/constants/builder'
import { nuxtUiBlocks } from '~~/shared/builder/nuxt-ui/blocks'
import type { BuilderActionKind, BuilderDocument } from '~~/shared/types/builder'
import { STATIC_LAYOUT_ROUTES } from '~~/shared/utils/staticLayoutRoutes'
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

describe('withoutRefusedActions', () => {
  const registry = new Map([[button.type, button]])
  const documentWith = (action: Record<string, unknown>): BuilderDocument => ({
    sections: { band: { type: 'band@1', settings: {}, blocks: { part: { type: 'button@1', settings: { label: 'Πάρε το', action } } } } },
    order: ['band'],
  })
  const actionIn = (document: BuilderDocument) => document.sections.band!.blocks!.part!.settings

  const ACTIONS = { addToCart: { product: 5 }, addToFavourites: { product: 5 }, copyCode: { promotion: 3 } } as const
  const needs = Object.entries(BUILDER_ACTION_FEATURES).flatMap(([kind, features]) => features.map(feature => [kind as keyof typeof ACTIONS, feature as StoreFeatureName] as const))

  it.each(needs)('leaves %s nothing to act on, and nothing to read, for a store with %s off', (kind, off) => {
    const document = withoutRefusedActions(documentWith({ kind, ...ACTIONS[kind] }), registry, kind => actionAvailable(kind, feature => feature !== off))

    expect(actionIn(document)).toEqual({ label: 'Πάρε το', action: { kind } })
    expect(dataSites(document, registry)).toEqual([])
  })

  it.each(Object.entries(ACTIONS))('leaves %s alone for a store that has what it needs', (kind, target) => {
    const document = documentWith({ kind, ...target })
    const needed: readonly StoreFeatureName[] = BUILDER_ACTION_FEATURES[kind as keyof typeof ACTIONS]

    expect(withoutRefusedActions(document, registry, kind => actionAvailable(kind, feature => needed.includes(feature)))).toEqual(document)
  })
})

describe('pageTakesAction', () => {
  it('is no for the checkout alone, whose cart stays as it is: for a line added, and for a sign-in that brings the account\'s', () => {
    const kinds = Object.keys(BUILDER_ACTION_TARGETS) as BuilderActionKind[]
    const refused = Object.keys(STATIC_LAYOUT_ROUTES).flatMap(name => kinds.filter(kind => !pageTakesAction(name, kind)).map(kind => [name, kind]))

    expect(refused).toEqual([['checkout', 'addToCart'], ['checkout', 'addToFavourites']])
  })

  it('is yes for a page the store made, a group and a document without a name', () => {
    expect(['summer-sale', 'header', undefined].map(name => pageTakesAction(name, 'addToCart'))).toEqual([true, true, true])
  })
})
