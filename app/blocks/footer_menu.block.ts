import * as z from 'zod'

/**
 * The store's footer, the working part of the footer group (`groupAnchor`):
 * its columns of links, and around them what each design draws there. What a
 * store may leave out is a setting, absent while it shows. What the law or a
 * shopper needs on every page is none, so no document can hide it: the
 * seller's identity and contact details, the withdrawal link, the legal texts
 * (`withLegalLinks`), the consent settings and the EU funding banner.
 */
export default defineBlock({
  type: 'footer_menu',
  purpose: `The store's footer, at the foot of its pages: columns of links, with the store's logo and line, newsletter form, social networks, opening hours, ways to pay, language and colour controls around them. The footer group holds it exactly once and always shown; it can be moved among the group's other sections, never hidden or removed. The seller's legal details, the withdrawal link, the terms, privacy and cookie texts and the consent settings are always in it; a setting leaves out each of the other parts, but the language and colour controls stay while the header leaves them out. With no columns it shows the standard links.`,
  version: 1,
  kinds: ['section'],
  schema: z.object({
    hideIntro: builderField.boolean().optional(),
    hideNewsletter: builderField.boolean().optional(),
    hideSocials: builderField.boolean().optional(),
    hideHours: builderField.boolean().optional(),
    hidePayments: builderField.boolean().optional(),
    hideLanguages: builderField.boolean().optional(),
    hideColorMode: builderField.boolean().optional(),
  }),
  groups: ['footer'],
  children: { allowed: ['footer_column'] },
  childList: { footer_column: 'columns' },
  presets: [{ id: BUILDER_DEFAULT_PRESET, blocks: Array.from({ length: 2 }, () => ({ type: 'footer_column' })) }],
  editor: {
    category: 'navigation',
    designSettings: {
      webside: ['hideIntro', 'hideNewsletter', 'hideSocials', 'hideHours', 'hidePayments'],
      ekfyseosfyteias: ['hideIntro', 'hideSocials', 'hideHours'],
    },
  },
})
