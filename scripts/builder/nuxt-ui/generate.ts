/**
 * Writes what the page builder knows of Nuxt UI, from the installed package:
 *
 *   node scripts/builder/nuxt-ui/generate.ts [--table <file.md>]
 *
 * - `shared/builder/nuxt-ui/elements.json`: each element, container and field
 *   with its settings, slots and items (`shared/builder/nuxt-ui/blocks.ts`
 *   makes the blocks of it);
 * - `app/utils/uiComponents.ts`: how each is loaded, one chunk each;
 * - with `--table`, every component and prop with its decision, to read.
 *
 * It stops on anything `classify.ts` does not decide.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { CHOICES, CHROME, decideComponent, decideEvent, decideProp, decideSlot, EXISTING, GROUPS, ONLY, OWN_ITEMS, PLATFORM } from './classify.ts'
import type { ComponentDecision, EventDecision, PropDecision, SlotDecision } from './classify.ts'
import { readNuxtUi } from './read.ts'
import type { NuxtUiComponentFacts, NuxtUiFacts, NuxtUiPropFacts } from './read.ts'
import type { UiElementData, UiItemData, UiSettingData } from '../../../shared/builder/nuxt-ui/data.ts'
import { DESCRIPTIONS } from './descriptions.ts'

export interface ClassifiedComponent {
  facts: NuxtUiComponentFacts
  decision: ComponentDecision
  props: { name: string, item?: string, facts: NuxtUiPropFacts, decision: PropDecision }[]
  slots: { name: string, decision: SlotDecision }[]
  events: { name: string, decision: EventDecision }[]
}

export const snake = (name: string) => name.replaceAll(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()
const camel = (name: string) => name.replaceAll(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

/** The item type of a component's list prop, when the package names its props (`TabsItem`). */
function itemTypeOf(component: NuxtUiComponentFacts, prop: NuxtUiPropFacts): string | undefined {
  return prop.of && component.items[prop.of] ? prop.of : undefined
}

/** Every component with a decision for each prop, slot and event. Throws with all that lack one. */
export function classify(facts: NuxtUiFacts): ClassifiedComponent[] {
  const undecided: string[] = []
  const classified = facts.components.flatMap((component): ClassifiedComponent[] => {
    const decision = decideComponent(component)
    if (!decision) {
      undecided.push(`component ${component.folder ? `${component.folder}/` : ''}${component.name}`)
      return []
    }
    const props: ClassifiedComponent['props'] = []
    const decide = (name: string, prop: NuxtUiPropFacts, item?: string) => {
      const made = decision.class === 'out' ? { as: 'out' as const, why: 'its component is not for a page' } : decideProp(component.name, name, prop, item)
      if (made) props.push({ name, ...(item && { item }), facts: prop, decision: made })
      else undecided.push(`${component.name}.${item ? `${item}.` : ''}${name}: ${prop.type}`)
    }
    for (const [name, prop] of Object.entries(component.props)) decide(name, prop)
    const own = new Set((OWN_ITEMS[component.name] ?? []).map(({ prop }) => prop))
    const items = new Set(props.filter(prop => prop.decision.as === 'items' && !own.has(prop.name)).map(prop => itemTypeOf(component, prop.facts)).filter(item => item !== undefined))
    // An item may hold items of another type (a section's features).
    for (const item of items) {
      for (const [name, prop] of Object.entries(component.items[item]!)) {
        decide(name, prop, item)
        const inner = itemTypeOf(component, prop)
        if (inner && props.at(-1)?.decision.as === 'items') items.add(inner)
      }
    }
    return [{
      facts: component,
      decision,
      props,
      slots: component.slots.map(name => ({ name, decision: decision.class === 'out' ? { as: 'out', why: 'its component is not for a page' } : decideSlot(component, decision, name) })),
      events: component.emits.map(name => ({ name, decision: decision.class === 'out' ? { as: 'out', why: 'its component is not for a page' } : decideEvent(component.name, name) })),
    }]
  })
  if (undecided.length > 0) throw new Error(`Nuxt UI ${facts.version} has ${undecided.length} parts classify.ts does not decide:\n${undecided.join('\n')}`)
  return classified
}

