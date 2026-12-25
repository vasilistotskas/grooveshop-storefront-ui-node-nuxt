<script lang="ts" setup>
import * as z from 'zod'

const { t } = useStoreI18n('components/variants/webside/Storefront/GiftCards')
const { $i18n } = useNuxtApp()
const toast = useToast()
const { user } = useUserSession()

useSeoMeta({
  title: () => t('title'),
  description: () => t('description'),
})

const formState = reactive({
  amount: 50 as number | undefined,
  buyerEmail: user.value?.email ?? '',
  recipientEmail: '',
  recipientName: '',
  senderName: '',
  message: '',
})
useKeepTypedBeforeHydration(formState)

const {
  minAmount,
  maxAmount,
  availableProviders,
  selectedProvider,
  step,
  submitting,
  purchaseError,
  legalTextsChanged,
  purchasedAmount,
  recipientEmailDisplay,
  startPurchase,
  cardElementRef,
  isCardComplete,
  cardError,
  paying,
  confirmPayment,
} = useGiftCardPurchase({
  form: formState,
  t,
  onPaid: () => toast.add({
    title: t('success.title'),
    color: 'success',
    icon: 'i-heroicons-gift',
  }),
})
const providerOptions = computed(() =>
  availableProviders.value.map(code => ({
    label: t(`providers.${code}`),
    description: t(`providers.${code}_hint`),
    value: code,
  })))

// Desktop value-prop aside. Every claim here is a real property of
// the feature: email delivery (with optional scheduling), ledger-based
// partial redemption across orders, and the store's own bounds, named
// only when it states both.
const benefits = computed(() => [
  {
    icon: 'i-heroicons-envelope',
    title: t('benefits.delivery.title'),
    description: t('benefits.delivery.description'),
  },
  {
    icon: 'i-heroicons-banknotes',
    title: t('benefits.balance.title'),
    description: t('benefits.balance.description'),
  },
  ...(minAmount.value !== null && maxAmount.value !== null
    ? [{
        icon: 'i-heroicons-adjustments-horizontal',
        title: t('benefits.amount.title'),
        description: t('benefits.amount.description', {
          min: $i18n.n(minAmount.value, 'currency'),
          max: $i18n.n(maxAmount.value, 'currency'),
        }),
      }]
    : []),
])

const SUGGESTED_AMOUNTS = [25, 50, 100]
const suggestedAmounts = computed(() =>
  SUGGESTED_AMOUNTS.filter(
    amount => (minAmount.value === null || amount >= minAmount.value)
      && (maxAmount.value === null || amount <= maxAmount.value),
  ))

const amountSchema = computed(() => {
  let schema = z.number({ error: t('validation.amount_required') })
  if (minAmount.value !== null) {
    schema = schema.min(minAmount.value, {
      error: t('validation.amount_min', { min: minAmount.value }),
    })
  }
  if (maxAmount.value !== null) {
    schema = schema.max(maxAmount.value, {
      error: t('validation.amount_max', { max: maxAmount.value }),
    })
  }
  return schema
})

const purchaseSchema = computed(() => z.object({
  amount: amountSchema.value,
  buyerEmail: z
    .string({ error: t('validation.required') })
    .email({ error: t('validation.email') }),
  recipientEmail: z
    .string({ error: t('validation.required') })
    .email({ error: t('validation.email') }),
  recipientName: z.string().max(255).optional(),
  senderName: z.string().max(255).optional(),
  message: z.string().max(2000, { error: t('validation.message_max') }).optional(),
}))

const { page, sections } = await useBuilderPage('gift-cards')
</script>

