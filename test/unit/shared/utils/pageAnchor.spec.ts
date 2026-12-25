import { describe, expect, it } from 'vitest'
import { freeNodeId, withPageAnchor } from '~~/shared/utils/pageAnchor'
import { standardNode } from '~~/shared/utils/standardPage'
import cases from '~~/test/fixtures/builder/template-cases.json'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'

/**
 * `template-cases.json` is shared with Django, which vendors it and runs it
 * over its own copy of the rule (`src/builder/anchors.py`): `drawn` is what the
 * page shows, `stored` what an upgrade of the stored page writes and `refused`
 * why a save says no.
 */
describe('withPageAnchor', () => {
  it.each(cases)('$name', ({ anchor, sections, drawn }) => {
    const published = sections.map(([id, type]) => makeBuilderSection({ id, componentType: type!.split('@')[0] }))

    expect(withPageAnchor(published, anchor).map(({ id }) => id)).toEqual(drawn)
  })

  it('adds the anchor with no settings', () => {
    const text = makeBuilderSection({ id: 'text', componentType: 'rich_text' })

    expect(withPageAnchor([text], 'contact_form')).toEqual([
      text,
      { id: 'contact_form', componentType: 'contact_form', props: {}, embeddedVideos: [] },
    ])
  })
})

describe('standardNode', () => {
  const blocks = new Map([
    ['card', { type: 'card', version: 3, static: { more: 'row' } }],
    ['row', { type: 'row', version: 2 }],
  ])

  it('is a node with no settings, and its parts under the ids its own gives them', () => {
    expect(standardNode('card', 'card_2', blocks)).toEqual({
      type: 'card@3', settings: {}, blocks: { 'card_2-more': { type: 'row@2', settings: {} } }, blockOrder: ['card_2-more'],
    })
  })

  it('refuses a block nobody defined', () => {
    expect(() => standardNode('lost', 'lost', blocks)).toThrow('"lost", which is not a defined block')
  })
})

describe('freeNodeId', () => {
  it('counts on from the ids that are taken, within the length an id may have', () => {
    const longest = 'a'.repeat(64)

    expect(freeNodeId('form', new Set(['text']))).toBe('form')
    expect(freeNodeId('form', new Set(['form', 'form_2']))).toBe('form_3')
    expect(freeNodeId(longest, new Set([longest]))).toBe(`${'a'.repeat(62)}_2`)
  })
})
