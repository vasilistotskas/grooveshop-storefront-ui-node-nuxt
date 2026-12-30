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
 * Its button submits it natively, as the browser of a phone's app expects. It
 * is off until the page is live, and looks it: a submit before would post the
 * answers to the page, which no press and no Enter in a field does then. Where
 * that takes long, or a script never comes, a line under it says so with the way
 * to the contact page: the server draws it and the stylesheet alone shows it.
 *
 * While a send is on its way the fields rest: what was typed then would be in no
 * answer, and gone with the thanks.
 *
 * Nothing of an answer leaves for a tracker: a recording of the visit reads no
 * word of it (`data-clarity-mask`), and stops from the first touch and while
 * anything is filled in, since a mask hides words and not which box was ticked
 * (`useRecordingHold`).
 */
const props = defineProps<{ part: UiPart | undefined }>()

const { t } = useStoreI18n('components/PageSection/Element/Form')
const localePath = useLocalePath()
const route = useRoute()
const mark = useBuilderMark()
const { holdWhile } = useRecordingHold()
/** A date or a time with a part missing, or a day no month has, is empty to a script: only the browser tells it from one left alone. */
const root = useTemplateRef<HTMLElement>('root')
const unread = () => [...root.value?.querySelectorAll<HTMLInputElement>('input[type="date"], input[type="time"]') ?? []].filter(({ validity }) => validity.badInput).map(({ name }) => name)
const { key, questions, values, filled, trap, sending, sent, failure, check, refused, send } = useStoreForm(() => props.part, { t, unread })

const live = ref(false)
const today = ref<string>()
onHydrated(() => {
  live.value = true
  today.value = shopDay(new Date())
})
useKeepTypedBeforeHydration(values.value)

const touched = ref(false)
holdWhile(() => (touched.value || filled.value) && !sent.value)

/** For how long the store keeps an answer (GDPR art. 13): while its settings cannot be read, that the privacy policy says it. */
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
function goToFirst({ errors }: Pick<FormErrorEvent, 'errors'>) {
  scrollToFirstFormError({ errors: errors.map(error => ({ ...error, id: error.id ?? storeFormFieldId(error.name ?? '') })) })
}

/** What Django said of the fields, at each: also where the window was closed when it came. */
function sayRefused() {
  const errors = refused()
  if (errors.length === 0 || !form.value) return false
  form.value.setErrors(errors)
  return true
}
onMounted(sayRefused)
watch(sending, (now) => {
  if (!now) sayRefused()
}, { flush: 'post' })
// Another page's form in the same place starts as it was left there: it is drawn anew by its key, and says what it was refused for.
watch(key, () => nextTick(sayRefused))

async function submit() {
  const { path } = route
  await send()
  await nextTick()
  // A visitor who has gone on to another page is not taken back from it to a form at its foot.
  if (route.path !== path) return
  if (sent.value) thanks.value?.focus()
  else if (sayRefused() && form.value) {
    await nextTick()
    goToFirst({ errors: form.value.getErrors?.() ?? [] })
  }
  else if (failure.value) alert.value?.focus()
}

/** Two beside each other share the rows of their words and of their boxes, so the boxes stand level whatever each one says above its own. */
const HALF = '@md:col-span-1 @md:row-span-2 @md:grid @md:grid-cols-1 @md:grid-rows-subgrid @md:gap-y-0'
</script>

