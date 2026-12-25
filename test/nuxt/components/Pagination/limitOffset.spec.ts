import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import LimitOffset from '~/components/Pagination/LimitOffset.vue'
import WebsideLimitOffset from '~/components/variants/webside/Pagination/LimitOffset.vue'

/**
 * The page a reader is on is marked, in both schemes, by the action colour
 * and the text picked for it (`actionPair`, `shared/theme/compile.ts`), as
 * the numbered pagination marks it.
 */
describe.each([['default', LimitOffset], ['webside', WebsideLimitOffset]])('the limit and offset pagination, %s', (_, component) => {
  it.each([1, 3, 5])('marks page %i of 5, and no other', async (page) => {
    const wrapper = await mountSuspended(component, { props: { page, totalPages: 5, limit: 10, offset: (page - 1) * 10 }, route: false })

    const current = wrapper.findAll('[aria-current=page]')
    expect(current.map(link => link.text())).toEqual([String(page)])
    expect(current[0]!.classes()).toEqual(expect.arrayContaining(['bg-primary', 'text-(--ui-on-primary)']))
    expect(wrapper.findAll('.bg-primary')).toHaveLength(1)
  })
})
