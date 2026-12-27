import type { ZodObject, ZodType } from 'zod'

import {
  ACTION_SCHEMA_MARKER,
  BLOCK_KINDS,
  BLOCK_REF_KINDS,
  BLOCK_TYPE_PATTERN,
  BUILDER_DESIGN_PATTERN,
  BUILDER_MAX_NODE_DEPTH,
  BUILDER_STATIC_SLOT_PATTERN,
} from '../constants/builder'
import type { BlockConfig, BlockDefinition, SettingsPointer, UndecidedStep, UpgradeStep } from '../types/builder'
import { dataPointers } from './dataPointers'
import { linkPointers } from './linkPointers'
import { BUILDER_ICON_FORMAT } from './icons'
import { markedPointers } from './markedPointers'
import { parsePointer } from './pointers'
import { formatVersionedType, upgradeNode } from './upgrade'
import { UPGRADE_STEPS } from './upgradeSteps'

/** The schema of a setting at a path (`['cells', 'c1']`), through what may be left out. */
function schemaAt(schema: unknown, [name, ...rest]: readonly string[]): ZodType | undefined {
  if (name === undefined) return schema as ZodType
  const { shape, unwrap } = schema as { shape?: Record<string, unknown>, unwrap?: () => unknown }
  if (shape) return Object.hasOwn(shape, name) ? schemaAt(shape[name], rest) : undefined
  return unwrap ? schemaAt(unwrap.call(schema), [name, ...rest]) : undefined
}

/** Whether a schema has a setting at a path (`cells.c1`), through what may be left out. */
const holdsSetting = (schema: unknown, path: readonly string[]): boolean => schemaAt(schema, path) !== undefined

/**
 * Declares a section or block of the page builder: its settings schema and
 * everything the catalogue, the editor and the renderer need to know about
 * it, in ONE place (`app/blocks/<type>.block.ts`, default export).
 *
 * It checks what a type system cannot, at load, so a malformed
 * declaration stops the build or the first test instead of reaching a
 * store: the type name, the version, the upgrade chain, and that every
 * pointer names a setting the schema has. Defaults are filled in.
 *
 * A definition holds data only, never a component: the server reads every
 * definition to serve the catalogue and to parse documents, and must not
 * bundle the components. The renderer maps `type` to its component on the
 * client (`app/utils/componentRegistry.ts`). `purpose` travels in the
 * catalogue, so an agent that chooses blocks by type reads it. What only the editor reads
 * (`editor`) never reaches the catalogue.
 */
