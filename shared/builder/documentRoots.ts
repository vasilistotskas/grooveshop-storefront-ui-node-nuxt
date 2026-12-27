import * as z from 'zod'

import { BUILDER_PAGE_HEADING_MAX_LENGTH } from '../constants/builder'
import { themeActionShadesFor, themeDefaultsFor } from '../theme/defaults'
import { zThemeSettings } from '../theme/settings'
import { resolveDesign } from '../theme/design'
import type { StorefrontDesign } from '../theme/design'
import type { ThemeBandColour } from '../theme/settings'
import type { BuilderDocumentKind, ContrastMix, ContrastOptional, ContrastRule, ContrastSide, DocumentRoot, LocaleText } from '../types/builder'

/**
 * A page's own copy, written per language: its search-engine title,
 * description and keywords, whose length limits are the model's
 * (`SeoTranslationModel`), so a save the editor accepts is one the database
 * does; and its `heading`, the h1 a body draws where it would otherwise draw
 * the store's name (`BUILDER_HEADING_DOCUMENTS`). `hideTrail` leaves the
 * trail out of its top (`usePageTrail`). Every field is optional; an empty page
 * has none.
 */
const PAGE_ROOT: DocumentRoot = {
  schema: z.object({
    seoTitle: z.string().max(70).optional(),
    seoDescription: z.string().max(300).optional(),
    seoKeywords: z.string().max(255).optional(),
    heading: z.string().max(BUILDER_PAGE_HEADING_MAX_LENGTH).optional(),
    hideTrail: z.boolean().optional(),
  }),
  translatable: ['/seoTitle', '/seoDescription', '/seoKeywords', '/heading'],
}

/** The design whose CSS sits under its rules: `null` for a store with its own templates (webside), drawn by Nuxt UI's defaults. */
type ThemeDesign = StorefrontDesign | null

