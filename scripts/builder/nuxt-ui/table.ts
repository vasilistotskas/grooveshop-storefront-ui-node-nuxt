/**
 * The table of what every part of Nuxt UI is to the page builder:
 *
 *   node scripts/builder/nuxt-ui/table.ts
 *
 * writes `table.txt` beside this file, from the installed package (`read.ts`)
 * and the decisions (`classify.ts`): a line per component, property, slot and
 * event. It is committed, so what a Nuxt UI update brings, or a change of the
 * store's theme, is the diff of that file, and
 * `test/unit/app/builder/nuxt-ui-table.spec.ts` fails until it is written again.
 * It stops, naming them all, on a part no decision covers and on a decision
 * about a part that is gone.
 */
import { writeFileSync } from 'node:fs'
import process from 'node:process'
import { CHOICES, decideComponent, decideEvent, decideProp, decideSlot, OWN_ITEMS, OWN_SETTINGS, staleDecisions } from './classify.ts'
import type { ComponentDecision, EventDecision, PropDecision, SlotDecision } from './classify.ts'
import { readNuxtUi } from './read.ts'
import type { NuxtUiComponentFacts, NuxtUiPropFacts } from './read.ts'

export interface ClassifiedProp {
  name: string
  /** The item type it is a property of (`TabsItem`), for one that is not the component's own. */
  item?: string
  facts: NuxtUiPropFacts
  decision: PropDecision
  /** What a choice offers. */
  values?: readonly string[]
}

export interface ClassifiedComponent {
  facts: NuxtUiComponentFacts
  decision: ComponentDecision
  props: ClassifiedProp[]
  slots: { name: string, decision: SlotDecision }[]
  events: { name: string, decision: EventDecision }[]
}

const NOT_PLACED = { as: 'out', why: 'its component is not for a page' } as const

/** The item type a list prop holds, when the package names its properties (`TabsItem`). */
const itemTypeOf = (component: NuxtUiComponentFacts, prop: NuxtUiPropFacts): string | undefined =>
  prop.of && component.items[prop.of] ? prop.of : undefined

/** Every component with a decision for each property, slot and event. Throws, naming them all, on any without one and on decisions about what is gone. */
export function classify(components: readonly NuxtUiComponentFacts[]): ClassifiedComponent[] {
  const problems: string[] = staleDecisions(components)
  const classified = components.flatMap((component): ClassifiedComponent[] => {
    const decision = decideComponent(component)
    if (!decision) {
      problems.push(`${component.folder ? `${component.folder}/` : ''}${component.name}: a component without a decision`)
      return []
    }
    const placed = decision.class !== 'out'
    const props: ClassifiedProp[] = []
    const decide = (name: string, facts: NuxtUiPropFacts, item?: string) => {
      const made = placed ? decideProp(component.name, name, facts, item) : NOT_PLACED
      const where = `${component.name}.${item ? `${item}.` : ''}${name}`
      if (!made) {
        problems.push(`${where}: a property without a decision (${facts.type})`)
        return
      }
      const values = made.as === 'choice' ? CHOICES[`${item ?? component.name}.${name}`] ?? CHOICES[`*.${name}`] ?? facts.values : undefined
      if (made.as === 'choice' && !values?.every(value => typeof value === 'string')) {
        problems.push(`${where}: a choice whose type lists no texts (${facts.type}): name them in CHOICES`)
        return
      }
      props.push({ name, ...(item && { item }), facts, decision: made, ...(values && { values: values as readonly string[] }) })
    }
    for (const [name, facts] of Object.entries(component.props)) decide(name, facts)
    const own = new Set((OWN_ITEMS[component.name] ?? []).map(({ prop }) => prop))
    const items = new Set(props.filter(({ name, decision: made }) => made.as === 'items' && !own.has(name))
      .map(({ facts }) => itemTypeOf(component, facts)).filter(item => item !== undefined))
    // An item may hold items of another type (a price table's section and its features): the set grows while it is read.
    for (const item of items) {
      for (const [name, facts] of Object.entries(component.items[item]!)) {
        decide(name, facts, item)
        const inner = itemTypeOf(component, facts)
        if (inner && props.at(-1)?.decision.as === 'items') items.add(inner)
      }
    }
    return [{
      facts: component,
      decision,
      props,
      slots: component.slots.map(name => ({ name, decision: placed ? decideSlot(component, decision, name) : NOT_PLACED })),
      events: component.emits.map(name => ({ name, decision: placed ? decideEvent(component.name, name) : NOT_PLACED })),
    }]
  })
  if (problems.length > 0) throw new Error(`Nuxt UI and scripts/builder/nuxt-ui/classify.ts do not agree:\n${problems.join('\n')}`)
  return classified
}

