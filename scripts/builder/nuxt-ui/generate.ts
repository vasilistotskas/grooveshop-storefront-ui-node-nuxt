/**
 * Writes what the builder knows of Nuxt UI, from the installed package
 * (`read.ts`), the decisions (`classify.ts`) and what is offered today
 * (`offered.ts`):
 *
 *   node scripts/builder/nuxt-ui/generate.ts
 *
 * - `table.txt` beside this file: every component and property (`table.ts`);
 * - `shared/builder/nuxt-ui/elements.json`: the elements offered, with their
 *   settings and slots, which `shared/builder/nuxt-ui/blocks.ts` makes blocks of,
 *   and what each setting is drawn with when it is left out, for the next run;
 * - `app/utils/uiComponents.ts`: how the page loads and fills each;
 * - `shared/builder/nuxt-ui/upgrades.json`: the steps that bring what stores
 *   have saved on, where this run takes something from an element (`upgrades.ts`).
 *
 * Run it after a Nuxt UI upgrade, a theme change or a change of a decision, and
 * review the diff. `test/unit/app/builder/nuxt-ui-table.spec.ts` fails until
 * the four are what it writes.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import type { UiDrawnValue, UiElementData, UiItemData, UiSettingData } from '../../../shared/builder/nuxt-ui/data.ts'
import { CHOICES, OWN_ITEMS } from './classify.ts'
import type { PropDecision } from './classify.ts'
import { GROUPS, OFFERED, VALUE_ORDER } from './offered.ts'
import type { OfferedComponent } from './offered.ts'
import { readNuxtUi } from './read.ts'
import type { NuxtUiComponentFacts } from './read.ts'
import { classify, tableOf } from './table.ts'
import type { ClassifiedComponent, ClassifiedProp } from './table.ts'
import { upgradesOf } from './upgrades.ts'
import type { NuxtUiElements, NuxtUiUpgrades } from './upgrades.ts'

const snake = (name: string) => name.replaceAll(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()
const camel = (name: string) => name.replaceAll(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

const place = (value: string) => {
  const at = (VALUE_ORDER as readonly string[]).indexOf(value)
  return at < 0 ? VALUE_ORDER.length : at
}
const inOrder = (values: readonly string[]) => values.toSorted((a, b) => place(a) - place(b) || (a < b ? -1 : 1))

/** A decision as a setting of a block, or nothing for one that is a slot, a list of items or out. */
function settingOf(where: string, decision: PropDecision, values: readonly string[] | undefined): UiSettingData | undefined {
  switch (decision.as) {
    case 'text': return ['text', decision.max]
    case 'number': return [decision.decimal ? 'decimal' : 'number', decision.min, decision.max]
    case 'group':
      if (!GROUPS[decision.of]) throw new Error(`${where} is a group of settings nobody wrote: ${decision.of}`)
      return ['group', decision.of]
    case 'choice':
      if (!values?.length) throw new Error(`${where} is a choice of nothing`)
      return ['choice', ...inOrder(values)]
    case 'icon': case 'boolean': case 'link': case 'media': case 'newTab': case 'paidLink': case 'date': case 'time': return [decision.as]
    // A kind no element offered has yet: the stage that brings one brings its field.
    case 'texts': throw new Error(`${where} is a ${decision.as}, which no block takes yet`)
    default: return undefined
  }
}

/** By name: the compiler lists the properties of a type in an order that a release of any package can move. The form has an order of its own (`shared/builder/nuxt-ui/blocks.ts`). */
const settingsOf = (entries: readonly (readonly [name: string, setting: UiSettingData | undefined])[]) =>
  Object.fromEntries(entries.filter((entry): entry is readonly [string, UiSettingData] => entry[1] !== undefined)
    .toSorted(([a], [b]) => a < b ? -1 : 1))

/** A default as the package writes it, in the setting's own type, or nothing where the package writes no value of that kind (`null` for a number). */
function typedDefault(setting: UiSettingData, raw: string): UiDrawnValue | undefined {
  const [kind] = setting
  if (kind === 'boolean' || kind === 'newTab' || kind === 'paidLink') {
    if (raw === 'true') return true
    if (raw === 'false') return false
    return undefined
  }
  if (kind === 'number' || kind === 'decimal') {
    if (raw === 'null' || raw === 'undefined') return undefined
    const value = Number(raw)
    return Number.isFinite(value) ? value : undefined
  }
  return raw
}