/**
 * The contrast the theme's colours must keep, per design: each rule names
 * the tokens that design really paints with, and only what a store can
 * change.
 *
 * - **A store with its own templates (webside)** paints text from the
 *   neutral scale, as Nuxt UI's defaults do: `--ui-text` is neutral 700, and
 *   200 in the dark, muted text 500 and 400, on `main.css`'s background of
 *   neutral 50, and 950 in the dark. Body text below 4.5:1 stops a publish
 *   (SC 1.4.3); muted text warns.
 * - **Groove Volt** paints its surfaces and text with its own fixed colours
 *   (`[data-design="volt"]` in `main.css`): design tokens, not the store's,
 *   so no rule guards the page, and they are the literals below.
 * - **Both**: `action` (`--ui-primary`) and `accent` (`--ui-secondary`),
 *   which fill buttons, links and focus rings, warn against 3:1 on the
 *   background (SC 1.4.11). The text ON them is `--ui-on-*`, picked per
 *   colour (`actionPair`, `readableTextOn`) at 4.5:1 or more, so it needs
 *   no rule.
 * - **Both**: `accent` also warns against 3:1 on the muted ground
 *   (`--ui-bg-muted`), where a band draws it as large text (`text-accent`):
 *   the newsletter band's accent heading, the showcase hero's accent line
 *   (SC 1.4.3, large text). The text paints `--ui-secondary-text`: the
 *   accent itself on a light ground (webside), else the accent mixed away
 *   from the ground (toward white on a dark one, toward black on Volt's light
 *   one), never closer to it. A rule names a colour and cannot mix one, so it
 *   checks the accent, and the text it holds is at least as far from the
 *   ground.
 * - **Both**: `accent` as small text (`accent-text-*`), 4.5:1 on the page
 *   and on the muted ground, a warning (SC 1.4.3): the showcase hero's
 *   eyebrow, rich-text links, the blog rail's category and most other
 *   `text-accent`. The 3:1 rules above stay, for the accent as a colour and
 *   as large text, so an accent fine for buttons warns only as small text.
 *   Each judges the text as `--ui-secondary-text` draws it: in the light
 *   scheme the accent itself on webside and darker on Volt (so the accent);
 *   in the dark scheme the accent mixed toward white in OKLab
 *   (`ACCENT_TEXT_DARK`), on webside the store's own neutral 950 and 900,
 *   which a picked neutral moves. The raw accent there would warn on both
 *   designs' default dark accents, whose text reads at 6:1 and more.
 * - **Both**: the grounds a store may give its bands, the muted one
 *   (`ground`) and the ink one (`ink`), each with the text the design writes
 *   on it: 4.5:1 or the publish stops for the text, a warning for the
 *   secondary text. A rule names what the design paints where the store sets
 *   none (`themeBandSides`), and names the ground first, so it is the ground
 *   that a refusal leads to and that a Fix moves; the secondary text moves only
 *   where the ground has no room (`fixContrast`). Text on ink is the dark scheme's on either page. The accent's rules
 *   on the muted ground read the store's ground too.
 * - **Both**: the soft tint of a band (`GROUNDS.soft` in `app/utils/bandGround.ts`),
 *   the store's muted ground washed with its primary in sRGB, under the text:
 *   4.5:1, a warning. A Fix moves the ground, and the text only where the ground has no room: under a white one
 *   the primary alone can be too much for a pale text.
 * - **No rule** for the bold look's accent heading (`--ds-accent-heading`)
 *   on a store with its own design: the theme computes it per scheme at
 *   4.5:1 or more on the page and the muted ground, the grounds below
 *   (`accentHeadingOn`, `shared/theme/compile.ts`, held to them by
 *   `compile.spec.ts`), so a rule on it could never warn.
 *
 * Each rule carries its name and what its Fix does in every language
 * (`RULE_TEXTS`): the catalogue is their one source, read by the theme panel,
 * the Publish dialog and Django, which names a refused publish with it.
 *
 * `test/unit/shared/builder/documentRoots.spec.ts` holds every token a rule
 * names to the stylesheet of its design, so a design that changes its
 * surfaces cannot leave a rule checking what it no longer paints.
 */
export function themeContrastRulesFor(design: ThemeDesign): readonly ContrastRule[] {
  const brand = (light: ContrastSide, dark: ContrastSide, muted: { light: ContrastSide, dark: ContrastSide }): ContrastRule[] => [
    rule('action', 'light', '/colors/light/action', light, 3, 'warning'),
    rule('action', 'dark', '/colors/dark/action', dark, 3, 'warning'),
    rule('accent', 'light', '/colors/light/accent', light, 3, 'warning'),
    rule('accent', 'dark', '/colors/dark/accent', dark, 3, 'warning'),
    rule('accent-muted', 'light', '/colors/light/accent', muted.light, 3, 'warning'),
    rule('accent-muted', 'dark', '/colors/dark/accent', muted.dark, 3, 'warning'),
    rule('accent-text', 'light', '/colors/light/accent', light, 4.5, 'warning'),
    rule('accent-text', 'dark', ACCENT_TEXT_DARK, dark, 4.5, 'warning'),
    rule('accent-text-muted', 'light', '/colors/light/accent', muted.light, 4.5, 'warning'),
    rule('accent-text-muted', 'dark', ACCENT_TEXT_DARK, muted.dark, 4.5, 'warning'),
  ]
  const { ground, ink } = themeBandSides(design)
  const bands = (text: Record<RuleScheme, ContrastSide>, muted: Record<RuleScheme, ContrastSide>): ContrastRule[] => [
    ...(['light', 'dark'] as const).flatMap(scheme => [
      rule('ground-text', scheme, ground[scheme], text[scheme], 4.5, 'error'),
      rule('ground-muted-text', scheme, ground[scheme], muted[scheme], 4.5, 'warning'),
      rule('soft-text', scheme, softTintSide(ground[scheme], scheme), text[scheme], 4.5, 'warning'),
    ]),
    ...(['light', 'dark'] as const).flatMap(scheme => [
      rule('ink-text', scheme, ink[scheme], text.dark, 4.5, 'error'),
      rule('ink-muted-text', scheme, ink[scheme], muted.dark, 4.5, 'warning'),
    ]),
  ]
  if (design === 'volt') return [...brand(VOLT_BACKGROUND.light, VOLT_BACKGROUND.dark, ground), ...bands(VOLT_TEXT, VOLT_MUTED_TEXT)]
  const light = '/colors/light/neutral/scale/50'
  const dark = '/colors/dark/neutral/scale/950'
  return [
    rule('body-text', 'light', '/colors/light/neutral/scale/700', light, 4.5, 'error'),
    rule('body-text', 'dark', '/colors/dark/neutral/scale/200', dark, 4.5, 'error'),
    rule('muted-text', 'light', '/colors/light/neutral/scale/500', light, 4.5, 'warning'),
    rule('muted-text', 'dark', '/colors/dark/neutral/scale/400', dark, 4.5, 'warning'),
    ...brand(light, dark, ground),
    ...bands(
      { light: '/colors/light/neutral/scale/700', dark: '/colors/dark/neutral/scale/200' },
      { light: '/colors/light/neutral/scale/500', dark: '/colors/dark/neutral/scale/400' },
    ),
  ]
}

