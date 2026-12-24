import { describe, expect, it } from 'vitest'
import { APP, appLabel, parseSfc, vueFiles } from '~~/test/helpers/sourceText'

/**
 * A renderer that sizes its videos 16:9 must leave the portrait ones
 * (`.embed-portrait`, `sanitizeRichHtml`) out: a Short's box is as authored,
 * and its poster is a portrait picture a landscape box would cut to a band.
 */
const SIZED_EMBED = /\brich-embed\b|\biframe\b/

/** Every style rule of a component that gives a video a proportion, as its selectors. */
function proportionRules(file: string): string[][] {
  return parseSfc(file).styles.flatMap(({ content }) =>
    [...content.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selectors, body]) => SIZED_EMBED.test(selectors!) && /(?:^|[\s;])aspect-ratio\s*:/.test(body!))
      .map(([, selectors]) => selectors!.split(',').map(selector => selector.trim()).filter(selector => SIZED_EMBED.test(selector))),
  )
}

describe('portrait embeds keep their box', () => {
  const found = vueFiles(APP).flatMap(file => proportionRules(file).map(selectors => ({ file: appLabel(file), selectors })))

  it('finds the renderers that size their videos', () => {
    expect(found.map(rule => rule.file).sort()).toEqual([
      'components/Blog/Article.vue',
      'components/variants/ekfyseosfyteias/Blog/Prose.vue',
    ])
  })

  it('leaves a portrait embed out of every one', () => {
    const sizing = found.flatMap(({ file, selectors }) => selectors.filter(selector => !selector.includes(':not(.embed-portrait)')).map(selector => `${file}: ${selector}`))

    expect(sizing).toEqual([])
  })
})
