import { describe, expect, it } from 'vitest'
import { contrastSideColor, evaluateContrastRules } from '~~/shared/builder/contrastRules'
import { themeContrastRulesFor } from '~~/shared/builder/documentRoots'
import { VISIBLE_HOVER_CONTRAST, accentPair, actionPair, colourTextOn, invertedTextOf, ownAccentTextOf, ownDesignTextGrounds, surfaceOf, textGroundsOf, mixToward, themeCss } from '~~/shared/theme/compile'
import { CONTAINER_MAP, fontStackValue } from '~~/shared/theme/constants'
import { themeDefaultsFor } from '~~/shared/theme/defaults'
import { resolveDesign } from '~~/shared/theme/design'
import { zThemeSettings } from '~~/shared/theme/settings'
import published from '~~/test/fixtures/builder/theme-published.json'
import rendered from '~~/test/fixtures/builder/theme-rendered.json'
import { MAIN_CSS, declarations, renderedTokens } from '~~/test/helpers/themeRender'
import { computedTokens, htmlElement, pageRules } from '~~/test/helpers/themeCascade'
import { contrastRatio } from '~~/shared/utils/contrast'

/**
 * What `themeCss` writes for a theme. That a seeded theme renders a store as
 * today, token by token, is `seed.spec.ts`; here: every key of the theme
 * reaches its token, in the scheme it belongs to.
 */
describe('themeCss', () => {
  const theme = themeDefaultsFor(null)
  const changed = {
    ...theme,
    radius: '0.5rem',
    container: 'narrow',
    fonts: { sans: 'inter', display: 'vollkorn', mono: 'jetbrains-mono' },
    colors: {
      light: { ...theme.colors.light, action: '#123456', accent: '#b3694b', liked: '#d94f70' },
      dark: { ...theme.colors.dark, action: '#abcdef', accent: '#e0a96d' },
    },
  }
  const css = themeCss(changed, null)
  const light = declarations(css, 'html:root')
  const dark = declarations(css, 'html.dark')

  it('writes each scheme\'s colours on its own selector', () => {
    expect(light).toMatchObject({ '--ui-primary': '#123456', '--ui-secondary': '#b3694b', '--ui-liked': '#d94f70', '--ui-success': theme.colors.light.success })
    expect(dark).toMatchObject({ '--ui-primary': '#abcdef', '--ui-secondary': '#e0a96d', '--ui-success': theme.colors.dark.success })
    expect(light['--ui-color-neutral-700']).toBe(theme.colors.light.neutral.scale['700'])
    expect(dark['--ui-color-primary-100']).toBe(theme.colors.dark.primary.scale['100'])
  })

  it('writes the radius, the width and the three faces in both schemes', () => {
    for (const scheme of [light, dark]) {
      expect(scheme).toMatchObject({
        '--ui-radius': '0.5rem',
        '--ui-container': CONTAINER_MAP.narrow,
        '--font-sans': fontStackValue('inter'),
        '--font-display': fontStackValue('vollkorn'),
        '--font-mono': fontStackValue('jetbrains-mono'),
      })
    }
  })

  it('pairs an accent the store picked with readable text, and leaves the design\'s own pairing alone', () => {
    expect(light['--ui-on-secondary']).toBe('#000000')
    expect(declarations(themeCss(theme, null), 'html:root')).not.toHaveProperty('--ui-on-secondary')
  })

  // The deep shade is the light accent at 80% (what `color-mix(... 80%,
  // black)` draws), and its text is picked for THAT fill: a bright yellow
  // stays light at 80% (white would read 1.7:1 there), the platform blue
  // takes white.
  it.each([
    ['#ffff00', '#cccc00', '#171717'],
    ['#003dff', '#0031cc', '#ffffff'],
  ])('writes the deep shade of %s and the readable text on it, in both schemes', (accent, deep, text) => {
    const css = themeCss({ ...theme, colors: { ...theme.colors, light: { ...theme.colors.light, accent } } }, null)

    for (const selector of ['html:root', 'html.dark']) {
      expect(declarations(css, selector)).toMatchObject({ '--ui-secondary-deep': deep, '--ui-on-secondary-deep': text })
    }
  })
})

