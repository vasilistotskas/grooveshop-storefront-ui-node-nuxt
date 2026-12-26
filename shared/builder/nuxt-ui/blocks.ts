import * as z from 'zod'
import type { ZodObject, ZodType } from 'zod'

import { BUILDER_DEFAULT_PRESET } from '../../constants/builderEditor'
import type { BlockConfig, BlockDefinition, SettingsPointer, UpgradeStep } from '../../types/builder'
import { defineBlock } from '../defineBlock'
import { builderField } from '../fields'
import type { UiElementData, UiItemData, UiSettingData } from './data'
import written from './elements.json'
import { TRIGGER_SLOT } from '../staticParts'
import { styleSetting } from './style'
import upgrades from './upgrades.json'

/**
 * The blocks of the Nuxt UI elements the builder offers, made from
 * `elements.json` (`scripts/builder/nuxt-ui/generate.ts`): ordinary
 * definitions, so the catalogue, Django, the editor, the outline and the AI
 * tools read them as any other. No element has a file of its own.
 * `upgrades.json` holds the steps from each older version of one to the next.
 */
const GROUPS = written.groups as unknown as Readonly<Record<string, Readonly<Record<string, UiSettingData>>>>
const ELEMENTS = written.elements as unknown as Readonly<Record<string, UiElementData>>

/** The version of an element or an item of one, and the steps that lead to it. */
function versionOf(type: string): Pick<BlockConfig, 'version' | 'upgrade'> {
  const upgrade = (upgrades as unknown as Readonly<Record<string, Readonly<Record<number, readonly UpgradeStep[]>>>>)[type]
  return upgrade ? { version: Object.keys(upgrade).length + 1, upgrade } : { version: 1 }
}

/** The part of an element that holds what a merchant puts in one of its places (a card's foot). */
export const ELEMENT_SLOT = 'element_slot'

/** What the button of an element that opens at a press is given: any setting of a button but where it leads and what else it does. */
const TRIGGER_SETTINGS = Object.keys(ELEMENTS.button!.settings).filter(setting => !['to', 'target', 'rel', 'disabled'].includes(setting))

const typesOf = (field: boolean) => Object.entries(ELEMENTS).filter(([, data]) => (data.field === true) === field).map(([type]) => type)

/** The platform's own elements (`app/blocks/<type>.block.ts`): a form, a picture, prose, and the ones that draw what the store has already. */
const PLATFORM_ELEMENTS = ['blog_posts', 'form', 'image', 'language_select', 'page_contents', 'page_trail', 'search', 'store_menu', 'text']

/** Everything that goes where elements go: the group `element` of the catalogue (`childGroups`). */
export const ELEMENT_TYPES: readonly string[] = [...typesOf(false), ...PLATFORM_ELEMENTS].toSorted()

/** The fields of a form, in the order the generator offers them: a form alone holds one. */
export const FIELD_TYPES: readonly string[] = typesOf(true)

/** How many children one element takes, unless it is offered with room for more (`max`); Django caps them all (`BUILDER_MAX_BLOCKS_PER_NODE`). */
const MAX_CHILDREN = 50

/** What a form shows first, in this order; every other setting is behind "More settings", by name. */
const FIRST = ['caption', 'ariaLabel', 'ariaDescription', 'label', 'date', 'headline', 'title', 'name', 'value', 'text', 'parts', 'description', 'price', 'billingPeriod', 'billingCycle', 'features', 'terms', 'highlight', 'content', 'action', 'to', 'src', 'light', 'dark', 'alt', 'icon', 'avatar', 'modelValue', 'cells', 'values', 'align', 'columns', 'autocomplete', 'required', 'fromToday', 'minValue', 'maxValue', 'min', 'max', 'length', 'width', 'color', 'variant', 'size', 'side', 'type', 'orientation', 'position', 'divide', 'fullscreen', 'defaultOpen']

function schemaOf(setting: UiSettingData): ZodType {
  switch (setting[0]) {
    case 'text': return builderField.text(setting[1])
    case 'number': return builderField.integer(setting[1], setting[2])
    case 'decimal': return builderField.number(setting[1], setting[2])
    case 'choice': return z.enum(setting.slice(1) as [string, ...string[]])
    case 'icon': return builderField.icon()
    case 'link': return builderField.link()
    case 'date': return builderField.date()
    case 'time': return builderField.time()
    case 'media': return builderField.ref('media', { onMissing: 'empty' })
    case 'boolean': case 'newTab': case 'paidLink': return builderField.boolean()
    case 'group': return z.strictObject(shapeOf(GROUPS[setting[1]]!))
  }
}

const placeOf = (name: string) => FIRST.includes(name) ? FIRST.indexOf(name) : FIRST.length

const shapeOf = (settings: Readonly<Record<string, UiSettingData>>) =>
  Object.fromEntries(Object.entries(settings).toSorted(([a], [b]) => placeOf(a) - placeOf(b)).map(([name, setting]) => [name, schemaOf(setting).optional()]))

