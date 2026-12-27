import { expect, it, vi } from 'vitest'
import { createSSRApp, defineAsyncComponent, defineComponent, h, onErrorCaptured, Suspense } from 'vue'
import type { Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { flushPromises, mount } from '@vue/test-utils'

/**
 * A component whose file is lost while the server's page comes alive, and would
 * come a moment later: Vue gave it up, asked for its file once more, and hydrated
 * it as nothing, so a form went off the page with what was typed in it. The
 * project's patch of Vue (`patches/@vue__runtime-core@3.5.48.patch`) leaves it as
 * the server drew it, whoever made the component: Nuxt makes the layouts and
 * the `<Lazy...>` ones.
 */
const Form = defineComponent({ render: () => h('form', [h('input')]) })
const page = (part: Component) => defineComponent({
  setup() {
    onErrorCaptured(() => false)
    return () => h(Suspense, null, { default: () => h('main', [h(part)]) })
  },
})

it('an async component that lost its file keeps what the server drew, and asks for the file anew when it is drawn again', async () => {
  const loader = vi.fn<() => Promise<typeof Form>>()
    .mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
    .mockResolvedValue(Form)
  const part = defineAsyncComponent(loader)
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = await renderToString(createSSRApp(page(Form)))
  const drawn = container.querySelector('input')!
  drawn.value = 'typed'

  const app = createSSRApp(page(part))
  app.mount(container)
  await flushPromises()
  expect(container.querySelector('input')).toBe(drawn)
  expect([drawn.value, loader.mock.calls.length]).toEqual(['typed', 1])
  app.unmount()
  expect(container.innerHTML).toBe('')
  container.remove()

  const next = mount(page(part))
  await flushPromises()
  expect([next.find('form').exists(), loader.mock.calls.length]).toEqual([true, 2])
})
