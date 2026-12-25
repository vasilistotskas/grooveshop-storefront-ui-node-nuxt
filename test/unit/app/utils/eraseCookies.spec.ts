import { afterEach, describe, expect, it, vi } from 'vitest'
import { eraseCookies } from '~~/app/utils/eraseCookies'

describe('eraseCookies', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('erases each on the page\'s host and on every domain above it', () => {
    const written: string[] = []
    vi.stubGlobal('window', { location: { hostname: 'www.shop.gr' } })
    vi.stubGlobal('document', {
      set cookie(value: string) {
        written.push(value)
      },
    })

    eraseCookies(['_a', '_b'])

    expect(written).toEqual(['_a', '_b'].flatMap(name => [
      `${name}=; Max-Age=0; Path=/`,
      `${name}=; Max-Age=0; Path=/; Domain=www.shop.gr`,
      `${name}=; Max-Age=0; Path=/; Domain=shop.gr`,
      `${name}=; Max-Age=0; Path=/; Domain=gr`,
    ]))
  })
})
