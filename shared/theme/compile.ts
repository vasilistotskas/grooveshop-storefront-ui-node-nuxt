import { CONTAINER_MAP, THEME_SHADES, fontStackValue } from './constants.ts'
import { themeDefaultsFor } from './defaults.ts'
import type { StorefrontDesign } from './design.ts'
import type { ThemeBandColour, ThemeColorScheme, ThemeSettings } from './settings.ts'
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

/** `colour` moved `percent` of the way to `target` in sRGB, what `color-mix(in srgb, <colour>, <target> <percent>%)` draws. Django's `builder.contrast.mix_srgb` is the same function. */
export function mixToward(colour: string, target: string, percent: number): string {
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
 * Every ground a text token sits on in `design`'s `scheme`: the page
 * (`--ui-bg`), the design's muted band (`--ui-bg-muted`), and the store's own
 * muted band ground (`--ds-theme-ground`) when the scheme sets one.
 * `compile.spec.ts` holds the base grounds to the stylesheets.
 */
export function textGroundsOf(settings: ThemeSettings, design: StorefrontDesign | null, scheme: Scheme): readonly string[] {
  const base = design === 'volt'
    ? (scheme === 'light' ? ['#ffffff', '#f7f7f5'] : ['#17171a', '#0e0e10'])
    : ownDesignTextGrounds(settings)[scheme]
  const ground = settings.colors[scheme].ground
  return ground ? [...base, ground] : base
}

/**
 * `colour` as small text on `grounds`: the colour itself when it already
 * reads at `WCAG_AA_TEXT_CONTRAST` (4.5:1) on every ground, else
 * moved toward `toward` (black in the light scheme, white in the dark one) in
 * steps of one percent until it does.
 */
export function colourTextOn(text: string, grounds: readonly string[], toward: '#000000' | '#ffffff'): string {
  for (let percent = 0; percent < 100; percent++) {
    const colour = percent === 0 ? text : mixToward(text, toward, percent)
    if (grounds.every(ground => contrastRatio(colour, ground) >= WCAG_AA_TEXT_CONTRAST)) return colour
  }
  return toward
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

/** The most of its own colour a tinted button is washed with (Nuxt UI's `hover:bg-{color}/15`; at rest 10). */
const STRONGEST_TINT = 15

/** `colour` as small text on a tint of itself over each of `grounds` (a soft or subtle button). */
export function colourTextOnTint(colour: string, grounds: readonly string[], toward: '#000000' | '#ffffff'): string {
  return colourTextOn(colour, grounds.map(ground => mixToward(ground, colour, STRONGEST_TINT)), toward)
}

type Scheme = 'light' | 'dark'

/** How a design paints a solid button under the pointer, as its stylesheet value and as the colours that draws. */
interface DesignHover {
  css: string
  /** Every colour the fill may show as: a fade shows what is behind it, at worst black or white. */
  shownAs: (fill: string) => readonly string[]
  /** The one it shows as on a page of the scheme. */
  onPage: (fill: string) => string
}

type FillToken = '--ui-primary' | '--ui-secondary'

const step = (token: FillToken, toward: 'black' | 'white'): DesignHover => {
  const onPage = (fill: string) => mixToward(fill, toward === 'black' ? '#000000' : '#ffffff', 15)
  return { css: `color-mix(in srgb, var(${token}) 85%, ${toward})`, shownAs: fill => [onPage(fill)], onPage }
}

const fade = (token: FillToken, percent: number, scheme: Scheme): DesignHover => ({
  css: `color-mix(in oklab, var(${token}) ${100 - percent}%, transparent)`,
  shownAs: fill => [mixToward(fill, '#000000', percent), mixToward(fill, '#ffffff', percent)],
  onPage: fill => mixToward(fill, scheme === 'light' ? '#ffffff' : '#000000', percent),
})

type DesignHovers = Record<StorefrontDesign | 'own', Record<Scheme, DesignHover>>

/** Each design's own hover: webside's (and the page editor's, `main.css`) and Groove Volt's, whose ink lightens a step. */
const ACTION_HOVER: DesignHovers = {
  own: { light: step('--ui-primary', 'black'), dark: fade('--ui-primary', 25, 'dark') },
  volt: { light: fade('--ui-primary', 10, 'light'), dark: fade('--ui-primary', 10, 'dark') },
}

/** The accent's: a step darker, and lighter in Groove Volt's dark scheme, whose accent carries ink. */
const ACCENT_HOVER: DesignHovers = {
  own: { light: step('--ui-secondary', 'black'), dark: step('--ui-secondary', 'black') },
  volt: { light: step('--ui-secondary', 'black'), dark: step('--ui-secondary', 'white') },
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
 * The text a design writes on its own accent, light and dark:
 * `--ui-on-secondary` of its stylesheet, to which `compile.spec.ts` holds it.
 */
export function ownAccentTextOf(design: StorefrontDesign | null, scheme: Scheme): string {
  return design === 'volt' && scheme === 'dark' ? '#0e0e10' : '#ffffff'
}

const reads = (label: string, fill: string) => contrastRatio(label, fill) >= WCAG_AA_TEXT_CONTRAST

/**
 * A solid `fill` with `label` on it, under the pointer: the design's own hover
 * when the label still reads on it and the change shows. A hover that fails
 * moves the fill away from its label, by 15% or as much more as shows, or 15%
 * toward it for a fill with no room left that way (near-black under white
 * text, near-white under ink).
 */
function hoverOf(fill: string, label: string, own: DesignHover): string {
  const shows = (hovered: string) => contrastRatio(fill, hovered) >= VISIBLE_HOVER_CONTRAST
  if (shows(own.onPage(fill)) && own.shownAs(fill).every(hovered => reads(label, hovered))) return own.css

  const [away, toward] = relativeLuminance(label) > 0.5 ? ['#000000', '#ffffff'] as const : ['#ffffff', '#000000'] as const
  for (let percent = 15; percent <= 50; percent++) {
    const further = mixToward(fill, away, percent)
    if (shows(further)) return further
  }
  return mixToward(fill, toward, 15)
}

/**
 * The label on a solid action colour and that colour under the pointer
 * (`hoverOf`): the design's inverted text wherever it reads at 4.5:1 or more,
 * else the readable one (`readableTextOn`).
 */
export function actionPair(action: string, inverted: string, scheme: Scheme, design: StorefrontDesign | null): { label: string, hover: string } {
  const label = reads(inverted, action) ? inverted : readableTextOn(action)
  return { label, hover: hoverOf(action, label, ACTION_HOVER[design ?? 'own'][scheme]) }
}

/**
 * The label on a solid accent and the accent under the pointer (`hoverOf`):
 * the design pairs its own accent with its own ink; an accent the store picked
 * gets the readable one (`readableTextOn`).
 */
export function accentPair(accent: string, scheme: Scheme, design: StorefrontDesign | null): { label: string, hover: string, picked: boolean } {
  const picked = accent.toLowerCase() !== themeDefaultsFor(design).colors[scheme].accent.toLowerCase()
  const label = picked ? readableTextOn(accent) : ownAccentTextOf(design, scheme)
  return { label, hover: hoverOf(accent, label, ACCENT_HOVER[design ?? 'own'][scheme]), picked }
}

/** WCAG 2.x minimum contrast of a graphic with what is beside it (SC 1.4.11). */
const WCAG_GRAPHIC_CONTRAST = 3

/**
 * The page's surface (`--ui-bg`), which Nuxt UI draws a radio's dot and a
 * switch's thumb in: neutral 50 / 950 for a store with its own design, Groove
 * Volt's own colours for it. `compile.spec.ts` holds it to the stylesheets.
 */
export function surfaceOf(settings: ThemeSettings, design: StorefrontDesign | null, scheme: Scheme): string {
  if (design === 'volt') return scheme === 'light' ? '#ffffff' : '#17171a'
  return ownDesignTextGrounds(settings)[scheme][0]!
}

/** A dot or a thumb on a solid `fill`: the page's surface where it shows at 3:1 or more, else the fill's `label`. */
const knobOn = (fill: string, surface: string, label: string) => contrastRatio(surface, fill) >= WCAG_GRAPHIC_CONTRAST ? surface : label

/** The custom properties a colour scheme sets. */
function schemeTokens(settings: ThemeSettings, scheme: Scheme, design: StorefrontDesign | null): string[] {
  const colours: ThemeColorScheme = settings.colors[scheme]
  const { label, hover } = actionPair(colours.action, invertedTextOf(settings, design, scheme), scheme, design)
  const grounds = textGroundsOf(settings, design, scheme)
  const toward = scheme === 'light' ? '#000000' : '#ffffff'
  const primaryText = colourTextOn(colours.action, grounds, toward)
  const accent = accentPair(colours.accent, scheme, design)
  const surface = surfaceOf(settings, design, scheme)
  const tokens = [
    `--ui-primary: ${colours.action}`,
    `--ui-on-primary: ${label}`,
    `--ui-primary-hover: ${hover}`,
    `--ui-primary-text: ${primaryText}`,
    // The mark on a fill of the primary scale's own 500 (webside's filter boxes).
    `--ui-on-primary-500: ${readableTextOn(colours.primary.scale['500'])}`,
    `--ui-secondary: ${colours.accent}`,
    `--ui-secondary-hover: ${accent.hover}`,
    `--ui-knob-on-primary: ${knobOn(colours.action, surface, label)}`,
    `--ui-knob-on-secondary: ${knobOn(colours.accent, surface, accent.label)}`,
    `--ui-success: ${colours.success}`,
    `--ui-warning: ${colours.warning}`,
    `--ui-error: ${colours.error}`,
    `--ui-info: ${colours.info}`,
    `--ui-liked: ${colours.liked}`,
  ]
  // What a tinted button writes its words and icon in (`app.config.ts`).
  const tinted = { primary: colours.action, success: colours.success, info: colours.info, warning: colours.warning, error: colours.error }
  for (const [name, colour] of Object.entries(tinted)) tokens.push(`--ui-${name}-on-tint: ${colourTextOnTint(colour, grounds, toward)}`)
  // The design's stylesheet writes the text on its own accent.
  if (accent.picked) tokens.push(`--ui-on-secondary: ${accent.label}`)
  for (const colour of ['primary', 'secondary', 'neutral'] as const) {
    for (const shade of THEME_SHADES) tokens.push(`--ui-color-${colour}-${shade}: ${colours[colour].scale[shade]}`)
  }
  return tokens
}

/**
 * The grounds a store gives its bands (`bandGroundClass`), for the schemes that
 * set one. A scheme that sets none says so (`initial`), or it would take the
 * other's from the element around it; a theme that sets none writes nothing.
 */
function bandToken(settings: ThemeSettings, colour: ThemeBandColour, scheme: Scheme): string[] {
  const { light, dark } = settings.colors
  if (!light[colour] && !dark[colour]) return []
  return [`--ds-theme-${colour}: ${settings.colors[scheme][colour] ?? 'initial'}`]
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
  const light = [...shared, ...schemeTokens(settings, 'light', design), ...heading('light'), ...bandToken(settings, 'ground', 'light')]
  const dark = [...shared, ...schemeTokens(settings, 'dark', design), ...heading('dark'), ...bandToken(settings, 'ground', 'dark')]
  // A band on ink is a part forced dark, and its ground is the page's: never written for such a part.
  const ink = (selector: string, scheme: Scheme) => bandToken(settings, 'ink', scheme).map(token => ` ${selector} { ${token} }`).join('')
  return `html:root, html .light { ${light.join('; ')} } html.dark, html .dark { ${dark.join('; ')} }${ink('html:root', 'light')}${ink('html.dark', 'dark')}`
}

/**
 * The colour a browser tints its own chrome with for the store (the page's
 * `theme-color` and the manifest's `theme_color`): the accent of the light
 * scheme.
 */
export function themeColorOf(settings: ThemeSettings): string {
  return settings.colors.light.accent
}
