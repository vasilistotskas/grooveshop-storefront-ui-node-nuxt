import { describe, expect, it } from 'vitest'
import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'
import { BUILDER_ELEMENT_GROUPS, builderElementGroup, builderLibraryTerms, searchBuilderLibrary } from '~/utils/builderLibrary'
import { BUILDER_SCHEMATICS } from '~/utils/builderSchematics'
import { foldText } from '~~/shared/utils/foldText'
import { realBlocks } from '~~/test/helpers/realBlocks'

/** The library's groups of elements, and what its search finds, over every block it offers and their real texts. */
const texts = (type: string) => [el, en].map(({ blocks }) => (blocks as Record<string, { label: string, words?: string, description?: string }>)[type]!)
const entries = Object.keys(BUILDER_SCHEMATICS).map((type) => {
  const names = texts(type).map(({ label }) => label)
  return { type, labels: names, ...builderLibraryTerms({ names, words: texts(type).map(({ words }) => words!), descriptions: texts(type).map(({ description }) => description!) }) }
})
const found = (query: string) => searchBuilderLibrary(entries, query).map(({ type }) => type)

describe('the groups of elements', () => {
  it('hold every element that stands among others, each once, and no other', () => {
    const amongOthers = realBlocks.filter(block => ['free_section', 'element_group', 'form'].includes(block.type)).flatMap(block => block.children.allowed)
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

  // The lists as the editor shows them: the sections, and what each block takes, by name in the editor's language.
  const listOf = (types: readonly string[], language: number) => entries.filter(({ type }) => types.includes(type))
    .toSorted((a, b) => a.labels[language]!.localeCompare(b.labels[language]!))
  const lists = [
    ['the sections', realBlocks.filter(({ kinds }) => kinds.includes('section')).map(({ type }) => type)] as const,
    ...realBlocks.filter(({ children }) => children.allowed.length > 0).map(({ type, children }) => [type, children.allowed] as const),
  ]

  it('puts a block first for its own name, in both languages, wherever it is offered', () => {
    const names = lists.flatMap(([list, types]) => [0, 1].flatMap(editor => listOf(types, editor).flatMap(({ type, labels }, _, listed) =>
      labels.flatMap(name => [name, foldText(name)]).map(name => ({ list, name, type, first: searchBuilderLibrary(listed, name)[0]?.type })))))

    expect(new Set(names.map(({ type }) => type)).size).toBeGreaterThan(entries.length - 5)
    expect(names.filter(({ type, first }) => first !== type)).toEqual([])
  })

  it('reads an accent written as a mark of its own, as some keyboards and pasted texts have it', () => {
    for (const query of ['προϊόντα', 'κουμπί', 'φωτογραφία']) {
      expect(query.normalize('NFD')).not.toBe(query)
      expect(found(query).length).toBeGreaterThan(0)
      expect(found(query.normalize('NFD'))).toEqual(found(query))
    }
  })

  it('finds a product by its singular as by its plural, and nothing that only starts the same', () => {
    const elements = listOf(realBlocks.find(({ type }) => type === 'free_section')!.children.allowed, 0)

    expect(found('προϊόν').toSorted()).toEqual(found('προϊόντα').toSorted())
    expect(found('προϊόν')).not.toContain('offers_preview')
    expect(searchBuilderLibrary(elements, 'προϊόν')).toEqual([])
  })

  it.each([
    ['κουμπί για παράθυρο', 'κουμπί παράθυρο', 'modal'],
    ['a button for a window', 'button window', 'modal'],
    ['εικόνα και κείμενο', 'εικόνα κείμενο', 'media_text'],
  ])('reads "%s" as "%s"', (query, telling, type) => {
    expect(found(query)).toEqual(found(telling))
    expect(found(query)).toContain(type)
  })

  it.each([['βίντεο', 'text'], ['video', 'rich_text'], ['σλάιντερ', 'carousel'], ['σλάιντερ', 'hero_carousel'], ['επικεφαλίδα', 'rich_text']])('finds "%s" at %s', (query, type) => {
    expect(found(query)).toContain(type)
  })

  it('lists the closest first: the name, another word for it, the start of a name, the description, the start of any other', () => {
    const entry = (type: string, names: string, words: string, descriptions: string) => ({ type, ...builderLibraryTerms({ names: [names], words: [words], descriptions: [descriptions] }) })
    const five = [entry('start', 'Α', 'κουμπίτσες', 'Β.'), entry('described', 'Γ', 'β', 'Ένα κουμπί.'), entry('named so', 'Κουμπίτσα', 'ε', 'Ζ.'), entry('word', 'Δ', 'κουμπιά', 'Δ.'), entry('named', 'Κουμπί', 'η', 'Θ.')]

    expect(searchBuilderLibrary(five, 'κουμπί').map(({ type }) => type)).toEqual(['named', 'word', 'named so', 'described', 'start'])
  })

  it('finds a whole word before a name that only starts the same once its ending is off', () => {
    expect(found('κενή ενότητα')[0]).toBe('free_section')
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
