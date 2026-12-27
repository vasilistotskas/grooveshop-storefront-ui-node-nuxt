import { afterEach, describe, expect, it } from 'vitest'
import { isInPart, watchTyping } from '~/utils/typedHere'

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
    expect([...typedHere()].map(({ id }) => id)).toEqual(['before', 'after'])

    window.history.replaceState(null, '', '/blog')
    expect([...typedHere()]).toEqual([])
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
