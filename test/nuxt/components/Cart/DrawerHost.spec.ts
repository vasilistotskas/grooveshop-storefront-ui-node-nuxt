import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import DrawerHost from '~/components/Cart/DrawerHost.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The cart drawer's place in the layout, for every design: whether a drawer
 * can open here (`useCartDrawer().ready`, which turns every cart control
 * from a link into the drawer's trigger), and the drawer itself, loaded the
 * first time something opens it.
 */
vi.mock('~/components/Cart/Drawer.vue', () => ({
  default: defineComponent({ name: 'CartDrawerStub', setup: () => () => h('div', { 'data-test': 'cart-drawer' }) }),
}))

const drawerShown = () => document.body.querySelector('[data-test="cart-drawer"]') !== null

beforeEach(() => {
  setTenant()
  setTenantFeatures({ cart: true })
  useCartDrawer().close()
  useCartDrawer().ready.value = false
})

describe('Cart/DrawerHost', () => {
  it('lets the cart controls open the drawer while it is mounted, and not after', async () => {
    const wrapper = await mountSuspended(DrawerHost, { route: false })

    expect(useCartDrawer().ready.value).toBe(true)

    wrapper.unmount()

    expect(useCartDrawer().ready.value).toBe(false)
  })

  it('loads no drawer until something opens it, then keeps it', async () => {
    const wrapper = await mountSuspended(DrawerHost, { route: false, attachTo: document.body })
    expect(drawerShown()).toBe(false)

    useCartDrawer().show(null)
    await vi.waitFor(() => expect(drawerShown()).toBe(true))

    useCartDrawer().close()
    await flushPromises()

    expect(drawerShown()).toBe(true)
    wrapper.unmount()
  })

  it('loads no drawer on a store without a cart, whatever opens it', async () => {
    setTenantFeatures({ cart: false })
    await mountSuspended(DrawerHost, { route: false, attachTo: document.body })

    useCartDrawer().show(null)
    await flushPromises()

    expect(drawerShown()).toBe(false)
  })
})
