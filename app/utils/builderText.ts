import { DEFAULT_LOCALE } from '~~/i18n/locales'

/**
 * A text of a page as the canvas asks for it, to be typed over where it is
 * drawn: which setting may be, what is stored for it, and what the editor
 * takes back. The canvas names a node and a pointer and sends what was typed;
 * nothing of that is believed, it is held against the block's own schema here.
 */

/**
 * How long a text may be in a node with these settings: what its field says,
 * or less where the block's schema has a rule of its settings together (a
 * hero's subheading is shorter in every layout but one). The schema itself is
 * asked, with a text as long as the field takes, so no such rule is known here.
 */
function lengthTaken(definition: BlockDefinition, settings: Readonly<Record<string, unknown>>, { pointer, path, maxLength }: BuilderTextField): number | undefined {
  if (maxLength === undefined) return undefined
  const asked = builderTranslatedSettings(settings, { [pointer]: 'x'.repeat(maxLength) })
  const issuesOf = (read: Record<string, unknown>) => definition.schema.safeParse(read).error?.issues ?? []
  const isOwn = (issue: { path: PropertyKey[] }) => issue.path.join('.') === path
  let issues = issuesOf(asked)
  // A rule of the settings together is read only once each is right by itself.
  const wrong = new Set(issues.filter(issue => !isOwn(issue)).map(issue => String(issue.path[0])))
  if (wrong.size > 0) issues = issuesOf(Object.fromEntries(Object.entries(asked).filter(([key]) => !wrong.has(key))))
  return Math.min(maxLength, ...issues.flatMap(issue => isOwn(issue) && issue.code === 'too_big' ? [Number(issue.maximum)] : []))
}

/**
 * The setting at `pointer` of a node when it is a plain text the block says is
 * translatable, as long as the node takes it now in `locale`; or nothing:
 * another setting, rich text, a node that is gone or a block this build does
 * not define.
 */
export function builderTextField(copy: BuilderWorkingCopy, nodeId: string, pointer: SettingsPointer, locale: string, blocks: ReadonlyMap<string, BlockDefinition>): BuilderTextField | undefined {
  const node = findBuilderNode(copy.draft, nodeId)
  const definition = node && blocks.get(builderBlockType(node))
  if (!node || !definition?.translatable.includes(pointer)) return undefined
  const field = flattenSettingsFields(builderSettingsFields(definition))
    .find((field): field is BuilderTextField => field.pointer === pointer && (field.kind === 'text' || field.kind === 'textarea'))
  return field && { ...field, maxLength: lengthTaken(definition, builderTranslatedSettings(node.settings, copy.i18n[locale]?.[nodeId]), field) }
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