<template>
  <StorefrontAnchoredPage
    page-type="gift-cards"
    :page="page"
    :sections="sections"
    contained
    class="
      mt-2 mb-6
      md:mt-4 md:mb-12
    "
  >
    <template #default="{ heading, above, below }">
      <!-- Room between it and a section of the store above or below it. -->
      <UContainer
        class="flex flex-col gap-6"
        :class="[
          above && `
            pt-4
            md:pt-8
          `,
          below && `
            pb-4
            md:pb-8
          `,
        ]"
      >
        <WebsidePageTitle v-if="heading" :level="heading" :text="t('title')" />

        <!--
          Desktop gets a two-column composition: the value-prop aside on
          the left, the form on the right. Below ``lg`` it collapses to a
          single centred column with the FORM FIRST (order-1) so mobile
          shoppers are not made to scroll past marketing copy to buy —
          the aside becomes supporting content underneath.
        -->
        <div
          class="
            mx-auto grid w-full max-w-xl gap-8
            lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]
            lg:items-start
          "
        >
          <aside
            v-if="step === 'form'"
            class="
              order-2 space-y-6
              lg:sticky lg:top-24 lg:order-1
            "
          >
            <div
              class="
                relative overflow-hidden rounded-2xl border border-primary-200
                p-6
                dark:border-primary-800
              "
            >
              <div
                class="
                  absolute inset-0 bg-linear-to-br from-secondary/15
                  via-transparent to-success/15
                "
                aria-hidden="true"
              />
              <div class="relative flex items-start gap-4">
                <div
                  class="
                    flex size-14 shrink-0 items-center justify-center rounded-xl
                    bg-secondary/15
                  "
                >
                  <UIcon
                    name="i-heroicons-gift"
                    class="size-8 text-(--ui-secondary)"
                  />
                </div>
                <div class="min-w-0 space-y-1">
                  <h2
                    class="
                      text-xl font-bold text-primary-950
                      dark:text-primary-50
                    "
                  >
                    {{ t('hero.title') }}
                  </h2>
                  <p class="text-sm text-muted">
                    {{ t('hero.subtitle') }}
                  </p>
                </div>
              </div>
            </div>

            <ul class="grid gap-3">
              <li
                v-for="benefit in benefits"
                :key="benefit.title"
                class="
                  flex items-start gap-3 rounded-xl border border-primary-200
                  p-4
                  dark:border-primary-800
                "
              >
                <UIcon
                  :name="benefit.icon"
                  class="mt-0.5 size-5 shrink-0 text-success"
                />
                <div class="min-w-0">
                  <p
                    class="
                      text-sm font-semibold text-primary-950
                      dark:text-primary-50
                    "
                  >
                    {{ benefit.title }}
                  </p>
                  <p class="text-sm text-muted">
                    {{ benefit.description }}
                  </p>
                </div>
              </li>
            </ul>
          </aside>

          <!-- Step 1: details -->
          <UCard
            v-if="step === 'form'"
            class="
              order-1
              lg:order-2
            "
          >
            <template #header>
              <div class="space-y-1">
                <h2 class="text-lg font-semibold">
                  {{ t('form_title') }}
                </h2>
                <p class="text-sm text-muted">
                  {{ t('description') }}
                </p>
              </div>
            </template>

            <UForm
              :state="formState"
              :schema="purchaseSchema"
              class="space-y-4"
              @error="scrollToFirstFormError"
              @submit="startPurchase"
            >
              <UFormField :label="t('fields.amount')" name="amount" required>
                <div class="space-y-2">
                  <div
                    class="grid grid-cols-3 gap-2"
                  >
                    <UButton
                      v-for="amount in suggestedAmounts"
                      :key="amount"
                      :variant="formState.amount === amount ? 'solid' : 'outline'"
                      color="secondary"
                      size="lg"
                      block
                      :aria-pressed="formState.amount === amount"
                      @click="formState.amount = amount"
                    >
                      {{ $i18n.n(amount, 'currency') }}
                    </UButton>
                  </div>
                  <UInputNumber
                    v-model="formState.amount"
                    :min="minAmount ?? undefined"
                    :max="maxAmount ?? undefined"
                    :step="5"
                    :aria-label="t('fields.amount')"
                  />
                  <p
                    v-if="minAmount !== null && maxAmount !== null"
                    class="text-xs text-muted"
                  >
                    {{ t('fields.amount_hint', { min: $i18n.n(minAmount, 'currency'), max: $i18n.n(maxAmount, 'currency') }) }}
                  </p>
                </div>
              </UFormField>

              <UFormField :label="t('fields.buyer_email')" name="buyerEmail" required>
                <UInput
                  v-model="formState.buyerEmail"
                  icon="i-heroicons-envelope"
                  type="email"
                  autocomplete="email"
                />
              </UFormField>

              <UFormField :label="t('fields.recipient_email')" name="recipientEmail" required>
                <UInput
                  v-model="formState.recipientEmail"
                  icon="i-heroicons-envelope"
                  type="email"
                />
              </UFormField>

              <UFormField :label="t('fields.recipient_name')" name="recipientName">
                <UInput v-model="formState.recipientName" icon="i-heroicons-user" />
              </UFormField>

              <UFormField :label="t('fields.sender_name')" name="senderName">
                <UInput v-model="formState.senderName" icon="i-heroicons-user" />
              </UFormField>

              <UFormField :label="t('fields.message')" name="message">
                <UTextarea
                  v-model="formState.message"
                  :rows="3"
                  :placeholder="t('fields.message_placeholder')"
                />
              </UFormField>

              <UFormField
                v-if="providerOptions.length > 1"
                :label="t('fields.payment_method')"
                name="paymentProvider"
              >
                <URadioGroup
                  v-model="selectedProvider"
                  :items="providerOptions"
                  variant="card"
                  indicator="end"
                  color="secondary"
                />
              </UFormField>

              <WebsideGiftCardPaymentSummary
                :amount="formState.amount ?? 0"
                :recipient-email="formState.recipientEmail"
                :changed="legalTextsChanged"
              />

              <p
                v-if="purchaseError"
                role="alert"
                class="
                  text-sm text-error-600
                  dark:text-error-400
                "
              >
                {{ purchaseError }}
              </p>

              <UButton
                type="submit"
                size="lg"
                color="success"
                block
                :loading="submitting"
              >
                {{ t('pay_now', { amount: $i18n.n(formState.amount ?? 0, 'currency') }) }}
              </UButton>
            </UForm>
          </UCard>

          <!-- Step 2: card payment -->
          <UCard v-else-if="step === 'payment'">
            <template #header>
              <h2 class="text-lg font-semibold">
                {{ t('payment_title', { amount: $i18n.n(purchasedAmount, 'currency') }) }}
              </h2>
            </template>

            <div class="space-y-4">
              <div
                ref="cardElementRef"
                class="
                  rounded-lg border border-primary-200 p-4
                  dark:border-primary-800
                "
              />

              <p
                v-if="cardError"
                class="
                  text-sm text-error-600
                  dark:text-error-400
                "
              >
                {{ cardError }}
              </p>

              <WebsideGiftCardPaymentSummary
                :amount="purchasedAmount"
                :recipient-email="recipientEmailDisplay"
              />

              <UButton
                size="lg"
                color="success"
                block
                :loading="paying"
                :disabled="!isCardComplete"
                @click="confirmPayment"
              >
                {{ t('pay_now', { amount: $i18n.n(purchasedAmount, 'currency') }) }}
              </UButton>
            </div>
          </UCard>

          <!-- Step 3: success -->
          <UCard v-else>
            <div class="space-y-4 py-6 text-center">
              <UIcon
                name="i-heroicons-check-circle"
                class="mx-auto size-12 text-success"
              />
              <h2 class="text-xl font-semibold">
                {{ t('success.title') }}
              </h2>
              <p class="text-muted">
                {{ t('success.description', { email: recipientEmailDisplay }) }}
              </p>
            </div>
          </UCard>
        </div>
      </UContainer>
    </template>
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  title: Δωροκάρτες
  description: Χαρίστε μια δωροκάρτα — παραδίδεται με email και εξαργυρώνεται στο ταμείο
  form_title: Στοιχεία δωροκάρτας
  payment_title: Πληρωμή {amount}
  pay_now: Πληρωμή {amount}
  fields:
    amount: Ποσό
    amount_hint: Από {min} έως {max}
    buyer_email: Το email σας
    recipient_email: Email παραλήπτη
    recipient_name: Όνομα παραλήπτη
    sender_name: Το όνομά σας
    message: Μήνυμα
    message_placeholder: Προσωπικό μήνυμα για τον παραλήπτη (προαιρετικό)
    payment_method: Τρόπος πληρωμής
  providers:
    viva_wallet: Viva Wallet
    viva_wallet_hint: Κάρτα, Google Pay ή IRIS μέσω Viva
    stripe: Κάρτα (Stripe)
    stripe_hint: Πληρωμή με κάρτα στη σελίδα μας
  hero:
    title: Δώρο που ταιριάζει πάντα
    subtitle: Ο παραλήπτης διαλέγει ό,τι θέλει από το κατάστημα — εσύ διαλέγεις μόνο το ποσό.
  benefits:
    delivery:
      title: Παράδοση με email
      description: Η δωροκάρτα φτάνει στον παραλήπτη με email μόλις ολοκληρωθεί η πληρωμή.
    balance:
      title: Χρήση σε πολλές παραγγελίες
      description: Το υπόλοιπο μένει στην κάρτα — μπορεί να χρησιμοποιηθεί ξανά μέχρι να εξαντληθεί.
    amount:
      title: Εσύ επιλέγεις το ποσό
      description: Από {min} έως {max}, με προτεινόμενες τιμές ή δικό σου ποσό.
  success:
    title: Η αγορά ολοκληρώθηκε!
    description: Η δωροκάρτα θα σταλεί στο {email} μόλις επιβεβαιωθεί η πληρωμή
  errors:
    purchase_failed: Η αγορά δεν μπόρεσε να ξεκινήσει
    legal_changed: Οι όροι χρήσης ή η πολιτική απορρήτου άλλαξαν, οπότε δεν έγινε χρέωση. Διαβάστε τα από τους συνδέσμους πάνω από το κουμπί και πατήστε ξανά την πληρωμή.
    legal_unavailable: Οι όροι χρήσης ή η πολιτική απορρήτου δεν μπορούν να εμφανιστούν αυτή τη στιγμή στη γλώσσα σας, οπότε δεν έγινε χρέωση. Επικοινωνήστε με το κατάστημα.
    legal_unread: Δεν φορτώθηκαν οι όροι χρήσης και η πολιτική απορρήτου, οπότε δεν έγινε χρέωση. Δοκιμάστε ξανά σε λίγο.
    payment_failed: Η πληρωμή απέτυχε — δοκιμάστε ξανά
    stripe_init: Αδυναμία φόρτωσης του συστήματος πληρωμών
    no_provider: Δεν υπάρχει διαθέσιμος τρόπος online πληρωμής
  validation:
    required: Υποχρεωτικό πεδίο
    email: Μη έγκυρο email
    amount_required: Συμπληρώστε ποσό
    amount_min: Ελάχιστο ποσό {min} €
    amount_max: Μέγιστο ποσό {max} €
    message_max: Το μήνυμα είναι πολύ μεγάλο
