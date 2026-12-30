import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { APP, readSource, withoutComments } from '../../helpers/sourceText'

/**
 * The stylesheet half of the theme contract.
 *
 * `app/app.config.ts` points Nuxt UI at a handful of custom tokens and
 * one custom class; `test/nuxt/theme/` renders the components to prove
 * the config applies them. What those renders cannot see is whether the
 * token or class they name is actually DEFINED — a missing definition
 * fails silently, back to Nuxt UI's default:
 *
 * - `--ui-on-secondary` / `--ui-on-success` / `--ui-on-warning` are what
 *   goes ON a solid accent/green/amber surface. `text-inverted` flips to
 *   near-black in dark mode, which measured 3.72:1 on the "New" badge;
 *   white on amber measured 2.94:1 and white on green 3.22:1 in light.
 * - `--ui-secondary-text` is the accent used AS TEXT; the fill measured
 *   4.18:1 on the dark page. It is derived from the accent so a tenant
 *   theme overriding `--ui-secondary` stays correct without knowing this.
 * - `--ui-on-primary` is the text on the store's action colour: white on a
 *   yellow measured 1.53:1. `--ui-on-primary-500` is the mark on the scale's 500.
 * - `--ui-primary-hover` is a solid primary button's fill while hovered or
 *   pressed; Nuxt UI's fade left webside's label at 3:1.
 * - `.tap-press` is the pressed state every UButton carries. Tailwind's
 *   preflight removes the tap highlight, so without it a tap looks like
 *   no tap until the next paint — which the merchant reported as the
 *   site not responding.
 *
 * Asserted per scheme (`:root` and `.dark`), not by counting
 * occurrences: a count also passes on two definitions in one block.
 */
const css = withoutComments(readSource(resolve(APP, 'assets/css/main.css')))

/** The declarations of the top-level rule `selector { … }`, braces matched. */
function ruleBody(selector: string): string {
  const open = css.indexOf(`\n${selector} {`)
  if (open === -1) throw new Error(`main.css has no top-level ${selector} rule`)
  let depth = 0
  for (let at = css.indexOf('{', open); at < css.length; at++) {
    if (css[at] === '{') depth++
    else if (css[at] === '}' && --depth === 0) return css.slice(css.indexOf('{', open) + 1, at)
  }
  throw new Error(`${selector} is never closed`)
}

const declares = (body: string, token: string) =>
  new RegExp(`(?:^|[;{\\s])${token}\\s*:`).test(body)

describe('the theme tokens app.config.ts relies on', () => {
  it.each([
    '--ui-primary-hover',
    '--ui-primary-text',
    '--ui-on-primary',
    '--ui-on-primary-500',
    '--ui-on-secondary',
    '--ui-secondary-hover',
    '--ui-knob-on-primary',
    '--ui-knob-on-secondary',
    '--ui-on-success',
    '--ui-on-warning',
    '--ui-secondary-text',
    '--ui-primary-on-tint',
    '--ui-success-on-tint',
    '--ui-info-on-tint',
    '--ui-warning-on-tint',
    '--ui-error-on-tint',
  ])('%s is defined for both colour schemes', (token) => {
    expect(declares(ruleBody(':root'), token), `${token} missing from :root`).toBe(true)
    expect(declares(ruleBody('.dark'), token), `${token} missing from .dark`).toBe(true)
  })

  it('derives the dark accent-as-text from the accent rather than hardcoding it', () => {
    // A fixed light blue would be wrong for every tenant but this one.
    expect(ruleBody('.dark')).toMatch(
      /--ui-secondary-text:\s*color-mix\([^;]*var\(--ui-secondary\)/,
    )
  })

  it('exposes the accent-as-text as the text-accent utility, which article links use', () => {
    // Blog, CMS and legal body copy is authored HTML — no component can
    // fix a link colour there, so the stylesheet has to.
    expect(css).toMatch(/@utility text-accent\s*\{\s*color:\s*var\(--ui-secondary-text\)/)
    expect(ruleBody('.article')).toMatch(/\ba\s*\{\s*@apply text-accent\b/)
  })
})

describe('the tap-press class', () => {
  it('darkens a held control', () => {
    expect(css).toMatch(/\.tap-press:active\s*\{\s*filter:\s*brightness\(/)
  })

  it('dips it only when motion is welcome', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: no-preference\)\s*\{[^}]*\.tap-press:active\s*\{\s*transform:\s*scale\(0\.97\)/,
    )
  })

  it('leaves a disabled control looking unpressable', () => {
    expect(css).toMatch(/\.tap-press:disabled:active,\s*\.tap-press\[aria-disabled="true"\]:active\s*\{\s*transform:\s*none;\s*filter:\s*none;/)
  })

  it('darkens navigation links but never sweeps in every anchor', () => {
    // Scaling a line of body text reads as a glitch, not a press.
    expect(css).toMatch(/\bnav a:active\b/)
    expect(css).not.toMatch(/^\s*a:active/m)
  })
})

/**
 * The Groove Volt scope: `<html data-design="volt">`, which
 * `app/plugins/design.ts` sets for every store but the webside
 * tree. Its rules restate the base `:root` / `.dark` tokens at the same
 * specificity, so they must come AFTER them; the tenant theme's
 * `html:root` / `html.dark` out-specifies both (`test/unit/server/plugins/tenant-theme.spec.ts`).
 */
describe('the Volt design scope', () => {
  const VOLT = '[data-design="volt"]'
  const VOLT_DARK = '[data-design="volt"]:where(.dark)'

  it.each([
    '--ui-secondary-soft',
    '--ui-success-soft',
    '--ui-warning-soft',
    '--ui-error-soft',
    '--ui-info-soft',
    '--ui-scrim',
    '--ui-overlay-shadow',
  ])('defines %s, which the Volt theme paints with', (token) => {
    expect(declares(ruleBody(VOLT), token), `${token} missing from ${VOLT}`).toBe(true)
  })

  // `themeCss` writes these for every store, and `data-design="volt"` is set
  // only where it does, so a literal here is a second source: Volt's values
  // are `themeDefaultsFor('volt')`. The base `:root` / `.dark` keep theirs,
  // which draw the page editor and a page with no store.
  it.each([
    '--ui-primary',
    '--ui-on-primary',
    '--ui-primary-hover',
    '--ui-primary-text',
    '--ui-secondary',
    '--ui-secondary-hover',
    '--ui-success',
    '--ui-warning',
    '--ui-error',
    '--ui-info',
    '--ui-liked',
    '--ui-radius',
    '--ui-container',
    '--font-sans',
    '--font-display',
    '--font-mono',
  ])('leaves %s to the theme block, in both colour schemes', (token) => {
    expect(declares(ruleBody(VOLT), token), `${token} in ${VOLT}`).toBe(false)
    expect(declares(ruleBody(VOLT_DARK), token), `${token} in ${VOLT_DARK}`).toBe(false)
  })

  it('overrides the base tokens by coming after them', () => {
    expect(css.indexOf(`\n${VOLT} {`)).toBeGreaterThan(css.indexOf('\n:root {'))
    expect(css.indexOf(`\n${VOLT_DARK} {`)).toBeGreaterThan(css.indexOf('\n.dark {'))
  })

  it('keeps its dark block at attribute specificity, below a tenant\'s html.dark', () => {
    // `[data-design="volt"].dark` would be (0,2,0) and beat the tenant
    // theme's `html.dark` (0,1,1); `:where()` adds nothing.
    expect(ruleBody(VOLT_DARK)).toMatch(/--ui-bg:/)
    expect(css).not.toMatch(/\[data-design="volt"\]\.dark\b/)
  })
})
