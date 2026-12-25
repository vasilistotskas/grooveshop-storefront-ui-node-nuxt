import { CONTAINER_MAP, THEME_SHADES, fontStackValue } from './constants.ts'
import { themeDefaultsFor } from './defaults.ts'
import type { StorefrontDesign } from './design.ts'
import type { ThemeColorScheme, ThemeSettings } from './settings.ts'
import { WCAG_AA_TEXT_CONTRAST, contrastRatio, readableTextOn, relativeLuminance } from '../utils/contrast.ts'

/**
 * The accent's deep shade: each sRGB channel at 80%, which is what
 * `color-mix(in srgb, <accent> 80%, black)` draws (`main.css` writes the
 * platform accent's that way), as a hex so the text on it can be picked.
 */
function deepShadeOf(accent: string): string {
  const channel = (index: number) => Math.round(Number.parseInt(accent.slice(1 + index * 2, 3 + index * 2), 16) * 0.8)
  return `#${[0, 1, 2].map(index => channel(index).toString(16).padStart(2, '0')).join('')}`
}

/** `colour` moved `percent` of the way to `target` in sRGB, what `color-mix(in srgb, <colour>, <target> <percent>%)` draws. */
function mixToward(colour: string, target: '#000000' | '#ffffff', percent: number): string {
  const channel = (hex: string, index: number) => Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16)
  return `#${[0, 1, 2].map(index => Math.round(channel(colour, index) * (100 - percent) / 100 + channel(target, index) * percent / 100).toString(16).padStart(2, '0')).join('')}`
}

/**
 * The grounds an accent heading sits on in a store with its own design, per
 * scheme: the page (`--ui-bg`, neutral 50 / 950) and a muted band
 * (`--ui-bg-muted`, white / neutral 900). The same grounds the theme's
 * contrast rules check (`documentRoots.ts`: `light`, `dark` and
 * `MUTED_BACKGROUND`), held equal by `compile.spec.ts`.
 */
export function ownDesignTextGrounds(settings: ThemeSettings): { light: readonly string[], dark: readonly string[] } {
  return {
    light: [settings.colors.light.neutral.scale['50'], '#ffffff'],
    dark: [settings.colors.dark.neutral.scale['950'], settings.colors.dark.neutral.scale['900']],
  }
}

/**
 * The accent as a heading on `grounds`: the accent moved a fifth of the way
 * away from them (toward black on a light scheme, toward white on a dark
 * one), the board's deep shade, and further in steps of one percent until it
 * reads at `WCAG_AA_TEXT_CONTRAST` (4.5:1) on every ground. AA for normal
 * text, not the 3:1 that a heading's size alone would need: the token is the
 * accent AS TEXT wherever a band paints its heading in it, and a store's
 * accent should not have to be checked again for a smaller one.
 */
export function accentHeadingOn(accent: string, grounds: readonly string[], toward: '#000000' | '#ffffff'): string {
  for (let percent = 20; percent < 100; percent++) {
    const colour = mixToward(accent, toward, percent)
    if (grounds.every(ground => contrastRatio(colour, ground) >= WCAG_AA_TEXT_CONTRAST)) return colour
  }
  return toward
}

type Scheme = 'light' | 'dark'

/** How a design paints a solid primary button under the pointer, as its stylesheet value and as the colours that draws. */
interface DesignHover {
  css: string
  /** Every colour the fill may show as: a fade shows what is behind it, at worst black or white. */
  shownAs: (action: string) => readonly string[]
  /** The one it shows as on a page of the scheme. */
  onPage: (action: string) => string
}

const darker: DesignHover = {
  css: 'color-mix(in srgb, var(--ui-primary) 85%, black)',
  shownAs: action => [mixToward(action, '#000000', 15)],
  onPage: action => mixToward(action, '#000000', 15),
}

const fade = (percent: number, scheme: Scheme): DesignHover => ({
  css: `color-mix(in oklab, var(--ui-primary) ${100 - percent}%, transparent)`,
  shownAs: action => [mixToward(action, '#000000', percent), mixToward(action, '#ffffff', percent)],
  onPage: action => mixToward(action, scheme === 'light' ? '#ffffff' : '#000000', percent),
})

/** Each design's own hover: webside's (and the page editor's, `main.css`) and Groove Volt's, whose ink lightens a step. */
const DESIGN_HOVER: Record<StorefrontDesign | 'own', Record<Scheme, DesignHover>> = {
  own: { light: darker, dark: fade(25, 'dark') },
  volt: { light: fade(10, 'light'), dark: fade(10, 'dark') },
}

/** The least contrast between a button at rest and under the pointer that still shows as a change. */
export const VISIBLE_HOVER_CONTRAST = 1.1

/**
 * The text each design sets on an inverted surface (`--ui-text-inverted`),
 * which it also puts on a solid action colour that it reads on: white in the
 * light scheme, near-black in the dark one (Nuxt UI's neutral 900, Groove
 * Volt's own ink). `compile.spec.ts` holds it to the stylesheets.
 */
export function invertedTextOf(settings: ThemeSettings, design: StorefrontDesign | null, scheme: Scheme): string {
  if (scheme === 'light') return '#ffffff'
  return design === 'volt' ? '#17171a' : settings.colors.dark.neutral.scale['900']
}

/**
 * The label on a solid action colour and that colour under the pointer. The
 * design's own pair wherever it reads: its inverted text at 4.5:1 or more,
 * and its hover when the label still reads on it and the change shows. A
 * label that does not read becomes the readable one (`readableTextOn`); a
 * hover that fails moves the colour away from its label, by 15% or as much
 * more as shows, or 15% toward it for a colour with no room left that way
 * (near-black under white text, near-white under ink).
 */
