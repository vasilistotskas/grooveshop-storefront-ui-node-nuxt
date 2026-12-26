import { describe, expect, it } from 'vitest'
import contrast from '~~/test/fixtures/builder/contrast-cases.json'
import { contrastRulePath, contrastSideColor, evaluateContrastRules } from '~~/shared/builder/contrastRules'
import { zThemeSettings } from '~~/shared/theme/settings'
import { contrastRatio } from '~~/shared/utils/contrast'
import { mixToward } from '~~/shared/theme/compile'
import { mixOklab } from '~~/shared/utils/oklch'
import type { ContrastRule, ContrastSide } from '~~/shared/types/builder'

/**
 * The contrast of a theme, as the editor shows it and Django enforces it.
 * The vectors are `test/fixtures/builder/contrast-cases.json`, which Django
 * vendors and holds its own WCAG function and rule evaluation to: a change on
 * either side that the other does not make fails one of the two suites.
 */
const rules = contrast.rules as ContrastRule[]

describe('contrastRatio', () => {
  it.each(contrast.cases.map(entry => [entry.why, entry] as const))('gives the shared ratio for %s', (_why, { foreground, background, ratio }) => {
    expect(contrastRatio(foreground, background).toFixed(2)).toBe(ratio)
  })
})

// A side the page draws mixed: `color-mix(in oklab, ...)`, or in sRGB, which
// Django computes too and is held to the same vectors.
describe('a mix', () => {
  it.each(contrast.mixes.map(entry => [entry.why, entry] as const))('gives the shared colour and ratio for %s', (_why, { mix, toward, percent, space, mixed, against, ratio }) => {
    expect((space === 'srgb' ? mixToward : mixOklab)(mix, toward, percent)).toBe(mixed)
    expect(contrastSideColor({}, { mix, toward, percent, ...(space && { space }) } as ContrastSide)).toBe(mixed)
    expect(contrastRatio(mixed, against).toFixed(2)).toBe(ratio)
  })
})

describe('a mixed side', () => {
  const side = { mix: '/colors/dark/accent', toward: '#ffffff', percent: 20 } as const

  it('is the colour it mixes, mixed as the page draws it', () => {
    expect(contrastSideColor({ colors: { dark: { accent: '#ff3cc3' } } }, side)).toBe(mixOklab('#ff3cc3', '#ffffff', 20))
  })

  it('is reported at the pointer it mixes', () => {
    expect(contrastRulePath({ ...rules[0]!, foreground: side, background: '#000000' })).toBe('/colors/dark/accent')
  })
})

describe('a side the theme may leave unset', () => {
  it.each(contrast.optional.map(entry => [entry.why, entry] as const))('is the shared colour, %s', (_why, { foreground, background, settings, color, ratio, path }) => {
    const rule = { ...rules[0]!, foreground: foreground as ContrastRule['foreground'], background: background as ContrastRule['background'] }

    expect(contrastSideColor(settings, rule.foreground)).toBe(color)
    expect(evaluateContrastRules(settings, [rule])[0]!.ratio.toFixed(2)).toBe(ratio)
    expect(contrastRulePath(rule)).toBe(path)
  })

  it('refuses a value there that is no colour: it is not an unset one', () => {
    expect(() => contrastSideColor({ colors: { light: { ground: 'paper' } } }, { pointer: '/colors/light/ground', fallback: '#f7f7f5' })).toThrow('is not a #RRGGBB colour')
  })
})

describe('evaluateContrastRules', () => {
  it.each(contrast.themes.map(entry => [entry.why, entry] as const))('agrees with the shared outcome for %s', (_why, { settings, outcomes }) => {
    const evaluated = evaluateContrastRules(settings, rules).map(({ rule, ratio, pass }) => ({ id: rule.id, ratio: ratio.toFixed(2), pass, path: contrastRulePath(rule) }))

    expect(evaluated).toEqual(outcomes)
  })

  it.each(contrast.boundaries.map(entry => [entry.why, entry] as const))('compares the unrounded ratio: %s', (_why, { foreground, background, min, pass }) => {
    const rule: ContrastRule = { ...rules[0]!, id: 'boundary', foreground: foreground as ContrastRule['foreground'], background: background as ContrastRule['background'], min, severity: 'error' }

    expect(evaluateContrastRules({}, [rule])[0]!.pass).toBe(pass)
  })

  it('reads an escaped pointer token as RFC 6901 does', () => {
    expect(contrastSideColor({ 'a/b': { '~c': '#123456' } }, '/a~1b/~0c')).toBe('#123456')
  })

  it.each([
    ['a missing value', {}],
    ['a value that is no colour', { colors: { neutral: { scale: { 700: 'zinc' } } } }],
  ])('refuses a pointer to %s: the catalogue contradicts itself', (_case, settings) => {
    expect(() => contrastSideColor(settings, '/colors/neutral/scale/700')).toThrow('is not a #RRGGBB colour')
  })
})

describe('the theme schema', () => {
  it.each(contrast.themes.map(entry => [entry.why, entry.settings] as const))('takes the shared theme of %s as its root settings', (_why, settings) => {
    expect(zThemeSettings.safeParse(settings).success).toBe(true)
  })

  it('requires every key, so a partial theme is not one', () => {
    const { container: _, ...partial } = contrast.themes[0]!.settings

    expect(zThemeSettings.safeParse(partial).success).toBe(false)
  })
})
