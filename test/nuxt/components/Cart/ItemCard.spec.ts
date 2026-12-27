import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import CartItemCard from '~/components/Cart/ItemCard.vue'
import WebsideCartItemCard from '~/components/variants/webside/Cart/ItemCard.vue'
import { useCartStore } from '~/stores/cart'
import { CART_FULL, makeCart, makeCartItem } from '~~/test/fixtures/cart'
import type { CartItemOverrides } from '~~/test/fixtures/cart'
import { makePricePerUnit } from '~~/test/fixtures/product'
import { failWith } from '~~/test/helpers/api'
import { pricesPerUnit } from '~~/test/helpers/pricePerUnit'
import { setTenant } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'

/**
 * A cart line: its prices, a stepper capped at the stock, and removal
 * with an Undo that re-creates the line — the row id dies with the
 * DELETE, so Undo can only add the same product and quantity back.
 *
 * The default card is the redesign's (brand, "2 × unit", a compact
 * drawer row; a cart line carries no prior price, so it strikes nothing); the webside card keeps its
 * own suite below, unchanged.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
const toast = await vi.hoisted(async () => (await import('~~/test/helpers/toast')).createToastMock())

mockNuxtImport('$api', () => api)
mockNuxtImport('useToast', () => () => toast)

const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')
const serverError = failWith(500)

const LINE: CartItemOverrides = {
  id: 7,
  quantity: 2,
  // Of the nine in stock, other carts hold five.
  availableQuantity: 4,
  product: { id: 3, slug: 'kafetiera', price: 40, discountPercent: 10, stock: 9 },
}

/** The removal's toast, as it shows now: "Removing…", then "Removed" with Undo, or the failure. */
const removeToast = () => toast.shown('cart:remove')

/** The removal toast's Undo action, as the toaster would run it. */
async function clickUndo() {
  const actions = removeToast()!.actions as Array<{ onClick: (event: Event) => Promise<void> }>
  await actions[0]!.onClick(new Event('click'))
  await flushPromises()
}

/** A DELETE that answers when told to, to look at the toast while the request is out. */
function holdDelete() {
  const held = { land: () => {} }
  api.routes({
    '/api/cart': makeCart({ items: [] }),
    '/api/cart/items/7': () => new Promise<void>((resolve) => {
      held.land = resolve
    }),
  })
  return held
}