/** What each of `settings` is drawn with when it is left out, for those the component says it of, in the setting's own type. */
const drawnOf = (props: readonly ClassifiedProp[], settings: Readonly<Record<string, UiSettingData>>): Record<string, UiDrawnValue> =>
  Object.fromEntries(props.flatMap(({ name, facts }) => {
    if (!Object.hasOwn(settings, name) || facts.default === undefined) return []
    const value = typedDefault(settings[name]!, facts.default)
    return value === undefined ? [] : [[name, value] as const]
  }).toSorted(([a], [b]) => a < b ? -1 : 1))

/** The kinds of setting that give an element something to show. */
const SHOWS = new Set(['text', 'icon', 'media', 'group'])

/** The decision about a property as a setting, a choice without the value it is drawn with when it is left out: the form's own "Default" is that one. */
const settingOfProp = (where: string, { decision, facts, values }: ClassifiedProp, offersDefaults = false) =>
  settingOf(where, decision, offersDefaults ? values : values?.filter(value => value !== facts.default))

/** The items of a component's list by the type of their block: the ones its table names (`TabsItem`), else the platform's own (`OWN_ITEMS`). */
function itemsOf({ facts, props }: ClassifiedComponent, offered: OfferedComponent, byName: ReadonlyMap<string, ClassifiedComponent>): Record<string, UiItemData> {
  const own = (OWN_ITEMS[facts.name] ?? []).map(({ prop, type, component, settings: decisions }) => {
    const source = component ? byName.get(component)?.props.filter(({ item }) => !item) ?? [] : []
    const byProp = new Map(source.map(entry => [entry.name, entry]))
    const settings = settingsOf(Object.entries(decisions)
      .map(([setting, decision]) => {
        const values = CHOICES[`${type}.${setting}`]?.filter(value => value !== byProp.get(setting)?.facts.default)
        return [setting, settingOf(`${type}.${setting}`, decision, values)] as const
      }))
    return { prop, type, settings, drawn: drawnOf(source, settings) }
  })
  const named = props.filter(({ name, item, decision, facts: { of } }) => !item && decision.as === 'items' && of && facts.items[of] && !own.some(({ prop }) => prop === name))
    .map(({ name: prop, facts: { of } }) => {
      const held = props.filter(({ item }) => item === of)
      const settings = settingsOf(held.map(setting => [setting.name, settingOfProp(`${of}.${setting.name}`, setting)] as const))
      return { prop, type: snake(of!), inner: props.find(({ item, decision, facts }) => item === of && decision.as === 'items' && facts.of === of)?.name, settings, drawn: drawnOf(held, settings) }
    })
  const all: (Pick<UiItemData, 'prop' | 'inner' | 'settings' | 'drawn'> & { type: string })[] = [...own, ...named]
  const stray = [...all.filter(({ type }) => !offered.items?.[type]), ...Object.keys(offered.items ?? {}).filter(type => !all.some(item => item.type === type)).map(type => ({ type }))]
  if (stray.length > 0) throw new Error(`${facts.name}: the items it is offered with are not the ones of its table: ${stray.map(({ type }) => type).join(', ')}`)
  return Object.fromEntries(all.map(({ prop, type, inner, settings: given, drawn }): [string, UiItemData] => {
    const { purpose, needs, requires, main, only, max, own = {}, upfront, most } = offered.items![type]!
    const settings = settingsOf([...Object.entries(given), ...Object.entries(own).map(([name, { decision, values }]) => [name, settingOf(`${type}.${name}`, decision, values)] as const)])
    return [type, { prop, purpose, settings, drawn, needs: needsOf(needs, settings), ...(requires && { requires: [...requires] }), ...(main && { main }), ...(only && { only: [...only] }), ...(max && { max }), ...(upfront && { upfront: [...upfront] }), ...(inner && { inner }), ...(most && { most }) }]
  }))
}

/** What draws it: what is said, else every setting it has that gives it something to show. */
const needsOf = (said: OfferedComponent['needs'], settings: Readonly<Record<string, UiSettingData>>): UiElementData['needs'] =>
  said === 'always' ? said : [...said ?? Object.entries(settings).filter(([, [kind]]) => SHOWS.has(kind)).map(([setting]) => setting)]

