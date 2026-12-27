import type { ZodObject, ZodType } from 'zod'
import type { BlockConfig, SettingsPointer, UndecidedStep } from '../types/builder'
import { parsePointer } from './pointers'
import { formatVersionedType, upgradeNode } from './upgrade'

/** The schema of a setting at a path (`['cells', 'c1']`), through what may be left out. */
export function schemaAt(schema: unknown, [name, ...rest]: readonly string[]): ZodType | undefined {
  if (name === undefined) return schema as ZodType
  const { shape, unwrap } = schema as { shape?: Record<string, unknown>, unwrap?: () => unknown }
  if (shape) return Object.hasOwn(shape, name) ? schemaAt(shape[name], rest) : undefined
  return unwrap ? schemaAt(unwrap.call(schema), [name, ...rest]) : undefined
}

/** What a person has to write in place of a `decide`: nothing builds before. */
export function decisionWanted(step: UndecidedStep, schema: ZodObject): string {
  if ('between' in step) {
    return `${step.at} is gone, and ${step.between.join(' or ')} is new: say in its upgrade whether one took its place ({ "do": "rename" }, or "map" for a value) or not ({ "do": "drop" }, or null)`
  }
  const shown = (value: typeof step.was) => value === null ? 'with no default' : JSON.stringify(value)
  const setTo = (value: string) => `({ "do": "set", "at": ${JSON.stringify(step.at)}, "value": ${value} }) or delete the step to take the new one`
  const changed = `${step.at} left out was drawn ${shown(step.was)}, and is drawn ${shown(step.is)} now`
  if (step.was === null) return `${changed}: set a value ${setTo('...')}`
  return schemaAt(schema, parsePointer(step.at))?.safeParse(step.was).success
    ? `${changed}: keep the look of the pages of before ${setTo(JSON.stringify(step.was))}`
    : `${changed}, and the block does not accept ${shown(step.was)} at ${step.at}: set an accepted value ${setTo('...')}`
}

/** Whether settings hold something at a path. */
const holdsAt = (settings: unknown, [name, ...rest]: readonly PropertyKey[]): boolean =>
  name === undefined || (typeof settings === 'object' && settings !== null && Object.hasOwn(settings, name) && holdsAt((settings as Record<PropertyKey, unknown>)[name], rest))

/**
 * What the schema refuses of settings an upgrade made, or nothing. A block that
 * draws with no settings is held to its whole schema. One that needs a setting
 * is held to each setting there is: which ones a store saved is not known here
 * (and Zod's `partial()` takes no schema with a `refine`). `alone` are the
 * settings of one value, tried without the ones a store saved beside it: what is
 * refused for being absent says nothing of it.
 */
function refusalOf(schema: ZodObject, made: Record<string, unknown>, alone: boolean): string | undefined {
  const said = (path: readonly PropertyKey[], message: string) => `${path.join('.') || 'settings'}: ${message}`
  if (schema.safeParse({}).success) {
    const issue = schema.safeParse(made).error?.issues.find(({ path }) => !alone || holdsAt(made, path))
    return issue && said(issue.path, issue.message)
  }
  for (const [name, value] of Object.entries(made)) {
    const setting = schemaAt(schema, [name])
    if (!setting) return said([name], 'not a setting of the schema')
    const issue = setting.safeParse(value).error?.issues.find(({ path }) => !alone || holdsAt(value, path))
    if (issue) return said([name, ...issue.path], issue.message)
  }
}

const settingsWith = (pointer: SettingsPointer, value: unknown): Record<string, unknown> =>
  parsePointer(pointer).reduceRight<unknown>((inner, key) => ({ [key]: inner }), value) as Record<string, unknown>

/**
 * Why the steps from one version of a block make what the block itself
 * refuses, or nothing: a node like that is left out of the page. Every version
 * is brought up from no settings at all, and from each value a step writes
 * (`map`, `mark`), since what a step states is all that is known here; what
 * stores have saved is in `test/fixtures/builder/upgrade-cases.json`.
 */
export function refusedUpgrade(config: BlockConfig<ZodObject>): string | undefined {
  const upgraded = (from: number, settings: Record<string, unknown>) =>
    from === config.version ? settings : upgradeNode({ type: formatVersionedType(config.type, from), settings }, config, 'node').settings
  for (const [version, steps] of Object.entries(config.upgrade ?? {})) {
    const from = Number(version)
    const values = steps.flatMap((step) => {
      // A value that goes away (`null`) leaves nothing of its own to check.
      if (step.do === 'map') return Object.keys(step.values).filter(value => step.values[value] !== null).map(value => upgraded(from, settingsWith(step.at, value)))
      return step.do === 'mark' ? [upgraded(from + 1, { icon: step.icon })] : []
    })
    const refusal = refusalOf(config.schema, upgraded(from, {}), false) ?? values.map(made => refusalOf(config.schema, made, true)).find(Boolean)
    if (refusal) return `upgrade from version ${from} makes settings the schema refuses (${refusal})`
  }
}