/**
 * The grounds a store may give its bands, per scheme: its own, or what its
 * design paints without one. The muted one is the design's muted ground; ink is
 * the page of its dark scheme, on a light page and on a dark one.
 */
export function themeBandSides(design: ThemeDesign): Record<ThemeBandColour, Record<RuleScheme, ContrastOptional>> {
  const muted = design === 'volt' ? VOLT_MUTED_BACKGROUND : MUTED_BACKGROUND
  const dark = design === 'volt' ? VOLT_BACKGROUND.dark : '/colors/dark/neutral/scale/950'
  return {
    ground: { light: { pointer: '/colors/light/ground', fallback: muted.light }, dark: { pointer: '/colors/dark/ground', fallback: muted.dark } },
    ink: { light: { pointer: '/colors/light/ink', fallback: dark }, dark: { pointer: '/colors/dark/ink', fallback: dark } },
  }
}

/** How much of the primary 400 the soft tint has, per scheme, held to `GROUNDS.soft` by `documentRoots.spec.ts`. */
export const SOFT_TINT_PERCENT = { light: 30, dark: 12 } as const

/** The soft tint as the page mixes it over a muted `ground`, whose colour it is reported and fixed at. */
const softTintSide = (ground: ContrastOptional, scheme: RuleScheme): ContrastMix =>
  ({ mix: ground, toward: `/colors/${scheme}/primary/scale/400`, percent: SOFT_TINT_PERCENT[scheme], space: 'srgb' })

/** The scheme a rule judges, as its id ends and its name says it. */
type RuleScheme = 'light' | 'dark'

