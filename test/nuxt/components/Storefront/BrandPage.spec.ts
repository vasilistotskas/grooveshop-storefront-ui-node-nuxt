import { beforeEach, describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { ref } from 'vue'
import BrandPage from '~/components/Storefront/BrandPage.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * A brand page is a published builder page under its page type's route, one
 * body in every design's own frame. Every page owns exactly one `<h1>`: the
 * page's own SEO title when it has one, else a title for its page type, unless
 * a section already provides the heading.
 */
const { page } = vi.hoisted(() => ({ page: { seoTitle: '', sections: [] as unknown[] } }))

mockNuxtImport('useBuilderPage', () => () => ({
  page: ref({ sections: page.sections }),
  sections: ref(page.sections),
  seoTitle: ref(page.seoTitle),
  status: ref('success'),
  error: ref(null),
}))

const headingsOf = async (pageType: string) => {
  const wrapper = await mountSuspended(BrandPage, { props: { pageType }, route: false })
  await vi.waitFor(async () => {
    await flushPromises()
    expect(wrapper.findAll('h1').length).toBeGreaterThan(0)
  })
  return wrapper.findAll('h1').map(heading => heading.text())
}

describe.each(['test', 'webside', 'ekfyseosfyteias'])('BrandPage in the design of %s', (schemaName) => {
  beforeEach(() => {
    setTenant({ schemaName })
    Object.assign(page, { seoTitle: '', sections: [] })
  })

  it.each([
    ['about', 'Σχετικά με εμάς'],
    ['vision', 'Όραμα'],
  ])('gives the %s page its own title when it has no SEO title and no heading section', async (pageType, title) => {
    expect(await headingsOf(pageType)).toEqual([title])
  })

  it('prefers the SEO title the store gave the page', async () => {
    page.seoTitle = 'Η ιστορία μας'

    expect(await headingsOf('vision')).toEqual(['Η ιστορία μας'])
  })

  it('leaves the h1 to a hero', async () => {
    page.seoTitle = 'Η ιστορία μας'
    page.sections = [makeBuilderSection({ componentType: 'hero_banner', props: { layout: 'split', heading: 'Ποιοι είμαστε' } })]

    expect(await headingsOf('about')).toEqual(['Ποιοι είμαστε'])
  })
})

it('keeps webside\'s room above the trail over a hero laid edge to edge', async () => {
  setTenant({ schemaName: 'webside' })
  page.sections = [makeBuilderSection({ componentType: 'hero_banner', props: { layout: 'split', heading: 'Ποιοι είμαστε' } })]
  const wrapper = await mountSuspended(BrandPage, { props: { pageType: 'about' }, route: '/about' })
  await vi.waitFor(() => expect(wrapper.find('nav').exists()).toBe(true))

  expect(wrapper.get('nav').element.parentElement!.classList.contains('mt-2')).toBe(true)
})