describe('Cart/ItemCard (default)', () => {
  beforeEach(async () => {
    setTenant()
    await useCartStore().cleanCartState()
    // The boot's attribution plugin records this tab's landing; the add carries it, which is not what this spec is about.
    window.sessionStorage.clear()
    useCartStore().cart = makeCart({ items: [LINE] })
    api.routes({ '/api/cart': makeCart({ items: [] }) })
    toast.toasts.value = []
  })

  const mount = (overrides: CartItemOverrides = LINE, compact = false) =>
    mountSuspended(CartItemCard, { route: false, props: { cartItem: makeCartItem(overrides), compact } })
  const removeButton = (wrapper: Awaited<ReturnType<typeof mount>>) =>
    wrapper.get('button[aria-label="Αφαίρεση του «Προϊόν 3» από το καλάθι"]')

  it('links the name to the product and prices the line, with the unit for more than one', async () => {
    const item = makeCartItem(LINE)
    const wrapper = await mount()

    expect(wrapper.findAll('a').map(link => link.attributes('href'))).toEqual(['/products/3/kafetiera', '/products/3/kafetiera'])
    expect(wrapper.text()).toContain('Προϊόν 3')
    expect(wrapper.text()).toContain(money(item.totalPrice))
    // A markdown on the line is no announcement: nothing is struck.
    expect(item.discountValue).toBeGreaterThan(0)
    expect(wrapper.find('s').exists()).toBe(false)
    expect(wrapper.text()).toContain(`2 × ${money(item.finalPrice)}`)
  })

  it('shows no unit price for a single item', async () => {
    const wrapper = await mount({ ...LINE, quantity: 1, product: { ...LINE.product, discountPercent: 0 } })

    expect(wrapper.text()).not.toContain('1 ×')
  })

  it('shows the brand on the page row and leaves it out of the compact drawer row', async () => {
    const withBrand = { ...LINE, product: { ...LINE.product, brandName: 'VOLTRA' } }

    expect((await mount(withBrand)).text()).toContain('VOLTRA')
    expect((await mount(withBrand, true)).text()).not.toContain('VOLTRA')
  })

  it('labels remove on the page row and keeps it an icon in the compact row', async () => {
    expect(removeButton(await mount()).text()).toBe('Αφαίρεση')
    expect(removeButton(await mount(LINE, true)).text()).toBe('')
  })

  // happy-dom lays nothing out: the classes are the contract. The page's phone column
  // is 192px at 320 (its thumbnail, gaps and padding take the rest), so the 128px
  // stepper and the 44px icon (184px with the gap) fit, and the word does not.
  it('shows the word remove only from sm up, and gives the phone a 128px stepper beside a 44px icon', async () => {
    const wrapper = await mount()

    const word = removeButton(wrapper).findAll('span').find(span => span.text() === 'Αφαίρεση')!

    expect(word.classes()).toContain('max-sm:hidden')
    expect(removeButton(wrapper).classes()).toEqual(expect.arrayContaining(['max-sm:min-h-11', 'max-sm:min-w-11']))
    expect(wrapper.findAll('div').some(div => div.classes().includes('max-sm:w-32'))).toBe(true)
  })

  it('keeps the compact remove button a square icon at every width, and the word of the page row visible from sm up', async () => {
    const compact = removeButton(await mount(LINE, true)).classes()
    const page = removeButton(await mount())

    // A square button pads evenly (`p-1.5`); a labelled one pads along the row (`px-2.5`).
    expect(compact).toContain('p-1.5')
    expect(compact).not.toContain('px-2.5')
    // Only the phone hides the word: no other class does.
    expect(page.findAll('span').find(span => span.text() === 'Αφαίρεση')!.classes()).toEqual(['max-sm:hidden'])
  })

  it('caps the quantity stepper at what the cart can have', async () => {
    const wrapper = await mount()

    const field = wrapper.get('[role="spinbutton"]')
    expect(field.attributes('aria-valuemax')).toBe('4')
    expect(field.attributes('aria-label')).toMatch(/^Ποσότητα: \S/)
  })

  it('removes the line and offers to undo it, putting the same product and quantity back', async () => {
    const wrapper = await mount()

    await removeButton(wrapper).trigger('click')
    await flushPromises()

    expect(api.callsTo('/api/cart/items/7')).toEqual([
      { url: '/api/cart/items/7', options: expect.objectContaining({ method: 'DELETE' }) },
    ])
    expect(removeToast()).toMatchObject({
      title: 'Αφαιρέθηκε από το καλάθι',
      description: 'Το «Προϊόν 3» αφαιρέθηκε.',
      duration: 8000,
      progress: true,
      ui: undefined,
      actions: [expect.objectContaining({ label: 'Αναίρεση' })],
    })

    await clickUndo()

    expect(api.callsTo('/api/cart/items')).toEqual([
      { url: '/api/cart/items', options: expect.objectContaining({ method: 'POST', body: { product: 3, quantity: 2 } }) },
    ])
  })

  it('says "Removing…" at once, before the request answers', async () => {
    const held = holdDelete()
    const wrapper = await mount()

    await removeButton(wrapper).trigger('click')

    expect(removeToast()).toMatchObject({
      title: 'Αφαίρεση από το καλάθι…',
      description: 'Προϊόν 3',
      icon: useAppConfig().ui.icons.loading,
      duration: 0,
      progress: false,
    })

    held.land()
    await flushPromises()

    expect(removeToast()).toMatchObject({ title: 'Αφαιρέθηκε από το καλάθι', duration: 8000 })
  })

  it('reports a failed removal and offers no Undo', async () => {
    api.routes({ '/api/cart': makeCart({ items: [LINE] }), '/api/cart/items/7': serverError })
    const wrapper = await mount()

    await removeButton(wrapper).trigger('click')
    await flushPromises()

    // The failure takes the "Removing…" toast's place, whole.
    expect(toast.toasts.value).toHaveLength(1)
    expect(removeToast()).toMatchObject({
      title: 'Δεν αφαιρέθηκε από το καλάθι. Δοκίμασε ξανά.',
      color: 'error',
      icon: undefined,
      progress: true,
      ui: undefined,
    })
  })
})

