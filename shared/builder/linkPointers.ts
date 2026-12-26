import type * as z from 'zod'

import { LINK_SCHEMA_MARKER } from '../constants/builder'
import type { SettingsPointer } from '../types/builder'
import { markedPointers } from './markedPointers'

/**
 * The JSON pointers, within a block's settings, of every link setting its
 * schema holds (`builderField.link()` marks them): `/ctaLink`,
 * `/prompt/ctaLink`, `/slides/*` for a list of links. `*` stands for every
 * list entry, as in the catalogue's other pointers.
 *
 * Read from the schema itself, never written out beside it, so a block
 * cannot gain a link setting that Django does not check. A setting JSON
 * Schema cannot state is not this function's to refuse (it holds no link);
 * the catalogue refuses it.
 */
export const linkPointers = (schema: z.ZodObject): SettingsPointer[] => markedPointers(schema, setting => setting[LINK_SCHEMA_MARKER] === true)
