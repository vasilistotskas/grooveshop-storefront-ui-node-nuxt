import { describe, expect, it, vi } from 'vitest'
import { parseUrl } from '~~/shared/utils/url'

describe('parseUrl', () => {
  it('parses an absolute URL and refuses anything else', () => {
    expect(parseUrl('https://store.test/a?b=1')?.pathname).toBe('/a')
    expect(parseUrl('/a')).toBeUndefined()
    expect(parseUrl('')).toBeUndefined()
  })

  it('works in a browser without URL.canParse and URL.parse (Chrome before 120, Safari before 17)', () => {
    vi.spyOn(URL, 'canParse').mockImplementation(() => {
      throw new TypeError('URL.canParse is not a function')
    })
    vi.spyOn(URL, 'parse').mockImplementation(() => {
      throw new TypeError('URL.parse is not a function')
    })

    expect(parseUrl('https://store.test/a')?.host).toBe('store.test')
    expect(parseUrl('not a url')).toBeUndefined()
  })
})
