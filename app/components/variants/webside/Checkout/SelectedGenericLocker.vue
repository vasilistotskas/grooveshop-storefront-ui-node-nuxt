<script lang="ts" setup>
/**
 * Selected-locker wrapper card for any
 * {@link ShippingCarrier} (every carrier with lockers). Reads
 * the previously-picked locker from ``formState`` (via the
 * adapter's ``readSelectedLocker``), opens the
 * {@link CheckoutGenericLockerPicker} when the shopper clicks
 * Επιλογή / Αλλαγή, and writes back through ``applyToFormState``.
 *
 * No carrier-specific knowledge in here — adding ELTA / Speedex
 * means just shipping a new ``shared/shipping/providers/<code>.ts``
 * adapter; this component renders untouched.
 */
const formState = defineModel<Record<string, any>>('formState', {
  required: true,
})

const props = defineProps<{
  carrier: ShippingCarrier
  initialPostalCode?: string
  initialCity?: string
  countryCode?: string
  /** The cart's compartment size, for a carrier that sizes its lockers. */
  compartmentSize?: number | null
  /** The quote has not named the size yet: a sizing carrier's picker waits. */
  awaitingSize?: boolean
}>()

const { t } = useI18n()

// Picker state is exposed via ``v-model:open`` so the parent
// (StepShipping) can open the modal when the shopper clicks Continue
// without first picking a locker — replaces the previous disabled
// Continue button, which gave no signal about what was missing.
const isOpen = defineModel<boolean>('open', { default: false })

const locker = computed<Locker | null>(
  () => props.carrier.readSelectedLocker(formState.value),
)

const hasLocker = computed(() => locker.value !== null)

function onSelected(picked: Locker): void {
  props.carrier.applyToFormState(formState.value, picked)
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <!-- Selected card — visible after a pick. A phone keeps the icon
         beside the name only, so the address has the card's width. -->
    <div
      v-if="hasLocker && locker"
      class="
        grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-0.5
        rounded-lg border border-neutral-200 p-3
        sm:grid-cols-[auto_minmax(0,1fr)_auto]
        dark:border-neutral-800
      "
    >
      <UIcon
        name="i-lucide-package-check"
        class="
          mt-1 size-6 text-primary-600
          sm:row-span-2
          dark:text-primary-400
        "
      />
      <span class="min-w-0 font-semibold wrap-break-word">{{ locker.name }}</span>
      <div
        class="
          col-span-full flex min-w-0 flex-col gap-0.5 wrap-break-word
          sm:col-span-1 sm:col-start-2 sm:row-start-2
        "
      >
        <span
          class="
            text-sm text-neutral-700
            dark:text-neutral-200
          "
        >
          {{ locker.addressLine1 }}<span v-if="locker.addressLine2">, {{ locker.addressLine2 }}</span>
        </span>
        <span
          class="
            text-xs text-neutral-600
            dark:text-neutral-300
          "
        >
          {{ locker.postalCode }} {{ locker.city }}
        </span>
        <span
          v-if="locker.workingHours"
          class="
            text-xs text-neutral-600
            dark:text-neutral-300
          "
        >
          <UIcon name="i-lucide-clock" class="-mt-0.5 size-3 align-middle" />
          {{ locker.workingHours }}
        </span>
        <span
          class="
            mt-1 font-mono text-xs text-neutral-500
            dark:text-neutral-400
          "
        >
          {{ t('shipping.locker_picker.id_label') }}: {{ locker.id }}
        </span>
      </div>
      <UButton
        size="sm"
        variant="ghost"
        icon="i-lucide-pencil"
        class="
          col-span-full mt-1 justify-self-start
          max-sm:min-h-11
          sm:col-span-1 sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:mt-0
        "
        :aria-label="t('shipping.locker_picker.change')"
        @click="() => { isOpen = true }"
      >
        {{ t('shipping.locker_picker.change') }}
      </UButton>
    </div>

    <!-- Pick CTA — visible before the first pick -->
    <UButton
      v-else
      block
      size="lg"
      color="primary"
      icon="i-lucide-map-pin"
      @click="() => { isOpen = true }"
    >
      {{ t('shipping.locker_picker.choose', { carrier: carrier.label }) }}
    </UButton>

    <!-- Picker modal — lazy so its bundle is split when not open -->
    <LazyWebsideCheckoutGenericLockerPicker
      v-model:open="isOpen"
      :carrier="carrier"
      :initial-postal-code="initialPostalCode"
      :initial-city="initialCity"
      :country-code="countryCode"
      :compartment-size="compartmentSize"
      :awaiting-size="awaitingSize"
      @selected="onSelected"
    />
  </div>
</template>