/** A decision as a setting of the block, or nothing when it is a slot, a list of items, or left out. */
function settingOf(owner: string, name: string, decision: PropDecision, values: readonly (string | number)[] | undefined): UiSettingData | undefined {
  switch (decision.as) {
    case 'text': return ['text', decision.max]
    case 'texts': return ['texts', decision.max]
    case 'number': return ['number', decision.min, decision.max]
    case 'icon': case 'boolean': case 'link': case 'media': case 'date': case 'newTab': return [decision.as]
    case 'choice': {
      const listed = CHOICES[`${owner}.${name}`] ?? values ?? CHOICES[`*.${name}`]
      if (!listed || listed.some(value => typeof value !== 'string')) throw new Error(`${owner}.${name} is a choice, but its type lists no texts: name them in CHOICES`)
      return ['choice', ...(listed as string[])]
    }
    case 'group': return ['group', decision.of]
    default: return undefined
  }
}

const settingsOf = (entries: readonly (readonly [string, UiSettingData | undefined])[]) =>
  Object.fromEntries(entries.filter((entry): entry is readonly [string, UiSettingData] => entry[1] !== undefined))

/** The blocks' data of every element, container and field. */
export function elementsOf(classified: readonly ClassifiedComponent[]): Record<string, UiElementData> {
  const blocks = classified.filter(({ decision }) => ['element', 'container', 'field'].includes(decision.class))
  return Object.fromEntries(blocks.map(({ facts, decision, props, slots }) => {
    const own = OWN_ITEMS[facts.name] ?? []
    const settingsIn = (item?: string) => settingsOf(props.filter(prop => prop.item === item)
      .map(prop => [prop.name, settingOf(item ?? facts.name, prop.name, prop.decision, prop.facts.values)] as const))
    const itemData = (item: string): UiItemData => {
      const inner = props.filter(prop => prop.item === item && prop.decision.as === 'items').map(prop => ({ prop: prop.name, type: snake(prop.facts.of!) }))
      const drawsContent = slots.some(slot => (slot.name === 'content' || slot.name === 'body') && slot.decision.as === 'items') || facts.name === 'Splitter' || facts.name === 'Timeline'
      return { settings: settingsIn(item), ...(inner.length > 0 && { items: inner }), ...(drawsContent && { elements: true as const }) }
    }
    const items = props.filter(prop => !prop.item && prop.decision.as === 'items' && !own.some(({ prop: name }) => name === prop.name) && itemTypeOf(facts, prop.facts))
      .map(prop => ({ prop: prop.name, type: snake(prop.facts.of!) }))
    const itemTypes = Object.fromEntries([...new Set(props.filter(prop => prop.item).map(prop => prop.item!))].map(item => [snake(item), itemData(item)]))
    for (const item of own) itemTypes[item.type] = { settings: settingsOf(Object.entries(item.settings).map(([name, made]) => [name, settingOf(facts.name, name, made, facts.props.color?.values ?? classified.find(({ facts: { name: other } }) => other === 'Badge')!.facts.props.color!.values)])) }
    const elements = slots.filter(slot => slot.decision.as === 'elements').map(slot => slot.name)
    const trigger = slots.some(slot => slot.decision.as === 'trigger')
    const main = ['default', 'body', 'content'].find(name => elements.includes(name))
      ?? (facts.name === 'Carousel' ? 'default' : undefined)
    const type = snake(facts.name)
    const allItems = [...own.map(({ prop, type: name }) => ({ prop, type: name })), ...items]
    const itemSlot = ['body', 'content'].find(name => slots.some(slot => slot.name === name && slot.decision.as === 'items'))
    const data: UiElementData = {
      component: facts.name,
      ...(facts.folder && { folder: facts.folder }),
      class: decision.class as UiElementData['class'],
      purpose: DESCRIPTIONS[facts.name] ?? (() => { throw new Error(`${facts.name} has no description`) })(),
      settings: { ...settingsIn(), ...settingsOf(Object.entries(PLATFORM[facts.name] ?? {}).map(([name, values]) => [name, ['choice', ...values]] as const)) },
      look: facts.themeSlots,
      ...(main && { main }),
      ...(facts.name === 'Carousel' && { repeat: true as const }),
      ...(itemSlot && { itemSlot }),
      ...(ONLY[facts.name] && { only: [...ONLY[facts.name]!] }),
      ...(trigger && { trigger: true as const }),
      ...(elements.some(name => name !== main) && { slots: Object.fromEntries(elements.filter(name => name !== main).map(name => [camel(name), name])) }),
      ...(allItems.length > 0 && facts.name !== 'Carousel' && { items: allItems, itemTypes }),
      ...(decision.note === CHROME && { chrome: true as const }),
      ...((EXISTING as readonly string[]).includes(type) && { existing: true as const }),
    }
    return [type, data]
  }))
}

