import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it } from 'vitest'
import { UContainer } from '#components'
import PageTrail from '~/components/Page/Trail.vue'
import PlacedTrail from '~/components/PageSection/Element/PageTrail.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The place of a page's trail: at the top with its room, and nothing of it,
 * the room included, once the store left it out or put it in a section, as the
 * editor changes it. `test/browser/pageTrail.spec.ts` holds every page.
 */
const holding = (placed: boolean) => makeBuilderSection({ id: 'held', componentType: 'free_section', props: { elements: [{ type: 'page_trail', part: { nodeId: 'crumbs', ...(placed && { placed }) } }] } })
/** One that shows it (the server marked it, `withPlacedTrail`), and one where not everyone would see it. */
const HOLDS = holding(true)
const KEEPS_BACK = holding(false)
const page = shallowRef<BuilderPage | null>(null)

async function mountPage({ pageKey = 'contact', shown = true } = {}) {
  const draws = ref<boolean>()
  const Place = defineComponent({
    setup() {
      const element = useElementDraws()
      return () => {
        const part = (page.value?.sections[0]?.props.elements as ElementItem[] | undefined)?.[0]?.part ?? { nodeId: 'crumbs' }
        draws.value = element({ type: 'page_trail', part })
        return h(PlacedTrail, { part, class: 'place' })
      }
    },
  })
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      providePageTrail(() => page.value, pageKey)
      return () => [h(PageTrail, { contained: true, shown, class: 'pt-6' }, { default: () => [h('nav', 'Αρχική')] }), h(Place)]
    },
  }), { route: false })
  return {
    top: () => wrapper.findComponent(UContainer).exists(),
    places: () => wrapper.findAll('nav').map(nav => nav.element.closest('.place') ? 'section' : 'top'),
    draws: () => draws.value,
  }
}

beforeEach(() => {
  setTenant()
  page.value = null
})

describe('the place of a page\'s trail', () => {
  it('is the top of a page nobody saved, and follows what the store chooses', async () => {
    const { top, places, draws } = await mountPage()
    expect([top(), places(), draws()]).toEqual([true, ['top'], false])

    page.value = { settings: { hideTrail: true }, sections: [] }
    await nextTick()
    expect([top(), places(), draws()]).toEqual([false, [], false])

    page.value = { settings: { hideTrail: true }, sections: [HOLDS] }
    await nextTick()
    expect([top(), places(), draws()]).toEqual([false, ['section'], true])

    page.value = { sections: [] }
    await nextTick()
    expect([top(), places(), draws()]).toEqual([true, ['top'], false])

    // In a closed window, say: the page keeps its own.
    page.value = { sections: [KEEPS_BACK] }
    await nextTick()
    expect([top(), places(), draws()]).toEqual([true, ['top'], false])
  })

  it('has no room of its own under a hero, whose section may hold the trail all the same', async () => {
    page.value = { sections: [] }
    expect((await mountPage({ shown: false })).places()).toEqual([])
    page.value = { sections: [HOLDS] }
    expect((await mountPage({ shown: false })).places()).toEqual(['section'])
  })

  it('stays at the top of a page that does not take the section it was put in', async () => {
    page.value = { sections: [HOLDS] }
    expect((await mountPage({ pageKey: 'cart' })).top()).toBe(true)
  })

  it('is not said by a band that leads no page', async () => {
    page.value = { settings: { hideTrail: true }, sections: [] }
    expect((await mountPage({ pageKey: 'blog-post-middle' })).places()).toEqual(['top'])
  })
})
