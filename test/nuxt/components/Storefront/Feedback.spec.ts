import { describe, it, expect, vi, beforeEach } from 'vitest'
import { computed } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import Feedback from '~/components/Storefront/Feedback.vue'

/**
 * The feedback page's anchor: its heading and the form, and no second
 * heading when one of the page's sections already is the page's.
 */
const layout = vi.hoisted(() => ({ sections: [] as BuilderSection[] }))
mockNuxtImport('usePageAnchor', () => () => ({ sections: computed(() => layout.sections), position: computed(() => layout.sections.length) }))

const STUBS = {
  FeedbackForm: { template: '<form data-stub="form" />' },
}

beforeEach(() => {
  layout.sections = []
})

async function mount() {
  const wrapper = await mountSuspended(Feedback, { route: false, global: { stubs: STUBS } })
  await flushPromises()
  return wrapper
}

describe('Storefront/Feedback', () => {
  it('heads the page and draws the form', async () => {
    const wrapper = await mount()

    expect(wrapper.find('h1').text()).toBe('Πώς τα πήγαμε;')
    expect(wrapper.findAll('[data-stub]').map(element => element.attributes('data-stub'))).toEqual(['form'])
  })

  it('does not add a second heading when a section already owns it', async () => {
    layout.sections = [{ id: 'a', componentType: 'hero_banner', props: { heading: 'Πες μας τη γνώμη σου' }, embeddedVideos: [] }]

    const wrapper = await mount()

    expect(wrapper.find('h1').exists()).toBe(false)
  })
})
