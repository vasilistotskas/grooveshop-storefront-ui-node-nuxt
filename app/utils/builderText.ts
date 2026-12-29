import { DEFAULT_LOCALE } from '~~/i18n/locales'

/**
 * A text of a page as the canvas asks for it, to be typed over where it is
 * drawn: which setting may be, what is stored for it, and what the editor
 * takes back. The canvas names a node and a pointer and sends what was typed;
 * nothing of that is believed, it is held against the block's own schema here.
 */

/**
 * The setting at `pointer` of a node when it is a plain text the block says is
 * translatable, or nothing: another setting, rich text, a node that is gone or
 * a block this build does not define.
 */
export function builderTextField(copy: BuilderWorkingCopy, nodeId: string, pointer: SettingsPointer, blocks: ReadonlyMap<string, BlockDefinition>): BuilderTextField | undefined {
  const node = findBuilderNode(copy.draft, nodeId)
  const definition = node && blocks.get(builderBlockType(node))
  if (!definition?.translatable.includes(pointer)) return undefined
  return flattenSettingsFields(builderSettingsFields(definition))
    .find((field): field is BuilderTextField => field.pointer === pointer && (field.kind === 'text' || field.kind === 'textarea'))
}

/** What is stored for that text in `locale`, empty where nothing is: in a language other than the draft's, its translation alone. */
export function builderTextValue(copy: BuilderWorkingCopy, nodeId: string, pointer: SettingsPointer, locale: string): string {
  const settings = findBuilderNode(copy.draft, nodeId)?.settings ?? {}
  const value = locale === DEFAULT_LOCALE ? settingAtKeys(settings, parsePointer(pointer)) : builderTranslationAt(copy, locale, nodeId, pointer)
  return typeof value === 'string' ? value : ''
}

/** Whether a text of the field may be `value`: no longer than its schema says, and in one line where its control has one. */
export const builderTextTaken = (field: BuilderTextField, value: string): boolean =>
  value.length <= (field.maxLength ?? Number.POSITIVE_INFINITY) && (field.kind === 'textarea' || !/[\n\r]/.test(value))
