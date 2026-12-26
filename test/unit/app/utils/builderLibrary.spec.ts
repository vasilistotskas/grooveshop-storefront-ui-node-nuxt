import { describe, expect, it } from 'vitest'
import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'
import { BUILDER_ELEMENT_GROUPS, builderElementGroup, searchBuilderLibrary } from '~/utils/builderLibrary'
import { BUILDER_SCHEMATICS } from '~/utils/builderSchematics'
import { realBlocks } from '~~/test/helpers/realBlocks'

/** The library's groups of elements, and what its search finds, over every block it offers and their real texts. */
const texts = (type: string) => [el, en].map(({ blocks }) => (blocks as Record<string, { label: string, words?: string, description?: string }>)[type]!)
const entries = Object.keys(BUILDER_SCHEMATICS).map(type => ({
  type,
  texts: { names: texts(type).map(({ label }) => label), words: texts(type).map(({ words }) => words!), descriptions: texts(type).map(({ description }) => description!) },
}))
const found = (query: string) => searchBuilderLibrary(entries, query).map(({ type }) => type)

describe('the groups of elements', () => {
  it('hold every element that stands among others, each once, and no other', () => {
    const amongOthers = realBlocks.filter(block => ['free_section', 'element_group'].includes(block.type)).flatMap(block => block.children.allowed)
    const grouped = Object.values<readonly string[]>(BUILDER_ELEMENT_GROUPS).flat()

    expect(grouped.toSorted()).toEqual([...new Set(amongOthers)].sort())
  })

  it('tell the group of an element, and none for a part of one element or a section', () => {
    expect(['button', 'table', 'table_row', 'faq'].map(builderElementGroup)).toEqual(['actions', 'figures', undefined, undefined])
  })
})

describe('the search of the library', () => {
  it.each([
    // The name, in either language, in capitals, without accents and in another number.
    ['κουμπί', 'button'],
    ['κουμπι', 'button'],
    ['ΚΟΥΜΠΙΑ', 'button'],
    ['button', 'button'],
    ['buttons', 'button'],
    ['ερωτησεις', 'faq'],
    // The words people use for it.
    ['faq', 'faq'],
    ['φωτογραφία', 'image'],
    ['τηλέφωνο', 'contact_panel'],
    ['γνώμες', 'testimonials'],
    ['slider προϊόντα', 'products_slider'],
    ['popular products', 'featured_products'],
    ['ακορντεον', 'accordion'],
    ['ετικέτα', 'badge'],
    ['τιμοκατάλογος', 'pricing_plans'],
    ['graph', 'chart'],
    // The line that says what it is.
    ['πίτα', 'chart'],
    ['courier', 'trust_badges'],
  ])('finds "%s" among the first', (query, type) => {
    expect(found(query).slice(0, 4)).toContain(type)
  })

  it('lists what is found by name before another word for it, and that before a description', () => {
    const entry = (type: string, names: string, words: string, descriptions: string) => ({ type, texts: { names: [names], words: [words], descriptions: [descriptions] } })
    const three = [entry('described', 'Α', 'β', 'Ένα κουμπί.'), entry('word', 'Γ', 'κουμπιά', 'Δ.'), entry('starts', 'Κουμπίτσα', 'ε', 'Ζ.'), entry('named', 'Κουμπί', 'η', 'Θ.')]

    expect(searchBuilderLibrary(three, 'κουμπί').map(({ type }) => type)).toEqual(['named', 'starts', 'word', 'described'])
  })

  it('finds what every word fits, and nothing for a word of nothing', () => {
    expect(found('κάρτα πληρωμής')).toContain('trust_badge')
    expect(found('κάρτα πληρωμής')).not.toContain('card')
    expect(found('ξψω')).toEqual([])
  })

  it('keeps everything in its order for an empty search', () => {
    expect(found(' ')).toEqual(entries.map(({ type }) => type))
  })
})
