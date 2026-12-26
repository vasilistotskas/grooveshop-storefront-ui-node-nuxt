import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'
import { DEFAULT_LOCALE } from '~~/i18n/locales'

/** The words of the standard header and footer in every language, by the key the pages know them by. */
export type StandardGroupWords = Readonly<Record<string, Readonly<Record<string, string>>>>

/** The build's own, which `builderStandardGroups.spec.ts` holds to the pages': a page loads the words of one language. */
const WORDS: StandardGroupWords = { el: el.standardGroups, en: en.standardGroups }

/** The languages the standard words are written in. */
export const STANDARD_GROUP_LOCALES: readonly string[] = Object.keys(WORDS)

/** The words that are a component's own text; the others are the app's (`GLOBAL_TEXT_NAMESPACE`). */
const OWN_TEXTS: Readonly<Record<string, string>> = { loyalty: 'components/Chrome/Navbar' }

/**
 * The words as the store's pages have them: its own, from its texts in each
 * language (`GET /api/texts/overrides`), over the build's. `render` draws a
 * text as a page does, since a store writes it in the message syntax.
 */
export function standardGroupWords(texts: Readonly<Record<string, TextOverrides>>, render: (text: string) => string): StandardGroupWords {
  return Object.fromEntries(Object.entries(WORDS).map(([locale, words]) => [locale, Object.fromEntries(Object.entries(words).map(([key, word]) => {
    const namespace = OWN_TEXTS[key] ?? GLOBAL_TEXT_NAMESPACE
    const text = isLockedText(namespace, key) ? undefined : texts[locale]?.[namespace]?.[key]
    return [key, text === undefined ? word : render(text)]
  }))]))
}

/** Writes labelled nodes, and keeps their translations by id. */
function labelledNodes(blocks: ReadonlyMap<string, BlockDefinition>, storeWords: StandardGroupWords) {
  const i18n: BuilderWorkingCopy['i18n'] = {}
  const labelled = (type: string, id: string, label: string, settings: Record<string, unknown> = {}): BuilderNode => {
    for (const [locale, words] of Object.entries(storeWords)) {
      if (locale !== DEFAULT_LOCALE) (i18n[locale] ??= {})[id] = { '/label': words[label]! }
    }
    return { type: `${type}@${blocks.get(type)!.version}`, settings: { label: storeWords[DEFAULT_LOCALE]![label]!, ...settings } }
  }
  return { i18n, labelled }
}

/** A node with these children, in their order; one with none holds no list. */
const holding = (node: BuilderNode, children: [string, BuilderNode][]): BuilderNode =>
  children.length > 0 ? { ...node, blocks: Object.fromEntries(children), blockOrder: children.map(([id]) => id) } : node

/** A group of its working part `anchor` alone, with these children. */
const groupOf = (anchor: string, blocks: ReadonlyMap<string, BlockDefinition>, children: [string, BuilderNode][]): BuilderDocument =>
  ({ sections: { [anchor]: holding(standardNode(anchor, anchor, blocks), children) }, order: [anchor] })

/**
 * The header as a store of the design `design` that saved none has it: its
 * standard links (`standardHeaderLinks`) as nodes a merchant can edit, in every
 * language and in the store's own words (`standardGroupWords`). Links to what the store has switched off are among them, hidden as
 * any menu's are, so turning a feature on brings its link.
 */
export function builderStandardHeader(anchor: string, blocks: ReadonlyMap<string, BlockDefinition>, design: string | null | undefined, words: StandardGroupWords): BuilderWorkingCopy {
  const { i18n, labelled } = labelledNodes(blocks, words)
  const links = standardHeaderLinks(design).map(({ label, route }, index): [string, BuilderNode] => {
    const id = `${anchor}_${index + 1}`
    return [id, labelled('nav_link', id, label, { to: { route } })]
  })
  return { draft: groupOf(anchor, blocks, links), i18n }
}

/** The footer in the same way: its standard columns (`standardFooterColumns`), each with its links. */
export function builderStandardFooter(anchor: string, blocks: ReadonlyMap<string, BlockDefinition>, design: string | null | undefined, words: StandardGroupWords): BuilderWorkingCopy {
  const { i18n, labelled } = labelledNodes(blocks, words)
  const columns = standardFooterColumns(design).map(({ label, links }, column): [string, BuilderNode] => {
    const id = `${anchor}_${column + 1}`
    return [id, holding(labelled('footer_column', id, label), links.map((link, index): [string, BuilderNode] => {
      const linkId = `${id}_${index + 1}`
      return [linkId, labelled('nav_link', linkId, link.label, { to: standardFooterTarget(link) })]
    }))]
  })
  return { draft: groupOf(anchor, blocks, columns), i18n }
}
