<script lang="ts" setup>
import type { FormErrorEvent } from '@nuxt/ui'

/**
 * The `form` element: a form the store made. Its fields and the small texts
 * between them stand in the order given, a field of half the width beside the
 * next one where there is room. Under them, always, what the answers are for,
 * for how long they are kept and the way to the store's privacy policy (GDPR
 * art. 13), and the button.
 * `useStoreForm` sends it, and says what may not get lost.
 *
 * Its button submits it natively, as the browser of a phone's app expects; not
 * before the page is live, when a submit would post the answers to the page.
 *
 * Nothing of an answer leaves for a tracker: a recording of the visit reads no
 * word of it (`data-clarity-mask`), and stops from the first touch, since a mask
 * hides words and not which box was ticked (`useRecordingHold`).
 */
const props = defineProps<{ part: UiPart | undefined }>()

const { t } = useStoreI18n('components/PageSection/Element/Form')
const localePath = useLocalePath()
const mark = useBuilderMark()
const { holdWhile } = useRecordingHold()
const { questions, values, trap, sending, sent, failure, check, send } = useStoreForm(() => props.part, { t })

const live = ref(false)
const today = ref<string>()
onHydrated(() => {
  live.value = true
  today.value = shopDay(new Date())
})
useKeepTypedBeforeHydration(values)

const touched = ref(false)
holdWhile(() => touched.value && !sent.value)

/** For how long the store keeps an answer (GDPR art. 13); not said while the store's settings could not be read. */
const { values: settings } = useStoreSettings()
const days = computed(() => settings.value?.formAnswersRetentionDays)

const closed = computed(() => props.part?.disabled === true)
const button = computed(() => props.part?.submitButton as UiPart | undefined)
/** What the store chose of the button's look, over the form's. */
const look = computed(() => {
  const { color, variant, size, icon, trailingIcon, block } = (button.value ?? {}) as ButtonElementProps & { trailingIcon?: string, block?: boolean }
  return { color: color ?? FREE_LOOKS.button.color, variant: variant ?? FREE_LOOKS.button.variant, size: size ?? FREE_LOOKS.button.size, icon, trailingIcon, block }
})

const form = useTemplateRef<ApiErrorForm>('form')
const alert = useTemplateRef<HTMLElement>('alert')
const thanks = useTemplateRef<HTMLElement>('thanks')

/** Nuxt UI knows no element for a question with its answers in sight: the field it is drawn in is it. */
const goToFirst = ({ errors }: Pick<FormErrorEvent, 'errors'>) =>
  scrollToFirstFormError({ errors: errors.map(error => ({ ...error, id: error.id ?? storeFormFieldId(error.name ?? '') })) })

async function submit() {
  const refused = await send()
  await nextTick()
  if (sent.value) thanks.value?.focus()
  else if (refused.length > 0 && form.value) {
    form.value.setErrors(refused)
    await nextTick()
    goToFirst({ errors: form.value.getErrors?.() ?? [] })
  }
  else if (failure.value) alert.value?.focus()
}

const HALF = '@md:col-span-1'
</script>