/** What the rules of each pair are called and what their Fix does; the scheme is added to the name (`rule`). */
const RULE_TEXTS = {
  'body-text': {
    label: { el: 'Κείμενο', en: 'Text' },
    fix: { el: 'Αλλάζει το χρώμα του κειμένου όσο χρειάζεται για να διαβάζεται στη σελίδα.', en: 'Changes the text colour just enough to read on the page.' },
  },
  'muted-text': {
    label: { el: 'Δευτερεύον κείμενο', en: 'Secondary text' },
    fix: { el: 'Αλλάζει το χρώμα του δευτερεύοντος κειμένου όσο χρειάζεται για να διαβάζεται στη σελίδα.', en: 'Changes the secondary text colour just enough to read on the page.' },
  },
  'action': {
    label: { el: 'Κουμπιά', en: 'Buttons' },
    fix: { el: 'Αλλάζει το χρώμα των κουμπιών όσο χρειάζεται για να ξεχωρίζουν από τη σελίδα.', en: 'Changes the button colour just enough to stand out from the page.' },
  },
  'accent': {
    label: { el: 'Έμφαση', en: 'Accent' },
    fix: { el: 'Αλλάζει το χρώμα έμφασης όσο χρειάζεται για να ξεχωρίζει από τη σελίδα.', en: 'Changes the accent colour just enough to stand out from the page.' },
  },
  'accent-muted': {
    label: { el: 'Έμφαση σε απαλό φόντο', en: 'Accent on the muted ground' },
    fix: { el: 'Αλλάζει το χρώμα έμφασης όσο χρειάζεται για να ξεχωρίζει από το απαλό φόντο.', en: 'Changes the accent colour just enough to stand out from the muted ground.' },
  },
  'accent-text': {
    label: { el: 'Έμφαση σε μικρό κείμενο', en: 'Accent as small text' },
    fix: { el: 'Αλλάζει το χρώμα έμφασης όσο χρειάζεται για να διαβάζεται και σε μικρό κείμενο στη σελίδα.', en: 'Changes the accent colour just enough for small text in it to read on the page.' },
  },
  'accent-text-muted': {
    label: { el: 'Έμφαση σε μικρό κείμενο, σε απαλό φόντο', en: 'Accent as small text on the muted ground' },
    fix: { el: 'Αλλάζει το χρώμα έμφασης όσο χρειάζεται για να διαβάζεται και σε μικρό κείμενο στο απαλό φόντο.', en: 'Changes the accent colour just enough for small text in it to read on the muted ground.' },
  },
  'ground-text': {
    label: { el: 'Κείμενο στο απαλό φόντο', en: 'Text on the muted ground' },
    fix: { el: 'Αλλάζει το απαλό φόντο όσο χρειάζεται για να διαβάζεται το κείμενο πάνω του.', en: 'Changes the muted ground just enough for the text on it to read.' },
  },
  'ground-muted-text': {
    label: { el: 'Δευτερεύον κείμενο στο απαλό φόντο', en: 'Secondary text on the muted ground' },
    fix: { el: 'Αλλάζει το απαλό φόντο όσο χρειάζεται για να διαβάζεται το δευτερεύον κείμενο πάνω του. Αν το φόντο δεν έχει περιθώριο, αλλάζει το δευτερεύον κείμενο.', en: 'Changes the muted ground just enough for the secondary text on it to read. If the ground has no room, it changes the secondary text.' },
  },
  'soft-text': {
    label: { el: 'Κείμενο στην απαλή απόχρωση', en: 'Text on the soft tint' },
    fix: { el: 'Αλλάζει το απαλό φόντο όσο χρειάζεται για να διαβάζεται το κείμενο και στην απαλή απόχρωση, που είναι το ίδιο φόντο με λίγο από το κύριο χρώμα. Αν το φόντο δεν έχει περιθώριο, αλλάζει το κείμενο.', en: 'Changes the muted ground just enough for text to read on the soft tint too, which is that ground with some of the primary colour. If the ground has no room, it changes the text.' },
  },
  'ink-text': {
    label: { el: 'Κείμενο στο σκούρο φόντο', en: 'Text on the dark ground' },
    fix: { el: 'Αλλάζει το σκούρο φόντο όσο χρειάζεται για να διαβάζεται το κείμενο πάνω του.', en: 'Changes the dark ground just enough for the text on it to read.' },
  },
  'ink-muted-text': {
    label: { el: 'Δευτερεύον κείμενο στο σκούρο φόντο', en: 'Secondary text on the dark ground' },
    fix: { el: 'Αλλάζει το σκούρο φόντο όσο χρειάζεται για να διαβάζεται το δευτερεύον κείμενο πάνω του. Αν το φόντο δεν έχει περιθώριο, αλλάζει το δευτερεύον κείμενο.', en: 'Changes the dark ground just enough for the secondary text on it to read. If the ground has no room, it changes the secondary text.' },
  },
} as const satisfies Record<string, Pick<ContrastRule, 'label' | 'fix'>>

