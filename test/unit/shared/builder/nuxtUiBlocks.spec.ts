import { describe, expect, it } from 'vitest'
import type { ZodType } from 'zod'
import { builderNodeTitle } from '~/utils/builderOutline'
import { builderSettingsFields } from '~/utils/builderSettingsFields'
import { OFFERED } from '~~/scripts/builder/nuxt-ui/offered'
import { readNuxtUi } from '~~/scripts/builder/nuxt-ui/read'
import { classify } from '~~/scripts/builder/nuxt-ui/table'
import { ELEMENT_SLOT, ELEMENT_TYPES, FIELD_TYPES, nuxtUiBlocks } from '~~/shared/builder/nuxt-ui/blocks'
import { parseDocument } from '~~/shared/builder/document'
import { sectionProps } from '~~/shared/builder/props'
import { BUILDER_FIELD_PATTERNS } from '~~/shared/builder/fields'
import { blockSettingsJsonSchema } from '~~/shared/builder/jsonSchema'
import { BUILDER_MAX_NODE_DEPTH } from '~~/shared/constants/builder'
import upgrades from '~~/shared/builder/nuxt-ui/upgrades.json'
import { BUILDER_WINDOW_TYPES } from '~~/shared/constants/builderWindows'
import type { BuilderNodeSkip } from '~~/shared/types/builder'
import { realBlocks } from '~~/test/helpers/realBlocks'

