import { contrastSideColor, contrastSidePointer, contrastSideSource } from '../builder/contrastRules'
import { parsePointer } from '../builder/pointers'
import type { ContrastRule } from '../types/builder'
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
 * `settings` with the colour a failing contrast rule names moved just far
 * enough to pass: the colour the foreground reads (the background's when the
 * foreground reads none; a mixed side moves the colour it mixes, judged as
 * drawn), in OKLCH lightness only, so its hue and chroma stay the store's,
 * away from the other side (darker on a light background, lighter on a dark
 * one). It moves as little as it can: a binary search for the lightness
 * nearest the colour's own that reaches the rule's `min`. A colour the theme
 * leaves unset starts from the design's own, and is set. A rule that passes,
 * or that reads no pointer, comes back unchanged.
 */
export function fixContrast(settings: ThemeSettings, rule: ContrastRule): ThemeSettings {
  const fromForeground = contrastSidePointer(rule.foreground)
  const pointer = fromForeground ?? contrastSidePointer(rule.background)
  if (pointer === undefined) return settings
  const [moved, other] = fromForeground ? [rule.foreground, rule.background] : [rule.background, rule.foreground]
  const against = contrastSideColor(settings, other)
  const drawnWith = (hex: string) => contrastSideColor(setAt(settings, pointer, hex), moved)
  const own = contrastSideColor(settings, contrastSideSource(moved)!)
  if (contrastRatio(drawnWith(own), against) >= rule.min) return settings

  const colour = srgbToOklch(srgbFromHex(own))
  const at = (l: number) => hexFromSrgb(gamutMapToSrgb({ ...colour, l }))
  const passes = (hex: string) => contrastRatio(drawnWith(hex), against) >= rule.min + FIX_MARGIN
  const darker = relativeLuminance(against) > 0.18
  let near = colour.l
  let far = darker ? 0 : 1
  if (!passes(at(far))) return setAt(settings, pointer, at(far))
  for (let step = 0; step < 32; step++) {
    const middle = (near + far) / 2
    if (passes(at(middle))) far = middle
    else near = middle
  }
  return setAt(settings, pointer, at(far))
}
