import * as z from 'zod'

import type { SettingsPointer } from '../types/builder'
import { formatPointer } from './pointers'

/**
 * The JSON pointers, within a block's settings, of every setting whose schema
 * carries `marker` as `true` (`*` stands for every list entry). What is inside
 * a marked setting is not searched for more of its kind.
 */
export function markedPointers(schema: z.ZodObject, marker: string): SettingsPointer[] {
  const pointers: SettingsPointer[] = []
  const walk = (node: unknown, path: readonly string[]): void => {
    if (typeof node !== 'object' || node === null) return
    const schemaNode = node as Record<string, unknown>
    if (schemaNode[marker] === true) {
      pointers.push(formatPointer(path) as SettingsPointer)
      return
    }
    const { properties, items } = schemaNode
    if (typeof properties === 'object' && properties !== null) {
      for (const [key, child] of Object.entries(properties)) walk(child, [...path, key])
    }
    if (items !== undefined) walk(items, [...path, '*'])
  }
  walk(z.toJSONSchema(schema, { target: 'draft-2020-12', io: 'input', unrepresentable: 'any' }), [])
  return pointers
}