const count = <T>(list: readonly T[], key: (item: T) => string) => {
  const counts: Record<string, number> = {}
  for (const item of list) counts[key(item)] = (counts[key(item)] ?? 0) + 1
  return counts
}

export function countsOf(classified: readonly ClassifiedComponent[]) {
  const placed = classified.filter(({ decision }) => decision.class !== 'out')
  const attribute = (prop: ClassifiedComponent['props'][number]) => prop.facts.source === 'html'
  const props = placed.flatMap(({ props }) => props)
  return {
    components: classified.length,
    classes: count(classified, ({ decision }) => decision.class),
    outsideProse: count(classified.filter(({ facts }) => !facts.folder.startsWith('prose')), ({ decision }) => decision.class),
    allProps: classified.flatMap(({ props }) => props).length,
    propsOfPlaced: props.filter(prop => !prop.item).length,
    propsOfItems: props.filter(prop => prop.item).length,
    decisions: count(props, prop => prop.decision.as),
    componentPropsIn: props.filter(prop => !prop.item && !attribute(prop) && prop.decision.as !== 'out').length,
    componentPropsOut: props.filter(prop => !prop.item && !attribute(prop) && prop.decision.as === 'out').length,
    htmlAttributes: props.filter(prop => !prop.item && attribute(prop)).length,
    outReasons: count(props.filter(prop => prop.decision.as === 'out'), prop => (prop.decision as { why: string }).why),
    slots: count(placed.flatMap(({ slots }) => slots), slot => slot.decision.as),
    events: count(placed.flatMap(({ events }) => events), event => event.decision.as),
  }
}

const describe = (decision: PropDecision, facts: NuxtUiPropFacts): string => {
  switch (decision.as) {
    case 'out': return `out: ${decision.why}`
    case 'text': case 'texts': return `${decision.as === 'text' ? 'text' : 'list of texts'} per language, up to ${decision.max}`
    case 'number': return `number, ${decision.min} to ${decision.max}`
    case 'choice': return `choice${facts.values ? `: ${facts.values.join(', ')}` : ''}`
    case 'group': return `group (${decision.of})`
    case 'newTab': return 'switch: open in a new tab'
    case 'slot': return 'elements in its slot'
    case 'items': return 'child blocks, one per item'
    case 'data': return 'the store\'s data'
    case 'look': return 'look tokens per part'
    case 'action': return 'a builder action'
    default: return decision.as
  }
}

