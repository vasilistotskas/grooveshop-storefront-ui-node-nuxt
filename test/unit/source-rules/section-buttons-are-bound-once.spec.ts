import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APP } from '../../helpers/sourceText'

/**
 * A section's `button` part is bound to `UButton` in one place,
 * `PageSection/Button.vue`, so what a button can do (a link, an add to cart)
 * reaches every section and design at once. A part is told by its canvas mark
 * (`button.mark`), which every drawn part carries.
 */
describe('a section\'s button', () => {
  it('is drawn by PageSection/Button alone', () => {
    const drawn = globSync('components/**/*.vue', { cwd: APP })
      .filter(file => /<UButton\b(?:[^>"]|"[^"]*")*?v-bind="[\w.]+\.mark"/.test(readFileSync(`${APP}/${file}`, 'utf8')))

    expect(drawn).toEqual(['components/PageSection/Button.vue'])
  })
})
