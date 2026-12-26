/**
 * The text a preset starts with, by the setting's path (`heading`,
 * `prompt.title`): what the store's editor labels hold for it in the
 * language a draft is written in (`presets.<type>.<preset>`).
 */
export type BuilderPresetText = (type: string, preset: string) => Readonly<Record<string, string>> | undefined

/**
 * A new node `id` of `definition` as its preset `presetId` has it: the preset's
 * settings with its text filled in (`text`), its child blocks, each from its
 * own type's default preset, so a container arrives with something in it, and
 * every static part (`static`) from its block's default preset, under its
 * derived id, saying nothing until the merchant writes it (`asPart`: neither
 * the preset's text nor what an added block starts with, `editor.starts`) but
 * what its parent's preset says for it (`trigger.label`, by its slot). Every other node gets a fresh id (`newId`). What comes back is a
 * node a draft save accepts: `test/unit/app/builder/presets.spec.ts` holds
 * every block's default preset to that.
 */
export function builderPresetNode(
  definition: BlockDefinition,
  presetId: string,
  blocks: ReadonlyMap<string, BlockDefinition>,
  text: BuilderPresetText,
  id: string,
  newId: () => string,
  asPart = false,
): BuilderNode {
  const preset = definition.presets?.find(({ id }) => id === presetId)
  const settings = structuredClone({ ...(!asPart && definition.editor.starts), ...preset?.settings }) as Record<string, unknown>
  const slotOf = (path: string) => Object.keys(definition.static).find(slot => path.startsWith(`${slot}.`))
  const texts = Object.entries(asPart ? {} : text(definition.type, presetId) ?? {})
  for (const [path, value] of texts) if (!slotOf(path)) setPath(settings, path, value)
  const node: BuilderNode = { type: `${definition.type}@${definition.version}`, settings }
  const children = (preset?.blocks ?? []).flatMap((child) => {
    const childDefinition = blocks.get(child.type)
    if (!childDefinition) return []
    const childId = newId()
    const built = builderPresetNode(childDefinition, BUILDER_DEFAULT_PRESET, blocks, text, childId, newId)
    return [[childId, child.settings ? { ...built, settings: { ...built.settings, ...structuredClone(child.settings) } } : built] as const]
  })
  for (const [slot, type] of Object.entries(definition.static)) {
    const partDefinition = blocks.get(type)
    const partId = staticChildId(id, slot)
    if (!partDefinition) continue
    const part = builderPresetNode(partDefinition, BUILDER_DEFAULT_PRESET, blocks, text, partId, newId, true)
    for (const [path, value] of texts) if (slotOf(path) === slot) setPath(part.settings, path.slice(slot.length + 1), value)
    children.push([partId, part])
  }
  if (children.length > 0) {
    node.blocks = Object.fromEntries(children)
    node.blockOrder = children.map(([id]) => id)
  }
  return node
}

function setPath(settings: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.')
  let cursor = settings
  for (const key of keys.slice(0, -1)) {
    const next = cursor[key]
    cursor = (cursor[key] = typeof next === 'object' && next !== null && !Array.isArray(next) ? next : {}) as Record<string, unknown>
  }
  cursor[keys.at(-1)!] = value
}

/**
 * The elements of the library by what they are for, in the order it shows the
 * groups. Every element that may stand among others (in a free section, a
 * card, a section's open slot) or in a form is in one; a part of one element only (a row of
 * a table) is in none. A section has its category instead
 * (`BUILDER_BLOCK_CATEGORIES`).
 */
export const BUILDER_ELEMENT_GROUPS = {
  text: ['text', 'badge', 'alert', 'empty', 'chat_message', 'chat_shimmer', 'kbd'],
  actions: ['button', 'field_group', 'link'],
  pictures: ['image', 'color_mode_image', 'icon', 'avatar', 'avatar_group', 'color_mode_avatar', 'user', 'chip', 'page_logos'],
  arrange: ['container', 'card', 'page_grid', 'page_columns', 'page_section', 'page_feature', 'carousel', 'marquee', 'separator'],
  reveal: ['page_list', 'accordion', 'tabs', 'stepper', 'timeline', 'tree'],
  windows: ['modal', 'slideover', 'popover', 'dropdown_menu', 'collapsible'],
  figures: ['table', 'chart', 'progress', 'progress_group', 'pricing_plans'],
  forms: ['form', 'input', 'textarea', 'radio_group', 'select', 'checkbox_group', 'checkbox', 'input_number', 'input_date', 'input_time', 'input_rating'],
  store_data: ['blog_posts', 'store_menu', 'page_contents', 'page_trail', 'search', 'language_select'],
} as const satisfies Record<string, readonly string[]>
export type BuilderElementGroup = keyof typeof BUILDER_ELEMENT_GROUPS

