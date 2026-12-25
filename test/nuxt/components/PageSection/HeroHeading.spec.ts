import { defineComponent, h } from 'vue'
import type { Component } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import HeroBanner from '~/components/PageSection/HeroBanner.vue'
import HeroCarousel from '~/components/PageSection/HeroCarousel.vue'
import HeroShowcase from '~/components/PageSection/HeroShowcase.vue'
import SectionsShell from '~/components/Page/SectionsShell.vue'
import WebsideSectionsShell from '~/components/variants/webside/Page/SectionsShell.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * A hero's heading is the page's h1, except on the page of a record (a
 * product, an article), whose own name is: there it is an h2, or the page
 * would have two.
 */
const HEADING = 'Τίτλος του καταστήματος'
const HEROES: Array<[string, Component, Record<string, unknown>]> = [
  ['hero_banner', HeroBanner, { heading: HEADING }],
  ['hero_showcase', HeroShowcase, { heading: HEADING }],
  ['hero_showcase, bold', HeroShowcase, { heading: HEADING, look: 'bold' }],
  ['hero_carousel', HeroCarousel, { slides: [{ heading: HEADING }] }],
  ['hero_banner, ring', HeroBanner, { heading: HEADING, layout: 'ring' }],
  ['hero_banner, card', HeroBanner, { heading: HEADING, layout: 'card' }],
  ['hero_banner, type', HeroBanner, { heading: HEADING, layout: 'type' }],
]

describe('the heading of a hero', () => {
  beforeEach(() => {
    setTenant()
  })

  it.each(HEROES)('is the h1 of a page, and an h2 on the page of a record (%s)', async (_name, hero, props) => {
    const page = (record: boolean) => defineComponent({
      setup() {
        if (record) provideRecordHeading()
        return () => h(hero, props)
      },
    })
    const headings = async (record: boolean) =>
      (await mountSuspended(page(record), { route: false })).findAll('h1, h2').filter(node => node.text() === HEADING).map(node => node.element.tagName)

    expect(await headings(false)).toEqual(['H1'])
    expect(await headings(true)).toEqual(['H2'])
  })

  it.each([
    ['the default design', SectionsShell],
    ['webside', WebsideSectionsShell],
  ])('is an h2 under another hero that has the page\'s h1 (%s)', async (_design, shell) => {
    const heroes: Array<[string, Record<string, unknown>]> = [
      // No heading of its own, so it does not count.
      ['hero_banner', { subheading: 'Μόνο κείμενο' }],
      ['hero_carousel', { slides: [{ heading: 'Πρώτος' }] }],
      ['hero_banner', { heading: 'Δεύτερος' }],
      ['hero_showcase', { heading: 'Τρίτος' }],
      ['hero_carousel', { slides: [{ heading: 'Τέταρτος' }] }],
    ]
    const sections = heroes.map(([componentType, props], index) => makeBuilderSection({ id: `hero-${index}`, componentType, props }))
    const wrapper = await mountSuspended(shell, { props: { sections }, route: false })
    const headings = () => wrapper.findAll('h1, h2').map(node => [node.element.tagName, node.text()])

    await vi.waitFor(() => expect(headings()).toEqual([['H1', 'Πρώτος'], ['H2', 'Δεύτερος'], ['H2', 'Τρίτος'], ['H2', 'Τέταρτος']]))
    // Moved on the editor's canvas, the h1 goes with the place.
    await wrapper.setProps({ sections: sections.toReversed() })
    await vi.waitFor(() => expect(headings()).toEqual([['H1', 'Τέταρτος'], ['H2', 'Τρίτος'], ['H2', 'Δεύτερος'], ['H2', 'Πρώτος']]))
  })
})
