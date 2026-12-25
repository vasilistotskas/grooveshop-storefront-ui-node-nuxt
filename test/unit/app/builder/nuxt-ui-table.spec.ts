import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { ZodType } from 'zod'
import { readNuxtUi } from '~~/scripts/builder/nuxt-ui/read'
import type { NuxtUiComponentFacts, NuxtUiPropFacts } from '~~/scripts/builder/nuxt-ui/read'
import { classify, tableOf } from '~~/scripts/builder/nuxt-ui/table'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * Every component and property of the installed Nuxt UI has a decision
 * (`scripts/builder/nuxt-ui/classify.ts`), and the committed table says what
 * they are: an upgrade or a theme change that brings, changes or takes away
 * one fails here, until the table is written again and its diff reviewed.
 */
const installed = readNuxtUi(process.cwd())
const classified = classify(installed)
const committed = readFileSync('scripts/builder/nuxt-ui/table.txt', 'utf8')

const fact = (facts: Partial<NuxtUiPropFacts>): NuxtUiPropFacts => ({ shape: 'object', required: false, source: 'nuxt-ui', type: 'BrandNew', ...facts })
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

describe('the table of Nuxt UI', () => {
  it('is what the installed package and the theme give', () => {
    expect(tableOf(classified), 'run `node scripts/builder/nuxt-ui/table.ts` and review the diff of table.txt').toBe(committed)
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

  it.each([
    ['a new switch', withProp('Card', 'brandNew', { shape: 'boolean' }), ['  brandNew: boolean']],
    ['a new value of a choice', upgraded('Card', ({ props }) => ({ props: { ...props, variant: { ...props.variant!, values: ['neon'] } } })), ['  variant: choice of neon']],
    ['a new slot', upgraded('Card', ({ slots }) => ({ slots: [...slots, 'top'] })), ['  #top: elements']],
  ])('shows %s as a line of its diff', (_, components, added) => {
    const card = (table: string) => table.split('\nCard: container\n')[1]!.split(/\n(?=\S)/)[0]!.split('\n')
    const before = new Set(card(committed))
    expect(card(tableOf(classify(components))).filter(line => !before.has(line))).toEqual(added)
  })
})

/** The schema of a setting without its `.optional()`. */
const unwrapped = (schema: ZodType): ZodType => (schema.def.type === 'optional' ? (schema.def as unknown as { innerType: ZodType }).innerType : schema)

describe.each([
  ['alert', 'Alert'],
  ['avatar', 'Avatar'],
  ['badge', 'Badge'],
  // What it does instead of following a link is the platform's own (`builderField.action`).
  ['button', 'Button', ['action']],
  ['separator', 'Separator'],
] as const)('the %s element', (type, component, own: readonly string[] = []) => {
  const definition = realBlocks.find(block => block.type === type)!
  const props = new Map(classified.find(({ facts }) => facts.name === component && !facts.folder)!.props.map(prop => [prop.name, prop]))
  const settings = Object.keys(definition.schema.shape)

  it('has settings of its component, and its own beside them', () => {
    expect(settings.filter(name => !props.has(name))).toEqual(own)
  })

  it.each(settings.filter(name => !own.includes(name)))('keeps %s what the table says it is', (name) => {
    const { decision, values } = props.get(name)!
    const setting = unwrapped(definition.schema.shape[name] as ZodType)
    const options = setting.def.type === 'enum' ? (setting as unknown as { options: string[] }).options : undefined
    const found = {
      // As a set: the block lists the values in the order a merchant reads them.
      choice: options !== undefined && options.toSorted().join() === values?.toSorted().join(),
      text: definition.translatable.includes(`/${name}`),
      link: definition.linkRefs.includes(`/${name}`),
      media: definition.data[`/${name}`]?.field === 'ref',
      icon: options?.every(option => option.startsWith('i-')) ?? false,
      boolean: setting.def.type === 'boolean',
    }
    expect(Object.entries(found).filter(([, is]) => is).map(([kind]) => kind)).toEqual([decision.as])
  })
})
