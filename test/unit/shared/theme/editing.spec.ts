import { describe, expect, it } from 'vitest'
import { contrastSideColor, evaluateContrastRules } from '~~/shared/builder/contrastRules'
import { themeContrastRulesFor } from '~~/shared/builder/documentRoots'
import { themeDefaultsFor } from '~~/shared/theme/defaults'
import { fixContrast, withBandColour, withLightAsDark, withScaleColour } from '~~/shared/theme/editing'
import { themeScaleFrom } from '~~/shared/theme/scale'
import { zThemeSettings } from '~~/shared/theme/settings'
import type { ThemeSettings } from '~~/shared/theme/settings'
import type { ContrastRule } from '~~/shared/types/builder'
import { contrastRatio, relativeLuminance } from '~~/shared/utils/contrast'
import { srgbFromHex, srgbToOklch } from '~~/shared/utils/oklch'

describe('withScaleColour', () => {
  const webside = themeDefaultsFor(null)
  const volt = themeDefaultsFor('volt')

  it('picks the colour and makes its eleven shades', () => {
    const next = withScaleColour(webside.colors.light, 'secondary', '#7C3AED', null, 'light')

    expect(next.secondary).toEqual({ source: '#7c3aed', scale: themeScaleFrom('#7C3AED') })
    expect(next.primary).toBe(webside.colors.light.primary)
  })

  it('sets the action colour from a new primary while it follows the primary, at the shade the design paints CTAs with', () => {
    const scale = themeScaleFrom('#16a34a')

    expect(withScaleColour(webside.colors.light, 'primary', '#16a34a', null, 'light').action).toBe(scale['500'])
    expect(withScaleColour(webside.colors.dark, 'primary', '#16a34a', null, 'dark').action).toBe(scale['100'])
    expect(withScaleColour({ ...volt.colors.light, actionLinked: true }, 'primary', '#16a34a', 'volt', 'light').action).toBe(scale['900'])
  })

  it('leaves an action colour that does not follow the primary alone', () => {
    expect(withScaleColour(volt.colors.light, 'primary', '#16a34a', 'volt', 'light').action).toBe('#17171a')
  })
})

describe('withLightAsDark', () => {
  it('copies the light scheme into the dark one, as a copy', () => {
    const theme = themeDefaultsFor('volt')
    const next = withLightAsDark(theme)

    expect(next.colors.dark).toEqual(theme.colors.light)
    expect(next.colors.dark).not.toBe(next.colors.light)
    expect(zThemeSettings.safeParse(next).success).toBe(true)
  })

  it('leaves the dark scheme its own muted ground, which holds light text, and copies the ink', () => {
    const { colors } = themeDefaultsFor('volt')
    const theme = { ...themeDefaultsFor('volt'), colors: { light: { ...colors.light, ground: '#f2f3ec', ink: '#1c1a17' }, dark: { ...colors.dark, ground: '#1d201a' } } }

    expect(withLightAsDark(theme).colors.dark).toEqual({ ...colors.light, ground: '#1d201a', ink: '#1c1a17' })
    expect(withLightAsDark({ ...theme, colors: { ...theme.colors, dark: colors.dark } }).colors.dark).toEqual({ ...colors.light, ink: '#1c1a17' })
  })
})

describe('withBandColour', () => {
  it('sets a ground, and leaves no trace of one given back to the design', () => {
    const { light } = themeDefaultsFor('volt').colors

    const set = withBandColour(light, 'ground', '#f2f3ec')

    expect(set).toEqual({ ...light, ground: '#f2f3ec' })
    expect(Object.keys(withBandColour(set, 'ground', undefined))).toEqual(Object.keys(light))
  })
})

