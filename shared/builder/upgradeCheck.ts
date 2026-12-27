import * as z from 'zod'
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

interface Refusal { path: readonly PropertyKey[], message: string }

const firstIssue = (schema: ZodType, value: unknown): Refusal | undefined => schema.safeParse(value).error?.issues[0]

/**
 * What a schema refuses of a value tried alone, without the settings a store
 * saved beside it, which are not known here: each setting there is, held to its
 * own schema. In a choice of shapes (`mode`) one has to take it: which one
 * the store chose is not known either.
 */
function refusedAlone(schema: ZodType, value: unknown): Refusal | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return firstIssue(schema, value)
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable || schema instanceof z.ZodDefault) return refusedAlone(schema.unwrap() as ZodType, value)
  if (schema instanceof z.ZodUnion) {
    const refusals = schema.options.map(option => refusedAlone(option as ZodType, value))
    return refusals.includes(undefined) ? undefined : refusals[0]
  }
  if (!(schema instanceof z.ZodObject)) return firstIssue(schema, value)
  for (const [name, held] of Object.entries(value)) {
    const setting = Object.hasOwn(schema.shape, name) ? schema.shape[name] as ZodType : undefined
    const refusal = setting ? refusedAlone(setting, held) : { path: [], message: 'not a setting of the schema' }
    if (refusal) return { path: [name, ...refusal.path], message: refusal.message }
  }
}

/**
 * What the schema refuses of the settings a node with none is brought up to. A
 * block that draws with no settings is held to its whole schema; of one that
 * needs a setting, those there are.
 */
const refusedFromNone = (schema: ZodObject, made: Record<string, unknown>): Refusal | undefined =>
  schema.safeParse({}).success ? firstIssue(schema, made) : refusedAlone(schema, made)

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
    const refusal = refusedFromNone(config.schema, upgraded(from, {})) ?? values.map(made => refusedAlone(config.schema, made)).find(Boolean)
    if (refusal) return `upgrade from version ${from} makes settings the schema refuses (${refusal.path.join('.') || 'settings'}: ${refusal.message})`
  }
}
