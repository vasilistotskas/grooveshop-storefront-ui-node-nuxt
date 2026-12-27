import { describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { createSSRApp, defineComponent, h, onErrorCaptured, Suspense } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { flushPromises, mount } from '@vue/test-utils'
import { lazyComponent } from '~/utils/asyncComponent'

/**
 * A component whose file is lost while the server's page comes alive, as Vue
 * hydrates it: Vue asks for the file, gives the component up, and asks again.
 */
const Form = defineComponent({ render: () => h('form', 'what the server drew') })
const lost = new TypeError('Failed to fetch dynamically imported module')
const page = (part: Component) => defineComponent({
  setup() {
    onErrorCaptured(() => false)
    return () => h(Suspense, null, { default: () => h('main', [h(part)]) })
  },
})

describe('lazyComponent', () => {
  it('keeps what the server drew when its file is lost and would come a moment later, and asks for it anew when it is drawn again', async () => {
    const loader = vi.fn<() => Promise<typeof Form>>().mockRejectedValueOnce(lost).mockResolvedValue(Form)
    const part = lazyComponent(loader)
    const container = document.createElement('div')
    container.innerHTML = await renderToString(createSSRApp(page(Form)))
    document.body.append(container)

    const app = createSSRApp(page(part))
    app.mount(container)
    await flushPromises()
    expect([container.querySelector('main')?.textContent, loader.mock.calls.length]).toEqual(['what the server drew', 1])
    app.unmount()
    container.remove()

    const next = mount(page(part))
    await flushPromises()
    expect([next.text(), loader.mock.calls.length]).toEqual(['what the server drew', 2])
  })
})
