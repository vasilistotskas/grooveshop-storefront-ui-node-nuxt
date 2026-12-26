import { describe, expect, it } from 'vitest'
import {
  builderPageSettingFields,
  builderPageSettingValue,
  builderPageSettingsHold,
  builderProblemPageSetting,
  setBuilderPageSetting,
  setBuilderPageTrail,
} from '~/utils/builderPageSettings'
import { BUILDER_DOCUMENT_NODE_ID, BUILDER_PAGE_HEADING_MAX_LENGTH } from '~~/shared/constants/builder'
import type { BuilderWorkingCopy } from '~~/shared/types/builderEditor'

/** A home template with an SEO title in the draft and its English translation. */
const home = (): BuilderWorkingCopy => ({
  draft: { settings: { seoTitle: 'Webside: τεχνολογία' }, sections: {}, order: [] },
  i18n: { en: { [BUILDER_DOCUMENT_NODE_ID]: { '/seoTitle': 'Webside: technology' } } },
})

describe('builderPageSettingFields', () => {
  it('offers the heading where the body draws a fallback h1, with the root schema\'s limits', () => {
    expect(builderPageSettingFields('template:home')).toEqual([
      { key: 'seoTitle', maxLength: 70 },
      { key: 'seoDescription', maxLength: 300 },
      { key: 'seoKeywords', maxLength: 255 },
      { key: 'heading', maxLength: BUILDER_PAGE_HEADING_MAX_LENGTH },
    ])
  })

  it('leaves the heading out of a page whose body draws its own title', () => {
    expect(builderPageSettingFields('template:contact').map(field => field.key)).toEqual(['seoTitle', 'seoDescription', 'seoKeywords'])
    expect(builderPageSettingFields('page:summer-sale').map(field => field.key)).toEqual(['seoTitle', 'seoDescription', 'seoKeywords'])
  })

  it('leaves the search-engine copy to the record on the templates its every page draws', () => {
    expect(builderPageSettingFields('template:product')).toEqual([])
    expect(builderPageSettingFields('template:products-category')).toEqual([])
    expect(builderPageSettingFields('template:blog-post')).toEqual([])
    expect(builderPageSettingFields('template:blog-post-middle')).toEqual([])
    expect(builderPageSettingFields('template:blog').map(field => field.key)).toEqual(['seoTitle', 'seoDescription', 'seoKeywords'])
  })

  it('leaves it out of the search page, which no search engine lists', () => {
    expect(builderPageSettingFields('template:search')).toEqual([])
    expect(builderPageSettingFields('template:products').map(field => field.key)).toEqual(['seoTitle', 'seoDescription', 'seoKeywords'])
  })

  it('has nothing for a document with no page root', () => {
    expect(builderPageSettingFields('group:header')).toEqual([])
    expect(builderPageSettingFields('theme')).toEqual([])
  })
})

describe('builderPageSettingsHold', () => {
  it.each([
    ['template:home', true, false, false, false],
    ['template:contact', true, true, true, false],
    ['template:products', true, true, true, false],
    ['template:product', false, true, true, false],
    ['template:products-category', false, true, true, false],
    ['template:search', false, true, true, false],
    ['template:blog', true, true, true, false],
    ['template:blog-author', false, true, true, false],
    ['template:blog-post', false, true, true, false],
    ['template:blog-post-middle', false, false, false, false],
    ['template:offers', true, true, true, false],
    ['template:gift-cards', true, true, true, false],
    ['template:loyalty-program', true, true, true, false],
    ['template:content-page', false, true, true, false],
    ['template:message', false, false, true, false],
    ['template:not-found', false, false, true, false],
    ['page:summer-sale', true, false, false, true],
    // Drawn at the address of the contact page, with its trail.
    ['page:contact', true, true, true, true],
    ['group:header', false, false, false, false],
  ])('says what %s has: texts %s, a trail %s, a standard page %s, a deletion %s', (key, texts, trail, standard, deletion) => {
    expect(builderPageSettingsHold(key, true, 'default')).toEqual({ texts, trail, standard, deletion })
    // Who may only look can change none of them, and still reads the texts and where the trail stands.
    expect(builderPageSettingsHold(key, false, 'default')).toEqual({ texts, trail, standard: false, deletion: false })
  })

  it('has no trail to leave out where the store\'s design draws none', () => {
    const trailOf = (design: string) => ['offers', 'gift-cards', 'search'].map(page => builderPageSettingsHold(`template:${page}`, true, design).trail)
    expect([trailOf('webside'), trailOf('ekfyseosfyteias')]).toEqual([[false, false, true], [true, true, true]])
  })
})

describe('setBuilderPageTrail', () => {
  it('leaves the trail out of the draft\'s page and takes the choice back whole', () => {
    const hidden = setBuilderPageTrail(home(), true)
    expect(hidden).toEqual({ ...home(), draft: { ...home().draft, settings: { seoTitle: 'Webside: τεχνολογία', hideTrail: true } } })
    expect(setBuilderPageTrail(hidden, false)).toEqual(home())
  })
})

describe('builderPageSettingValue', () => {
  it('reads the draft, or the translation into the language being edited', () => {
    expect(builderPageSettingValue(home(), 'seoTitle')).toBe('Webside: τεχνολογία')
    expect(builderPageSettingValue(home(), 'seoTitle', 'en')).toBe('Webside: technology')
    expect(builderPageSettingValue(home(), 'heading', 'en')).toBe('')
  })
})

describe('setBuilderPageSetting', () => {
  it('writes the draft\'s root settings, keeping the others', () => {
    const next = setBuilderPageSetting(home(), 'heading', 'Τεχνολογία με νόημα')

    expect(next.draft.settings).toEqual({ seoTitle: 'Webside: τεχνολογία', heading: 'Τεχνολογία με νόημα' })
    expect(next.i18n).toEqual(home().i18n)
  })

  it('writes a translation under the document\'s own id, leaving the draft alone', () => {
    const next = setBuilderPageSetting(home(), 'heading', 'Technology that makes sense', 'en')

    expect(next.i18n.en?.[BUILDER_DOCUMENT_NODE_ID]).toEqual({ '/seoTitle': 'Webside: technology', '/heading': 'Technology that makes sense' })
    expect(next.draft).toEqual(home().draft)
  })

  it('takes an emptied setting out, and the draft\'s settings with the last one', () => {
    const next = setBuilderPageSetting(home(), 'seoTitle', '')

    expect(next.draft).toEqual({ sections: {}, order: [] })
  })

  it('takes an emptied translation out, so the page falls back to the draft', () => {
    expect(setBuilderPageSetting(home(), 'seoTitle', '', 'en').i18n).toEqual({})
  })
})

describe('builderProblemPageSetting', () => {
  it('names the root setting of a draft problem', () => {
    expect(builderProblemPageSetting('/settings/seoTitle')).toBe('seoTitle')
  })

  it('names the root setting of a translation problem in the language being edited only', () => {
    expect(builderProblemPageSetting(`/i18n/en/${BUILDER_DOCUMENT_NODE_ID}/~1heading`, 'en')).toBe('heading')
    expect(builderProblemPageSetting(`/i18n/en/${BUILDER_DOCUMENT_NODE_ID}/~1heading`, 'el')).toBeUndefined()
    expect(builderProblemPageSetting('/settings/seoTitle', 'en')).toBeUndefined()
  })

  it('ignores a problem on a section', () => {
    expect(builderProblemPageSetting('/sections/hero/settings/title')).toBeUndefined()
  })
})
