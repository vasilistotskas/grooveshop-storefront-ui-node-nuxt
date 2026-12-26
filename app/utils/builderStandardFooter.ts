import el from '~/builder/labels/el.json'
import en from '~/builder/labels/en.json'
import { DEFAULT_LOCALE } from '~~/i18n/locales'

/** The words of the standard footer in every language, by their key in the locale files, which `builderStandardFooter.spec.ts` holds them to: a page loads the words of one. */
const WORDS: Readonly<Record<string, Readonly<Record<string, string>>>> = { el: el.standardFooter, en: en.standardFooter }

/**
 * The footer as a store of the design `design` that saved none has it: its
 * standard columns (`standardFooterColumns`) as nodes a merchant can edit, in
 * every language. Links to what the store has switched off are among them,
 * hidden as any menu's are, so turning a feature on brings its link.
 */
export function builderStandardFooter(anchor: string, blocks: ReadonlyMap<string, BlockDefinition>, design: string | null | undefined): BuilderWorkingCopy {
  const translations: BuilderWorkingCopy['i18n'] = {}
  /** A node with these words as its label, its translations kept under its id. */
  const labelled = (type: string, id: string, label: string, settings: Record<string, unknown> = {}): BuilderNode => {
    for (const [locale, words] of Object.entries(WORDS)) {
      if (locale !== DEFAULT_LOCALE) (translations[locale] ??= {})[id] = { '/label': words[label]! }
    }
    return { type: `${type}@${blocks.get(type)!.version}`, settings: { label: WORDS[DEFAULT_LOCALE]![label]!, ...settings } }
  }
  const holding = (node: BuilderNode, children: [string, BuilderNode][]): BuilderNode =>
    ({ ...node, blocks: Object.fromEntries(children), blockOrder: children.map(([id]) => id) })

  const columns = standardFooterColumns(design).map(({ label, links }, column): [string, BuilderNode] => {
    const id = `${anchor}_${column + 1}`
    return [id, holding(labelled('footer_column', id, label), links.map((link, index): [string, BuilderNode] => {
      const linkId = `${id}_${index + 1}`
      return [linkId, labelled('nav_link', linkId, link.label, { to: standardFooterTarget(link) })]
    }))]
  })
  return { draft: { sections: { [anchor]: holding(standardNode(anchor, anchor, blocks), columns) }, order: [anchor] }, i18n: translations }
}
