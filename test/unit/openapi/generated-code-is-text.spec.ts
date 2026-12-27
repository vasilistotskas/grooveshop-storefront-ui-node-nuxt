import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { zFormAnswerRequest } from '~~/shared/openapi/zod.gen'

/**
 * The generator prints a pattern's `\uNNNN` as the character itself, so one of
 * a control character made the file binary: `grep` skipped it. Django states
 * such a pattern with `\xNN`, which it leaves alone (#957).
 */
const ROOT = resolve(import.meta.dirname, '../../..')
const isControl = (character: string) => character < ' ' && !'\t\n\r'.includes(character)

describe('the generated API code', () => {
  it.each(['openapi', 'openapi-allauth'].flatMap(folder => ['types', 'zod'].map(name => `shared/${folder}/${name}.gen.ts`)))('%s holds no control character', (file) => {
    const lines = readFileSync(resolve(ROOT, file), 'utf8').split('\n')

    expect(lines.flatMap((line, index) => [...line].some(isControl) ? [index + 1] : [])).toEqual([])
  })

  it('takes the path of a page and none with a space or a control character in it', () => {
    const { path } = zFormAnswerRequest.shape
    const refused = Array.from({ length: 0x80 }, (_, code) => String.fromCharCode(code)).filter(character => !path.safeParse(`/a${character}b`).success)

    expect(refused).toEqual([...Array.from({ length: 0x21 }, (_, code) => String.fromCharCode(code)), '#', '?', '\x7f'])
    expect(['/', '/en/προσφορές', '//other.test', 'quote'].map(value => path.safeParse(value).success)).toEqual([true, true, false, false])
  })
})