export function actionPair(action: string, inverted: string, scheme: Scheme, design: StorefrontDesign | null): { label: string, hover: string } {
  const reads = (label: string, fill: string) => contrastRatio(label, fill) >= WCAG_AA_TEXT_CONTRAST
  const shows = (fill: string) => contrastRatio(action, fill) >= VISIBLE_HOVER_CONTRAST
  const label = reads(inverted, action) ? inverted : readableTextOn(action)

  const own = DESIGN_HOVER[design ?? 'own'][scheme]
  if (shows(own.onPage(action)) && own.shownAs(action).every(fill => reads(label, fill))) return { label, hover: own.css }

  const [away, toward] = relativeLuminance(label) > 0.5 ? ['#000000', '#ffffff'] as const : ['#ffffff', '#000000'] as const
  for (let percent = 15; percent <= 50; percent++) {
    const further = mixToward(action, away, percent)
    if (shows(further)) return { label, hover: further }
  }
  return { label, hover: mixToward(action, toward, 15) }
}

/** The custom properties a colour scheme sets. */
function schemeTokens(settings: ThemeSettings, scheme: Scheme, design: StorefrontDesign | null, designAccent: string): string[] {
  const colours: ThemeColorScheme = settings.colors[scheme]
  const { label, hover } = actionPair(colours.action, invertedTextOf(settings, design, scheme), scheme, design)
  const tokens = [
    `--ui-primary: ${colours.action}`,
    `--ui-on-primary: ${label}`,
    `--ui-primary-hover: ${hover}`,
    // The mark on a fill of the primary scale's own 500 (webside's filter boxes).
    `--ui-on-primary-500: ${readableTextOn(colours.primary.scale['500'])}`,
    `--ui-secondary: ${colours.accent}`,
    `--ui-success: ${colours.success}`,
    `--ui-warning: ${colours.warning}`,
    `--ui-error: ${colours.error}`,
    `--ui-info: ${colours.info}`,
    `--ui-liked: ${colours.liked}`,
  ]
  // The text on a solid accent: the design pairs its own accent with its own
  // ink; an accent the store picked gets the readable one (`readableTextOn`).
  if (colours.accent.toLowerCase() !== designAccent.toLowerCase()) {
    tokens.push(`--ui-on-secondary: ${readableTextOn(colours.accent)}`)
  }
  for (const colour of ['primary', 'secondary', 'neutral'] as const) {
    for (const shade of THEME_SHADES) tokens.push(`--ui-color-${colour}-${shade}: ${colours[colour].scale[shade]}`)
  }
  return tokens
}

/**
 * The stylesheet a store's theme document draws its pages with: every token
 * the theme holds, for the light scheme on `html:root` and the dark one on
 * `html.dark`, written whole (the document is complete). Each scheme is also
 * written for a part of the page forced into it with Nuxt UI's `.light` /
 * `.dark` class (`html .light`, `html .dark`: a band whose `colorScheme` is light or
 * dark), so the part takes the store's own colours, not the stylesheet's; the
 * innermost class wins, since each one declares the scheme on its element.
 * The design's own stylesheet keeps only how it uses them (which mix). Every value
 * is a validated hex, an allow-listed key's mapped value or a pre-bundled
 * font stack, so nothing a store wrote reaches the CSS raw.
 *
 * `html:root` / `html.dark` (0,1,1) beat `main.css`'s `:root` / `.dark` and
 * the design blocks whatever the stylesheet order, as the store's theme block
 * does (`server/plugins/tenant-theme.ts`).
 */
export function themeCss(settings: ThemeSettings, design: StorefrontDesign | null): string {
  const defaults = themeDefaultsFor(design)
  const deep = deepShadeOf(settings.colors.light.accent)
  const shared = [
    `--ui-radius: ${settings.radius}`,
    `--ui-container: ${CONTAINER_MAP[settings.container]}`,
    `--font-sans: ${fontStackValue(settings.fonts.sans)}`,
    `--font-display: ${fontStackValue(settings.fonts.display)}`,
    `--font-mono: ${fontStackValue(settings.fonts.mono)}`,
    // The light accent's deep shade in BOTH schemes: a fill that keeps the
    // store's hue on a part forced dark (`main.css`), and the readable text
    // on it, which is not the accent's own: a bright accent stays light at
    // 80% and takes ink, where the accent itself may have taken white.
    `--ui-secondary-deep: ${deep}`,
    `--ui-on-secondary-deep: ${readableTextOn(deep)}`,
  ]
  // The accent heading, for a store with its own design: Groove Volt keeps
  // its own treatment in its stylesheet (`[data-design="volt"]`).
  const grounds = ownDesignTextGrounds(settings)
  const heading = (scheme: Scheme) => design === null
    ? [`--ds-accent-heading: ${accentHeadingOn(settings.colors[scheme].accent, grounds[scheme], scheme === 'light' ? '#000000' : '#ffffff')}`]
    : []
  const light = [...shared, ...schemeTokens(settings, 'light', design, defaults.colors.light.accent), ...heading('light')]
  const dark = [...shared, ...schemeTokens(settings, 'dark', design, defaults.colors.dark.accent), ...heading('dark')]
  return `html:root, html .light { ${light.join('; ')} } html.dark, html .dark { ${dark.join('; ')} }`
}

/**
 * The colour a browser tints its own chrome with for the store (the page's
 * `theme-color` and the manifest's `theme_color`): the accent of the light
 * scheme.
 */
export function themeColorOf(settings: ThemeSettings): string {
  return settings.colors.light.accent
}