<template>
  <div
    v-if="part"
    ref="root"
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
      <span
        v-if="mark.onCanvas"
        :data-builder-text="mark.text('/thanks')"
      >{{ part.thanks || t('thanks') }}</span>
      <template v-else>
        {{ part.thanks || t('thanks') }}
      </template>
    </p>
    <UForm
      v-else
      :key="key"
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
          :closed="closed || sending"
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
          <span
            v-if="mark.onCanvas && part.purpose"
            :data-builder-text="mark.text('/purpose')"
          >{{ part.purpose }}</span>
          <template v-else>
            {{ part.purpose }}
          </template>
          {{ days === undefined ? t('kept_unknown') : days === 0 ? t('kept_always') : t('kept', { days }, days) }}{{ ' ' }}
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
          type="submit"
          :disabled="!live || closed || questions.length === 0"
          :aria-busy="sending || undefined"
          :loading-icon="undefined"
          :ui="{ base: 'max-w-full', label: `
            overflow-visible text-center whitespace-normal
          ` }"
        >
          <span
            v-if="mark.onCanvas"
            :data-builder-text="mark.text('/label')"
          >{{ sending ? t('sending') : button?.label || t('send') }}</span>
          <template v-else>
            {{ sending ? t('sending') : button?.label || t('send') }}
          </template>
        </UButton>
        <!-- Takes no room until it shows, so that nothing moves when the page is live in time. -->
        <p
          v-if="!live && !closed"
          data-form-late
          class="invisible -mt-4 max-h-0 overflow-hidden text-sm text-toned"
        >
          <span class="block pt-4">
            {{ t('late') }}{{ ' ' }}
            <NuxtLink
              :to="localePath('contact')"
              class="
                text-highlighted underline underline-offset-4
                hover:no-underline
              "
            >
              {{ t('contact') }}
            </NuxtLink>
          </span>
        </p>
      </div>
    </UForm>
  </div>
</template>

<style scoped>
[data-form-late] {
  animation: form-late 1ms 6s forwards;
}

@keyframes form-late {
  to {
    max-height: none;
    visibility: visible;
  }
}
</style>

<i18n lang="yaml">
el:
  send: Αποστολή
  sending: Αποστολή…
  thanks: Σε ευχαριστούμε. Λάβαμε όσα μας έστειλες.
  privacy: Πολιτική απορρήτου
  kept: 'Κρατάμε τις απαντήσεις για {days} ημέρα. | Κρατάμε τις απαντήσεις για {days} ημέρες.'
  kept_always: Κρατάμε τις απαντήσεις χωρίς χρονικό όριο.
  kept_unknown: Για πόσο κρατάμε τις απαντήσεις το γράφει η πολιτική απορρήτου.
  closed: Η φόρμα δεν δέχεται απαντήσεις αυτή τη στιγμή.
  contact: Επικοινώνησε με το κατάστημα
  late: Η φόρμα αργεί να φορτώσει και δεν μπορεί ακόμα να σταλεί.
  failed: Η φόρμα δεν στάλθηκε
  again: Η απάντηση αργεί περισσότερο από το συνηθισμένο. Πάτησε ξανά το κουμπί. Αν η φόρμα είχε φτάσει, δεν θα καταχωριστεί δεύτερη φορά.
  preview: Αυτή είναι προεπισκόπηση. Η φόρμα στέλνει μόνο από τη δημοσιευμένη σελίδα.
  changed:
    title: Η φόρμα άλλαξε όσο τη συμπλήρωνες
    description: Όσα έγραψες είναι εδώ. Δες ξανά τη φόρμα και πάτησε το κουμπί.
  other:
    title: Ο λογαριασμός άλλαξε
    description: Σε αυτόν τον browser συνδέθηκε άλλος λογαριασμός. Όσα είχαν γραφτεί με τον προηγούμενο δεν στάλθηκαν και σβήστηκαν.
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
    year: Γράψε το έτος με τέσσερα ψηφία.
    half_date: Η ημερομηνία δεν είναι ολόκληρη ή δεν υπάρχει.
    half_time: Η ώρα δεν είναι ολόκληρη.
en:
  send: Send
  sending: Sending…
  thanks: Thank you. We have received what you sent.
  privacy: Privacy policy
  kept: 'We keep your answer for {days} day. | We keep your answer for {days} days.'
  kept_always: We keep your answer with no time limit.
  kept_unknown: Our privacy policy says for how long we keep the answers.
  closed: This form takes no answers at the moment.
  contact: Contact the store
  late: The form is slow to load and cannot be sent yet.
  failed: The form was not sent
  again: The answer is taking longer than usual. Press the button again. If the form did arrive, it will not be recorded twice.
  preview: This is a preview. The form sends only from the published page.
  changed:
    title: The form changed while you were filling it in
    description: What you typed is still here. Look over the form and press the button again.
  other:
    title: The account has changed
    description: Another account signed in in this browser. What was typed with the one before was not sent and is gone.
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
    year: Write the year with four digits.
    half_date: The date is incomplete or does not exist.
    half_time: The time is incomplete.
</i18n>