/**
 * The three production stores (demo and fyteia on Groove Volt, webside on its
 * own design) as they were moved onto their theme documents. `theme-rendered.json`
 * pins what each painted before it had a theme, when its Tenant fields drew it:
 * every themed token and all 33 scale shades, in both schemes, resolved from the
 * real stylesheets (`test/helpers/themeRender.ts`). `theme-published.json` is the
 * theme each published (read from production, 2026-11-05). Now the theme block
 * alone draws them, over Nuxt UI's default palettes and the stylesheet's
 * surfaces, so a token `themeCss` stops writing, or a stylesheet that starts
 * to paint one again, shows here.
 */
describe.each(Object.entries(published))('the published theme of the production store %s', (schema, document) => {
  const settings = zThemeSettings.parse(document)
  const design = resolveDesign(schema)

  it.each(['light', 'dark'] as const)('renders every token in the %s scheme as it rendered from the Tenant fields', (scheme) => {
    expect(renderedTokens(schema, themeCss(settings, design), scheme)).toEqual(rendered[schema as keyof typeof rendered][scheme])
  })

  it('breaks no rule that stops a publish', () => {
    const blocking = evaluateContrastRules(settings, themeContrastRulesFor(design)).filter(({ rule, pass }) => rule.severity === 'error' && !pass)

    expect(blocking).toEqual([])
  })
})

/**
 * The accent as a heading (`--ds-accent-heading`, the bold newsletter's
 * accent heading), computed per scheme for a store with its own design: the
 * accent a fifth of the way from the grounds, and further until it reads at
 * 4.5:1 on every ground it sits on (`accentHeadingOn`). Groove Volt keeps its
 * own treatment in its stylesheet, so its theme writes none.
 */
