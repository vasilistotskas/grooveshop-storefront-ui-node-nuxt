import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'
import { DEFAULT_LOCALE } from '~~/i18n/locales'

/** The words of the standard header and footer in every language, by the key the pages know them by, which `builderStandardGroups.spec.ts` holds them to: a page loads the words of one. */
const WORDS: Readonly<Record<string, Readonly<Record<string, string>>>> = { el: el.standardGroups, en: en.standardGroups }

/** Writes labelled nodes, and keeps their translations by id. */
function labelledNodes(blocks: ReadonlyMap<string, BlockDefinition>) {
  const i18n: BuilderWorkingCopy['i18n'] = {}
  const labelled = (type: string, id: string, label: string, settings: Record<string, unknown> = {}): BuilderNode => {
    for (const [locale, words] of Object.entries(WORDS)) {
      if (locale !== DEFAULT_LOCALE) (i18n[locale] ??= {})[id] = { '/label': words[label]! }
    }
    return { type: `${type}@${blocks.get(type)!.version}`, settings: { label: WORDS[DEFAULT_LOCALE]![label]!, ...settings } }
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
 * language. Links to what the store has switched off are among them, hidden as
 * any menu's are, so turning a feature on brings its link.
 */
export function builderStandardHeader(anchor: string, blocks: ReadonlyMap<string, BlockDefinition>, design: string | null | undefined): BuilderWorkingCopy {
  const { i18n, labelled } = labelledNodes(blocks)
  const links = standardHeaderLinks(design).map(({ label, route }, index): [string, BuilderNode] => {
    const id = `${anchor}_${index + 1}`
    return [id, labelled('nav_link', id, label, { to: { route } })]
  })
  return { draft: groupOf(anchor, blocks, links), i18n }
}

/** The footer in the same way: its standard columns (`standardFooterColumns`), each with its links. */
export function builderStandardFooter(anchor: string, blocks: ReadonlyMap<string, BlockDefinition>, design: string | null | undefined): BuilderWorkingCopy {
  const { i18n, labelled } = labelledNodes(blocks)
  const columns = standardFooterColumns(design).map(({ label, links }, column): [string, BuilderNode] => {
    const id = `${anchor}_${column + 1}`
    return [id, holding(labelled('footer_column', id, label), links.map((link, index): [string, BuilderNode] => {
      const linkId = `${id}_${index + 1}`
      return [linkId, labelled('nav_link', linkId, link.label, { to: standardFooterTarget(link) })]
    }))]
  })
  return { draft: groupOf(anchor, blocks, columns), i18n }
}