<template>
  <div
    v-if="part"
    class="@container w-full max-w-3xl"
    data-clarity-mask="true"
    v-bind="mark(part)"
    @focusin="touched = true"
    @pointerdown="touched = true"
  >
    <p
      v-if="sent"
      ref="thanks"
      role="status"
      tabindex="-1"
      class="
        flex items-start gap-3 rounded-lg bg-default p-4 whitespace-pre-line
        text-highlighted ring ring-default outline-none
      "
    >
      <UIcon
        name="i-heroicons-check-circle"
        class="mt-0.5 size-6 shrink-0 text-success"
      />
      {{ part.thanks || t('thanks') }}
    </p>
    <UForm
      v-else
      ref="form"
      :state="values"
      :validate="check"
      :loading-auto="false"
      novalidate
      class="
        grid grid-cols-1 gap-5
        @md:grid-cols-2
      "
      @submit="submit"
      @error="goToFirst"
    >
      <template
        v-for="{ type, part: field } in part.elements"
        :key="field.nodeId"
      >
        <PageSectionElementFormField
          v-if="isStoreFormField(type)"
          v-model="values[field.nodeId!]"
          :type="type"
          :part="field"
          :closed="closed"
          :today="today"
          :class="[`
            min-w-0
            @md:col-span-2
          `, field.width === 'half' && HALF]"
        />
        <PageSectionElement
          v-else
          :type="type"
          :part="field"
          :look="FREE_LOOKS[type]"
          noted
          class="
            min-w-0
            @md:col-span-2
          "
        />
      </template>

      <!-- A program fills in every field it finds; a person never meets this one, nor does a keyboard or a screen reader. -->
      <div
        inert
        aria-hidden="true"
        class="sr-only"
      >
        <input
          v-model="trap"
          type="text"
          name="fax_extension"
          tabindex="-1"
          autocomplete="off"
        >
      </div>

      <div
        class="
          flex flex-col items-start gap-4
          @md:col-span-2
        "
      >
        <p class="text-sm whitespace-pre-line text-toned">
          {{ part.purpose }}
          <template v-if="days !== undefined">
            {{ days === 0 ? t('kept_always') : t('kept', { days }, days) }}{{ ' ' }}
          </template>
          <NuxtLink
            :to="localePath('privacy-policy')"
            class="
              text-highlighted underline underline-offset-4
              hover:no-underline
            "
          >
            {{ t('privacy') }}
          </NuxtLink>
        </p>
        <p
          v-if="closed"
          class="font-medium text-highlighted"
        >
          {{ t('closed') }}
        </p>
        <div
          v-if="failure"
          ref="alert"
          role="alert"
          tabindex="-1"
          class="
            w-full rounded-lg bg-default p-4 text-sm ring ring-error
            outline-none
          "
        >
          <p class="font-medium text-highlighted">
            {{ failure.title }}
          </p>
          <p
            v-if="failure.description"
            class="mt-1 text-toned"
          >
            {{ failure.description }}
          </p>
          <NuxtLink
            v-if="failure.contact"
            :to="localePath('contact')"
            class="
              mt-1 inline-block text-highlighted underline underline-offset-4
              hover:no-underline
            "
          >
            {{ t('contact') }}
          </NuxtLink>
        </div>
        <UButton
          v-bind="{ ...look, ...mark(button) }"
          :type="live ? 'submit' : 'button'"
          :disabled="closed || questions.length === 0"
          :aria-busy="sending || undefined"
          :loading-icon="undefined"
          :ui="{ base: 'max-w-full', label: `
            overflow-visible text-center whitespace-normal
          ` }"
        >
          {{ sending ? t('sending') : button?.label || t('send') }}
        </UButton>
      </div>
    </UForm>
  </div>
</template>

<i18n lang="yaml">
el:
  send: Αποστολή
  sending: Αποστολή…
  thanks: Σε ευχαριστούμε. Λάβαμε όσα μας έστειλες.
  privacy: Πολιτική απορρήτου
  kept: 'Κρατάμε την απάντησή σου για {days} ημέρα. | Κρατάμε την απάντησή σου για {days} ημέρες.'
  kept_always: Κρατάμε την απάντησή σου χωρίς χρονικό όριο.
  closed: Η φόρμα δεν δέχεται απαντήσεις αυτή τη στιγμή.
  contact: Επικοινώνησε με το κατάστημα
  failed: Η φόρμα δεν στάλθηκε
  again: Η απάντηση αργεί περισσότερο από το συνηθισμένο. Πάτησε ξανά το κουμπί. Αν η φόρμα είχε φτάσει, δεν θα καταχωριστεί δεύτερη φορά.
  preview: Αυτή είναι προεπισκόπηση. Η φόρμα στέλνει μόνο από τη δημοσιευμένη σελίδα.
  changed:
    title: Η φόρμα άλλαξε όσο τη συμπλήρωνες
    description: Όσα έγραψες είναι εδώ. Δες ξανά τη φόρμα και πάτησε το κουμπί.
  problem:
    required: Συμπλήρωσε αυτό το πεδίο.
    tick: Τσέκαρε το πλαίσιο για να συνεχίσεις.
    email: Γράψε ένα έγκυρο email.
    phone: 'Γράψε ένα τηλέφωνο: ψηφία και μόνο τα σύμβολα + ( ) -.'
    url: Γράψε μια διεύθυνση ιστοσελίδας, όπως example.com.
    min_length: 'Γράψε τουλάχιστον {limit} χαρακτήρα. | Γράψε τουλάχιστον {limit} χαρακτήρες.'
    max_length: 'Γράψε έως {limit} χαρακτήρα. | Γράψε έως {limit} χαρακτήρες.'
    min_value: 'Γράψε έναν αριθμό από {limit} και πάνω.'
    max_value: 'Γράψε έναν αριθμό έως {limit}.'
    too_early: 'Διάλεξε από {limit} και μετά.'
    too_late: 'Διάλεξε έως {limit}.'
    too_many: 'Διάλεξε έως {limit}.'
en:
  send: Send
  sending: Sending…
  thanks: Thank you. We have received what you sent.
  privacy: Privacy policy
  kept: 'We keep your answer for {days} day. | We keep your answer for {days} days.'
  kept_always: We keep your answer with no time limit.
  closed: This form takes no answers at the moment.
  contact: Contact the store
  failed: The form was not sent
  again: The answer is taking longer than usual. Press the button again. If the form did arrive, it will not be recorded twice.
  preview: This is a preview. The form sends only from the published page.
  changed:
    title: The form changed while you were filling it in
    description: What you typed is still here. Look over the form and press the button again.
  problem:
    required: Fill in this field.
    tick: Tick the box to go on.
    email: Enter a valid email address.
    phone: 'Enter a phone number: digits and + ( ) - only.'
    url: Enter a web address, such as example.com.
    min_length: 'Write at least {limit} character. | Write at least {limit} characters.'
    max_length: 'Write at most {limit} character. | Write at most {limit} characters.'
    min_value: 'Enter a number from {limit} up.'
    max_value: 'Enter a number up to {limit}.'
    too_early: 'Choose {limit} or later.'
    too_late: 'Choose {limit} or earlier.'
    too_many: 'Choose at most {limit}.'
</i18n>
