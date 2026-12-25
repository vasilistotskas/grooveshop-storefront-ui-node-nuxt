import * as z from 'zod'
import type { ZodObject, ZodType } from 'zod'

import { BUILDER_DEFAULT_PRESET } from '../../constants/builderEditor'
import type { BlockDefinition, SettingsPointer } from '../../types/builder'
import { defineBlock } from '../defineBlock'
import { builderField } from '../fields'
import type { UiElementData, UiItemData, UiSettingData } from './data'
import catalogue from './elements.json'
import { lookSetting } from './look'

/**
 * The blocks of every Nuxt UI element, container and form field, made from
 * the generated `elements.json`: ordinary definitions, so the catalogue,
 * Django, the editor, the outline and the AI tools read them as any other.
 */
const GROUPS = catalogue.groups as unknown as Record<string, Record<string, UiSettingData>>
const ELEMENTS = catalogue.elements as unknown as Record<string, UiElementData>
/** The part that holds the elements of a slot. */
export const SLOT_BLOCK = 'element_slot'
const MAX_ITEMS = 50
/** What `UFormField` says around every field, on the field's own block. */
const FIELD_TEXTS: Record<string, UiSettingData> = { label: ['text', 200], description: ['text', 500], hint: ['text', 200], help: ['text', 200], required: ['boolean'] }

function settingSchema(setting: UiSettingData): ZodType {
  switch (setting[0]) {
    case 'text': return builderField.text(setting[1])
    case 'texts': return z.array(builderField.text(setting[1])).max(MAX_ITEMS)
    case 'number': return builderField.number(setting[1], setting[2])
    case 'choice': return z.enum(setting.slice(1) as [string, ...string[]])
    case 'icon': return builderField.icon()
    case 'link': return builderField.link()
    case 'media': return builderField.ref('media', { onMissing: 'empty' })
    case 'date': return z.iso.date()
    case 'boolean': case 'newTab': return builderField.boolean()
    case 'group': return z.strictObject(Object.fromEntries(Object.entries(GROUPS[setting[1]]!).map(([name, inner]) => [name, settingSchema(inner).optional()])))
  }
}

function translatableIn(settings: Record<string, UiSettingData>, under = ''): SettingsPointer[] {
  return Object.entries(settings).flatMap(([name, setting]): SettingsPointer[] => {
    switch (setting[0]) {
      case 'text': return [`${under}/${name}` as SettingsPointer]
      case 'texts': return [`${under}/${name}/*` as SettingsPointer]
      case 'group': return translatableIn(GROUPS[setting[1]]!, `/${name}`)
      default: return []
    }
  })
}

const shapeOf = (settings: Record<string, UiSettingData>) =>
  Object.fromEntries(Object.entries(settings).map(([name, setting]) => [name, settingSchema(setting).optional()]))

/** What a form shows first; every other setting is under "More". */
const FIRST = new Set(['label', 'title', 'headline', 'description', 'text', 'placeholder', 'content', 'to', 'src', 'name', 'price', 'discount', 'billingCycle', 'billingPeriod', 'features', 'tagline', 'terms', 'caption', 'cells', 'values', 'value', 'icon', 'color', 'variant', 'size', 'orientation', 'required', 'side'])
const moreOf = (names: readonly string[]) => names.filter(name => !FIRST.has(name))

const titleOf = (settings: Record<string, UiSettingData>) => ['label', 'title', 'name', 'headline'].filter(name => settings[name]?.[0] === 'text').slice(0, 1)

/** Two of each item, so a list arrives with something to edit. */
const startingItems = (items: UiElementData['items']) => (items ?? []).flatMap(({ type }) => [{ type }, { type }])

function childrenOf(owner: string, items: UiElementData['items'], elements: readonly string[] | undefined) {
  if (items && elements) throw new Error(`${owner} holds both items and elements: one of them needs a part of its own`)
  if (items) return { children: { allowed: items.map(({ type }) => type) }, childList: Object.fromEntries(items.map(({ prop, type }) => [type, prop])) }
  return elements ? { children: { allowed: elements }, itemList: 'elements' } : {}
}

