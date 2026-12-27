<script lang="ts" setup>
import type { PropType } from 'vue'

const props = defineProps({
  cartItem: { type: Object as PropType<CartItem>, required: true },
})

const { productUrl } = useUrls()
const { t, locale } = useStoreI18n('components/variants/webside/Cart/ItemCard')
const { $i18n } = useNuxtApp()
const toast = useToast()
const { notify } = useApiError()
const loadingIcon = useAppConfig().ui.icons.loading
const cartStore = useCartStore()
const { deleteCartItem, createCartItem } = cartStore

const { contentShorten } = useText()

const { cartItem } = toRefs(props)

const alt = computed(() => {
  return extractTranslated(cartItem?.value?.product, 'name', locale.value)
})

const notSold = computed(() => cartLineProblem(cartItem.value) === 'not_sold')

// While the line is being removed its button waits (`:loading`): a second
// tap would ask Django to delete a line that is already gone, and say it
// failed.
const removing = ref(false)

const deleteCartItemEvent = async ({ cartItemId }: { cartItemId: number }) => {
  // Snapshot the product + quantity before deletion so the toast's
  // Undo action can re-create the same line. Once the backend deletes
  // the row, cartItem.id is gone forever — we can only add a fresh
  // line via createCartItem.
  const snapshot = {
    productId: cartItem.value?.product?.id,
    quantity: cartItem.value?.quantity ?? 1,
    name: alt.value,
    notSold: notSold.value,
  }

  showOrUpdateToast(toast, CART_REMOVE_TOAST_ID, pendingToastContent(loadingIcon, {
    title: t('toast.removing_title'),
    description: snapshot.name,
  }))
  removing.value = true
  try {
    await deleteCartItem(cartItemId)
  }
  catch (err) {
    log.error({ action: 'cart:deleteItem', error: err })
    notify(CART_REMOVE_TOAST_ID, err, { title: t('toast.delete_failed') })
    return
  }
  finally {
    removing.value = false
  }

  if (!snapshot.productId) {
    toast.remove(CART_REMOVE_TOAST_ID)
    return
  }

  showOrUpdateToast(toast, CART_REMOVE_TOAST_ID, {
    title: t('toast.removed_title'),
    description: t('toast.removed_description', { name: snapshot.name }),
    color: 'neutral',
    icon: 'i-heroicons-trash',
    duration: 8000,
    // Django would refuse a product that is not sold any more.
    actions: snapshot.notSold
      ? []
      : [
          {
            label: t('toast.undo'),
            color: 'primary',
            variant: 'subtle',
            onClick: async (event?: Event) => {
              event?.stopPropagation?.()
              try {
                await createCartItem({
                  product: snapshot.productId!,
                  quantity: snapshot.quantity,
                })
              }
              catch (err) {
                log.error({ action: 'cart:undoRemove', error: err })
                notify('webside-ItemCard:2', err, { title: t('toast.undo_failed') })
              }
            },
          },
        ],
  })
}

const formattedPrice = computed(() => {
  return cartItem.value?.finalPrice ? $i18n.n(cartItem.value.finalPrice, 'currency') : '-'
})

const formattedTotal = computed(() => {
  return cartItem.value?.totalPrice ? $i18n.n(cartItem.value.totalPrice, 'currency') : '-'
})
</script>

