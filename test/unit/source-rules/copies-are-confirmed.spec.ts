import { globSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP, readSource, withoutComments } from '../../helpers/sourceText'

/**
 * The app writes to the clipboard in one place, `useCopy`, which answers
 * whether the browser did it. VueUse's `useClipboard` sets `copied` even when
 * the browser refused, so a button built on it says "copied" over a clipboard
 * that holds something else.
 */
describe('a copy', () => {
  it('goes through useCopy', () => {
    const others = globSync('**/*.{ts,vue}', { cwd: APP })
      .filter(file => file !== 'composables/useCopy.ts')
      .filter(file => /\buseClipboard(?:Items)?\b|\bnavigator\.clipboard\b|\bexecCommand\b/.test(withoutComments(readSource(resolve(APP, file)))))

    expect(others).toEqual([])
  })
})
