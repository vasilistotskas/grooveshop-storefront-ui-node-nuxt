import { defineComponent, h } from 'vue'
import type { Component } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import HeroBanner from '~/components/PageSection/HeroBanner.vue'
import HeroCarousel from '~/components/PageSection/HeroCarousel.vue'
import HeroShowcase from '~/components/PageSection/HeroShowcase.vue'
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
})