describe('Cart/ItemCard (webside)', () => {
  const C = WebsideCartItemCard

  beforeEach(async () => {
    setTenant()
    await useCartStore().cleanCartState()
    // The boot's attribution plugin records this tab's landing; the add carries it, which is not what this spec is about.
    window.sessionStorage.clear()
    useCartStore().cart = makeCart({ items: [LINE] })
    api.routes({ '/api/cart': makeCart({ items: [] }) })
    toast.toasts.value = []
  })

  const mount = () => mountSuspended(C, { route: false, props: { cartItem: makeCartItem(LINE) } })
  const removeButton = (wrapper: Awaited<ReturnType<typeof mount>>) =>
    wrapper.find('button[title="Αφαίρεση από το καλάθι Προϊόν 3"]')

  it('links the name to the product and prices the line', async () => {
    const item = makeCartItem(LINE)
    const wrapper = await mount()
    const text = wrapper.text()

    expect(wrapper.find('h3 a').attributes('href')).toBe('/products/3/kafetiera')
    expect(wrapper.find('h3').text()).toBe('Προϊόν 3')
    expect(text).toContain(`Τιμή: ${money(item.finalPrice)}`)
    expect(text).not.toContain('Έκπτωση')
    expect(text).toContain(`Σύνολο: ${money(item.totalPrice)}`)
  })

  it('cuts a long product name after its first 50 characters, keeping the whole name as the title', async () => {
    const name = `${'Α'.repeat(50)}${'Ω'.repeat(10)}`
    const wrapper = await mountSuspended(C, {
      route: false,
      props: {
        cartItem: makeCartItem({
          ...LINE,
          product: { ...LINE.product, translations: { el: { name, description: '', seoTitle: '', seoDescription: '', seoKeywords: '' } } },
        }),
      },
    })

    expect(wrapper.find('h3').text()).toBe(`${'Α'.repeat(50)}...`)
    expect(wrapper.find('h3 a').attributes('title')).toBe(name)
  })

  it('caps the quantity stepper at what the cart can have', async () => {
    const wrapper = await mount()

    const field = wrapper.get('[role="spinbutton"]')
    expect(field.attributes('aria-valuemax')).toBe('4')
    expect(field.attributes('aria-label')).toMatch(/^Ποσότητα: \S/)
  })

  it('removes the line and offers to undo it', async () => {
    const wrapper = await mount()

    await removeButton(wrapper).trigger('click')
    await flushPromises()

    expect(api.callsTo('/api/cart/items/7')).toEqual([
      { url: '/api/cart/items/7', options: expect.objectContaining({ method: 'DELETE' }) },
    ])
    expect(removeToast()).toMatchObject({
      title: 'Αφαιρέθηκε από το καλάθι',
      description: 'Το προϊόν "Προϊόν 3" αφαιρέθηκε.',
      duration: 8000,
      progress: true,
      ui: undefined,
      actions: [expect.objectContaining({ label: 'Αναίρεση' })],
    })
  })

  it('says "Removing…" at once, before the request answers', async () => {
    const held = holdDelete()
    const wrapper = await mount()

    await removeButton(wrapper).trigger('click')

    expect(removeToast()).toMatchObject({
      title: 'Αφαίρεση από το καλάθι…',
      description: 'Προϊόν 3',
      icon: useAppConfig().ui.icons.loading,
      duration: 0,
      progress: false,
    })

    held.land()
    await flushPromises()

    expect(removeToast()).toMatchObject({ title: 'Αφαιρέθηκε από το καλάθι', duration: 8000 })
  })

  it('asks Django once for a double tap on remove', async () => {
    const held = holdDelete()
    const wrapper = await mount()

    await removeButton(wrapper).trigger('click')
    await removeButton(wrapper).trigger('click')
    held.land()
    await flushPromises()

    expect(api.callsTo('/api/cart/items/7')).toHaveLength(1)
    expect(removeToast()).toMatchObject({ title: 'Αφαιρέθηκε από το καλάθι' })
  })

  it('puts the same product and quantity back on Undo', async () => {
    const wrapper = await mount()
    await removeButton(wrapper).trigger('click')
    await flushPromises()

    await clickUndo()

    expect(api.callsTo('/api/cart/items')).toEqual([
      { url: '/api/cart/items', options: expect.objectContaining({ method: 'POST', body: { product: 3, quantity: 2 } }) },
    ])
  })

  it('says so when Undo fails', async () => {
    const wrapper = await mount()
    await removeButton(wrapper).trigger('click')
    await flushPromises()
    api.routes({ '/api/cart': makeCart({ items: [] }), '/api/cart/items': serverError })

    await clickUndo()

    expect(toast.shown('webside-ItemCard:2')).toMatchObject({ title: 'Η αναίρεση απέτυχε', color: 'error' })
  })

  it('reports a failed removal and offers no Undo', async () => {
    api.routes({ '/api/cart': makeCart({ items: [LINE] }), '/api/cart/items/7': serverError })
    const wrapper = await mount()

    await removeButton(wrapper).trigger('click')
    await flushPromises()

    expect(toast.toasts.value).toHaveLength(1)
    expect(removeToast()).toMatchObject({
      title: 'Αποτυχία αφαίρεσης από το καλάθι',
      color: 'error',
      actions: undefined,
    })
  })
})

