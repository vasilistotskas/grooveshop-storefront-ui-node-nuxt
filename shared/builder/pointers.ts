import type { SettingsPointer } from '../types/builder'

/**
 * JSON pointers into a block's settings (RFC 6901), matching Django's
 * `src/builder/pointers.py` (`parse`, `format_path`).
 *
 * `~1` decodes to `/` and `~0` decodes to `~` (in that order, so `~01` becomes
 * `~1`, never `/`). Encoding does the reverse (`~` -> `~0`, `/` -> `~1`).
 */

/** The decoded segments of an RFC 6901 JSON pointer (`''` -> `[]`, `'/a/b'` -> `['a', 'b']`). */
export function parsePointer(pointer: string): string[] {
  if (pointer === '') return []
  if (!pointer.startsWith('/')) {
    throw new Error(`not a JSON pointer: ${JSON.stringify(pointer)}`)
  }
  return pointer.slice(1).split('/').map(segment => segment.replaceAll('~1', '/').replaceAll('~0', '~'))
}

/** An RFC 6901 JSON pointer built from `segments` (`[]` -> `''`, `['a/b', 'c~d']` -> `'/a~1b/c~0d'`). */
export function formatPointer(segments: readonly [string | number, ...(string | number)[]] | readonly [...(string | number)[], string | number]): SettingsPointer
export function formatPointer(segments: readonly (string | number)[]): string
export function formatPointer(segments: readonly (string | number)[]): string {
  return segments.map(segment => `/${String(segment).replaceAll('~', '~0').replaceAll('/', '~1')}`).join('')
}
