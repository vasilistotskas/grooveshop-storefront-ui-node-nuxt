import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP, appLabel, callsIn } from '../../helpers/sourceText'

/**
 * A page that has nothing to show throws `missingPageError` or `pageError`
 * (`app/utils/pageError.ts`), never an error of its own: in the browser Nuxt
 * shows the error page for a fatal error only, and the pages that forgot the
 * word were left empty by a link inside the store (storefront #866).
 */
const HELPER = 'utils/pageError.ts'

describe('the error of a page', () => {
  it('is made in one place', () => {
    const calls = readdirSync(APP, { recursive: true, encoding: 'utf8' })
      .filter(file => /\.(?:vue|ts)$/.test(file))
      .map(file => resolve(APP, file))
      .flatMap(file => callsIn(file, /^(?:createError|showError)$/).map(({ line }) => [appLabel(file), line] as const))

    expect(calls.map(([file]) => file), 'the helper must still make it').toContain(HELPER)
    expect(calls.filter(([file]) => file !== HELPER).map(([file, line]) => `${file}:${line}`), 'throw missingPageError(t, error) or pageError({ … })').toEqual([])
  })
})
