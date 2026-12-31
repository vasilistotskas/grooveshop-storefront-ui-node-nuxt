import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { isInPart, watchTyping } from '~/utils/typedHere'

setFlagsFromString('--expose-gc')
/** Node's own collector: what is only weakly held is gone once it has run. */
const collect = runInNewContext('gc') as () => void

const drawn = (html: string) => {
  document.body.innerHTML = html
  return document.body
}
afterEach(() => {
  document.body.innerHTML = ''
})

describe('watchTyping', () => {
  it('knows the fields filled before it listens and those typed in after, on the page they are on alone', () => {
    window.history.replaceState(null, '', '/contact')
    drawn('<input id="before"><input id="server" value="from the server"><textarea id="after"></textarea>')
    document.querySelector<HTMLInputElement>('#before')!.value = 'typed'
    const typedHere = watchTyping()
    document.querySelector('#after')!.dispatchEvent(new Event('input', { bubbles: true }))
    expect([typedHere().typed, typedHere().fields.map(({ id }) => id)]).toEqual([true, ['before', 'after']])

    window.history.replaceState(null, '', '/blog')
    expect(typedHere()).toEqual({ typed: false, fields: [] })
  })

  it('keeps no field that left the page, and still knows that they typed', async () => {
    window.history.replaceState(null, '', '/_builder')
    const typedHere = watchTyping()
    const left = (() => {
      const field = drawn('<input>').querySelector('input')!
      field.dispatchEvent(new Event('input', { bubbles: true }))
      return new WeakRef(field)
    })()
    document.body.innerHTML = ''
    // A `WeakRef` holds its target until the job that made it has ended.
    await flushPromises()

    collect()

    expect(left.deref()).toBeUndefined()
    expect(typedHere()).toEqual({ typed: true, fields: [] })
  })
})

describe('isInPart', () => {
  const FIELD = '<label><input></label>'
  const holds = () => isInPart(document.body.firstChild!, document.querySelector('input')!)

  it.each([
    ['is one element that holds the field', `<form>${FIELD}</form>`, true],
    ['is one element before the field\'s', `<nav></nav>${FIELD}`, false],
    ['is several, one of which holds it', `<!--[--><h1></h1><!--[--><p></p><!--]-->${FIELD}<!--]-->`, true],
    ['is several, and ends before it', `<!--[--><h1></h1><!--[--><p></p><!--]--><!--]-->${FIELD}`, false],
    ['is empty', `<!---->${FIELD}`, false],
  ])('a part that %s', (_, html, expected) => {
    drawn(html)

    expect(holds()).toBe(expected)
  })
})
