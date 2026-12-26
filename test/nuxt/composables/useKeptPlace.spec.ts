import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, useTemplateRef } from 'vue'

/** The box, `top` pixels below the top of an 800 pixel window, and as high as it. */
async function boxAt(top: number) {
  vi.stubGlobal('innerHeight', 800)
  const at = { top }
  let fill = () => {}
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      const place = useKeptPlace(useTemplateRef<HTMLElement>('box'))
      fill = place.fill
      return () => h('div', { ref: 'box', ...place.attrs.value })
    },
  }))
  const box = wrapper.element as HTMLElement
  box.getBoundingClientRect = () => ({ top: at.top, height: 800 }) as DOMRect
  const look = async () => {
    await wrapper.vm.$nextTick()
    return [box.className, box.style.minHeight]
  }
  return { fill, look, scrollTo: (value: number) => {
    at.top = value
    window.dispatchEvent(new Event('scroll'))
  } }
}
const WAITS = ['h-lvh overflow-clip', '']

describe('useKeptPlace', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('keeps a window of room until what it is for is drawn, scrolled or not, and then what of it is in the window', async () => {
    const { look, scrollTo, fill } = await boxAt(300)
    expect(await look()).toEqual(WAITS)
    scrollTo(200)
    expect(await look()).toEqual(WAITS)
    fill()
    expect(await look()).toEqual(['', '600px'])
    scrollTo(100)
    expect(await look()).toEqual(['', '600px'])
  })

  it('keeps nothing of a box that is below the window', async () => {
    const { look, fill } = await boxAt(900)
    fill()
    expect(await look()).toEqual(['', ''])
  })

  it('stays as it is while its end is in sight, and lets go once it is not', async () => {
    const { look, fill, scrollTo } = await boxAt(-200)
    fill()
    expect(await look()).toEqual(WAITS)
    scrollTo(-1)
    expect(await look()).toEqual(WAITS)
    scrollTo(0)
    expect(await look()).toEqual(['', '800px'])
  })
})
