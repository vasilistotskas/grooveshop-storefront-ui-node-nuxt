import { join } from 'node:path'
import { Window } from 'happy-dom'
import { expect, it } from 'vitest'
import { resolveDesign } from '~~/shared/theme/design'
import { COMPONENTS, parseSfc } from '~~/test/helpers/sourceText'
import { MAIN_CSS } from '~~/test/helpers/themeRender'

// Unlike themeCascade, Happy DOM evaluates :has() and media queries. It
// substitutes custom properties but leaves calc() in the computed style.
it.each<[string, string, number, string, ('visible' | 'dismissed')?]>([
  ['default', 'Chrome/Navbar', 390, 'calc(3.75rem + 0.5rem)'],
  ['default', 'Chrome/Navbar', 1280, 'calc(4.5rem + 0.5rem)'],
  ['default', 'Chrome/Navbar', 390, 'calc(calc(3.75rem + 2.375rem) + 0.5rem)', 'visible'],
  ['default', 'Chrome/Navbar', 390, 'calc(3.75rem + 0.5rem)', 'dismissed'],
  ['webside', 'variants/webside/Builder/Navbar', 390, 'calc(calc(3.5rem + 1px) + 0.5rem)'],
  ['webside', 'variants/webside/Builder/Navbar', 768, 'calc(calc(4.5rem + 1px) + 0.5rem)'],
  ['ekfyseosfyteias', 'Chrome/variants/ekfyseosfyteias/Navbar', 390, '0px'],
])('%s leaves room for its %s at %ipx (case %#)', async (schema, navbar, width, expected, announcement) => {
  const window = new Window({ width })
  try {
    const { document } = window
    const design = resolveDesign(schema)
    if (design) document.documentElement.setAttribute('data-design', design)
    const style = document.createElement('style')
    style.textContent = MAIN_CSS
    document.head.append(style)
    document.body.innerHTML = parseSfc(join(COMPONENTS, `${navbar}.vue`)).template!.content
    if (announcement) {
      const banner = document.createElement('div')
      banner.setAttribute('data-banner-id', 'announcement')
      if (announcement === 'dismissed') banner.style.display = 'none'
      document.querySelector('chromeannouncementbar')!.replaceWith(banner)
    }
    expect(window.getComputedStyle(document.documentElement).getPropertyValue('scroll-padding-top')).toBe(expected)
  }
  finally {
    await window.close()
  }
})