function tableOf(version: string, classified: readonly ClassifiedComponent[]): string {
  const cell = (text: string) => text.replaceAll('|', '\\|')
  const lines = [`# Every Nuxt UI component and property (@nuxt/ui ${version})`, '', 'Generated by `scripts/builder/nuxt-ui/generate.ts --table`; the decisions are in `classify.ts`. HTML attributes a component only passes through are counted, not listed.', '', '```json', JSON.stringify(countsOf(classified), null, 2), '```', '', '## Components', '', '| Component | Class | Why, or what feeds it |', '|---|---|---|']
  const named = classified.filter(({ facts }) => !facts.folder.startsWith('prose'))
  for (const { facts, decision } of named) lines.push(`| ${facts.name} | ${decision.class} | ${cell(decision.note ?? '')} |`)
  lines.push(`| ${classified.length - named.length} prose components (${classified.filter(({ facts }) => facts.folder.startsWith('prose')).map(({ facts }) => facts.name).join(', ')}) | out | draw the tags of rich text: the \`rich_text\` element holds them |`, '', '## Properties, slots and events of the components in', '')
  for (const { facts, decision, props, slots, events } of named.filter(({ decision }) => decision.class !== 'out')) {
    lines.push(`### ${facts.name} (${decision.class})`, '', '| Property | Type | Becomes |', '|---|---|---|')
    const attributes = props.filter(prop => prop.facts.source === 'html' && prop.decision.as === 'out')
    for (const prop of props.filter(prop => !attributes.includes(prop))) lines.push(`| ${prop.item ? `${prop.item}.` : ''}${prop.name} | \`${cell(prop.facts.type)}\` | ${cell(describe(prop.decision, prop.facts))} |`)
    if (attributes.length > 0) lines.push(`| ${attributes.length} HTML attributes | | out: passed through, not a property of the component |`)
    if (slots.length > 0) lines.push('', `Slots: ${slots.map(slot => `\`${slot.name}\` ${slot.decision.as === 'out' ? `out (${slot.decision.why})` : slot.decision.as}`).join('; ')}.`)
    if (events.length > 0) lines.push('', `Events: ${events.map(event => `\`${event.name}\` ${event.decision.as === 'out' ? `out (${event.decision.why})` : event.decision.as}`).join('; ')}.`)
    lines.push('')
  }
  return `${lines.join('\n')}\n`
}

/** A value as this repository writes one in a file. */
const literal = (value: unknown): string => typeof value === 'object' && value !== null
  ? `{ ${Object.entries(value).map(([key, inner]) => `${key}: ${literal(inner)}`).join(', ')} }`
  : typeof value === 'string' ? `'${value}'` : String(value)

const componentsSource = (elements: Record<string, UiElementData>) => `// Generated by \`scripts/builder/nuxt-ui/generate.ts\`: never edited by hand.
import type { Component } from 'vue'
import { defineAsyncComponent } from 'vue'

export interface UiBinding {
  field?: true
  main?: string
  repeat?: true
  itemSlot?: string
  trigger?: true
  slots?: Record<string, string>
}

const load = (component: () => Promise<{ default: unknown }>): Component => defineAsyncComponent(component as () => Promise<{ default: Component }>)

/** The Nuxt UI component of each generated element, one chunk each, loaded only by a page that has it. */
export const UI_COMPONENTS: Readonly<Record<string, Component>> = {
${Object.entries(elements).map(([type, { component, folder }]) => `  ${type}: load(() => import('@nuxt/ui/components/${folder ? `${folder}/` : ''}${component}.vue')),`).join('\n')}
}

/** What a component takes that its settings do not say: which slot its elements go in, what opens it, where an item's elements are drawn. */
export const UI_BINDINGS: Readonly<Record<string, UiBinding>> = {
${Object.entries(elements).flatMap(([type, data]) => {
  const binding = { ...(data.class === 'field' && { field: true }), ...(data.main && data.main !== 'default' && { main: data.main }), ...(data.repeat && { repeat: true }), ...(data.itemSlot && { itemSlot: data.itemSlot }), ...(data.trigger && { trigger: true }), ...(data.slots && { slots: data.slots }) }
  return Object.keys(binding).length > 0 ? [`  ${type}: ${literal(binding)},`] : []
}).join('\n')}
}
`

if (import.meta.main) {
  const root = process.cwd()
  const facts = readNuxtUi(root)
  const classified = classify(facts)
  const elements = elementsOf(classified)
  const groupValues = classified.find(({ facts: { name } }) => name === 'Button')!.facts.props
  const groups = Object.fromEntries(Object.entries(GROUPS).map(([group, settings]) => [group, settingsOf(Object.entries(settings).map(([name, made]) => [name, settingOf(group, name, made, groupValues[name]?.values)] as const))]))
  writeFileSync(join(root, 'shared/builder/nuxt-ui/elements.json'), `${JSON.stringify({ version: facts.version, groups, elements }, null, 1)}\n`)
  writeFileSync(join(root, 'app/utils/uiComponents.ts'), componentsSource(elements))
  const at = process.argv.indexOf('--table')
  if (at > 0) writeFileSync(process.argv[at + 1]!, tableOf(facts.version, classified))
  process.stdout.write(`${JSON.stringify(countsOf(classified), null, 1)}\n`)
}