function itemBlock(type: string, owner: string, data: UiItemData, placeable: readonly string[]): BlockDefinition<ZodObject> {
  return defineBlock({
    type,
    purpose: `One item of a \`${owner}\`${data.elements ? ', with the elements it shows' : ''}.`,
    version: 1,
    kinds: ['block'],
    schema: z.object(shapeOf(data.settings)),
    translatable: translatableIn(data.settings),
    ...childrenOf(type, data.items, data.elements && placeable),
    limits: { maxBlocks: MAX_ITEMS },
    presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {}, ...(data.items && !data.items.some(item => item.type === type) && { blocks: startingItems(data.items) }) }],
    editor: { title: titleOf(data.settings), more: moreOf(Object.keys(data.settings)) },
  })
}

function elementBlocks(type: string, data: UiElementData, placeable: readonly string[], fields: readonly string[]): BlockDefinition<ZodObject>[] {
  const settings = data.class === 'field' ? { ...FIELD_TEXTS, ...data.settings } : data.settings
  const elements = type === 'form' ? [...fields, ...placeable] : data.only ?? placeable
  const block = defineBlock({
    type,
    purpose: data.purpose,
    version: 1,
    kinds: ['block'],
    schema: z.object({ ...shapeOf(settings), ...(data.look.length > 0 && { style: lookSetting(data.look).optional() }) }),
    translatable: translatableIn(settings),
    ...childrenOf(type, data.items, data.main || data.repeat ? elements : undefined),
    static: {
      ...(data.trigger && { trigger: 'button' }),
      ...Object.fromEntries(Object.keys(data.slots ?? {}).map(slot => [slot, SLOT_BLOCK])),
    },
    limits: { maxBlocks: MAX_ITEMS },
    presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {}, ...(data.items && { blocks: startingItems(data.items) }) }],
    editor: { title: titleOf(settings), more: moreOf([...Object.keys(settings), 'style']) },
  })
  return [block, ...Object.entries(data.itemTypes ?? {}).map(([item, itemData]) => itemBlock(item, type, itemData, placeable))]
}

/** `form_field` is not a block: every field's own block says what it wraps it with. */
const inBuilder = Object.entries(ELEMENTS).filter(([type]) => type !== 'form_field')
/** The elements that go anywhere elements do: every one but a form's fields and the page's own header and footer. */
export const PLACEABLE: readonly string[] = [...inBuilder.filter(([, data]) => data.class !== 'field' && !data.chrome).map(([type]) => type), 'image']
const FIELDS: readonly string[] = inBuilder.filter(([, data]) => data.class === 'field').map(([type]) => type)

const generated = inBuilder.filter(([, data]) => !data.existing).flatMap(([type, data]) => elementBlocks(type, data, PLACEABLE, FIELDS))

export const nuxtUiBlocks: readonly BlockDefinition<ZodObject>[] = [
  ...new Map(generated.map(block => [block.type, block])).values(),
  defineBlock({
    type: SLOT_BLOCK,
    purpose: 'The elements in one place of a component, such as a card\'s footer, in order. It is part of the component, never added on its own.',
    version: 1,
    kinds: ['block'],
    schema: z.object({}),
    children: { allowed: PLACEABLE },
    itemList: 'elements',
    limits: { maxBlocks: MAX_ITEMS },
    presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  }),
  defineBlock({
    type: 'free_section',
    purpose: 'A section made of elements alone, one under the other in the page\'s width: cards, tabs, buttons, pictures, tables and layouts of them. Use it for what no ready section does.',
    version: 1,
    kinds: ['section'],
    schema: z.object({ style: lookSetting(['root']).optional() }),
    children: { allowed: PLACEABLE },
    itemList: 'elements',
    limits: { maxBlocks: MAX_ITEMS },
    presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
    editor: { category: 'layout' },
  }),
]
