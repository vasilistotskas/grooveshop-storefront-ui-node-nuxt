import { describe, expect, it } from 'vitest'
import published from '~~/test/fixtures/builder/theme-published.json'
import { THEME_SHADES } from '~~/shared/theme/constants'
import { themeScaleFrom } from '~~/shared/theme/scale'

/**
 * `test/fixtures/builder/theme-scale-cases.json` holds `themeScaleFrom`'s
 * answer, shade by shade, for a spread of source colours: the production
 * themes' own, greys, the lightest and darkest, saturated primaries, colours
 * at the edge of sRGB and an upper-case hex. A second implementation of the
 * scale (the agent gateway's Go port, with `withScaleColour`) is held to the
 * same vectors, so it reproduces the storefront's scales exactly without a
 * table of its own.
 *
 * Generated from `themeScaleFrom`, so it cannot drift: a change fails here
 * until regenerated with
 * `pnpm vitest run --project=unit test/unit/shared/theme/scaleCases.spec.ts -u`
 * and reviewed in the diff. `source` is `#rrggbb` (`srgbFromHex` reads no
 * other form; a scale's own source is stored lower-case).
 */
const EXTRA_SOURCES = [
  // greys, from black to white
  '#000000', '#111111', '#808080', '#cccccc', '#ffffff',
  // the lightest and darkest colours that still have a hue
  '#fffafa', '#f0fff4', '#fdf2ff', '#010008', '#100000', '#001a0a',
  // saturated primaries and secondaries, at the edge of sRGB
  '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff',
  // a spread of hues at mid lightness
  '#16a34a', '#eab308', '#7c3aed', '#0891b2', '#b3694b', '#ff00bd', '#003dff',
  // upper case reads the same, and the anchor keeps the source lower-cased
  '#FF5733', '#1E90FF',
]

/** Every colour a production theme stores as a source, in either scheme. */
function publishedSources(): string[] {
  return Object.values(published).flatMap(theme =>
    [theme.colors.light, theme.colors.dark].flatMap(scheme =>
      [scheme.primary, scheme.secondary, scheme.neutral].map(colour => colour.source)))
}

const sources = [...new Set([...publishedSources(), ...EXTRA_SOURCES])]
const cases = sources.map(source => ({ source, scale: themeScaleFrom(source) }))

describe('the theme scale cases fixture', () => {
  it('is what themeScaleFrom answers', async () => {
    await expect(`${JSON.stringify(cases, null, 2)}\n`).toMatchFileSnapshot('../../../fixtures/builder/theme-scale-cases.json')
  })

  it('covers the production themes, greys and the colours at the edge of sRGB', () => {
    expect(sources).toEqual(expect.arrayContaining([...publishedSources(), '#000000', '#ffffff', '#ff0000', '#FF5733']))
    expect(cases.length).toBeGreaterThan(30)
  })

  it('gives every case all eleven shades as #rrggbb', () => {
    for (const { scale } of cases) {
      expect(Object.keys(scale)).toEqual([...THEME_SHADES].map(String))
      for (const hex of Object.values(scale)) expect(hex).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})
