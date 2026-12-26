import { describe, expect, it } from 'vitest'
import { APP, appLabel, readSource, vueFiles } from '../../helpers/sourceText'

/**
 * Reka UI announces the open step of a `UStepper` in English, whatever the
 * page's language, and takes no text for it. `Steps` says it in the page's and
 * silences that line, so every flow draws its steps with it.
 */
describe('steps', () => {
  it('are drawn by `Steps`, never by `UStepper` directly', () => {
    const direct = vueFiles(APP).filter(file => /<(?:Lazy)?(?:UStepper|u-stepper)\b/.test(readSource(file)))

    expect(direct.map(appLabel)).toEqual(['components/Steps.vue'])
  })
})
