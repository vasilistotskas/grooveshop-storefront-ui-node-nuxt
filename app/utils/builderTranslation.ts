import { DEFAULT_LOCALE } from '~~/i18n/locales'

/**
 * A document's translations, as the page editor writes them: the overlay of
 * a working copy (`i18n[locale][node id][pointer]`, `BuilderOverlay`) holds
 * the text of each translatable setting (a block's `translatable` pointers)
 * in a language other than the draft's, which is the platform's default
 * language (`DEFAULT_LOCALE`, Django's `PARLER_DEFAULT_LANGUAGE_CODE`). A
 * setting with no entry falls back to the draft's text, as the published
 * pages read it. Layout is never per language: only these settings are.
 */

/** Whether a value says nothing: no value, an empty text or an empty list, which a setting holds as absent. */
const isEmptyValue = (value: unknown): boolean =>
  value === undefined || value === '' || (Array.isArray(value) && value.length === 0)

/** A setting's value in the settings object by its pointer (`/prompt/title`). */
function valueAtPointer(settings: Readonly<Record<string, unknown>>, pointer: SettingsPointer): unknown {
  return settingAtKeys(settings, parsePointer(pointer))
}

/** A node's translation of the setting at `pointer` in `locale`, when it has one. */
export function builderTranslationAt(copy: BuilderWorkingCopy, locale: string, nodeId: string, pointer: SettingsPointer): unknown {
  return copy.i18n[locale]?.[nodeId]?.[pointer]
}

/**
 * The copy with a node's translation of one setting set, or taken out with
 * an empty value (the setting then falls back to the draft's text). A node
 * or a language left with no translation goes with it.
 */
export function setNodeTranslation(copy: BuilderWorkingCopy, locale: string, nodeId: string, pointer: SettingsPointer, value: unknown): BuilderWorkingCopy {
  const next = structuredClone(copy)
  const without = <Value>(map: Readonly<Record<string, Value>>, key: string): Record<string, Value> =>
    Object.fromEntries(Object.entries(map).filter(([name]) => name !== key))
  const current = next.i18n[locale]?.[nodeId] ?? {}
  const entries = isEmptyValue(value) ? without(current, pointer) : { ...current, [pointer]: structuredClone(value) }
  const otherNodes = without(next.i18n[locale] ?? {}, nodeId)
  const nodes = Object.keys(entries).length === 0 ? otherNodes : { ...otherNodes, [nodeId]: entries }
  next.i18n = Object.keys(nodes).length === 0 ? without(next.i18n, locale) : { ...next.i18n, [locale]: nodes }
  return next
}

/**
 * The copy with a node's setting written in `locale`: the draft's own in the
 * draft's language (`DEFAULT_LOCALE`), a translation of it in any other. How
 * the settings form and the canvas write a value.
 */
export function writeNodeSetting(copy: BuilderWorkingCopy, locale: string, nodeId: string, path: string, value: unknown): BuilderWorkingCopy {
  return locale === DEFAULT_LOCALE
    ? setNodeSetting(copy, nodeId, path, value)
    : setNodeTranslation(copy, locale, nodeId, formatPointer(path.split('.')) as SettingsPointer, value)
}

/**
 * A node's settings as a language reads them: the draft's, with each
 * translation it has in place of the draft's text. What the form checks
 * against the block's schema while a language is edited.
 */
export function builderTranslatedSettings(settings: Readonly<Record<string, unknown>>, translations: Readonly<Record<string, unknown>> | undefined): Record<string, unknown> {
  const merged = structuredClone(settings) as Record<string, unknown>
  for (const [pointer, value] of Object.entries(translations ?? {})) {
    const keys = parsePointer(pointer)
    let target = merged
    for (const key of keys.slice(0, -1)) {
      const child = target[key]
      target = (target[key] = typeof child === 'object' && child !== null && !Array.isArray(child) ? child : {}) as Record<string, unknown>
    }
    target[keys.at(-1)!] = value
  }
  return merged
}

