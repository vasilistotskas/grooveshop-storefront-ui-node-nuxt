<script lang="ts" setup>
/**
 * One cart line, as the boards draw it: the photograph on a sunken tile,
 * the brand and the name, the quantity stepper and "Remove", and the
 * line's price on the right, with "2 × unit" under it for more than one.
 * A cart line carries no prior price, so it announces no reduction.
 *
 * `compact` is the cart drawer's row: no brand, and an icon-only remove
 * beside the stepper. The quantity control is the shared
 * `QuantitySelector` (one write at a time, its buttons waiting for it,
 * revert on a refusal). Removing a line offers "Undo" in a toast, which
 * adds the same product and quantity back, while the product is sold. What
 * is wrong with a line is said over it (`Cart/LineProblem`).
 *
 * The cart payload carries no variant axes (the product page fetches
 * them per product), so the board's "Black · 20,000mAh" line is left
 * out rather than guessed from every attribute.
 */
const props = defineProps<{
  cartItem: CartItem
  compact?: boolean
}>()

const { productUrl } = useUrls()
const { t, n, locale } = useStoreI18n('components/Cart/ItemCard')
const toast = useToast()
const { notify } = useApiError()
const loadingIcon = useAppConfig().ui.icons.loading
const { deleteCartItem, createCartItem } = useCartStore()

const name = computed(() => extractTranslated(props.cartItem.product, 'name', locale.value) ?? '')
const link = computed(() => ({ path: productUrl(props.cartItem.product.id, props.cartItem.product.slug) }))
const quantity = computed(() => props.cartItem.quantity ?? 1)
const notSold = computed(() => cartLineProblem(props.cartItem) === 'not_sold')

const removing = ref(false)

async function remove() {
  // The line is gone once Django deletes it, so "Undo" can only add the
  // same product and quantity back as a new line.
  const snapshot = { productId: props.cartItem.product.id, quantity: quantity.value, name: name.value, notSold: notSold.value }
  removing.value = true
  showOrUpdateToast(toast, CART_REMOVE_TOAST_ID, pendingToastContent(loadingIcon, {
    title: t('toast.removing_title'),
    description: name.value,
  }))
  try {
    await deleteCartItem(props.cartItem.id)
  }
  catch (error) {
    log.error({ action: 'cart:deleteItem', error })
    notify(CART_REMOVE_TOAST_ID, error, { title: t('toast.delete_failed') })
    return
  }
  finally {
    removing.value = false
  }

  showOrUpdateToast(toast, CART_REMOVE_TOAST_ID, {
    title: t('toast.removed_title'),
    description: t('toast.removed_description', { name: snapshot.name }),
    color: 'neutral',
    icon: 'i-lucide-trash-2',
    duration: 8000,
    // Django would refuse a product that is not sold any more.
    actions: snapshot.notSold
      ? []
      : [{
          label: t('toast.undo'),
          color: 'neutral',
          variant: 'outline',
          onClick: async (event?: Event) => {
            event?.stopPropagation?.()
            try {
              await createCartItem({ product: snapshot.productId, quantity: snapshot.quantity })
            }
            catch (error) {
              log.error({ action: 'cart:undoRemove', error })
              notify('ItemCard:2', error, { title: t('toast.undo_failed') })
            }
          },
        }],
  })
}
</script>

<template>
  <div
    :class="['flex', compact ? 'gap-3' : `
      gap-4
      sm:gap-5
    `]"
  >
    <!-- A sized box around the link: Anchor is `w-full`, and as the row's
         flex item it would stretch over the name and price. -->
    <div
      :class="[
        'shrink-0 overflow-hidden rounded-[0.75rem] bg-elevated',
        compact ? 'size-19' : `
          size-20
          sm:size-24
        `,
      ]"
    >
      <Anchor
        :to="link"
        :title="name"
        class="block size-full"
      >
        <ImgWithFallback
          :src="cartItem.product.mainImagePath"
          :alt="name"
          :width="96"
          :height="96"
          fit="cover"
          loading="lazy"
          densities="x1 x2"
          class="size-full object-cover"
        />
      </Anchor>
    </div>

    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <div class="flex items-start justify-between gap-3">
        <div class="flex min-w-0 flex-col gap-0.5">
          <p
            v-if="!compact && cartItem.product.brandName"
            class="
              text-[0.6875rem] font-bold tracking-[0.08em] text-toned uppercase
            "
          >
            {{ cartItem.product.brandName }}
          </p>
          <Anchor
            :to="link"
            class="
              line-clamp-2 text-sm font-semibold text-highlighted
              sm:text-base
            "
          >
            {{ name }}
          </Anchor>
        </div>
        <div class="flex shrink-0 flex-col items-end">
          <p class="font-mono font-bold text-highlighted">
            {{ n(cartItem.totalPrice, 'currency') }}
          </p>
          <p
            v-if="quantity > 1"
            class="font-mono text-xs text-toned"
          >
            {{ t('each', { quantity, price: n(cartItem.finalPrice, 'currency') }) }}
          </p>
        </div>
      </div>
      <ProductPricePerUnit
        v-if="cartItem.pricePerUnit"
        :amount="cartItem.pricePerUnit.amount"
        :per="cartItem.pricePerUnit.per"
        class="justify-end text-end font-mono text-highlighted"
      />

      <div
        class="
          mt-auto flex items-center justify-between gap-3 pt-2
          max-sm:gap-2
        "
      >
        <div
          class="
            w-28 shrink-0
            max-sm:w-32 max-sm:min-w-0 max-sm:shrink
          "
        >
          <QuantitySelector
            :max="cartItem.availableQuantity"
            :cart-item-id="cartItem.id"
            :label="t('quantity_named', { name })"
            :no-more="notSold"
          />
        </div>
        <!-- The word «Αφαίρεση» comes with the room for it (from sm up). Below,
             the column is 192-262px wide (320-390px screens, the cart page) and
             the stepper takes 128 of it and the gap 8, so the button is its 44px icon;
             the drawer's column is 184px at 320, which they fill with 4px to spare,
             and the stepper, not the button, gives way if it must. -->
        <UButton
          :aria-label="t('remove_named', { name })"
          :loading="removing"
          icon="i-lucide-trash-2"
          color="neutral"
          variant="ghost"
          size="sm"
          :square="compact"
          class="max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
          @click="remove"
        >
          <span
            v-if="!compact"
            class="max-sm:hidden"
          >{{ t('remove') }}</span>
        </UButton>
      </div>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  each: "{quantity} × {price}"
  quantity_named: 'Ποσότητα: {name}'
  remove: Αφαίρεση
  remove_named: Αφαίρεση του «{name}» από το καλάθι
  toast:
    removing_title: Αφαίρεση από το καλάθι…
    removed_title: Αφαιρέθηκε από το καλάθι
    removed_description: Το «{name}» αφαιρέθηκε.
    undo: Αναίρεση
    undo_failed: Η αναίρεση δεν έγινε
    delete_failed: Δεν αφαιρέθηκε από το καλάθι. Δοκίμασε ξανά.
en:
  each: "{quantity} × {price}"
  quantity_named: 'Quantity: {name}'
  remove: Remove
  remove_named: Remove “{name}” from the cart
  toast:
    removing_title: Removing from your cart…
    removed_title: Removed from your cart
    removed_description: “{name}” was removed.
    undo: Undo
    undo_failed: That could not be undone
    delete_failed: It was not removed from the cart. Please try again.
</i18n>
