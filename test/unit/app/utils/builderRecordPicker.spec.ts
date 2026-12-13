import { describe, expect, it } from 'vitest'
import { builderRecordGroups, builderRecordKey, builderRecordLabel, builderRecordLabelsQuery, builderRecordRefOf, isBuilderLinkRef } from '~/utils/builderRecordPicker'
import type { LinkSearchResult } from '~~/shared/openapi/types.gen'

const result = (kind: LinkSearchResult['kind'], id: number | string, label: string): LinkSearchResult => ({ kind, id, label, slug: String(id), active: true })

describe('builderRecordRefOf', () => {
  it('takes a numeric id for a record and a key for a page', () => {
    expect(builderRecordRefOf('product', 12)).toEqual({ kind: 'product', id: 12 })
    expect(builderRecordRefOf('page', 'summer-sale')).toEqual({ kind: 'page', id: 'summer-sale' })
    expect(builderRecordRefOf('contentPage', 'returns')).toEqual({ kind: 'contentPage', id: 'returns' })
    expect(builderRecordRefOf('topic', 7)).toEqual({ kind: 'topic', id: 7 })
  })

  it('refuses an id of the wrong type, which no link may hold', () => {
    expect(builderRecordRefOf('product', '12')).toBeUndefined()
    expect(builderRecordRefOf('category', 0)).toBeUndefined()
    expect(builderRecordRefOf('blogPost', 1.5)).toBeUndefined()
    expect(builderRecordRefOf('page', 3)).toBeUndefined()
    expect(builderRecordRefOf('page', '')).toBeUndefined()
    expect(builderRecordRefOf('topic', 'weekly')).toBeUndefined()
    expect(builderRecordRefOf('topic', 0)).toBeUndefined()
  })
})

describe('isBuilderLinkRef', () => {
  it('is true of what a link may point at, and false of a newsletter topic', () => {
    expect(isBuilderLinkRef({ kind: 'product', id: 12 })).toBe(true)
    expect(isBuilderLinkRef({ kind: 'page', id: 'about' })).toBe(true)
    expect(isBuilderLinkRef({ kind: 'topic', id: 7 })).toBe(false)
  })
})

describe('builderRecordGroups', () => {
  it('groups the results by kind, in the order the answer gives them', () => {
    const groups = builderRecordGroups([result('category', 7, 'Καλώδια'), result('product', 12, 'Καλώδιο'), result('category', 8, 'Θήκες')])

    expect(groups.map(({ kind, results }) => [kind, results.map(({ id }) => id)])).toEqual([['category', [7, 8]], ['product', [12]]])
  })
})

describe('a record\'s label', () => {
  it('is asked for by its kind and id, and read back from the answer', () => {
    const ref = { kind: 'product', id: 42 } as const

    expect(builderRecordKey(ref)).toBe('product:42')
    expect(builderRecordLabelsQuery(ref)).toEqual({ product: '42' })
    expect(builderRecordLabel({ product: { 42: { label: 'Φορτιστής', active: false } } }, ref)).toEqual({ label: 'Φορτιστής', active: false })
    expect(builderRecordLabel({ category: { 42: { label: 'Άλλο', active: true } } }, ref)).toBeUndefined()
    expect(builderRecordLabel(undefined, ref)).toBeUndefined()
  })

  it('names a newsletter topic by its own key in the labels answer', () => {
    const ref = { kind: 'topic', id: 7 } as const

    expect(builderRecordLabelsQuery(ref)).toEqual({ topic: '7' })
    expect(builderRecordLabel({ topic: { 7: { label: 'Εβδομαδιαίο', active: true } } }, ref)).toEqual({ label: 'Εβδομαδιαίο', active: true })
  })
})
