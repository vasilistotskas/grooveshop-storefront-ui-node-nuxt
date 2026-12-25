import { contrastSideColor, contrastSidePointer, contrastSideSource, evaluateContrastRules } from '../builder/contrastRules'
import { parsePointer } from '../builder/pointers'
import type { ContrastRule, ContrastSide } from '../types/builder'
import { contrastRatio, relativeLuminance } from '../utils/contrast'
import { gamutMapToSrgb, hexFromSrgb, srgbFromHex, srgbToOklch } from '../utils/oklch'
import { themeActionShadesFor } from './defaults'
import type { StorefrontDesign } from './design'
import { themeScaleFrom } from './scale'
import type { ThemeBandColour, ThemeColorScheme, ThemeSettings } from './settings'

/** A colour of a scheme the store edits with its whole scale. */
export type ThemeScaleColour = 'primary' | 'secondary' | 'neutral'

/**
 * A scheme with one of its three colours picked anew: the colour and the
 * eleven shades made of it (`themeScaleFrom`). Choosing the primary colour of a
 * scheme whose action follows it (`actionLinked`) sets the action colour too,
 * to the shade the design paints its CTAs with.
 */
export function withScaleColour(scheme: ThemeColorScheme, colour: ThemeScaleColour, source: string, design: StorefrontDesign | null, name: 'light' | 'dark'): ThemeColorScheme {
  const next = { ...scheme, [colour]: { source: source.toLowerCase(), scale: themeScaleFrom(source) } }
  if (colour === 'primary' && scheme.actionLinked) next.action = next.primary.scale[themeActionShadesFor(design)[name]]
  return next
}

/**
 * The light scheme copied into the dark one: "apply light to dark". All but the
 * bands' muted ground, which stays the dark scheme's own: a light one there
 * would lie under light text.
 */
export function withLightAsDark(settings: ThemeSettings): ThemeSettings {
  const { ground: _, ...light } = structuredClone(settings.colors.light)
  const { ground } = settings.colors.dark
  return { ...settings, colors: { ...settings.colors, dark: { ...light, ...(ground && { ground }) } } }
}

/** A scheme with one of the bands' grounds set, or left to the store's design (`undefined`). */
export function withBandColour(scheme: ThemeColorScheme, colour: ThemeBandColour, value: string | undefined): ThemeColorScheme {
  const { [colour]: _, ...rest } = scheme
  return value === undefined ? rest : { ...rest, [colour]: value }
}

/** `settings` with `value` at `path`, every object on the way copied. */
function setAtPath<T>(settings: T, [head, ...rest]: readonly string[], value: string): T {
  const node = settings as Record<string, unknown>
  return { ...node, [head!]: rest.length === 0 ? value : setAtPath(node[head!], rest, value) } as T
}

/** `settings` with `value` at the RFC 6901 `pointer`, every object on the way copied. */
function setAt<T>(settings: T, pointer: string, value: string): T {
  return setAtPath(settings, parsePointer(pointer), value)
}

/** The ratio a fix aims a little above, so the colour still passes once it is rounded to 8 bits. */
const FIX_MARGIN = 0.05

/**
 * `settings` with the colour the side `moved` of a rule reads moved just far
 * enough from `other` for the rule to pass, or `undefined` where it cannot: the
 * side reads no colour of the theme, or no lightness that way reaches `min`.
 * In OKLCH lightness only, so its hue and chroma stay the store's, and as
 * little as it can: a binary search for the lightness nearest the colour's own
 * that passes. A mixed side moves the colour it mixes, judged as drawn; a
 * colour the theme leaves unset starts from the design's own, and is set.
 */
function withSideMoved(settings: ThemeSettings, moved: ContrastSide, other: ContrastSide, min: number, darker: boolean): ThemeSettings | undefined {
  const source = contrastSideSource(moved)
  const pointer = contrastSidePointer(moved)
  if (source === undefined || pointer === undefined) return undefined
  const against = contrastSideColor(settings, other)
  const ratioWith = (hex: string) => contrastRatio(contrastSideColor(setAt(settings, pointer, hex), moved), against)

  const colour = srgbToOklch(srgbFromHex(contrastSideColor(settings, source)))
  const at = (l: number) => hexFromSrgb(gamutMapToSrgb({ ...colour, l }))
  const passes = (hex: string) => ratioWith(hex) >= min + FIX_MARGIN
  let near = colour.l
  let far = darker ? 0 : 1
  if (!passes(at(far))) return ratioWith(at(far)) >= min ? setAt(settings, pointer, at(far)) : undefined
  for (let step = 0; step < 32; step++) {
    const middle = (near + far) / 2
    if (passes(at(middle))) far = middle
    else near = middle
  }
  return setAt(settings, pointer, at(far))
}

/**
 * `settings` with a failing contrast rule fixed (`withSideMoved`), at no cost
 * to the design's `rules` that stop a publish: a move that leaves one of them
 * failing further than it did is never made. The moves, the first that holds:
 * the foreground away from the background (darker on a light one, lighter on a
 * dark one), the foreground the other way, then the background, both ways. So
 * a white ground under secondary text that is too pale has no room, and going
 * dark would lose the text of the page: the secondary text moves instead. A
 * rule that passes, or that no move fixes, leaves the theme as it is.
 */
export function fixContrast(settings: ThemeSettings, rule: ContrastRule, rules: readonly ContrastRule[]): ThemeSettings {
  if (evaluateContrastRules(settings, [rule])[0]!.pass) return settings
  const stops = rules.filter(({ severity }) => severity === 'error')
  const before = evaluateContrastRules(settings, stops)
  const costsNothing = (next: ThemeSettings) => evaluateContrastRules(next, stops).every(({ pass, ratio }, index) => pass || ratio >= before[index]!.ratio)

  for (const [moved, other] of [[rule.foreground, rule.background], [rule.background, rule.foreground]] as const) {
    const away = relativeLuminance(contrastSideColor(settings, other)) > 0.18
    for (const darker of [away, !away]) {
      const next = withSideMoved(settings, moved, other, rule.min, darker)
      if (next && costsNothing(next)) return next
    }
  }
  return settings
}
