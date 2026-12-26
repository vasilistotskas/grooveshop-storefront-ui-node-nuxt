<script lang="ts" setup>
import * as z from 'zod'
import type { FormSubmitEvent } from '#ui/types'

/**
 * The shopper names what to withdraw from: an order or a gift card purchase
 * (`kind`), its number and the email it was bought with. A signed-in shopper
 * leaves the email out for a gift card bought with the account, which opens
 * only without one; an account's order is withdrawn from its own page.
 * A store that never sold a gift card asks for an order only
 * (`withdrawalTakesGiftCards`); when that could not be read, both are asked.
 */
defineProps<{
  pending: boolean
}>()

const kind = defineModel<PurchaseKind>('kind', { required: true })

const emit = defineEmits<{
  submit: [subject: WithdrawalSubject]
}>()

const { t } = useStoreI18n('components/Withdrawal/Identify')
const { loggedIn } = useUserSession()
const { withdrawalTakesGiftCards } = useStoreSettings()

const kinds = computed<{ label: string, value: PurchaseKind }[]>(() => [
  { label: t('kind.order'), value: 'order' },
  { label: t('kind.gift_card'), value: 'gift_card' },
])
const isGiftCard = computed(() => kind.value === 'gift_card')
const emailOptional = computed(() => isGiftCard.value && loggedIn.value)

const emailSchema = useAuthEmailSchema()
const schema = computed(() => z.object({
  // Written the way the store prints it, with or without the «#».
  number: z.string({ error: () => t('validation.required') })
    .trim()
    .regex(/^#?[1-9]\d{0,9}$/, { error: () => isGiftCard.value ? t('purchase_number_invalid') : t('order_number_invalid') })
    .transform(value => Number(value.replace('#', ''))),
  email: emailOptional.value
    ? z.literal('').transform(() => undefined).or(emailSchema).optional()
    : emailSchema,
}))

const state = reactive<{ number?: string, email?: string }>({
  number: undefined,
  email: undefined,
})
useKeepTypedBeforeHydration(state)

// An order's number is no gift card purchase's.
watch(kind, () => {
  state.number = undefined
})

const emailHelp = computed(() => {
  if (!isGiftCard.value) return t('email_help')
  return emailOptional.value ? t('purchase_email_help_signed_in') : t('purchase_email_help')
})

function onSubmit(event: FormSubmitEvent<z.output<typeof schema.value>>) {
  emit('submit', { kind: kind.value, number: event.data.number, email: event.data.email })
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <URadioGroup
      v-if="withdrawalTakesGiftCards !== false"
      v-model="kind"
      :items="kinds"
      :legend="t('kind.question')"
      :disabled="pending"
      variant="card"
      indicator="hidden"
      orientation="horizontal"
      :ui="{
        legend: 'mb-2 text-sm font-medium text-default',
        fieldset: 'grid grid-cols-2 gap-2',
        item: 'items-center justify-center text-center',
      }"
    />
    <!-- Keyed: the other kind's messages do not stay. -->
    <UForm
      :key="kind"
      :schema="schema"
      :state="state"
      class="flex flex-col gap-4"
      @error="scrollToFirstFormError"
      @submit="onSubmit"
    >
      <UFormField
        :label="isGiftCard ? t('purchase_number') : t('order_number')"
        :help="isGiftCard ? t('purchase_number_help') : undefined"
        name="number"
        required
      >
        <UInput
          v-model="state.number"
          inputmode="numeric"
          autocomplete="off"
          size="lg"
        />
      </UFormField>
      <UFormField
        :label="t('email')"
        :help="emailHelp"
        name="email"
        :required="!emailOptional"
      >
        <UInput
          v-model="state.email"
          type="email"
          autocomplete="email"
          size="lg"
        />
      </UFormField>
      <UButton
        type="submit"
        :label="t('continue')"
        :loading="pending"
        :disabled="pending"
        size="lg"
        block
      />
    </UForm>
  </div>
</template>

<i18n lang="yaml">
el:
  kind:
    question: Από τι υπαναχωρείς;
    order: Παραγγελία
    gift_card: Αγορά δωροκάρτας
  order_number: Αριθμός παραγγελίας
  order_number_invalid: Γράψε τον αριθμό της παραγγελίας, μόνο με ψηφία.
  purchase_number: Αριθμός αγοράς
  purchase_number_help: Τον γράφει η απόδειξη της δωροκάρτας που έλαβες με email.
  purchase_number_invalid: Γράψε τον αριθμό της αγοράς, μόνο με ψηφία.
  email: Email
  email_help: Το email με το οποίο έγινε η παραγγελία.
  purchase_email_help: Το email με το οποίο έγινε η αγορά.
  purchase_email_help_signed_in: Άφησέ το κενό αν αγόρασες τη δωροκάρτα με τον λογαριασμό σου. Αν την αγόρασες χωρίς σύνδεση, γράψε το email της αγοράς.
  continue: Συνέχεια
en:
  kind:
    question: What are you withdrawing from?
    order: An order
    gift_card: A gift card purchase
  order_number: Order number
  order_number_invalid: Enter the order number, digits only.
  purchase_number: Purchase number
  purchase_number_help: It is on the gift card receipt you got by email.
  purchase_number_invalid: Enter the purchase number, digits only.
  email: Email
  email_help: The email the order was placed with.
  purchase_email_help: The email the purchase was made with.
  purchase_email_help_signed_in: Leave it empty if you bought the gift card with your account. If you bought it signed out, enter the email of the purchase.
  continue: Continue
</i18n>
