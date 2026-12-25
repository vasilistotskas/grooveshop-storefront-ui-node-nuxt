import { describe, it, expect, beforeEach } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import RailMagazine from '~/components/Blog/RailMagazine.vue'
import { makeBlogPost } from '~~/test/fixtures/blog'
import { setTenant } from '~~/test/helpers/tenant'

const post = (id: number, title: string, publishedAt: string | null, subtitle = '') =>
  makeBlogPost({ id, publishedAt, translations: { el: { title, subtitle } } })

const POSTS = [
  // In the shop this is already June, and summer; in UTC, May, and spring.
  post(1, 'Το ροζ χωράφι', '2026-06-01T01:00:00+03:00', 'Ανθισμένες ροδακινιές.'),
  post(2, 'Χορός στην πλατεία', '2025-08-02T10:00:00+03:00'),
  post(3, 'Γιορτή κάστανου', '2024-10-20T10:00:00+03:00'),
  post(4, 'Γλυκά και παραμύθια', '2024-12-15T10:00:00+02:00'),
]

const mountRail = (props: Record<string, unknown> = {}) => mountSuspended(RailMagazine, { route: false, props: { posts: POSTS, ...props } })

/** The season cards of a blog band in its magazine look. */
describe('Blog/RailMagazine', () => {
  beforeEach(() => {
    setTenant()
  })

  it('names the season and the month of every post, as the shop\'s calendar has them', async () => {
    const wrapper = await mountRail()

    expect(wrapper.findAll('li').map(li => li.get('p').text())).toEqual([
      'ΚαλοκαίριΙούνιος 2026', 'ΚαλοκαίριΑύγουστος 2025', 'ΦθινόπωροΟκτώβριος 2024', 'ΧειμώναςΔεκέμβριος 2024',
    ])
  })

  it('titles each card, with the subtitle only where there is one', async () => {
    const wrapper = await mountRail()

    expect(wrapper.findAll('h3').map(h => h.text())).toEqual(['Το ροζ χωράφι', 'Χορός στην πλατεία', 'Γιορτή κάστανου', 'Γλυκά και παραμύθια'])
    expect(wrapper.findAll('li').map(li => li.findAll('p').length)).toEqual([2, 1, 1, 1])
  })

  it('links to the post by a name that carries its title, the photograph being decoration', async () => {
    const wrapper = await mountRail({ posts: POSTS.slice(0, 1) })

    expect(wrapper.findAll('a').map(a => [a.text(), a.attributes('href')])).toEqual([['Διαβάστε: Το ροζ χωράφι', '/blog/post/1/post-1']])
    expect(wrapper.get('img').attributes('alt')).toBe('')
  })

  it.each([
    ['a row to swipe, which clips what it holds', {}, true],
    ['a grid while more posts can be added', { stacked: true }, false],
    ['a grid where a phone lists them', { phoneLayout: 'list' }, false],
  ])('is %s', async (_name, props, swiped) => {
    const classes = (await mountRail(props)).get('ul').classes()

    expect([classes.includes('overflow-x-auto'), classes.includes('relative')]).toEqual([swiped, swiped])
  })

  it('marks the posts past the phone\'s limit', async () => {
    const wrapper = await mountRail({ phoneLimit: 3 })

    expect(wrapper.findAll('li').map(li => li.attributes('data-phone-hidden') !== undefined)).toEqual([false, false, false, true])
  })
})