<template>
  <!-- Layout, per the site owner: the product title sits to the RIGHT
       of the thumbnail, and the remove button at the BOTTOM-right of
       the block.

       Previously this was `flex-col sm:flex-row`, so on a phone the
       image stacked full-width ABOVE the title, and the bin was
       absolutely positioned top-right behind an `isMobileOrTablet`
       check. Both are now plain CSS at every breakpoint, which also
       removes a JS device branch from a component rendered on a page
       whose SSR output is cached per `x-device-class` — one fewer
       thing that can disagree with the cache. -->
  <div
    v-if="cartItem"
    class="
      flex gap-4
      sm:gap-6
    "
  >
    <div
      class="
        relative size-20 shrink-0 overflow-hidden rounded-lg
        sm:size-24
      "
    >
      <Anchor
        :to="{ path: productUrl(cartItem.product.id, cartItem.product.slug) }"
        :title="alt"
      >
        <ImgWithFallback
          loading="lazy"
          class="size-full bg-transparent object-contain"
          :width="96"
          :height="96"
          fit="contain"
          :background="'transparent'"
          :src="cartItem.product.mainImagePath"
          :alt="alt"
          densities="x1"
        />
      </Anchor>
    </div>

    <div class="flex min-w-0 flex-1 flex-col">
      <div class="min-w-0">
        <h3 class="text-base font-medium wrap-anywhere">
          <Anchor
            :to="{ path: productUrl(cartItem.product.id, cartItem.product.slug) }"
            :title="alt"
          >
            {{ contentShorten(alt, 0, 50) }}
          </Anchor>
        </h3>
        <div
          class="mt-1 flex flex-wrap items-center gap-2 text-sm text-toned"
        >
          <span>{{ t('price') }}: {{ formattedPrice }}</span>
          <ProductPricePerUnit
            v-if="cartItem.pricePerUnit"
            :amount="cartItem.pricePerUnit.amount"
            :per="cartItem.pricePerUnit.per"
            class="text-sm"
          />
        </div>
      </div>

      <!-- `mt-auto` pins this row to the bottom of the text column so
           the remove button lands at the block's bottom-right however
           tall the title wraps. -->
      <!-- Below sm the column is 192-262px wide (320-390px, with the thumbnail
           and the gap taken off): the 128px stepper, the total and the 44px
           bin do not fit one line there, so the row wraps. -->
      <div
        class="
          mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-2 pt-4
        "
      >
        <!-- Width is the whole of T13: this control is the SAME
             `UInputNumber` the product page uses, and it only looked
             like a full-width bar because its container was
             `w-full sm:w-32`. A compact box matches the product
             page's inline stepper.

             The component itself is deliberately NOT swapped for the
             product page's markup — this one carries the cart's
             optimistic mirror, 400ms debounce, serialised writes and
             revert-on-4xx, none of which the product page has (it
             only feeds a number to add-to-cart). -->
        <div
          class="
            w-28 shrink-0
            max-sm:w-32
          "
        >
          <QuantitySelector
            :max="cartItem.availableQuantity"
            :cart-item-id="cartItem.id"
            :label="t('quantity_named', { name: alt })"
            :no-more="notSold"
          />
        </div>

        <div class="ms-auto flex items-center gap-2">
          <p class="text-sm font-medium">
            {{ t('total') }}: {{ formattedTotal }}
          </p>
          <UButton
            color="error"
            variant="link"
            icon="i-fa6-solid-trash"
            size="sm"
            :loading="removing"
            :title="t('remove_from_cart', { name: alt })"
            :aria-label="t('remove_from_cart', { name: alt })"
            class="max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
            @click="deleteCartItemEvent({ cartItemId: cartItem.id })"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  quantity_named: 'Ποσότητα: {name}'
  remove_from_cart: Αφαίρεση από το καλάθι {name}
  price: Τιμή
  total: Σύνολο
  toast:
    removing_title: Αφαίρεση από το καλάθι…
    removed_title: Αφαιρέθηκε από το καλάθι
    removed_description: Το προϊόν "{name}" αφαιρέθηκε.
    undo: Αναίρεση
    undo_failed: Η αναίρεση απέτυχε
    delete_failed: Αποτυχία αφαίρεσης από το καλάθι
en:
  quantity_named: 'Quantity: {name}'
  remove_from_cart: Remove {name} from the cart
  price: Price
  total: Total
  toast:
    removing_title: Removing from your cart…
    removed_title: Removed from your cart
    removed_description: '"{name}" was removed.'
    undo: Undo
    undo_failed: That could not be undone
    delete_failed: It was not removed from the cart
</i18n>