en:
  title: Gift cards
  description: Give a gift card, delivered by email and redeemed at the checkout
  form_title: Gift card details
  payment_title: Pay {amount}
  pay_now: Pay {amount}
  fields:
    amount: Amount
    amount_hint: From {min} to {max}
    buyer_email: Your email
    recipient_email: Recipient's email
    recipient_name: Recipient's name
    sender_name: Your name
    message: Message
    message_placeholder: A personal message for the recipient (optional)
    payment_method: Payment method
  providers:
    viva_wallet: Viva Wallet
    viva_wallet_hint: Card, Google Pay or IRIS through Viva
    stripe: Card (Stripe)
    stripe_hint: Pay by card on our own page
  hero:
    title: A present that always fits
    subtitle: The recipient picks anything in the shop, and you only pick the amount.
  benefits:
    delivery:
      title: Delivered by email
      description: The gift card reaches the recipient by email as soon as the payment is complete.
    balance:
      title: Spend it over several orders
      description: The balance stays on the card and can be used again until it runs out.
    amount:
      title: You choose the amount
      description: From {min} to {max}, a suggested amount or your own.
  success:
    title: Purchase complete
    description: The gift card will be sent to {email} as soon as the payment is confirmed
  errors:
    purchase_failed: The purchase could not be started
    legal_changed: The terms of use or the privacy policy changed, so nothing was charged. Read them through the links above the button and press pay again.
    legal_unavailable: The terms of use or the privacy policy cannot be shown in your language right now, so nothing was charged. Please contact the store.
    legal_unread: We could not load the terms of use and the privacy policy, so nothing was charged. Please try again in a moment.
    payment_failed: The payment failed. Please try again
    stripe_init: The payment system could not be loaded
    no_provider: No online payment method is available
  validation:
    required: This field is required
    email: Not a valid email address
    amount_required: Please enter an amount
    amount_min: The minimum amount is {min} €
    amount_max: The maximum amount is {max} €
    message_max: That message is too long
</i18n>