export const BUILDER_ELEMENT_GROUP_NAMES = Object.keys(BUILDER_ELEMENT_GROUPS) as BuilderElementGroup[]

/** The group an element is listed under, or none for a part of one element only. */
export const builderElementGroup = (type: string): BuilderElementGroup | undefined => BUILDER_ELEMENT_GROUP_NAMES.find(group => (BUILDER_ELEMENT_GROUPS[group] as readonly string[]).includes(type))

/** What a block of the library is found by, each as the words of a text. */
export interface BuilderLibraryTexts {
  /** Its names, in every language of the editor. */
  names: readonly string[]
  /** Other words people use for it, in every language. */
  words: readonly string[]
  /** What it is, in a line, in every language. */
  descriptions: readonly string[]
}

/** Small words that join others and say nothing of what is looked for, as `foldText` writes them. */
const LINKING_WORDS = new Set([
  'ο', 'η', 'το', 'οι', 'τα', 'του', 'της', 'των', 'τον', 'την', 'τους', 'τις', 'ενας', 'μια', 'ενα', 'ενος', 'μιας',
  'και', 'κι', 'με', 'σε', 'για', 'απο', 'που', 'να', 'στο', 'στη', 'στον', 'στην', 'στα', 'στους', 'στις',
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'with', 'to', 'in', 'on', 'by', 'from', 'at',
])

/** `text` without its linking words, or as it is when it holds nothing else (one of them may be the start of a word being typed). */
function withoutLinkingWords(text: string): string {
  const words = text.split(/\s+/).filter(Boolean)
  const telling = words.filter(word => !LINKING_WORDS.has(foldText(word)))
  return (telling.length > 0 ? telling : words).join(' ')
}

/** The texts of a block as the search compares them: worked out once, not at every letter typed. */
export interface BuilderLibraryTerms {
  /** Each name whole, without its linking words. */
  whole: readonly (readonly string[])[]
  names: readonly string[]
  words: readonly string[]
  described: readonly string[]
  /** All of them. */
  terms: readonly string[]
}

export function builderLibraryTerms(texts: BuilderLibraryTexts): BuilderLibraryTerms {
  const names = texts.names.flatMap(builderSearchTerms)
  const words = texts.words.flatMap(builderSearchTerms)
  const described = texts.descriptions.flatMap(builderSearchTerms)
  return { whole: texts.names.map(name => builderSearchTerms(withoutLinkingWords(name))), names, words, described, terms: [...names, ...words, ...described] }
}

const sameTerms = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((term, at) => term === b[at])

/**
 * The entries every word of `query` finds in their texts, its linking words
 * aside: first the one whose whole name was typed, then the closest, else in
 * their own order. A word counts for the best place it is found in: whole in a
 * name, whole in another word for it, the start of a name, whole in the
 * description, the start of any other. So «κουμπί» finds «Κουμπί» before
 * «Ενωμένα κουμπιά», and «κενή ενότητα» the free section before «Κεντρική
 * ενότητα», which only starts the same.
 */
export function searchBuilderLibrary<T extends BuilderLibraryTerms>(entries: readonly T[], query: string): readonly T[] {
  return searchByBuilderTerms(entries, withoutLinkingWords(query), ({ whole, names, words, described }, wanted) => [
    whole.some(name => sameTerms(name, wanted)) ? 0 : 1,
    wanted.reduce((sum, word) => {
      const places = [names.includes(word), words.includes(word), names.some(name => name.startsWith(word)), described.includes(word), true]
      return sum + places.indexOf(true)
    }, 0),
  ])
}