export function elementsOf(classified: readonly ClassifiedComponent[]): NuxtUiElements {
  const byName = new Map(classified.filter(({ facts }) => !facts.folder.startsWith('prose')).map(component => [component.facts.name, component]))
  const groups = Object.fromEntries(Object.entries(GROUPS).map(([group, settings]) => [group, settingsOf(Object.entries(settings)
    .map(([name, decision]) => [name, settingOf(`${group}.${name}`, decision, undefined)] as const))]))

  const elements = Object.fromEntries(Object.entries(OFFERED).map(([name, offered]): [string, UiElementData] => {
    const component = byName.get(name)
    if (!component || !['element', 'container', 'field'].includes(component.decision.class)) throw new Error(`${name} is offered, but the table has no element, container or field of that name`)
    const field = component.decision.class === 'field'
    const { facts, props, slots } = component
    const settings = settingsOf([
      ...Object.entries(offered.own ?? {}).map(([own, { decision, values }]) => [own, settingOf(`${name}.${own}`, decision, values)] as const),
      ...props.filter(({ item }) => !item).map(prop => [prop.name, settingOfProp(`${name}.${prop.name}`, prop, offered.offersDefaults)] as const),
    ])
    const items = itemsOf(component, offered, byName)
    const taking = slots.filter(({ decision }) => decision.as === 'elements').map(slot => slot.name)
    const main = offered.main ?? (taking.includes('default') ? 'default' : undefined)
    if (offered.main && !taking.includes(offered.main)) throw new Error(`${name}: its slot ${offered.main} takes no elements`)
    const others = taking.filter(slot => slot !== main)
    const listed = Object.keys(items).length > 0
    return [snake(name), {
      component: name,
      ...(facts.folder && { folder: facts.folder }),
      purpose: offered.purpose,
      settings,
      drawn: drawnOf(props.filter(({ item }) => !item), settings),
      // A slot of the theme that holds a size (`leadingAvatarSize`) is no place a class could go.
      // Every field of a form has the look of the design, so a form reads as one.
      parts: field ? [] : facts.themeSlots.filter(part => !part.endsWith('Size') && !offered.undrawn?.includes(part)),
      // One that is a list is drawn by its items.
      needs: listed ? needsOf(offered.needs ?? [], settings) : needsOf(offered.needs, settings),
      ...(offered.requires && { requires: [...offered.requires] }),
      ...(main && { main }),
      ...(others.length > 0 && { slots: Object.fromEntries(others.map(slot => [camel(slot), slot])) }),
      ...(offered.only && { only: [...offered.only] }),
      ...(offered.max && { max: offered.max }),
      ...(offered.holds && { holds: offered.holds }),
      ...(offered.wide && { wide: offered.wide }),
      ...(offered.opens && { opens: offered.opens }),
      ...(offered.heading && { heading: offered.heading }),
      ...(offered.upfront && { upfront: [...offered.upfront] }),
      ...(offered.starts && { starts: offered.starts }),
      ...(offered.arrivesWith && { arrivesWith: [...offered.arrivesWith] }),
      ...(offered.presets && { presets: offered.presets }),
      ...(field && { field }),
      ...(listed && { items }),
    }]
  }))
  const noDefaultKnown = Object.entries(elements).flatMap(([type, element]) => [
    ...Object.entries(element.settings).filter(([name, [kind]]) => kind === 'choice' && element.drawn[name] === undefined).map(([name]) => `${type}/${name}`),
    ...Object.entries(element.items ?? {}).flatMap(([itemType, item]) =>
      Object.entries(item.settings).filter(([name, [kind]]) => kind === 'choice' && item.drawn[name] === undefined).map(([name]) => `${itemType}/${name}`)),
  ]).toSorted()
  return { groups, elements, noDefaultKnown }
}