describe.each(trees(CartItemCard, WebsideCartItemCard))('$tree cart line, the price per unit', ({ C }) => {
  const mount = (overrides: CartItemOverrides) =>
    mountSuspended(C, { route: false, props: { cartItem: makeCartItem(overrides) } })

  beforeEach(() => {
    setTenant()
    useCartStore().cart = makeCart({ items: [LINE] })
  })

  it('is the line\'s own, whatever the quantity, not its product\'s', async () => {
    // A bottle of 6 € that this cart is charged 4,50 € for.
    const wrapper = await mount({ quantity: 3, finalPrice: 4.5, product: { finalPrice: 6, pricePerUnit: makePricePerUnit(6) } })

    expect(pricesPerUnit(wrapper)).toEqual(['6,00 ευρώ ανά λίτρο'])
  })

  it('is absent for a product without a quantity', async () => {
    expect(pricesPerUnit(await mount({}))).toEqual([])
  })
})

describe.each(trees(CartItemCard, WebsideCartItemCard))('$tree cart line of a product that is not sold any more', ({ C }) => {
  // A deleted product stays active: only the line says that it is not sold.
  const mount = async (isPurchasable: boolean) => {
    const item = { ...LINE, isPurchasable, availableQuantity: isPurchasable ? 4 : 0 }
    useCartStore().cart = makeCart({ items: [item] })
    return mountSuspended(C, { route: false, props: { cartItem: makeCartItem(item) } })
  }
  const remove = async (wrapper: Awaited<ReturnType<typeof mount>>) => {
    await wrapper.findAll('button').find(button => button.attributes('aria-label')?.startsWith('Αφαίρεση'))!.trigger('click')
    await flushPromises()
  }

  beforeEach(() => {
    setTenant()
    window.sessionStorage.clear()
    api.routes({ '/api/cart': makeCart({ items: [] }) })
    toast.toasts.value = []
  })

  it('offers no more of it, and no Undo once it is removed', async () => {
    const wrapper = await mount(false)

    expect(wrapper.find('button[aria-label="Αύξηση"]').exists()).toBe(false)
    expect(wrapper.get('[role="spinbutton"]').attributes('aria-valuemax')).toBe('2')
    await remove(wrapper)
    expect(removeToast()).toMatchObject({ title: 'Αφαιρέθηκε από το καλάθι', actions: [] })
  })

  it('offers both while it is sold, and says that the cart is full when it filled up meanwhile', async () => {
    const wrapper = await mount(true)

    expect(wrapper.find('button[aria-label="Αύξηση"]').exists()).toBe(true)
    await remove(wrapper)
    api.routes({ '/api/cart/items': failWith(400, CART_FULL) })
    await clickUndo()
    expect(toast.toasts.value.at(-1)).toMatchObject({ description: CART_FULL.detail, color: 'error' })
  })
})
