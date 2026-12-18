import { describe, expect, it } from 'vitest'
import { shareText } from '~/utils/shareText'

describe('shareText', () => {
  const url = 'https://shop.test/post'
  const room = 200 - url.length - 1

  it('keeps the title through the last available character', () => {
    expect(shareText('αβ', url)).toBe(`αβ ${url}`)
    expect(shareText('α'.repeat(room), url)).toBe(`${'α'.repeat(room)} ${url}`)
  })

  it('shortens only the title without splitting a surrogate pair', () => {
    expect(shareText('α'.repeat(300), url)).toBe(`${'α'.repeat(room - 1)}… ${url}`)
    const prefix = 'α'.repeat(room - 2)
    expect(shareText(`${prefix}🌷β`, url)).toBe(`${prefix}… ${url}`)
  })

  it('sends the URL alone when even an ellipsis and space cannot fit', () => {
    for (const length of [199, 200, 201]) {
      const longUrl = url.padEnd(length, 'a')
      expect(shareText('αβ', longUrl)).toBe(longUrl)
    }
  })
})
