import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'

/** A window in a window: what a link in the inner one closes. The address does not change here, so nothing else would close either. */
async function press(href: string) {
  const closed = { outer: vi.fn(), inner: vi.fn() }
  const Inner = defineComponent(() => {
    const { follow } = useLinksWithinPage(closed.inner)
    return () => h('div', { onClick: follow }, [h('a', { href }, 'Σύνδεσμος')])
  })
  const Outer = defineComponent(() => {
    useLinksWithinPage(closed.outer)
    return () => h('div', [h(Inner)])
  })
  const wrapper = await mountSuspended(Outer, { route: false })
  wrapper.get('a').element.addEventListener('click', event => event.preventDefault())
  await wrapper.get('a').trigger('click')
  return [closed.inner.mock.calls.length, closed.outer.mock.calls.length]
}

describe('useLinksWithinPage', () => {
  it('closes what the link stands in and all around it', async () => {
    expect(await press('#sizes')).toEqual([1, 1])
  })

  it.each(['https://example.com/#sizes', '/another-page'])('leaves both to the navigation for a link elsewhere: %s', async (href) => {
    expect(await press(href)).toEqual([0, 0])
  })
})
