<script lang="ts" setup>
/**
 * Cart quantity stepper, for every design.
 *
 * Each change is written at once, and the +/- buttons wait for it: while a
 * write is in flight they are disabled, so a burst of taps cannot run the
 * line ahead of the cart (owner, 2026-12-09: "I should not be able to spam
 * the increase/decrease quantity"). The subtotal and the free-delivery meter
 * therefore move with every step. The field itself stays editable, so a
 * keyboard user keeps their focus: a value typed or stepped with the arrow
 * keys during a write is sent once that write lands, the newest one only.
 * A refused write goes back to the cart's own quantity and says why.
 *
 * `increment-disabled` / `decrement-disabled` reach reka's own buttons, so
 * a press held down stops repeating too; reka still adds its own limits
 * ("+" off at the most that can be asked for, "-" off at one).
 */

const props = defineProps({
  max: { type: Number, required: false, default: 1 },
  cartItemId: { type: Number, required: true },
  /** The field's name for a screen reader: whose quantity it is. */
  label: { type: String, required: true },
  /** The product is not sold any more, so there is no more of it to ask for: no "+", and never above what the line has. */
  noMore: Boolean,
})

const { t } = useI18n()
const { notify } = useApiError()
const cartStore = useCartStore()
const { updateCartItem } = cartStore
const { cart } = storeToRefs(cartStore)

const serverQuantity = computed(() => {
  const item = cart.value?.items?.find(i => i.id === props.cartItemId)
  return item?.quantity ?? 0
})

/** The most the line may ask for. */
const most = computed(() => props.noMore ? serverQuantity.value : props.max)

const quantity = ref(serverQuantity.value)
const saving = ref(false)
// The newest value asked for while a write was in flight.
let pending: number | null = null

// Another tab, a sign-in merge or the server's own correction moves the
// line: follow it, unless this stepper is mid-write.
watch(serverQuantity, (value) => {
  if (!saving.value) quantity.value = value
})

async function save(value: number) {
  if (saving.value) {
    pending = value
    return
  }
  if (value === serverQuantity.value) return
  if (value < 1 || value > most.value) {
    quantity.value = serverQuantity.value
    return
  }

  saving.value = true
  try {
    await updateCartItem(props.cartItemId, { quantity: value })
  }
  catch (err) {
    // The line went with its cart: nothing is left to ask for it.
    if (isAborted(err)) pending = null
    notify('cart:quantity', err, { title: t('error.default') })
  }
  finally {
    saving.value = false
  }

  const next = pending
  pending = null
  if (next !== null && next !== serverQuantity.value) {
    quantity.value = next
    await save(next)
    return
  }
  quantity.value = serverQuantity.value
}

watch(quantity, value => save(value))
</script>

<template>
  <UInputNumber
    v-model="quantity"
    :min="1"
    :max="most"
    :step="1"
    color="neutral"
    size="sm"
    variant="outline"
    :aria-label="label"
    :aria-busy="saving"
    :increment="!noMore && { class: 'max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center' }"
    :decrement="{ class: 'max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center' }"
    :increment-disabled="saving"
    :decrement-disabled="saving"
    :ui="{ base: 'max-sm:min-h-11' }"
  />
</template>
