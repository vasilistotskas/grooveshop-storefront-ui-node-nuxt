import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import BlogCategories from '~/components/PageSection/BlogCategories.vue'
import Slider from '~/components/Blog/Categories/Slider.vue'
import WebsideSlider from '~/components/variants/webside/Blog/Categories/Slider.vue'
import { makeBlogCategory } from '~~/test/fixtures/blog'
import { setTenant } from '~~/test/helpers/tenant'

const categories = {
  status: 'ok',
  items: [makeBlogCategory({ id: 1 })],
  total: 1,
  descriptor: { limit: 10 },
} as ResolvedQuery<BlogCategory, DataDescriptor<'blogCategory'>>

const SLIDERS = { default: Slider, webside: WebsideSlider }

/** One band in every design, around the design's own slider (`blog_category_slider`). */
describe('blog_categories as a slider', () => {
  beforeEach(() => {
    setTenant()
  })

  it.each(['default', 'webside'] as const)('draws its heading row over the slider of %s', async (design) => {
    setTenant({ schemaName: design })
    const wrapper = await mountSuspended(BlogCategories, { route: false, props: { categories, title: 'Θέματα', subheading: 'Σύντομα άρθρα.', seeAllButton: { label: 'Όλα τα άρθρα', to: '/blog' } } })
    await vi.waitFor(() => expect(wrapper.findComponent(SLIDERS[design]).exists()).toBe(true), { timeout: 4000 })

    const band = wrapper.get('section')
    expect(band.get('h2').text()).toBe('Θέματα')
    expect(band.text()).toContain('Σύντομα άρθρα.')
    expect(band.get('a[href="/blog"]').text()).toContain('Όλα τα άρθρα')
    expect(Object.entries(SLIDERS).filter(([, slider]) => wrapper.findComponent(slider).exists()).map(([name]) => name)).toEqual([design])
  })
})
