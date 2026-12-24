import { describe, expect, it } from 'vitest'
import { withPageAnchor } from '~~/shared/utils/pageAnchor'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'

const text = makeBuilderSection({ id: 'text', componentType: 'rich_text' })
const form = makeBuilderSection({ id: 'form', componentType: 'contact_form' })
const again = makeBuilderSection({ id: 'again', componentType: 'contact_form' })
const ids = (sections: readonly BuilderSection[]) => withPageAnchor(sections, 'contact_form').map(({ id }) => id)

describe('withPageAnchor', () => {
  it('puts the anchor after the sections of a page that lacks it, drawn with no settings', () => {
    expect(withPageAnchor([text], 'contact_form')).toEqual([
      text,
      { id: 'contact_form', componentType: 'contact_form', props: {}, embeddedVideos: [] },
    ])
  })

  it('makes a page of the anchor alone when there is no section', () => {
    expect(ids([])).toEqual(['contact_form'])
  })

  it('leaves the anchor where the store placed it', () => {
    expect(ids([form, text])).toEqual(['form', 'text'])
    expect(ids([text, form])).toEqual(['text', 'form'])
  })

  it('draws the first of two', () => {
    expect(ids([text, form, text, again])).toEqual(['text', 'form', 'text'])
  })
})
