/**
 * Drafts an element block from its Nuxt UI component's props:
 *
 *   node scripts/builder/draft-element.ts button 'A button: ... Use it ...' > app/blocks/button.block.ts
 *
 * The second argument is the block's `purpose` (what it looks like and when
 * to use it), which `defineBlock` requires: a person writes it, never the tool.
 *
 * The allowlist and the field each prop becomes are `elements.ts`; a choice
 * prop's values are read from the component's type as this build types it
 * (`nuxtUiProps.ts`). The draft is reviewed and committed like any block (its
 * text, its presets, an `upgrade` step when a later draft differs), never
 * generated at run time. `test/unit/app/builder/element-drift.spec.ts` holds
 * the committed block to the props it maps.
 */
import process from 'node:process'
import { BUILDER_ELEMENTS } from './elements.ts'
import type { ElementPropKind } from './elements.ts'
import type { NuxtUiProp } from './nuxtUiProps.ts'
import { readNuxtUiProps } from './nuxtUiProps.ts'

const type = process.argv[2]
const purpose = process.argv[3]?.trim()
const element = type ? BUILDER_ELEMENTS[type] : undefined
if (!type || !element || !purpose) {
  process.stderr.write(`usage: draft-element.ts <${Object.keys(BUILDER_ELEMENTS).join('|')}> '<purpose: what it looks like and when to use it>'\n`)
  process.exit(2)
}

const props = readNuxtUiProps(process.cwd(), [element.component]).get(element.component)!

function field(name: string, kind: ElementPropKind, prop: NuxtUiProp | undefined): string {
  if (!prop) throw new Error(`${element!.component}Props has no ${name}`)
  switch (kind.kind) {
    case 'text': return `builderField.text(${kind.max})`
    case 'link': return 'builderField.link()'
    case 'icon': return 'builderField.icon()'
    case 'boolean': return 'builderField.boolean()'
    case 'media': return `builderField.ref('media', { onMissing: 'empty' })`
    case 'choice':
      if (!prop.values) throw new Error(`${element!.component}Props.${name} is not a list of values`)
      return `z.enum([${prop.values.map(value => `'${value}'`).join(', ')}])`
  }
}

/** A template literal of `text`, as the committed blocks write their purpose. */
const template = (text: string) => `\`${text.replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('${', '\\${')}\``

const entries = Object.entries(element.props)
const translatable = entries.filter(([, kind]) => kind.kind === 'text').map(([name]) => `'/${name}'`)
const title = entries.filter(([, kind]) => kind.kind === 'text').map(([name]) => `'${name}'`)
process.stdout.write(`import * as z from 'zod'

/**
 * The \`U${element.component}\` element, drafted from Nuxt UI's \`${element.component}Props\` by
 * \`scripts/builder/draft-element.ts ${type}\` and reviewed: its settings are the
 * same wherever a section holds it. A setting left out draws what the section
 * around it draws.
 */
export default defineBlock({
  type: '${type}',
  purpose: ${template(purpose)},
  version: 1,
  kinds: ['block'],
  schema: z.object({
${entries.map(([name, kind]) => `    ${name}: ${field(name, kind, props.get(name))}.optional(),`).join('\n')}
  }),
  translatable: [${translatable.join(', ')}],
  // Starts empty: a part a section is given, or one added, says nothing until the merchant writes it.
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  editor: { title: [${title.join(', ')}] },
})
`)
