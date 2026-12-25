<script lang="ts" setup>
import * as z from 'zod'
import type { FormSubmitEvent } from '#ui/types'

/**
 * Step one of the statement: what is withdrawn (an order's lines; a gift card
 * is withdrawn from whole), by whom, and, if the shopper wants to say, why. A
 * reason is never required.
 */
const props = defineProps<{
  offer: WithdrawalOffer
  /** What was written before going back, or before the lines were read again. */
  initial: WithdrawalDetails | null
}>()

const emit = defineEmits<{
  review: [details: WithdrawalDetails]
}>()

const { t, locale } = useStoreI18n('components/Withdrawal/Lines')
const { $i18n } = useNuxtApp()

const openLines = 'lines' in props.offer ? props.offer.lines : []
const refund = computed(() => 'refundAmount' in props.offer ? props.offer.refundAmount : null)

const state = reactive({
  lines: openLines.map((line) => {
    const written = props.initial?.lines.find(chosen => chosen.item === line.item)
    return {
      item: line.item,
      name: line.name,
      max: line.quantity,
      selected: written !== undefined,
      quantity: Math.min(written?.quantity ?? line.quantity, line.quantity) as number | undefined,
    }
  }),
  fullName: props.initial?.fullName ?? '',
  reason: props.initial?.reason ?? '',
})

const schema = z.object({
  lines: z.array(z.object({
    item: z.number(),
    name: z.string(),
    max: z.number(),
    selected: z.boolean(),
    quantity: z.number().optional(),
  })).superRefine((lines, context) => {
    if (lines.length && !lines.some(line => line.selected)) {
      context.addIssue({ code: 'custom', message: t('choose_item') })
    }
    lines.forEach((line, index) => {
      if (line.selected && !(line.quantity !== undefined && line.quantity >= 1 && line.quantity <= line.max)) {
        context.addIssue({ code: 'custom', path: [index, 'quantity'], message: t('quantity_range', { max: line.max }) })
      }
    })
  }),
  fullName: z.string()
    .trim()
    .min(1, { error: () => t('validation.required') })
    .max(255, { error: () => t('validation.max', { max: 255 }) }),
  reason: z.string()
    .trim()
    .max(1000, { error: () => t('validation.max', { max: 1000 }) }),
})

function onSubmit(event: FormSubmitEvent<z.output<typeof schema>>) {
  emit('review', {
    fullName: event.data.fullName,
    reason: event.data.reason,
    lines: event.data.lines
      .filter(line => line.selected)
      .map(line => ({ item: line.item, name: line.name, quantity: line.quantity! })),
  })
}
</script>

<template>
  <UForm
    :schema="schema"
    :state="state"
    class="flex flex-col gap-5"
    @error="scrollToFirstFormError"
    @submit="onSubmit"
  >
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-calendar"
    >
      <template #description>
        <i18n-t
          v-if="offer.deadline"
          keypath="deadline"
          tag="span"
        >
          <template #date>
            <!-- A calendar date, so UTC keeps it on its day. -->
            <NuxtTime
              :datetime="offer.deadline"
              :locale="locale"
              time-zone="UTC"
              day="numeric"
              month="long"
              year="numeric"
              class="font-semibold"
            />
          </template>
        </i18n-t>
        <span v-else>{{ t('not_delivered') }}</span>
      </template>
    </UAlert>

    <p v-if="refund !== null">
      {{ t('gift_card_refund', { amount: $i18n.n(refund, 'currency') }) }}
    </p>

    <!-- A fieldset names the group: a UFormField label would be a <label
         for> its own id, which every checkbox inside inherits, so they
         would share one id and take the question as their name. The
         field stays for the group's error. -->
    <fieldset v-if="state.lines.length">
      <legend class="mb-1 text-sm font-medium text-default">
        {{ t('items') }}
      </legend>
      <UFormField name="lines">
        <ul class="flex flex-col divide-y divide-default">
          <li
            v-for="(line, index) in state.lines"
            :key="line.item"
            class="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <UCheckbox
              :id="`withdrawal-line-${line.item}`"
              v-model="line.selected"
              :label="line.name"
              class="min-h-11 min-w-0 flex-1 items-center"
            />
            <UFormField :name="`lines.${index}.quantity`">
              <UInputNumber
                v-model="line.quantity"
                :min="1"
                :max="line.max"
                :disabled="!line.selected"
                :aria-label="t('quantity_of', { name: line.name })"
                class="w-28"
              />
            </UFormField>
          </li>
        </ul>
      </UFormField>
    </fieldset>

    <UFormField
      :label="t('full_name')"
      name="fullName"
      required
    >
      <UInput
        v-model="state.fullName"
        autocomplete="name"
        size="lg"
      />
    </UFormField>

    <UFormField
      :label="t('reason')"
      :hint="t('optional')"
      name="reason"
    >
      <UTextarea
        v-model="state.reason"
        :rows="3"
        :maxlength="1000"
      />
    </UFormField>

    <UButton
      type="submit"
      :label="t('continue')"
      size="lg"
      block
    />
  </UForm>
</template>

<i18n lang="yaml">
el:
  deadline: Μπορείς να στείλεις τη δήλωση έως και {date}.
  not_delivered: Η προθεσμία υπαναχώρησης ξεκινά με την παράδοση. Μπορείς να υπαναχωρήσεις ήδη από τώρα.
  gift_card_refund: "Μόλις στείλεις τη δήλωση η δωροκάρτα δεσμεύεται. Θα σου επιστραφεί η αξία που δεν χρησιμοποιήθηκε: {amount}."
  items: Από ποια προϊόντα υπαναχωρείς;
  quantity_of: "Ποσότητα: {name}"
  quantity_range: Διάλεξε από 1 έως {max}.
  choose_item: Διάλεξε τουλάχιστον ένα προϊόν.
  full_name: Ονοματεπώνυμο
  reason: Αιτία
  optional: Προαιρετικό
  continue: Συνέχεια
en:
  deadline: You can send your statement up to and including {date}.
  not_delivered: The withdrawal period starts on delivery. You can already withdraw now.
  gift_card_refund: "The gift card is blocked as soon as you send the statement. The value not used will be refunded to you: {amount}."
  items: Which items are you withdrawing from?
  quantity_of: "Quantity: {name}"
  quantity_range: Choose between 1 and {max}.
  choose_item: Choose at least one item.
  full_name: Full name
  reason: Reason
  optional: Optional
  continue: Continue
</i18n>