/**
 * A node's translations into one language, once its block's upgrades have run,
 * by node id: the node's own, and those of the static parts an upgrade made
 * (a setting it moved into a part takes its translations along). What a
 * language reads is the upgrade of its own settings, so a translation follows
 * whatever an upgrade does to its setting (a rename, a merge, a move into a
 * part, the setting taken out) and no upgrade has to state it. An entry is kept
 * where the language reads something other than the draft's upgraded text, or
 * where the node already translated that setting; a new entry that only
 * repeats the draft's text is left out, since the setting falls back to that
 * text anyway. A node left with no entry is left out. Django does the same
 * when it writes the upgrades into what is stored
 * (`src/builder/block_upgrades.py`), held to `upgrade-cases.json`.
 */
export function upgradeNodeTranslations(
  node: BuilderNode,
  id: string,
  definition: Pick<BlockDefinition, 'type' | 'version' | 'upgrade' | 'translatable'>,
  translations: Readonly<Record<string, unknown>>,
  blocks: ReadonlyMap<string, Pick<BlockDefinition, 'type' | 'version' | 'upgrade' | 'translatable'>>,
): Readonly<Record<string, Readonly<Record<string, unknown>>>> {
  const upgraded = upgradeNode(node, definition, id)
  if (upgraded === node) return { [id]: translations }
  const translated = upgradeNode({ ...node, settings: builderTranslatedSettings(node.settings, translations) }, definition, id)
  const moved = (pointers: readonly SettingsPointer[], read: BuilderNode, draft: BuilderNode | undefined, kept: Readonly<Record<string, unknown>>) =>
    Object.fromEntries(pointers.flatMap((pointer) => {
      const value = valueAtPointer(read.settings, pointer)
      const repeatsDraft = JSON.stringify(value) === JSON.stringify(draft && valueAtPointer(draft.settings, pointer))
      return isEmptyValue(value) || (repeatsDraft && !(pointer in kept)) ? [] : [[pointer, value]]
    }))
  const made = Object.entries(translated.blocks ?? {}).filter(([childId]) => !node.blocks?.[childId])
  return Object.fromEntries([
    [id, moved(definition.translatable, translated, upgraded, translations)] as const,
    // A part is made at the version its step was written for; its block's
    // translatable settings are read at the block's current one.
    ...made.flatMap(([childId, child]) => {
      const part = blocks.get(builderBlockType(child))
      const draft = upgraded.blocks?.[childId]
      return part ? [[childId, moved(part.translatable, upgradeNode(child, part, childId), draft && upgradeNode(draft, part, childId), {})] as const] : []
    }),
  ].filter(([, entries]) => Object.keys(entries).length > 0))
}

/**
 * How many settings of a document still need a translation into `locale`:
 * every translatable setting of every node that has text in the draft and
 * none in that language. A block this build does not define counts nothing.
 *
 * Every setting it counts is one the settings form offers in any design: a
 * setting the store's design does not draw (`editor.designSettings`) is in
 * the form, in its own group, exactly while it holds a value in the draft,
 * and one that holds none is not counted here either.
 */
export function builderMissingTranslations(copy: BuilderWorkingCopy, locale: string, blocks: ReadonlyMap<string, BlockDefinition>): number {
  const count = (order: readonly string[], map: Readonly<Record<string, BuilderNode>>): number => order.reduce((total, id) => {
    const node = map[id]
    if (!node) return total
    const definition = blocks.get(builderBlockType(node))
    const missing = (definition?.translatable ?? []).filter(pointer =>
      !isEmptyValue(valueAtPointer(node.settings, pointer)) && isEmptyValue(builderTranslationAt(copy, locale, id, pointer))).length
    return total + missing + count(node.blockOrder ?? [], node.blocks ?? {})
  }, 0)
  return count(copy.draft.order, copy.draft.sections)
}

/**
 * What a settings form needs while a language other than the draft's is
 * edited: the draft's settings, which an untranslated field shows and falls
 * back to, and which settings are translatable (the others are the same in
 * every language, so they are shown and not changed).
 */
export interface BuilderSettingsTranslation {
  fallback: Readonly<Record<string, unknown>>
  translatable: ReadonlySet<SettingsPointer>
}
