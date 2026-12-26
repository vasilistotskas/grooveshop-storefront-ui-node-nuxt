import * as z from 'zod'

import type { SettingsPointer } from '../types/builder'
import { formatPointer } from './pointers'

/**
 * The JSON pointers, within a block's settings, of every setting whose JSON
 * Schema `marks` picks out (`*` stands for every list entry). What is inside
 * a marked setting is not searched for more of its kind.
 */
export function markedPointers(schema: z.ZodObject, marks: (schema: Readonly<Record<string, unknown>>) => boolean): SettingsPointer[] {
  const pointers: SettingsPointer[] = []
  const walk = (node: unknown, path: readonly string[]): void => {
    if (typeof node !== 'object' || node === null) return
    const schemaNode = node as Record<string, unknown>
    if (marks(schemaNode)) {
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