describe('fixContrast', () => {
  const all = themeContrastRulesFor(null)
  const rules = Object.fromEntries(all.map(rule => [rule.id, rule]))

  it.each([
    ['body text too pale on the light background', 'body-text-light', 'light', '700', '#b9a8e6'],
    ['body text too dark on the dark background', 'body-text-dark', 'dark', '200', '#4a3d7a'],
  ] as const)('fixes %s, just enough, keeping its hue', (_case, id, scheme, shade, colour) => {
    const theme = themeDefaultsFor(null)
    theme.colors[scheme].neutral.scale[shade] = colour
    const rule = rules[id]!

    const fixed = fixContrast(theme, rule, all)
    const [outcome] = evaluateContrastRules(fixed, [rule])
    const moved = fixed.colors[scheme].neutral.scale[shade]

    expect(outcome!.pass).toBe(true)
    // Just enough: within a hair of the rule, not pushed to black or white.
    expect(outcome!.ratio).toBeLessThan(rule.min + 0.3)
    expect(Math.abs(srgbToOklch(srgbFromHex(moved)).h - srgbToOklch(srgbFromHex(colour)).h)).toBeLessThan(5)
    // Only that colour moved.
    expect({ ...fixed, colors: { ...fixed.colors, [scheme]: { ...fixed.colors[scheme], neutral: theme.colors[scheme].neutral } } }).toEqual({ ...theme })
  })

  it('moves the foreground away from the background: darker on light, lighter on dark', () => {
    const theme = themeDefaultsFor(null)
    theme.colors.light.accent = '#9fb4ff'
    theme.colors.dark.accent = '#1a2a6c'

    const light = fixContrast(theme, rules['accent-light']!, all).colors.light.accent
    const dark = fixContrast(theme, rules['accent-dark']!, all).colors.dark.accent

    expect(relativeLuminance(light)).toBeLessThan(relativeLuminance('#9fb4ff'))
    expect(relativeLuminance(dark)).toBeGreaterThan(relativeLuminance('#1a2a6c'))
  })

  // A side drawn mixed (the dark accent as text, toward white): the accent
  // moves until the text as drawn passes, the rule's own colour judged.
  it('fixes a mixed side by moving the colour it mixes until the colour drawn passes', () => {
    const theme = themeDefaultsFor(null)
    theme.colors.dark.neutral = { source: '#464646', scale: themeScaleFrom('#464646') }
    theme.colors.dark.accent = '#ff3cc3'
    const rule: ContrastRule = { ...rules['accent-muted-dark']!, id: 'mixed', foreground: { mix: '/colors/dark/accent', toward: '#ffffff', percent: 20 }, min: 4.5 }
    expect(evaluateContrastRules(theme, [rule])[0]!.pass).toBe(false)

    const fixed = fixContrast(theme, rule, all)

    expect(evaluateContrastRules(fixed, [rule])[0]!.pass).toBe(true)
    expect(relativeLuminance(fixed.colors.dark.accent)).toBeGreaterThan(relativeLuminance('#ff3cc3'))
    expect(fixed.colors.dark.neutral).toEqual(theme.colors.dark.neutral)
  })

  it('fixes a band by moving its ground, not the text of the store', () => {
    const theme = themeDefaultsFor(null)
    theme.colors.light.ground = '#6b5f4a'

    const fixed = fixContrast(theme, rules['ground-text-light']!, all)

    expect(evaluateContrastRules(fixed, [rules['ground-text-light']!])[0]!.pass).toBe(true)
    expect(relativeLuminance(fixed.colors.light.ground!)).toBeGreaterThan(relativeLuminance('#6b5f4a'))
    expect({ ...fixed.colors.light, ground: undefined }).toEqual({ ...theme.colors.light, ground: undefined })
  })

  // Where the ground itself reads and its soft tint does not: the page mixes the tint in sRGB, and so does the rule.
  it.each([
    [null, 'light', '#69b7cc'],
    ['volt', 'dark', '#985f43'],
  ] as const)('fixes the text on the soft tint of design %s, %s, by moving the ground it washes, just enough', (design, scheme, ground) => {
    const theme = themeDefaultsFor(design)
    theme.colors[scheme].ground = ground
    const rules = themeContrastRulesFor(design)
    const [plain, soft] = ['ground-text', 'soft-text'].map(pair => rules.find(({ id }) => id === `${pair}-${scheme}`)!)
    expect(evaluateContrastRules(theme, [plain!, soft!]).map(({ pass }) => pass)).toEqual([true, false])

    const fixed = fixContrast(theme, soft!, rules)

    const [after, tint] = evaluateContrastRules(fixed, [plain!, soft!])
    expect([after!.pass, tint!.pass, tint!.ratio < 4.7]).toEqual([true, true, true])
    expect({ ...fixed.colors[scheme], ground }).toEqual(theme.colors[scheme])
  })

  it('moves the text where the soft tint of a white ground is still too much for it, as the rule says its Fix does', () => {
    const theme = themeDefaultsFor(null)
    theme.colors.light = withScaleColour(theme.colors.light, 'neutral', '#737373', null, 'light')
    const rule = rules['soft-text-light']!
    expect(evaluateContrastRules(theme, [rule])[0]!.pass).toBe(false)

    const fixed = fixContrast(theme, rule, all)

    const { neutral } = theme.colors.light
    const moved = fixed.colors.light.neutral.scale['700']
    expect(moved).not.toBe(neutral.scale['700'])
    expect(fixed.colors.light).toEqual({ ...theme.colors.light, neutral: { ...neutral, scale: { ...neutral.scale, 700: moved } } })
    expect(evaluateContrastRules(fixed, [rule])[0]!.pass).toBe(true)
    expect(rule.fix).toEqual({ el: expect.stringMatching(/Αν το φόντο δεν έχει περιθώριο, αλλάζει το κείμενο\.$/), en: expect.stringMatching(/If the ground has no room, it changes the text\.$/) })
  })

  it('moves the secondary text where a white ground has no room, never the ground under the store\'s dark text', () => {
    const { colors } = themeDefaultsFor(null)
    const theme = { ...themeDefaultsFor(null), colors: { ...colors, light: withScaleColour(colors.light, 'neutral', '#64748b', null, 'light') } }
    const rule = rules['ground-muted-text-light']!
    expect(evaluateContrastRules(theme, [rule])[0]!.pass).toBe(false)

    const { light } = fixContrast(theme, rule, all).colors
    const { scale } = theme.colors.light.neutral
    const moved = light.neutral.scale['500']

    expect(contrastRatio(moved, '#ffffff')).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(moved, '#ffffff')).toBeLessThan(4.8)
    expect(light).toEqual({ ...theme.colors.light, neutral: { ...theme.colors.light.neutral, scale: { ...scale, 500: moved } } })
  })

  /** 125 colours over the whole cube, greys among them. */
  const STEPS = ['00', '40', '80', 'c0', 'ff']
  const COLOURS = STEPS.flatMap(red => STEPS.flatMap(green => STEPS.map(blue => `#${red}${green}${blue}`)))

  describe.each([null, 'volt'] as const)('on the rules of %s', (design) => {
    const rules = themeContrastRulesFor(design)
    const stopping = (theme: ThemeSettings) => evaluateContrastRules(theme, rules).filter(({ rule, pass }) => rule.severity === 'error' && !pass).map(({ rule }) => rule.id)

    it.each((['light', 'dark'] as const).flatMap(scheme => (['neutral', 'primary', 'ground', 'ink', 'accent', 'action'] as const).map(colour => [colour, scheme] as const)))('fixes what any %s in the %s scheme breaks, and breaks nothing that stops a publish', (colour, scheme) => {
      const wrong: string[] = []
      let fixes = 0
      for (const value of COLOURS) {
        const theme = themeDefaultsFor(design)
        theme.colors[scheme] = colour === 'neutral' || colour === 'primary' ? withScaleColour(theme.colors[scheme], colour, value, design, scheme) : { ...theme.colors[scheme], [colour]: value }
        const before = stopping(theme)
        for (const { rule, pass } of evaluateContrastRules(theme, rules)) {
          if (pass) continue
          fixes++
          const fixed = fixContrast(theme, rule, rules)
          if (!evaluateContrastRules(fixed, [rule])[0]!.pass) wrong.push(`${value}: ${rule.id} still fails`)
          wrong.push(...stopping(fixed).filter(id => !before.includes(id)).map(id => `${value}: the fix of ${rule.id} breaks ${id}`))
        }
      }

      expect(wrong).toEqual([])
      // Groove Volt reads no neutral: its surfaces and text are its own. A primary is read under the text on the soft tint alone, and over the designs' own grounds it fails there only on a light page of a store with its own templates.
      expect(fixes > 0).toBe(colour === 'primary' ? design === null && scheme === 'light' : design === null || colour !== 'neutral')
    })
  })

  it('starts from the design\'s own where the store sets no ground', () => {
    const theme = themeDefaultsFor('volt')
    const strict: ContrastRule = { ...rules['ground-text-light']!, id: 'strict', foreground: { pointer: '/colors/light/ground', fallback: '#9a9a9a' }, background: '#17171a', min: 7 }

    const { ground } = fixContrast(theme, strict, themeContrastRulesFor('volt')).colors.light

    expect(relativeLuminance(ground!)).toBeGreaterThan(relativeLuminance('#9a9a9a'))
    expect(evaluateContrastRules({ colors: { light: { ground } } }, [strict])[0]!.pass).toBe(true)
  })

  it('leaves a theme whose rule passes, or a rule of two literals, as it is', () => {
    const theme = themeDefaultsFor(null)
    const literal: ContrastRule = { ...rules['body-text-light']!, id: 'literal', foreground: '#777777', background: '#ffffff', min: 4.5, severity: 'error' }

    expect(fixContrast(theme, rules['body-text-light']!, all)).toBe(theme)
    expect(fixContrast(theme, literal, all)).toBe(theme)
  })

  it('goes as far as black when nothing lighter passes', () => {
    const theme = themeDefaultsFor(null)
    const impossible: ContrastRule = { ...rules['body-text-light']!, id: 'impossible', foreground: '/colors/light/accent', background: '#000000', min: 21, severity: 'warning' }

    const fixed = fixContrast(theme, impossible, all)

    expect(contrastRatio(contrastSideColor(fixed, '/colors/light/accent'), '#000000')).toBeGreaterThan(19)
  })
})
