import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import ReadingAids from '~/components/Blog/ReadingAids.vue'
import source from '~/components/Blog/ReadingAids.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

const texts = componentTexts(source, 'ReadingAids.vue')

const { motion } = vi.hoisted(() => ({ motion: { system: 'no-preference' } }))
mockNuxtImport('usePreferredReducedMotion', () => () => ref(motion.system))
const scroll = await vi.hoisted(async () => (await import('vue')).ref(0))
mockNuxtImport('useWindowScroll', () => () => ({ x: ref(0), y: scroll }))
mockNuxtImport('useWindowSize', () => () => ({ width: ref(360), height: ref(800) }))

const scrollTo = vi.fn()

beforeEach(() => {
  motion.system = 'no-preference'
  scroll.value = 0
  localStorage.clear()
  vi.stubGlobal('scrollTo', scrollTo)
})

async function mountAids() {
  const title = document.createElement('h1')
  title.tabIndex = -1
  document.body.appendChild(title)
  const wrapper = await mountSuspended(ReadingAids, { route: false, props: { title }, attachTo: document.body })
  await flushPromises()
  return { wrapper, title }
}

describe('Blog/ReadingAids', () => {
  it('keeps the button away on the first screen and shows it after', async () => {
    const { wrapper } = await mountAids()
    const button = wrapper.get('button')
    scroll.value = 800
    await flushPromises()
    expect(button.isVisible()).toBe(false)

    scroll.value = 801
    await flushPromises()

    expect(button.isVisible()).toBe(true)
    expect(button.text()).toBe(texts.t('top'))
    expect(button.attributes('aria-label')).toBe(texts.t('label'))
  })

  it('hides the bar from a screen reader', async () => {
    const { wrapper } = await mountAids()

    expect(wrapper.get('[data-reading-progress]').attributes('aria-hidden')).toBe('true')
  })

  it.each([
    ['no-preference', false, 'smooth'],
    ['reduce', false, 'instant'],
    ['no-preference', true, 'instant'],
  ])('goes to the top and focuses the title (system %s, toolbar %s)', async (system, toolbar, behavior) => {
    motion.system = system
    localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify({ motion: toolbar }))
    const { wrapper, title } = await mountAids()
    scroll.value = 900
    await flushPromises()

    await wrapper.get('button').trigger('click')

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior })
    expect(document.activeElement).toBe(title)
  })

  it('stays while it has the focus, so the focus is not dropped', async () => {
    const { wrapper } = await mountAids()
    scroll.value = 900
    await flushPromises()
    const button = wrapper.get('button')
    await button.trigger('focus')

    scroll.value = 0
    await flushPromises()
    expect(button.isVisible()).toBe(true)

    await button.trigger('blur')
    expect(button.isVisible()).toBe(false)
  })
})