/** What each scheme is called after a rule's name. */
const SCHEME_TEXTS: Record<RuleScheme, LocaleText> = {
  light: { el: 'ανοιχτό', en: 'light' },
  dark: { el: 'σκούρο', en: 'dark' },
}

/** The rule `<pair>-<scheme>`, named in every language. */
function rule(pair: keyof typeof RULE_TEXTS, scheme: RuleScheme, foreground: ContrastSide, background: ContrastSide, min: number, severity: ContrastRule['severity']): ContrastRule {
  const { label, fix } = RULE_TEXTS[pair]
  return {
    id: `${pair}-${scheme}`,
    foreground,
    background,
    min,
    severity,
    label: { el: `${label.el}, ${SCHEME_TEXTS[scheme].el}`, en: `${label.en}, ${SCHEME_TEXTS[scheme].en}` },
    fix,
  }
}

/**
 * The accent as text in the dark scheme of both designs: `--ui-secondary-text`
 * is `color-mix(in oklab, var(--ui-secondary) 80%, white)` (`main.css`,
 * `.dark` and `[data-design="volt"]:where(.dark)`), held to it by
 * `documentRoots.spec.ts`.
 */
export const ACCENT_TEXT_DARK: ContrastMix = { mix: '/colors/dark/accent', toward: '#ffffff', percent: 20 }

/** Groove Volt's page background, light and dark: `--ui-bg` of `[data-design="volt"]`, a design token the theme does not hold. */
export const VOLT_BACKGROUND = { light: '#ffffff', dark: '#17171a' } as const

/** Groove Volt's muted ground, light and dark: `--ui-bg-muted` of `[data-design="volt"]`, a design token too. */
export const VOLT_MUTED_BACKGROUND = { light: '#f7f7f5', dark: '#0e0e10' } as const

/** Groove Volt's text and secondary text, light and dark: `--ui-text` and `--ui-text-muted` of `[data-design="volt"]`, design tokens too. */
export const VOLT_TEXT = { light: '#17171a', dark: '#f4f4f5' } as const
export const VOLT_MUTED_TEXT = { light: '#5b5b63', dark: '#a1a1aa' } as const

/**
 * The muted ground of a store with its own templates: `main.css` paints it
 * white in the light scheme, a literal no theme changes, and neutral 900 in
 * the dark, the store's own scale.
 */
export const MUTED_BACKGROUND = { light: '#ffffff', dark: '/colors/dark/neutral/scale/900' } as const

/**
 * The theme's root for a design: the one schema, that design's contrast rules,
 * the theme a new store of it starts with and the shade of the primary scale
 * its action colour takes when it follows the primary (`actionShades`, the
 * very function the editor's `withScaleColour` reads).
 */
export function themeRootFor(design: ThemeDesign): DocumentRoot {
  return { schema: zThemeSettings, translatable: [], contrast: themeContrastRulesFor(design), defaults: themeDefaultsFor(design), actionShades: themeActionShadesFor(design) }
}

/**
 * What each kind of document carries at its root, for the store whose
 * schema is `schema` (its design sets the theme's rules and defaults;
 * without one, the platform's own templates). A kind not listed has no
 * root settings, and Django refuses a `settings` key on it.
 */
export function builderDocumentRootsFor(schema?: string): Partial<Record<BuilderDocumentKind, DocumentRoot>> {
  return { page: PAGE_ROOT, template: PAGE_ROOT, theme: themeRootFor(resolveDesign(schema)) }
}

/** The roots as the document pipeline reads them: the schema of every kind, which no design changes. */
export const BUILDER_DOCUMENT_ROOTS: Partial<Record<BuilderDocumentKind, DocumentRoot>> = builderDocumentRootsFor()
