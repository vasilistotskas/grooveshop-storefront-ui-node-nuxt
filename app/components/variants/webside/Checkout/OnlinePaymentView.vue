<script lang="ts" setup>
defineProps<{
  createdOrder: OrderDetail
  selectedPayWay: PayWay
  isStripePayment: boolean
  isVivaWalletPayment: boolean
}>()

const emit = defineEmits<{
  'payment-error': [failure: DescribedApiError]
  'back-to-form': []
}>()

const { t } = useStoreI18n('components/variants/webside/Checkout/OnlinePaymentView')
const toast = useToast()

const heading = useTemplateRef<HTMLElement>('heading')
onMounted(() => focusPlace(heading.value!))

const onRedirecting = () => {
  toast.add({ title: t('redirecting'), color: 'info' })
}
</script>

<template>
  <UCard variant="soft">
    <template #header>
      <div class="flex items-center justify-between">
        <div>
          <h2
            ref="heading"
            class="text-lg font-semibold"
          >
            {{ t('complete_payment') }}
          </h2>
          <p
            class="
              text-sm text-primary-950
              dark:text-primary-50
            "
          >
            {{ t('order_created_complete_payment') }}
          </p>
        </div>
        <UButton
          variant="ghost"
          icon="i-heroicons-arrow-left"
          size="sm"
          @click="emit('back-to-form')"
        >
          {{ t('back_to_form') }}
        </UButton>
      </div>
    </template>

    <div class="space-y-6">
      <div class="rounded-lg bg-elevated/70 p-4">
        <h3 class="mb-2 font-medium">
          {{ t('order_summary') }}
        </h3>
        <div class="space-y-1 text-sm">
          <div class="flex justify-between">
            <span>{{ t('order_number') }}:</span>
            <span class="font-medium">#{{ createdOrder?.id }}</span>
          </div>
          <div class="flex justify-between">
            <span>{{ t('total_amount') }}:</span>
            <span class="font-medium">
              {{ createdOrder?.pricingBreakdown?.grandTotal }}
              {{ createdOrder?.pricingBreakdown?.currency }}
            </span>
          </div>
        </div>
      </div>

      <!-- Viva Wallet Hosted Checkout -->
      <VivaWalletCheckout
        v-if="isVivaWalletPayment"
        :order="createdOrder"
        :pay-way="selectedPayWay"
        @error="(failure: DescribedApiError) => emit('payment-error', failure)"
        @redirecting="onRedirecting"
      />

      <!-- Stripe Hosted Checkout -->
      <ClientOnly v-else-if="isStripePayment">
        <StripeCheckout
          :order="createdOrder"
          :pay-way="selectedPayWay"
          @error="(failure: DescribedApiError) => emit('payment-error', failure)"
          @redirecting="onRedirecting"
        />
      </ClientOnly>
    </div>
  </UCard>
</template>

<i18n lang="yaml">
el:
  complete_payment: Ολοκλήρωση Πληρωμής
  order_created_complete_payment: Η παραγγελία δημιουργήθηκε. Ολοκλήρωσε την πληρωμή για να ολοκληρώσεις την παραγγελία.
  back_to_form: Επιστροφή
  order_summary: Σύνοψη Παραγγελίας
  order_number: Αριθμός παραγγελίας
  total_amount: Συνολικό ποσό
  redirecting: Μεταφορά στην σελίδα πληρωμής
en:
  complete_payment: Complete Payment
  order_created_complete_payment: Your order was created. Complete the payment to finish your order.
  back_to_form: Back
  order_summary: Order Summary
  order_number: Order number
  total_amount: Total amount
  redirecting: Redirecting to the payment page
</i18n>
