import { describe, expect, it } from 'vitest'
import { pageLocation, pageOfQuery, withPageQuery } from '~/utils/pageLink'

describe('pageOfQuery', () => {
  it.each([
    [{}, 1],
    [{ page: '1' }, 1],
    [{ page: '2' }, 2],
    [{ page: '17' }, 17],
    [{ page: '0' }, 1],
    [{ page: '-3' }, 1],
    [{ page: 'abc' }, 1],
    [{ page: '2.5' }, 1],
    [{ page: '' }, 1],
    [{ page: ['2', '3'] }, 1],
  ])('reads %j as page %i', (query, page) => {
    expect(pageOfQuery(query)).toBe(page)
  })
})

describe('pageLocation', () => {
  const route = { path: '/en/blog', query: { ordering: '-published_at', category: '3', page: '2' } }

  it('names page 3 with ?page=3 and keeps every other parameter', () => {
    expect(pageLocation(route, 3)).toEqual({
      path: '/en/blog',
      query: { ordering: '-published_at', category: '3', page: '3' },
    })
  })

  it('leaves ?page out of page 1, the list\'s own address', () => {
    expect(pageLocation(route, 1)).toEqual({
      path: '/en/blog',
      query: { ordering: '-published_at', category: '3' },
    })
  })

  it('does not change the route it was given', () => {
    pageLocation(route, 1)

    expect(route.query.page).toBe('2')
  })
})

describe('withPageQuery', () => {
  const url = 'https://shop.test/blog'

  it('adds ?page from page 2 on', () => {
    expect(withPageQuery(url, 2)).toBe('https://shop.test/blog?page=2')
  })

  it('names page 1 without a query', () => {
    expect(withPageQuery(url, 1)).toBe(url)
  })

  it('drops whatever query and hash the url carried', () => {
    expect(withPageQuery(`${url}?utm_source=x&page=5#top`, 3)).toBe('https://shop.test/blog?page=3')
    expect(withPageQuery(`${url}?utm_source=x`, 1)).toBe(url)
  })
})
