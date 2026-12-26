/**
 * What the section groups drawn on every page (`group:header`, `group:footer`)
 * hold besides the sections whose own `groups` name them.
 *
 * - `anchor`: the group's working part, by block type, as a page has one
 *   (`PAGE_ANCHORS`). The storefront always draws it once, whatever the store
 *   saved, and Django keeps it in the document once and shown. The header's
 *   (`header_menu`) holds the ways through the store: its logo, menu, search,
 *   account and cart. The footer's (`footer_menu`) holds what the law and the
 *   shopper need on every page: the seller's identity and contact details, the
 *   way to withdraw, the legal texts and the consent settings. None of them is
 *   a setting.
 * - `accepts`: sections a page takes too, which their own `groups` cannot say:
 *   a block that names a group lives only there.
 *
 * The catalogue tells Django (`groupAnchors`, `groupDefaults`, `groupAccepts`).
 */
const SECTION_GROUPS = {
  header: { anchor: 'header_menu', accepts: ['free_section'] },
  footer: { anchor: 'footer_menu', accepts: ['free_section'] },
} as const satisfies Readonly<Record<string, { anchor: string, accepts: readonly string[] }>>

export type AnchoredGroup = keyof typeof SECTION_GROUPS

export const ANCHORED_GROUPS = Object.keys(SECTION_GROUPS) as AnchoredGroup[]

/** Whether a section group has a working part of its own. */
export const isAnchoredGroup = (group: string | undefined): group is AnchoredGroup => group !== undefined && Object.hasOwn(SECTION_GROUPS, group)

/** The working part of a section group, or `undefined` for one without. */
export function groupAnchor(group: AnchoredGroup): string
export function groupAnchor(group: string): string | undefined
export function groupAnchor(group: string): string | undefined {
  return isAnchoredGroup(group) ? SECTION_GROUPS[group].anchor : undefined
}

/** The sections a group takes though their blocks do not name it. */
export function groupAccepts(group: string): readonly string[] {
  return isAnchoredGroup(group) ? SECTION_GROUPS[group].accepts : []
}
