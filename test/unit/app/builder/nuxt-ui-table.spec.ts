import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readNuxtUi, readThemeDefaults } from '~~/scripts/builder/nuxt-ui/read'
import type { NuxtUiComponentFacts, NuxtUiPropFacts } from '~~/scripts/builder/nuxt-ui/read'
import { readSaved, writtenFiles } from '~~/scripts/builder/nuxt-ui/generate'
import { classify, tableOf } from '~~/scripts/builder/nuxt-ui/table'

/**
 * Every component and property of the installed Nuxt UI has a decision
 * (`scripts/builder/nuxt-ui/classify.ts`), and the committed table says what
 * they are: an upgrade or a theme change that brings, changes or takes away
 * one fails here, until the table is written again and its diff reviewed.
 */
const installed = readNuxtUi(process.cwd())
const committed = readFileSync('scripts/builder/nuxt-ui/table.txt', 'utf8')

const fact = (facts: Partial<NuxtUiPropFacts>): NuxtUiPropFacts => ({ shape: 'object', is: 'BrandNew', required: false, source: 'nuxt-ui', type: 'BrandNew', ...facts })
/** The installed Nuxt UI with one component changed, as an upgrade would bring it. */
const upgraded = (name: string, change: (component: NuxtUiComponentFacts) => Partial<NuxtUiComponentFacts>) =>
  installed.map(component => component.name === name && !component.folder ? { ...component, ...change(component) } : component)
const withProp = (component: string, prop: string, facts: Partial<NuxtUiPropFacts>) =>
  upgraded(component, ({ props }) => ({ props: { ...props, [prop]: fact(facts) } }))
const refusal = (components: readonly NuxtUiComponentFacts[]) => {
  try {
    classify(components)
    return []
  }
  catch (error) {
    return (error as Error).message.split('\n').slice(1)
  }
}

/**
 * A table with the rows of each component sorted. The compiler lists the
 * properties of an `Omit` in the order it met their names, so a release of
 * any package with types can move rows with nothing changed in Nuxt UI.
 */
const inFixedOrder = (table: string) => table.split(/\n(?! )/).map((component) => {
  const [head, ...rows] = component.split('\n')
  return [head, ...rows.toSorted()].join('\n')
}).join('\n')

describe('what is read of the package', () => {
  // `ChatMessage` takes them from the types of `ai`, which is not installed: the compiler drops them without a word.
  it('has every property a component declares, whatever its type comes from', () => {
    const { props } = installed.find(({ name }) => name === 'ChatMessage')!
    expect(['id', 'role', 'metadata', 'parts'].map(name => [name, props[name]?.is, props[name]?.required])).toEqual([
      ['id', 'string', true], ['role', 'string', true], ['metadata', 'any', false], ['parts', 'list', true],
    ])
  })

  it('reads a component\'s theme defaultVariants when its props carry no JSDoc default', () => {
    const defaults = readThemeDefaults('.nuxt/ui/input-number.ts')
    expect(Object.fromEntries(defaults)).toEqual({ size: 'md', color: 'primary', variant: 'outline' })
    const { props } = installed.find(({ name }) => name === 'InputNumber')!
    expect(props.variant?.default).toBe('outline')
  })
})

describe('the table of Nuxt UI', () => {
  it.each(Object.entries(writtenFiles(installed, readSaved(process.cwd()))))('and what is made of it are what the installed package and the theme give: %s', (path, text) => {
    const written = readFileSync(path, 'utf8')
    const isTable = path.endsWith('table.txt')
    expect(isTable ? inFixedOrder(text) : text, 'run `node scripts/builder/nuxt-ui/generate.ts` and review the diff').toBe(isTable ? inFixedOrder(written) : written)
  })

  it('is a line for each part, under its component', () => {
    const heads = committed.split('\n').slice(3, -1).filter(line => !line.startsWith('  '))
    expect(heads.map(line => line.split(':')[0])).toEqual(installed.map(({ folder, name }) => folder ? `${folder}/${name}` : name))
  })

  it('stops on a component nobody decided about', () => {
    expect(refusal([...installed, { ...installed[0]!, name: 'BrandNew', props: {} }])).toEqual(['BrandNew: a component without a decision'])
  })

  it.each([
    ['an object', { shape: 'object' }],
    // A text may be a key, an address or a class: nothing in its type says a merchant writes it.
    ['a text', { shape: 'string' }],
  ] as const)('stops on a new property that is %s', (_, facts) => {
    expect(refusal(withProp('Card', 'brandNew', facts))).toEqual(['Card.brandNew: a property without a decision (BrandNew)'])
  })

  it('stops on a choice that lists no texts', () => {
    expect(refusal(withProp('Card', 'brandNew', { shape: 'choice', values: [1, 2] }))).toEqual(['Card.brandNew: a choice whose type lists no texts (BrandNew): name them in CHOICES'])
  })

  it('stops on a decision about a component or a property that is gone', () => {
    expect(refusal(installed.filter(({ name }) => name !== 'Skeleton'))).toEqual(['Skeleton: a decision about something Nuxt UI does not have'])
    expect(refusal(upgraded('Marquee', ({ props: { repeat: _, ...props } }) => ({ props })))).toEqual(['Marquee.repeat: a decision about something Nuxt UI does not have'])
  })

  /** The lines of the table that a changed Nuxt UI adds to the committed one. */
  const added = (components: readonly NuxtUiComponentFacts[]) => {
    const before = new Set(committed.split('\n'))
    return tableOf(classify(components)).split('\n').filter(line => !before.has(line))
  }

  it.each([
    ['a new switch', withProp('Card', 'brandNew', { shape: 'boolean', is: 'boolean' }), ['  brandNew (boolean): boolean']],
    ['a new value of a choice', upgraded('Card', ({ props }) => ({ props: { ...props, variant: { ...props.variant!, values: ['neon'] } } })), ['  variant (choice, default outline): choice of neon']],
    ['a new slot', upgraded('Card', ({ slots }) => ({ slots: [...slots, 'brand-new'] })), ['  #brand-new: out: a working part of the component']],
    ['a new part of its theme', upgraded('Card', ({ themeSlots }) => ({ themeSlots: [...themeSlots, 'brandNew'] })), ['  parts a style can be set on: body, brandNew, description, footer, header, root, title']],
    ['a property that must be given', withProp('Card', 'title', { shape: 'string', is: 'string', required: true }), ['  title (string, required): text, up to 200']],
    ['another default', withProp('Marquee', 'repeat', { shape: 'number', is: 'number', default: '7' }), ['  repeat (number, default 7): number, 2 to 10']],
    ['a property of a component that is not for a page', upgraded('Skeleton', ({ props }) => ({ props: { ...props, brandNew: fact({}) } })), ['  has as, brandNew, class, ui']],
  ])('shows %s as a line of its diff', (_, components, lines) => {
    expect(added(components)).toEqual(lines)
  })

  // Decided by name, whatever their type: the type on the line is what shows the change.
  it.each([
    ['Alert', 'title', 'object', '  title (Changed): text, up to 100'],
    ['Alert', 'close', 'string', '  close (Changed): boolean'],
    ['Button', 'to', 'boolean', '  to (Changed): link'],
    ['Avatar', 'src', 'function', '  src (Changed): media'],
    ['Icon', 'name', 'object', '  name (Changed): icon'],
    ['Modal', 'title', 'object', '  title (Changed): text, up to 200'],
  ] as const)('shows that %s.%s has another type', (component, prop, shape, line) => {
    expect(added(withProp(component, prop, { shape, is: 'Changed' }))).toEqual([line])
  })
})