export function defineBlock<Schema extends ZodObject>(config: BlockConfig<Schema>): BlockDefinition<Schema> {
  const fail = (message: string): never => {
    throw new Error(`defineBlock(${config.type}): ${message}`)
  }
  const isOneOf = (list: readonly unknown[], value: unknown) => list.includes(value)

  if (!BLOCK_TYPE_PATTERN.test(config.type)) {
    fail('the type must be lower snake case, starting with a letter')
  }
  if (config.purpose.trim() === '') {
    fail('the purpose must say what the block looks like and when to use it')
  }
  if (!Number.isInteger(config.version) || config.version < 1) {
    fail('the version must be an integer of 1 or more')
  }
  if (new Set(config.kinds).size !== config.kinds.length || config.kinds.some(kind => !isOneOf(BLOCK_KINDS, kind))) {
    fail(`kinds must be distinct values of ${BLOCK_KINDS.join(', ')}`)
  }

  if (config.designs !== undefined && (config.designs.length === 0 || new Set(config.designs).size !== config.designs.length || config.designs.some(design => !BUILDER_DESIGN_PATTERN.test(design)))) {
    fail('designs, when given, must be a non-empty list of distinct tenant schema names')
  }

  if (config.anchorOf !== undefined) {
    if (config.templates !== undefined || config.limits?.maxPerTemplate !== undefined) {
      fail('anchorOf says which templates hold it, once: name no templates and no limits.maxPerTemplate')
    }
    if (config.feature !== undefined) {
      fail('an anchor needs no store feature: with the feature off the page would lose its working part')
    }
    if (config.kinds.length !== 1 || config.kinds[0] !== 'section') {
      fail('an anchor is a section, never a block inside another')
    }
    if (!config.schema.safeParse({}).success) {
      fail('an anchor draws with no settings: every setting must be optional')
    }
  }

  const upgradeFrom = Object.keys(config.upgrade ?? {}).map(Number).sort((a, b) => a - b)
  if (upgradeFrom.some((from, i) => !Number.isInteger(from) || from >= config.version || (i > 0 && from !== upgradeFrom[i - 1]! + 1))) {
    fail(`upgrade must hold consecutive versions below ${config.version}, each turning version n into n + 1`)
  }
  if (upgradeFrom.length > 0 && upgradeFrom.at(-1) !== config.version - 1) {
    fail(`upgrade must end with ${config.version - 1}, the step to version ${config.version}`)
  }
  const shown = (value: string | number | boolean | null) => value === null ? 'with no default' : JSON.stringify(value)
  for (const step of Object.values(config.upgrade ?? {}).flat() as (UpgradeStep | UndecidedStep)[]) {
    if (step.do === 'decide') {
      if ('between' in step) {
        fail(`${step.at} is gone, and ${step.between.join(' or ')} is new: say in its upgrade whether one took its place ({ "do": "rename" }, or "map" for a value) or not ({ "do": "drop" }, or null)`)
      }
      else {
        const field = step.was === null ? undefined : schemaAt(config.schema, parsePointer(step.at))
        const accepted = field !== undefined && field.safeParse(step.was).success
        fail(accepted
          ? `${step.at} left out was drawn ${shown(step.was)}, and is drawn ${shown(step.is)} now: keep the look of the pages of before ({ "do": "set", "at": ${JSON.stringify(step.at)}, "value": ${JSON.stringify(step.was)} }) or delete the step to take the new one`
          : step.was === null
            ? `${step.at} left out was drawn with no default, and is drawn ${shown(step.is)} now: set a value ({ "do": "set", "at": ${JSON.stringify(step.at)}, "value": ... }) or delete the step to take the new one`
            : `${step.at} left out was drawn ${shown(step.was)}, and is drawn ${shown(step.is)} now, and the block does not accept ${shown(step.was)} at ${step.at}: set an accepted value ({ "do": "set", "at": ${JSON.stringify(step.at)}, "value": ... }) or delete the step to take the new one`)
      }
    }
    else if (!UPGRADE_STEPS.includes(step.do)) fail(`"${(step as UpgradeStep).do}" is no upgrade step`)
    else if (step.do === 'part' && !BUILDER_STATIC_SLOT_PATTERN.test(step.slot)) fail(`an upgrade makes a part in "${step.slot}", which is no slot`)
  }

  const checkUpgraded = (upgraded: Record<string, unknown>, from: number) => {
    if (config.schema.safeParse({}).success) {
      const parsed = config.schema.safeParse(upgraded)
      if (!parsed.success) {
        const issue = parsed.error.issues[0]!
        fail(`upgrade from version ${from} makes settings the schema refuses (${issue.path.join('.') || 'settings'}): ${issue.message}`)
      }
      return
    }
    for (const [key, value] of Object.entries(upgraded)) {
      const field = config.schema.shape[key]
      if (!field) fail(`upgrade from version ${from} writes "${key}", which is not a setting of the schema`)
      const parsed = field.safeParse(value)
      if (!parsed.success) {
        const issue = parsed.error.issues[0]!
        fail(`upgrade from version ${from} makes settings the schema refuses (${[key, ...issue.path].join('.')}): ${issue.message}`)
      }
    }
  }
  const atPointer = (pointer: SettingsPointer, value: unknown): Record<string, unknown> =>
    parsePointer(pointer).reduceRight<unknown>((inner, key) => ({ [key]: inner }), value) as Record<string, unknown>

  for (const from of upgradeFrom) {
    checkUpgraded(upgradeNode({ type: formatVersionedType(config.type, from), settings: {} }, config, 'node').settings, from)
    for (const step of config.upgrade![from]!) {
      if (step.do === 'map') {
        for (const [oldValue, nextValue] of Object.entries(step.values)) {
          if (nextValue === null) continue
          checkUpgraded(upgradeNode({ type: formatVersionedType(config.type, from), settings: atPointer(step.at, oldValue) }, config, 'node').settings, from)
        }
      }
      else if (step.do === 'mark') {
        const settings = from + 1 < config.version
          ? upgradeNode({ type: formatVersionedType(config.type, from + 1), settings: { icon: step.icon } }, config, 'node').settings
          : { icon: step.icon }
        checkUpgraded(settings, from)
      }
    }
  }

  const settings = new Set(Object.keys(config.schema.shape))
  const pointers = [...(config.translatable ?? []), ...Object.keys(config.refs ?? {})]
  for (const pointer of pointers) {
    const [first] = parsePointer(pointer)
    if (!first || !settings.has(first)) {
      fail(`${pointer} names no setting of the schema`)
    }
  }
  const data = dataPointers(config.schema)
  for (const pointer of Object.keys(data)) {
    if ((config.refs ?? {})[pointer as SettingsPointer] !== undefined) {
      fail(`${pointer} is both a data setting and in refs`)
    }
    if ((config.translatable ?? []).some(translatable => translatable === pointer || translatable.startsWith(`${pointer}/`))) {
      fail(`${pointer} is a data setting, which is the same in every language`)
    }
  }
  for (const kind of Object.values(config.refs ?? {})) {
    if (!isOneOf(BLOCK_REF_KINDS, kind)) {
      fail(`a ref must be one of ${BLOCK_REF_KINDS.join(', ')}`)
    }
  }

  const { maxDepth } = config.children ?? {}
  if (maxDepth !== undefined && (!Number.isInteger(maxDepth) || maxDepth < 1 || maxDepth >= BUILDER_MAX_NODE_DEPTH)) {
    fail(`children.maxDepth must be an integer from 1 to ${BUILDER_MAX_NODE_DEPTH - 1}: a document nests ${BUILDER_MAX_NODE_DEPTH} levels, this node being one`)
  }
  if (new Set(config.presets?.map(({ id }) => id)).size !== (config.presets?.length ?? 0)) {
    fail('preset ids must be distinct')
  }

  const lists = Object.entries(config.childList ?? {})
  for (const [child, list] of lists) {
    if (!config.children?.allowed.includes(child)) {
      fail(`childList names "${child}", which is not an allowed child`)
    }
    if (!/^[a-z][A-Za-z0-9]*$/.test(list)) {
      fail(`childList "${list}" must be a camelCase prop name`)
    }
  }
  if (new Set(lists.map(([, list]) => list)).size !== lists.length || lists.some(([, list]) => settings.has(list))) {
    fail('childList props must be distinct and not a setting of the schema')
  }

  if (config.itemList !== undefined) {
    if (!/^[a-z][A-Za-z0-9]*$/.test(config.itemList)) {
      fail(`itemList "${config.itemList}" must be a camelCase prop name`)
    }
    if ((config.children?.allowed.length ?? 0) === 0) {
      fail('itemList lists the children, and the block allows none')
    }
    if (lists.length > 0) {
      fail('itemList and childList both take the children: the list of every child would leave childList empty')
    }
    if (settings.has(config.itemList)) {
      fail(`itemList "${config.itemList}" is a prop of the component already (a setting or a childList)`)
    }
  }

  for (const slot of Object.keys(config.static ?? {})) {
    if (!BUILDER_STATIC_SLOT_PATTERN.test(slot)) {
      fail(`static slot "${slot}" must be a camelCase name of at most 27 characters`)
    }
    if (settings.has(slot) || lists.some(([, list]) => list === slot) || config.itemList === slot) {
      fail(`static slot "${slot}" is a prop of the component already (a setting or a childList)`)
    }
  }

  for (const setting of config.editor?.title ?? []) {
    if (!holdsSetting(config.schema, setting.split('.'))) {
      fail(`editor.title names "${setting}", which is not a setting of the schema`)
    }
  }

  for (const setting of config.editor?.more ?? []) {
    if (!settings.has(setting)) {
      fail(`editor.more names "${setting}", which is not a setting of the schema`)
    }
  }

  const required = [...settings].filter(setting => !config.schema.shape[setting]!.safeParse(undefined).success)
  const slots = new Set(Object.keys(config.static ?? {}))
  for (const [design, drawn] of Object.entries(config.editor?.designSettings ?? {})) {
    if (!BUILDER_DESIGN_PATTERN.test(design) || (config.designs !== undefined && !config.designs.includes(design))) {
      fail(`editor.designSettings names "${design}", which is not a design that draws the block`)
    }
    if (new Set(drawn).size !== drawn.length || drawn.some(setting => !settings.has(setting) && !slots.has(setting))) {
      fail(`editor.designSettings.${design} must list distinct settings of the schema and static slots`)
    }
    const hidden = required.filter(setting => !drawn.includes(setting))
    if (hidden.length > 0) {
      fail(`editor.designSettings.${design} leaves out the required ${hidden.join(', ')}, which the form must offer`)
    }
  }

  for (const [slot, drawn] of Object.entries(config.editor?.partSettings ?? {})) {
    if (!slots.has(slot)) {
      fail(`editor.partSettings names "${slot}", which is not a static slot`)
    }
    if (drawn.length === 0 || new Set(drawn).size !== drawn.length) {
      fail(`editor.partSettings.${slot} must be a non-empty list of distinct settings`)
    }
  }

  return {
    ...config,
    translatable: config.translatable ?? [],
    refs: config.refs ?? {},
    linkRefs: linkPointers(config.schema),
    actions: markedPointers(config.schema, setting => setting[ACTION_SCHEMA_MARKER] === true),
    icons: markedPointers(config.schema, setting => setting.format === BUILDER_ICON_FORMAT),
    data,
    ...(config.anchorOf && { templates: config.anchorOf }),
    limits: { ...config.limits, ...(config.anchorOf && { maxPerTemplate: 1 }) },
    children: config.children ?? { allowed: [] },
    childList: config.childList ?? {},
    static: config.static ?? {},
    editor: config.editor ?? {},
  }
}