function textsOf(settings: Readonly<Record<string, UiSettingData>>, under = ''): SettingsPointer[] {
  return Object.entries(settings).flatMap(([name, setting]): SettingsPointer[] => {
    switch (setting[0]) {
      case 'text': return [`${under}/${name}` as SettingsPointer]
      case 'group': return textsOf(GROUPS[setting[1]]!, `${under}/${name}`)
      default: return []
    }
  })
}

const editorOf = (settings: Readonly<Record<string, UiSettingData>>, { others = [], upfront = [] }: { others?: readonly string[], upfront?: readonly string[] } = {}): BlockConfig['editor'] => ({
  // A row of a table has no name: it is called by its first text.
  title: settings.cells ? ['cells.c1'] : ['label', 'title', 'name', 'text', 'parts', 'value', 'alt', 'caption', 'ariaLabel'].filter(name => settings[name]?.[0] === 'text').slice(0, 1),
  more: [...Object.keys(settings).filter(name => !FIRST.includes(name) && !upfront.includes(name)), ...others],
})

/** What only one element has, beside what is written for every one. */
const OWN: Readonly<Record<string, (shape: Record<string, ZodType>) => ZodObject>> = {
  // What the button does instead of following a link is the platform's own, no prop of `UButton` (`PageSection/Button`).
  button: ({ label, ...shape }) => z.object({ label: label!, action: builderField.action().optional(), ...shape })
    // One button does one thing. The rule is stated in the catalogue too, so Django refuses it on save.
    .refine(button => (button as { to?: unknown }).to === undefined || button.action === undefined, { message: 'holds a link or an action, not both' })
    .meta({ not: { required: ['to', 'action'] } }),
}

function itemBlock(type: string, { settings, purpose, main, only, max, inner, upfront }: UiItemData): BlockDefinition<ZodObject> {
  return defineBlock({
    type,
    purpose,
    ...versionOf(type),
    kinds: ['block'],
    schema: z.object(shapeOf(settings)),
    translatable: textsOf(settings),
    ...(main && { children: { allowed: only ?? ELEMENT_TYPES }, itemList: 'elements', limits: { maxBlocks: max ?? MAX_CHILDREN } }),
    ...(inner && { children: { allowed: [type] }, childList: { [type]: inner }, limits: { maxBlocks: MAX_CHILDREN } }),
    presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
    editor: editorOf(settings, { upfront }),
  })
}

function elementBlock(type: string, data: UiElementData): BlockDefinition<ZodObject> {
  const { settings, parts, items, opens } = data
  /** A list arrives with two items to fill in. */
  const arriving = data.arrivesWith ?? Object.keys(items ?? {}).flatMap(item => [item, item])
  const most = Object.fromEntries(Object.entries(items ?? {}).flatMap(([item, { most }]) => most ? [[item, most]] : []))
  const shape = { ...shapeOf(settings), ...(parts.length > 0 && { style: styleSetting(parts).optional() }) }
  return defineBlock({
    type,
    purpose: data.purpose,
    ...versionOf(type),
    kinds: ['block'],
    schema: OWN[type]?.(shape) ?? z.object(shape),
    translatable: textsOf(settings),
    ...(items && {
      children: { allowed: Object.keys(items) },
      childList: Object.fromEntries(Object.entries(items).map(([item, { prop }]) => [item, prop])),
      ...(Object.keys(items).length > 1 && { childPlaces: true as const }),
    }),
    ...(data.main && { children: { allowed: data.only ?? ELEMENT_TYPES }, itemList: 'elements' }),
    static: { ...(opens && { [TRIGGER_SLOT]: 'button' }), ...Object.fromEntries(Object.keys(data.slots ?? {}).map(slot => [slot, ELEMENT_SLOT])) },
    ...((data.main || data.slots || items) && { limits: { maxBlocks: data.max ?? MAX_CHILDREN } }),
    // Its words come from the editor's labels (`presets.<type>`).
    presets: [
      { id: BUILDER_DEFAULT_PRESET, settings: {}, ...(arriving.length > 0 && { blocks: arriving.map(child => ({ type: child })) }) },
      ...Object.entries(data.presets ?? {}).map(([id, settings]) => ({ id, settings })),
    ],
    editor: { ...editorOf(settings, { others: parts.length > 0 ? ['style'] : [], upfront: data.upfront }), ...(data.starts && { starts: data.starts }), ...(Object.keys(most).length > 0 && { most }), ...(opens && { partSettings: { [TRIGGER_SLOT]: [...TRIGGER_SETTINGS, 'style'] } }) },
  })
}

export const nuxtUiBlocks: readonly BlockDefinition<ZodObject>[] = [
  ...Object.entries(ELEMENTS).flatMap(([type, data]) => [
    elementBlock(type, data),
    ...Object.entries(data.items ?? {}).map(([item, itemData]) => itemBlock(item, itemData)),
  ]),
  defineBlock({
    type: ELEMENT_SLOT,
    purpose: 'What stands in one place of an element, such as the foot of a card: any elements, in order. It is part of that element, never added on its own.',
    version: 1,
    kinds: ['block'],
    schema: z.object({}),
    children: { allowed: ELEMENT_TYPES },
    itemList: 'elements',
    limits: { maxBlocks: MAX_CHILDREN },
    presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  }),
]