function becomes({ decision, values }: ClassifiedProp): string {
  switch (decision.as) {
    case 'out': return `out: ${decision.why}`
    case 'text': return `text, up to ${decision.max}`
    case 'texts': return `list of texts, up to ${decision.max} each`
    case 'number': return `number, ${decision.min} to ${decision.max}`
    // In a fixed order: the type's own follows how the compiler met its members.
    case 'choice': return `choice of ${values!.toSorted().join(', ')}`
    case 'group': return `group of settings (${decision.of})`
    case 'newTab': return 'yes or no: opens in a new tab'
    case 'paidLink': return 'yes or no: a paid or affiliate link (the platform\'s own, comes with #892)'
    default: return decision.as
  }
}

/** What the package says of a property, for a change of it to show: its type, whether it must be given, what it is when left out. */
function facts({ facts: { shape, is, required, default: fallback } }: ClassifiedProp): string {
  // An icon is any name to the compiler: the package marks it.
  const type = shape === 'icon' ? `icon, ${is}` : is
  return `${type}${required ? ', required' : ''}${fallback === undefined ? '' : `, default ${fallback}`}`
}

const isPassedThrough = ({ facts, decision }: ClassifiedProp) => facts.source === 'html' && decision.as === 'out'

export function tableOf(classified: readonly ClassifiedComponent[]): string {
  const lines = ['Every Nuxt UI component, property, slot and event, and what it is to the page builder.', 'Written by scripts/builder/nuxt-ui/table.ts; the decisions are in classify.ts.', '']
  for (const { facts: component, decision, props, slots, events } of classified) {
    const componentName = component.name
    const name = component.folder ? `${component.folder}/${component.name}` : component.name
    lines.push(`${name}: ${decision.class}${decision.note ? ` (${decision.note})` : ''}`)
    // One that is not for a page: what it has, by name, since a change of it could be a reason to look again.
    if (decision.class === 'out') {
      if (props.length > 0) lines.push(`  has ${props.map(({ name }) => name).toSorted().join(', ')}`)
      continue
    }
    for (const prop of props.filter(prop => !isPassedThrough(prop))) lines.push(`  ${prop.item ? `${prop.item}.` : ''}${prop.name} (${facts(prop)}): ${becomes(prop)}`)
    for (const [own, { values, comesWith }] of Object.entries(OWN_SETTINGS[componentName] ?? {})) lines.push(`  + ${own}: choice of ${values.join(', ')} (the platform's own, comes with ${comesWith})`)
    const passed = props.filter(isPassedThrough).map(({ name }) => name)
    if (passed.length > 0) lines.push(`  HTML attributes, passed through and out: ${[...new Set(passed)].toSorted().join(', ')}`)
    if (component.themeSlots.length > 0) lines.push(`  parts a style can be set on: ${component.themeSlots.toSorted().join(', ')}`)
    for (const { name, decision } of slots) lines.push(`  #${name}: ${decision.as === 'out' ? `out: ${decision.why}` : decision.as}`)
    for (const { name, decision } of events) lines.push(`  @${name}: ${decision.as === 'out' ? `out: ${decision.why}` : decision.as}`)
  }
  return `${lines.join('\n')}\n`
}

if (import.meta.main) {
  writeFileSync(new URL('table.txt', import.meta.url), tableOf(classify(readNuxtUi(process.cwd()))))
}