/** A value as this repository writes one in a file. */
const literal = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(literal).join(', ')}]`
  if (typeof value === 'object' && value !== null) return `{ ${Object.entries(value).map(([key, inner]) => `${key}: ${literal(inner)}`).join(', ')} }`
  return typeof value === 'string' ? `'${value}'` : String(value)
}

export function componentsSource({ elements }: NuxtUiElements): string {
  // A field of a form is drawn by the form's own component, so no page without one names it.
  const entries = Object.entries(elements).filter(([, { field }]) => !field)
  const bindings = entries.map(([type, { needs, requires, main, slots, holds, wide, opens, heading, items }]) => {
    const list = Object.values(items ?? {}).map(({ prop, needs, requires, main, inner }) => ({ prop, needs, ...(requires && { requires }), ...(main && { main }), ...(inner && { inner }) }))
    const binding = { needs, ...(requires && { requires }), ...(list.length > 0 && { lists: list }), ...(main && { main }), ...(slots && { slots }), ...(holds && { holds }), ...(wide && { wide }), ...(opens && { opens }), ...(heading && { heading }) }
    return `  ${type}: ${literal(binding)},`
  })
  return `// Written by \`node scripts/builder/nuxt-ui/generate.ts\`, never by hand.
import type { Component } from 'vue'
import { defineAsyncComponent } from 'vue'

/** One list of a component: the prop that takes it, what an item needs to be drawn, and the slot its own elements go in. */
export interface UiListBinding {
  prop: string
  needs: readonly string[] | 'always'
  requires?: readonly string[]
  main?: string
  /** The prop of an item that takes items of its own kind. */
  inner?: string
}

/** How a page fills a Nuxt UI component: what the block's settings do not say. */
export interface UiBinding {
  /** The settings without which it draws nothing, or \`always\`. */
  needs: readonly string[] | 'always'
  /** The settings it cannot be drawn without, every one of them. */
  requires?: readonly string[]
  /** The lists it is drawn from, each item by the same rule as an element: one that draws in every list. */
  lists?: readonly UiListBinding[]
  /** The slot its own elements go in. */
  main?: string
  /** Its other slots that take elements: the block's part to the component's slot. */
  slots?: Readonly<Record<string, string>>
  /** It places what it holds itself. */
  holds?: 'cells' | 'list' | 'copies' | 'slides'
  /** It takes the whole width of its place. */
  wide?: true
  /** Its button (the part \`trigger\`) opens it: over the page, or where it stands. */
  opens?: 'window' | 'place'
  /** Its title is a heading. */
  heading?: true
}

type Load = () => Promise<{ default: unknown }>

/** Asks for the script of each element's component. */
export const UI_LOADERS: Readonly<Record<string, Load>> = {
${entries.map(([type, { component, folder }]) => `  ${type}: () => import('@nuxt/ui/components/${folder ? `${folder}/` : ''}${component}.vue'),`).join('\n')}
}

/** The component of each element, a script of its own, loaded by the pages that have one. */
export const UI_COMPONENTS: Readonly<Record<string, Component>> = Object.fromEntries(
  Object.entries(UI_LOADERS).map(([type, load]) => [type, defineAsyncComponent(load as () => Promise<{ default: Component }>)]),
)

export const UI_BINDINGS: Readonly<Record<string, UiBinding>> = {
${bindings.join('\n')}
}
`
}

const ELEMENTS_FILE = 'shared/builder/nuxt-ui/elements.json'
const UPGRADES_FILE = 'shared/builder/nuxt-ui/upgrades.json'

/** The elements stores have saved so far and the steps written for them: the two files as they are. */
export interface NuxtUiSaved { elements: NuxtUiElements, upgrades: NuxtUiUpgrades }

export function readSaved(root: string): NuxtUiSaved {
  const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), 'utf8'))
  return { elements: read(ELEMENTS_FILE) as NuxtUiElements, upgrades: read(UPGRADES_FILE) as NuxtUiUpgrades }
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

/** Every file this tool writes, by its path below the repository, with its text. */
export function writtenFiles(components: readonly NuxtUiComponentFacts[], saved: NuxtUiSaved): Record<string, string> {
  const classified = classify(components)
  const elements = elementsOf(classified)
  return {
    'scripts/builder/nuxt-ui/table.txt': tableOf(classified),
    [ELEMENTS_FILE]: json(elements),
    [UPGRADES_FILE]: json(upgradesOf(saved.elements, elements, saved.upgrades)),
    'app/utils/uiComponents.ts': componentsSource(elements),
  }
}

if (import.meta.main) {
  for (const [path, text] of Object.entries(writtenFiles(readNuxtUi(process.cwd()), readSaved(process.cwd())))) writeFileSync(join(process.cwd(), path), text)
}
