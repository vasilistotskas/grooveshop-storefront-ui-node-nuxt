import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'

const route = reactive({ fullPath: '/' })
mockNuxtImport('useRoute', () => () => route)

describe('a press waiting for a window', () => {
  it.each(['address change', 'unmount'])('drops the press on %s', async (leave) => {
    let opening!: ReturnType<typeof useWindowOpening>
    let pending!: Promise<void>
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        opening = useWindowOpening(() => 'modal', vi.fn())
        return () => h('button', { onClick: (event: MouseEvent) => {
          pending = opening.ask(event)
        } })
      },
    }), { route: false })
    const button = wrapper.get('button').element
    const focus = vi.spyOn(button, 'focus')
    button.click()
    expect(opening.loading.value).toBe(true)
    if (leave === 'unmount') wrapper.unmount()
    else route.fullPath = '/#sizes'
    await pending

    expect([opening.loading.value, opening.asked.value, opening.opened.value, focus.mock.calls]).toEqual([false, false, false, []])
  })
})
