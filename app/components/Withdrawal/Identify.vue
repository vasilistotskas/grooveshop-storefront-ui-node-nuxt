<script lang="ts" setup>
import * as z from 'zod'
import type { FormSubmitEvent } from '#ui/types'

/**
 * A guest names the order to withdraw from: its number and the email it was
 * placed with.
 */
defineProps<{
  pending: boolean
}>()

const emit = defineEmits<{
  submit: [orderId: number, email: string]
}>()

const { t } = useStoreI18n('components/Withdrawal/Identify')

const schema = z.object({
  // Written the way the store prints it, with or without the «#».
  orderNumber: z.string({ error: () => t('validation.required') })
    .trim()
    .regex(/^#?[1-9]\d{0,9}$/, { error: () => t('order_number_invalid') })
    .transform(value => Number(value.replace('#', ''))),
  email: useAuthEmailSchema(),
})

const state = reactive<{ orderNumber?: string, email?: string }>({
  orderNumber: undefined,
  email: undefined,
})
useKeepTypedBeforeHydration(state)

function onSubmit(event: FormSubmitEvent<z.output<typeof schema>>) {
  emit('submit', event.data.orderNumber, event.data.email)
}
</script>

<template>
  <UForm
    :schema="schema"
    :state="state"
    class="flex flex-col gap-4"
    @error="scrollToFirstFormError"
    @submit="onSubmit"
  >
    <UFormField
      :label="t('order_number')"
      name="orderNumber"
      required
    >
      <UInput
        v-model="state.orderNumber"
        inputmode="numeric"
        autocomplete="off"
        size="lg"
      />
    </UFormField>
    <UFormField
      :label="t('email')"
      :help="t('email_help')"
      name="email"
      required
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
      color="neutral"
      :label="t('continue')"
      :loading="pending"
      :disabled="pending"
      size="lg"
      block
    />
  </UForm>
</template>

<i18n lang="yaml">
el:
  order_number: Αριθμός παραγγελίας
  order_number_invalid: Γράψε τον αριθμό της παραγγελίας, μόνο με ψηφία.
  email: Email
  email_help: Το email με το οποίο έγινε η παραγγελία.
  continue: Συνέχεια
en:
  order_number: Order number
  order_number_invalid: Enter the order number, digits only.
  email: Email
  email_help: The email the order was placed with.
  continue: Continue
</i18n>