describe('the accent heading', () => {
  const own = themeDefaultsFor(null)
  const withAccents = (light: string, dark: string) => ({
    ...own,
    colors: { light: { ...own.colors.light, accent: light }, dark: { ...own.colors.dark, accent: dark } },
  })
  const headings = (settings: typeof own) => ({
    light: declarations(themeCss(settings, null), 'html:root')['--ds-accent-heading']!,
    dark: declarations(themeCss(settings, null), 'html.dark')['--ds-accent-heading']!,
  })

  it('is webside’s deep shade on light, #0031cc, and its accent a fifth toward white on dark', () => {
    expect(headings(own)).toEqual({ light: '#0031cc', dark: '#5c83ff' })
  })

  it.each([
    ['webside’s blue', '#003dff', '#3364ff'],
    ['a bright yellow', '#ffff00', '#ffff00'],
    ['a dark navy', '#1a1a80', '#1a1a80'],
  ])('reads at 4.5:1 or more on every ground of each scheme, for %s', (_case, light, dark) => {
    const settings = withAccents(light, dark)
    const grounds = ownDesignTextGrounds(settings)
    const colour = headings(settings)

    for (const scheme of ['light', 'dark'] as const) {
      for (const ground of grounds[scheme]) expect(contrastRatio(colour[scheme], ground), `${scheme} on ${ground}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('is left to Groove Volt’s own stylesheet', () => {
    const volt = themeDefaultsFor('volt')
    for (const selector of ['html:root', 'html.dark']) expect(declarations(themeCss(volt, 'volt'), selector)).not.toHaveProperty('--ds-accent-heading')
  })

  // The stylesheet's value for a store with no theme is what the theme
  // would compute for the platform's own accent.
  it('falls back, without a theme, to what the theme computes for the platform accent', () => {
    expect(declarations(MAIN_CSS, ':root')['--ds-accent-heading']).toBe(headings(own).light)
    expect(declarations(MAIN_CSS, '.dark')['--ds-accent-heading']).toBe(headings(own).dark)
  })

  // The grounds it is computed for are the grounds the theme's contrast rules check.
  it('is computed on the grounds the contrast rules check', () => {
    const rules = themeContrastRulesFor(null)
    const background = (id: string) => contrastSideColor(own, rules.find(rule => rule.id === id)!.background)

    expect(ownDesignTextGrounds(own)).toEqual({
      light: [background('body-text-light'), background('accent-muted-light')],
      dark: [background('body-text-dark'), background('accent-muted-dark')],
    })
  })
})

/**
 * The label on a solid action colour (`--ui-on-primary`) and that colour under
 * the pointer (`--ui-primary-hover`): the design's own pair wherever it reads,
 * a readable one computed for the store's colour where it does not.
 */
describe('the action colour under its label', () => {
  const DESIGNS = [['webside', null], ['Groove Volt', 'volt']] as const
  const SCHEMES = [['light', 'html:root'], ['dark', 'html.dark']] as const
  const VOLT_HOVER = 'color-mix(in oklab, var(--ui-primary) 90%, transparent)'
  const DARKER = 'color-mix(in srgb, var(--ui-primary) 85%, black)'
  const FADE = 'color-mix(in oklab, var(--ui-primary) 75%, transparent)'

  const pairOf = (css: string, selector: string) => {
    const tokens = declarations(css, selector)
    return [tokens['--ui-on-primary'], tokens['--ui-primary-hover']]
  }

  it.each([
    ['demo', ['#ffffff', VOLT_HOVER], ['#17171a', VOLT_HOVER]],
    ['ekfyseosfyteias', ['#ffffff', VOLT_HOVER], ['#17171a', VOLT_HOVER]],
    ['webside', ['#ffffff', DARKER], ['#18181b', FADE]],
  ] as const)('leaves the production store %s as it was drawn', (schema, light, dark) => {
    const css = themeCss(zThemeSettings.parse(published[schema]), resolveDesign(schema))

    expect(pairOf(css, 'html:root')).toEqual(light)
    expect(pairOf(css, 'html.dark')).toEqual(dark)
  })

  it.each([
    // Yellow: ink on it. Webside's darker still reads; Volt's fade into a white page would not show.
    ['#facc15', 'light', null, '#171717', DARKER],
    ['#facc15', 'light', 'volt', '#171717', '#fbd950'],
    // Pure red reads in black alone, and 15% lighter would not show.
    ['#f00000', 'light', null, '#000000', '#f32b2b'],
    // Terracotta reads in black alone, and only lighter keeps it.
    ['#b3694b', 'light', null, '#000000', '#be8066'],
    // Near-black: darker does not show, lighter does.
    ['#171717', 'light', null, '#ffffff', '#3a3a3a'],
    // A dark blue in the dark scheme, whose design sets ink: white on it, and
    // webside's fade, which white would not read on over a white picture, is darker instead.
    ['#1d4ed8', 'dark', null, '#ffffff', '#1942b8'],
    ['#1d4ed8', 'dark', 'volt', '#ffffff', VOLT_HOVER],
  ] as const)('writes %s in the %s scheme (design %s) with the label %s and the hover %s', (action, scheme, design, label, hover) => {
    const settings = themeDefaultsFor(design)
    const css = themeCss({ ...settings, colors: { ...settings.colors, [scheme]: { ...settings.colors[scheme], action } } }, design)

    expect(pairOf(css, scheme === 'light' ? 'html:root' : 'html.dark')).toEqual([label, hover])
  })

  it.each(DESIGNS.flatMap(([name, design]) => SCHEMES.map(([scheme]) => [name, scheme, design] as const)))('reads, at rest and under the pointer, on every colour in %s, %s', (_name, scheme, design) => {
    const inverted = invertedTextOf(themeDefaultsFor(design), design, scheme)
    const steps = Array.from({ length: 18 }, (_, step) => (step * 15).toString(16).padStart(2, '0'))
    const failing = steps.flatMap(r => steps.flatMap(g => steps.map(b => `#${r}${g}${b}`))).filter((action) => {
      const { label, hover } = actionPair(action, inverted, scheme, design)
      if (contrastRatio(label, action) < 4.5) return true
      // A hover in the design's own words was judged by `actionPair`; one of its own is a colour.
      return hover.startsWith('#') && (contrastRatio(label, hover) < 4.5 || contrastRatio(action, hover) < VISIBLE_HOVER_CONTRAST)
    })

    expect(failing).toEqual([])
  })

  it('marks a fill of the primary scale in what reads on it', () => {
    const settings = themeDefaultsFor(null)
    const scale = { ...settings.colors.light.primary.scale, 500: '#facc15' }
    const css = themeCss({ ...settings, colors: { ...settings.colors, light: { ...settings.colors.light, primary: { source: '#facc15', scale } } } }, null)

    expect(declarations(css, 'html:root')['--ui-on-primary-500']).toBe('#171717')
    expect(declarations(css, 'html.dark')['--ui-on-primary-500']).toBe('#ffffff')
  })

  // The label is judged as the text each design really sets on an inverted surface.
  it.each(DESIGNS)('takes %s’s inverted text from its stylesheet', (_name, design) => {
    const settings = themeDefaultsFor(design)
    for (const [scheme] of SCHEMES) {
      const page = computedTokens(pageRules(themeCss(settings, design)), [htmlElement(scheme, design === 'volt')])
      expect(page['--ui-text-inverted']!.replace(/^(?:white|#fff)$/, '#ffffff')).toBe(invertedTextOf(settings, design, scheme))
    }
  })

  // Without a theme (the page editor, no store) the stylesheet draws the design's own hover.
  it('is, without a theme, what the stylesheet writes', () => {
    expect([declarations(MAIN_CSS, ':root')['--ui-primary-hover'], declarations(MAIN_CSS, '.dark')['--ui-primary-hover']]).toEqual([DARKER, FADE])
  })
})

/**
 * The accent under the pointer (`--ui-secondary-hover`), under the text the
 * accent carries: the design's own step wherever that text reads on it, one
 * computed for the store's accent where it does not.
 */
describe('the accent under the pointer', () => {
  const DARKER = 'color-mix(in srgb, var(--ui-secondary) 85%, black)'
  const LIGHTER = 'color-mix(in srgb, var(--ui-secondary) 85%, white)'
  const DESIGNS = [['webside', null], ['Groove Volt', 'volt']] as const
  const SCHEMES = ['light', 'dark'] as const
  const hovers = (css: string) => ['html:root', 'html.dark'].map(selector => declarations(css, selector)['--ui-secondary-hover'])

  it.each([
    ['demo', DARKER, LIGHTER],
    // Black on terracotta read at 3.84:1 a step darker; lighter keeps it.
    ['ekfyseosfyteias', '#be8066', LIGHTER],
    // White on Nuxt UI's fade of the blue read at 4.35:1.
    ['webside', DARKER, DARKER],
  ] as const)('is, in the production store %s, %s in light and %s in dark', (schema, light, dark) => {
    expect(hovers(themeCss(zThemeSettings.parse(published[schema]), resolveDesign(schema)))).toEqual([light, dark])
  })

  it.each(DESIGNS.flatMap(([name, design]) => SCHEMES.map(scheme => [name, scheme, design] as const)))('reads on every accent in %s, %s', (_name, scheme, design) => {
    const steps = Array.from({ length: 18 }, (_, step) => (step * 15).toString(16).padStart(2, '0'))
    const mixed = (accent: string, toward: number) => `#${[1, 3, 5].map(at => Math.round(Number.parseInt(accent.slice(at, at + 2), 16) * 0.85 + toward * 0.15).toString(16).padStart(2, '0')).join('')}`
    const drawn = (accent: string, hover: string) => hover === DARKER ? mixed(accent, 0) : hover === LIGHTER ? mixed(accent, 255) : hover
    const failing = [themeDefaultsFor(design).colors[scheme].accent, ...steps.flatMap(r => steps.flatMap(g => steps.map(b => `#${r}${g}${b}`)))].filter((accent) => {
      const { label, hover } = accentPair(accent, scheme, design)
      return contrastRatio(label, drawn(accent, hover)) < 4.5 || contrastRatio(accent, drawn(accent, hover)) < VISIBLE_HOVER_CONTRAST
    })

    expect(failing).toEqual([])
  })

  it.each(DESIGNS)('is judged under the text %s’s stylesheet writes on its own accent', (_name, design) => {
    const css = themeCss(themeDefaultsFor(design), design)
    for (const scheme of SCHEMES) {
      expect(computedTokens(pageRules(css), [htmlElement(scheme, design === 'volt')])['--ui-on-secondary']).toBe(ownAccentTextOf(design, scheme))
    }
  })

  it('is, without a theme, what the stylesheet writes', () => {
    expect([declarations(MAIN_CSS, ':root')['--ui-secondary-hover'], declarations(MAIN_CSS, '.dark')['--ui-secondary-hover']]).toEqual([DARKER, DARKER])
  })
})

/** A radio's dot and a switch's thumb: the page's surface, as Nuxt UI draws them, wherever it shows on the fill at 3:1. */
describe('a dot or a thumb on a solid colour', () => {
  const SELECTORS = { light: 'html:root', dark: 'html.dark' } as const
  const DESIGNS = [['webside', null], ['Groove Volt', 'volt']] as const
  const knobs = (css: string, scheme: 'light' | 'dark') => {
    const tokens = declarations(css, SELECTORS[scheme])
    return [tokens['--ui-knob-on-primary'], tokens['--ui-knob-on-secondary']]
  }

  it.each(Object.entries(published))('stays the surface in the production store %s', (schema, document) => {
    const settings = zThemeSettings.parse(document)
    const design = resolveDesign(schema)
    for (const scheme of ['light', 'dark'] as const) {
      const surface = surfaceOf(settings, design, scheme)
      expect(knobs(themeCss(settings, design), scheme)).toEqual([surface, surface])
    }
  })

  it.each(DESIGNS)('is dark on yellow and white on near-black where the surface does not show, in %s', (_name, design) => {
    const settings = themeDefaultsFor(design)
    const withColours = (scheme: 'light' | 'dark', colour: string) =>
      knobs(themeCss({ ...settings, colors: { ...settings.colors, [scheme]: { ...settings.colors[scheme], action: colour, accent: colour } } }, design), scheme)

    expect(withColours('light', '#facc15')).toEqual(['#171717', '#171717'])
    expect(withColours('dark', '#101010')).toEqual(['#ffffff', '#ffffff'])
  })

  it.each(DESIGNS)('takes %s’s surface from its stylesheet', (_name, design) => {
    const settings = themeDefaultsFor(design)
    for (const scheme of ['light', 'dark'] as const) {
      expect(computedTokens(pageRules(themeCss(settings, design)), [htmlElement(scheme, design === 'volt')])['--ui-bg']).toBe(surfaceOf(settings, design, scheme))
    }
  })
})

/**
 * The action colour as small text (`--ui-primary-text`, e.g. the newsletter
 * band's links): unchanged wherever it already reads at 4.5:1 on every ground
 * of its scheme, else moved toward black (light) or white (dark) until it does.
 */
describe('the action colour as text', () => {
  const SELECTORS = { light: 'html:root', dark: 'html.dark' } as const
  const DESIGNS = [['webside', null], ['Groove Volt', 'volt']] as const
  const SCHEMES = ['light', 'dark'] as const
  const primaryText = (css: string, scheme: 'light' | 'dark') => declarations(css, SELECTORS[scheme])['--ui-primary-text']!

  it.each(Object.entries(published))('keeps the action colour unchanged in the production store %s', (schema, document) => {
    const settings = zThemeSettings.parse(document)
    const design = resolveDesign(schema)
    const css = themeCss(settings, design)

    for (const scheme of SCHEMES) {
      expect(primaryText(css, scheme)).toBe(settings.colors[scheme].action)
    }
  })

  it('darkens webside’s default #737373 just enough to read on a warm near-white store ground (#fdf8ee)', () => {
    const base = themeDefaultsFor(null)
    const withGround = { ...base, colors: { ...base.colors, light: { ...base.colors.light, ground: '#fdf8ee' } } }
    const colour = primaryText(themeCss(withGround, null), 'light')

    expect(contrastRatio('#737373', '#fdf8ee')).toBeLessThan(4.5)
    expect(colour).not.toBe('#737373')
    for (const ground of textGroundsOf(withGround, null, 'light')) {
      expect(contrastRatio(colour, ground), `${colour} on ${ground}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(DESIGNS.flatMap(([name, design]) => SCHEMES.map(scheme => [name, scheme, design] as const)))('reads at 4.5:1 or more on every ground for every colour in %s, %s', (_name, scheme, design) => {
    const settings = themeDefaultsFor(design)
    const withGround = {
      ...settings,
      colors: {
        ...settings.colors,
        [scheme]: { ...settings.colors[scheme], ground: scheme === 'light' ? '#fdf8ee' : '#241c12' },
      },
    }
    const grounds = textGroundsOf(withGround, design, scheme)
    const toward = scheme === 'light' ? '#000000' : '#ffffff'
    const steps = Array.from({ length: 18 }, (_, step) => (step * 15).toString(16).padStart(2, '0'))
    const failing = steps.flatMap(r => steps.flatMap(g => steps.map(b => `#${r}${g}${b}`))).filter((action) => {
      const text = colourTextOn(action, grounds, toward)
      return grounds.some(ground => contrastRatio(text, ground) < 4.5)
    })

    expect(failing).toEqual([])
  })

  it.each(DESIGNS)('takes %s’s base grounds from its stylesheet', (_name, design) => {
    const settings = themeDefaultsFor(design)
    for (const scheme of SCHEMES) {
      const page = computedTokens(pageRules(themeCss(settings, design)), [htmlElement(scheme, design === 'volt')])
      expect(textGroundsOf(settings, design, scheme)).toEqual([page['--ui-bg'], page['--ui-bg-muted']])
    }
  })

  it('falls back, without a theme, to the action colour in both schemes', () => {
    expect([declarations(MAIN_CSS, ':root')['--ui-primary-text'], declarations(MAIN_CSS, '.dark')['--ui-primary-text']])
      .toEqual(['var(--ui-primary)', 'var(--ui-primary)'])
  })
})

/**
 * A tinted button writes its words and icon on a tint of its own colour
 * (`--ui-<color>-on-tint`, `app.config.ts`): 15% of it under the pointer.
 */
describe('a tinted button\'s words', () => {
  const COLOURS = { primary: 'action', success: 'success', info: 'info', warning: 'warning', error: 'error' } as const
  const cases = ([['webside', null], ['Groove Volt', 'volt']] as const).flatMap(([name, design]) =>
    (['light', 'dark'] as const).map(scheme => [name, scheme, design] as const))

  it.each(cases)('read at 4.5:1 or more on their own tint over every ground in %s, %s', (_name, scheme, design) => {
    const base = themeDefaultsFor(design)
    const settings = { ...base, colors: { ...base.colors, [scheme]: { ...base.colors[scheme], ground: scheme === 'light' ? '#fdf8ee' : '#241c12' } } }
    const written = declarations(themeCss(settings, design), scheme === 'light' ? 'html:root' : 'html.dark')

    const failing = Object.entries(COLOURS).flatMap(([name, key]) => textGroundsOf(settings, design, scheme)
      .map(ground => mixToward(ground, settings.colors[scheme][key], 15))
      .filter(tint => contrastRatio(written[`--ui-${name}-on-tint`]!, tint) < 4.5)
      .map(tint => `${name}: ${written[`--ui-${name}-on-tint`]} on ${tint}`))

    expect(failing).toEqual([])
  })
})