/** The blocks made of Nuxt UI's components: what the table decides of each is what a merchant sets. */
const byType = new Map(realBlocks.map(block => [block.type, block]))
const table = new Map(classify(readNuxtUi(process.cwd())).filter(({ facts }) => !facts.folder.startsWith('prose')).map(component => [component.facts.name, component]))
const typeOf = (name: string) => name.replaceAll(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()
const unwrapped = (schema: ZodType): ZodType => schema.def.type === 'optional' ? (schema.def as unknown as { innerType: ZodType }).innerType : schema

/** The settings that are no property of the component, by the element that has them. */
const OWN: Record<string, readonly string[]> = {
  // What it does instead of following a link (`builderField.action`).
  Button: ['action'],
  // Its words, which Nuxt UI takes as what is inside it.
  Link: ['label'],
  PageColumns: ['columns'],
  // How many slides are in sight, and names Nuxt UI asks of the page.
  Carousel: ['columns', 'label'],
  Progress: ['label'],
  Tree: ['label'],
  PageGrid: ['columns'],
  // Which side of its button it opens on, which Nuxt UI takes in a program's object.
  Popover: ['side', 'align'],
  DropdownMenu: ['side', 'align'],
}

describe.each(Object.entries(OFFERED))('the element of %s', (name, offered) => {
  const definition = byType.get(typeOf(name))!
  const { props } = table.get(name)!
  const set = new Map(props.filter(prop => !prop.item).map(prop => [prop.name, prop]))
  const settings = Object.keys(definition.schema.shape).filter(setting => setting !== 'style')
  // The words of a field are not its component's: `UFormField` draws them.
  const own = [...OWN[name] ?? [], ...FIELD_TYPES.includes(typeOf(name)) ? Object.keys(offered.own ?? {}) : []]

  it('has every setting the table gives its component, and its own', () => {
    const given = [...set.values()].filter(({ decision }) => !['out', 'look', 'slot', 'items', 'action'].includes(decision.as)).map(prop => prop.name)
    expect(settings.toSorted()).toEqual([...given, ...own].toSorted())
  })

  it.each(settings.filter(setting => !own.includes(setting)))('takes %s as the table says', (setting) => {
    const { decision, values: all, facts } = set.get(setting)!
    // Left out, it draws its default, which the form offers as "Default": as a value too it would be the same look twice.
    const values = offered.offersDefaults ? all : all?.filter(value => value !== facts.default)
    const schema = unwrapped(definition.schema.shape[setting] as ZodType)
    const options = schema.def.type === 'enum' ? (schema as unknown as { options: string[] }).options : undefined
    const { pattern } = (blockSettingsJsonSchema(definition.schema).properties as Record<string, { pattern?: string }>)[setting]!
    const found = {
      choice: options !== undefined && options.toSorted().join() === values?.toSorted().join(),
      text: definition.translatable.includes(`/${setting}`),
      link: definition.linkRefs.includes(`/${setting}`),
      media: definition.data[`/${setting}`]?.field === 'ref',
      icon: definition.icons.includes(`/${setting}`),
      yesOrNo: schema.def.type === 'boolean',
      date: pattern === BUILDER_FIELD_PATTERNS.date.source,
      time: pattern === BUILDER_FIELD_PATTERNS.time.source,
      // A picture is stored as the number of its record.
      number: schema.def.type === 'number' && !definition.data[`/${setting}`],
      group: schema.def.type === 'object',
    }
    const kind = ['boolean', 'newTab', 'paidLink'].includes(decision.as) ? 'yesOrNo' : decision.as
    expect(Object.entries(found).filter(([, is]) => is).map(([is]) => is)).toEqual([kind])
  })

  it('needs settings and slots it has to draw something, and holds elements there are', () => {
    const needs = offered.needs === 'always' ? [] : offered.needs ?? []
    const taken = [...settings, ...Object.values(definition.childList)]
    expect(needs.filter(need => !taken.includes(need))).toEqual([])
    expect((offered.only ?? []).filter(type => !ELEMENT_TYPES.includes(type))).toEqual([])
    expect((offered.arrivesWith ?? []).filter(type => !definition.children.allowed.includes(type))).toEqual([])
  })
})

/** Each item of a list, with the component it belongs to and what is said of it. */
const ITEMS = Object.entries(OFFERED).flatMap(([name, { items = {} }]) => Object.entries(items).map(([type, offered]) => [type, name, offered] as const))

describe.each(ITEMS)('the item %s of %s', (type, name, offered) => {
  const definition = byType.get(type)!
  const set = table.get(name)!.props.filter(({ item }) => item && typeOf(item) === type)

  // The platform's own (a logo) has no properties of the package to be held to.
  it.runIf(set.length > 0)('has every setting the table gives it', () => {
    expect(Object.keys(definition.schema.shape).toSorted()).toEqual([...set.filter(({ decision }) => !['out', 'look', 'items', 'action'].includes(decision.as)).map(prop => prop.name), ...Object.keys(offered.own ?? {})].toSorted())
  })

  it('needs settings it has, and holds any element where the component has a place for them', () => {
    const settings = Object.keys(definition.schema.shape)
    expect([...offered.needs === 'always' ? [] : offered.needs ?? [], ...offered.requires ?? []].filter(need => !settings.includes(need))).toEqual([])
    // A name of a tree holds names.
    expect(definition.children.allowed).toEqual(offered.main ? offered.only ?? ELEMENT_TYPES : type === 'tree_item' ? ['tree_item'] : [])
    expect(offered.main === undefined || table.get(name)!.slots.some(slot => slot.name === offered.main && slot.decision.as === 'items')).toBe(true)
  })

  it('stands in its own element alone', () => {
    expect([...byType.values()].filter(({ children }) => children.allowed.includes(type)).map(block => block.type).filter(owner => owner !== type)).toEqual([typeOf(name)])
  })
})

describe('the blocks of the elements', () => {
  it('are blocks inside a section, at version 1 until an update gives them steps, each type once', () => {
    const stepped = upgrades as Readonly<Record<string, unknown>>
    expect(nuxtUiBlocks.filter(({ type, kinds, version }) => kinds.join() !== 'block' || (!Object.hasOwn(stepped, type) && version !== 1))).toEqual([])
    expect(new Set(nuxtUiBlocks.map(({ type }) => type)).size).toBe(nuxtUiBlocks.length)
  })

  // A stored one holds no part: Django refuses a node without a part its block has.
  it.each(['alert', 'avatar', 'badge', 'button', 'separator'])('give %s, which stores have saved, no fixed part and no required setting', (type) => {
    const definition = byType.get(type)!
    expect(definition.static).toEqual({})
    expect(definition.schema.safeParse({}).success).toBe(true)
  })

  it('take a style by part and step, and nothing else', () => {
    const { schema } = byType.get('card')!
    expect(schema.safeParse({ style: { root: { padding: 'lg' }, title: { textSize: 'xl' } } }).success).toBe(true)
    for (const style of [{ nowhere: { padding: 'lg' } }, { root: { padding: 'p-6' } }, { root: { position: 'fixed' } }, 'p-6']) expect(schema.safeParse({ style }).success, JSON.stringify(style)).toBe(false)
  })

  it('nest to the eighth level and no deeper', () => {
    const nested = (depth: number): Record<string, unknown> => ({ type: 'container@1', settings: {}, ...(depth > 1 && { blocks: { [`c${depth}`]: nested(depth - 1) }, blockOrder: [`c${depth}`] }) })
    const skipped: BuilderNodeSkip[] = []
    parseDocument({ sections: { s: { type: 'free_section@1', settings: {}, blocks: { c: nested(BUILDER_MAX_NODE_DEPTH) }, blockOrder: ['c'] } }, order: ['s'] }, 'page', byType, { featureOn: () => true, onSkip: skip => skipped.push(skip) })
    expect(skipped.map(({ path, reason }) => [path.split('/').length, reason])).toEqual([[BUILDER_MAX_NODE_DEPTH + 1, 'not_allowed']])
  })

  it.each([['table', 'table_row', 8], ['chart', 'chart_point', 6]])('a %s holds fifty of its rows (%s) beside its columns', (type, _, columns) => {
    expect(byType.get(type)!.limits.maxBlocks).toBe(50 + columns)
  })

  // A plan is a service's: an earlier price of it that nobody can prove is a misleading price claim (Directive 2005/29/EC).
  it('a price plan holds one price, and no earlier one', () => {
    expect(Object.keys(byType.get('pricing_plan')!.schema.shape).toSorted()).toEqual(['badge', 'billingCycle', 'billingPeriod', 'description', 'features', 'highlight', 'price', 'tagline', 'terms', 'title', 'variant'])
  })

  it('a row of a table is called by its first text', () => {
    const row = { type: 'table_row@1', settings: { cells: { c1: 'Μέγεθος S', c2: '88 cm' } } }
    expect(builderNodeTitle(row, byType)).toBe('Μέγεθος S')
    expect(builderNodeTitle({ ...row, settings: { cells: { c2: '88 cm' } } }, byType)).toBeUndefined()
  })

  // A row's second text is the second column's, whether or not the first is hidden.
  it.each([['table', 'table_column', 'columns', 'table_row', 'data'], ['chart', 'chart_series', 'categories', 'chart_point', 'data']])('give each item of a %s its place among its kind, a hidden one counted', (type, column, columns, row, rows) => {
    const item = (of: string, disabled = false) => ({ type: `${of}@1`, settings: {}, ...(disabled && { disabled }) })
    const node = { type: `${type}@1`, settings: {}, blocks: { r1: item(row), a: item(column, true), b: item(column), r2: item(row), c: item(column) }, blockOrder: ['r1', 'a', 'b', 'r2', 'c'] }
    expect(sectionProps(node, 'e', byType)).toEqual({ [columns]: [{ nodeId: 'b', place: 1 }, { nodeId: 'c', place: 2 }], [rows]: [{ nodeId: 'r1', place: 0 }, { nodeId: 'r2', place: 1 }] })
  })

  it('put a field of a form in a form alone, and no form in a form', () => {
    expect(FIELD_TYPES).toEqual(['input', 'textarea', 'radio_group', 'select', 'checkbox_group', 'checkbox', 'input_number', 'input_date', 'input_time', 'input_rating'])
    for (const field of FIELD_TYPES) expect([...byType.values()].filter(({ children }) => children.allowed.includes(field)).map(({ type }) => type), field).toEqual(['form'])
    expect(byType.get('form')!.children.allowed).toEqual([...FIELD_TYPES, 'alert', 'separator', 'text'])
    expect(ELEMENT_TYPES).toContain('form')
  })

  // Its section would go with the feature, and Django would go on taking its answers.
  it('put a form in no block that needs a feature of the store, at any depth', () => {
    const holds = (type: string, seen = new Set<string>()): boolean => {
      if (type === 'form') return true
      if (seen.has(type)) return false
      seen.add(type)
      const { children, static: parts } = byType.get(type)!
      return [...children.allowed, ...Object.values(parts)].some(child => holds(child, seen))
    }
    expect(holds('free_section')).toBe(true)
    expect([...byType.values()].filter(({ type, feature }) => feature && holds(type)).map(({ type }) => type)).toEqual([])
  })

  it('that open at a press have a button of their own, whose link and action the form leaves out', () => {
    const opening = Object.entries(OFFERED).flatMap(([name, { opens }]) => opens ? [[typeOf(name), opens]] : [])
    expect(opening).toEqual([['modal', 'window'], ['slideover', 'window'], ['popover', 'place'], ['dropdown_menu', 'place'], ['collapsible', 'place']])
    for (const [type] of opening) {
      const definition = byType.get(type!)!
      expect(definition.static.trigger).toBe('button')
      const offered = builderSettingsFields(byType.get('button')!, null, { parent: definition, slot: 'trigger' }).map(({ path }) => path)
      expect(offered).toEqual(expect.arrayContaining(['label', 'icon', 'color', 'variant', 'size', 'style']))
      expect(offered.filter(path => ['to', 'action', 'target', 'rel', 'disabled'].includes(path))).toEqual([])
    }
    expect(opening.flatMap(([type, how]) => how === 'window' ? [type] : [])).toEqual([...BUILDER_WINDOW_TYPES])
  })

  it('go in every place that takes elements', () => {
    for (const type of ['free_section', ELEMENT_SLOT, 'card', 'container', 'page_grid']) expect(byType.get(type)!.children.allowed).toEqual(ELEMENT_TYPES)
  })
})
