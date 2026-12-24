<script lang="ts" setup>
import type { InputProps } from '@nuxt/ui'
import { formBusInjectionKey, formErrorsInjectionKey, formInputsInjectionKey } from '#ui/composables/useFormField'

/**
 * The one field a street and its number are typed in, for every design, with
 * its label and its error. Browsers hold "Ερμού 12Α" as one line and HTML has
 * no autofill token for a house number, so two fields stayed empty for many
 * Greek addresses.
 *
 * The API, the couriers and the documents keep the two apart, so the form
 * does too: `v-model` is the street and `v-model:street-number` the number,
 * split from the line on every change (`splitStreetNumber`).
 *
 * A line whose number cannot be told apart leaves it blank, and the form's own
 * rule refuses it under `numberName`. That error is this field's: it asks for
 * the number, in an input of its own when the line holds a digit (filled in
 * when the line can mean only one: `houseNumberIn`), and offers to say that the
 * street has none (`NO_STREET_NUMBER`), which keeps the line as it is.
 *
 * A number found inside the line leaves the street, or an address would say it
 * twice. What follows it ("ορ. 3") moves to the form's second address line,
 * and off this one, once the shopper is done with the number; it is taken back
 * when the line is about another address, or has another such text. A form without a
 * second line keeps it with the number ("12 ορ. 3"), so it is printed as it
 * was typed. Nothing is rewritten while it is typed.
 */
const props = defineProps<{
  label: string
  /** The street's name in the form. */
  name: string
  /** The number's name in the form, whose errors show here too. */
  numberName: string
  /** The second address line's name in the form, for one that has it (`v-model:address-line2`). */
  addressLine2Name?: string
  required?: boolean
  size?: InputProps['size']
  icon?: string
}>()

const street = defineModel<string>()
const streetNumber = defineModel<string>('streetNumber')
const addressLine2 = defineModel<string | null>('addressLine2')
/** What this field put on the second line, for a form that keeps that line longer than it draws this field. */
const movedRest = defineModel<MovedRest | null>('movedRest')

const { t } = useStoreI18n('components/Form/StreetInput')
const formBus = inject(formBusInjectionKey, undefined)
const formErrors = inject(formErrorsInjectionKey, null)
const formInputs = inject(formInputsInjectionKey, undefined)

/** The line as the shopper sees it. */
const line = ref('')
/** What the shopper answered when asked, as typed: the number, `NO_STREET_NUMBER`, or '' for no answer yet. */
const answer = ref('')
const answered = computed(() => answer.value.trim())
const withoutNumber = computed(() => answered.value === NO_STREET_NUMBER)
/** The question stays on screen while its answer is what is sent. */
const asked = ref(false)
// The answered number was a part of the line: it goes when the line loses it.
let answerFromLine = false
// The line a guess was last offered for: once cleared, it is not put back.
let guessedFor = ''
// Nothing is filled in or moved while the shopper types: "Ερμού 12 ο" is on its
// way to "ορ. 3", and the error of the line before may still be there.
let typing = false
// What this field put on the second address line, taken back with the address it
// came with, as last left. The model of it reads the last render's, as above.
let moved = movedRest.value ?? null
function remember(next: MovedRest | null) {
  moved = next
  movedRest.value = next
}
// The number that came with the address (a saved one, the courier's
// suggestion): it stays the number while the line still ends in it.
let known = ''
// The last pair this field wrote. The models changing to it is our own output
// coming back; anything else is an address written from outside.
let written = { street: '', streetNumber: '' }

const errorOf = (name: string) => formErrors?.value.find(error => error.name === name)?.message

/** The street is there and its number is not: what the form refuses is ours to ask. */
const numberMissing = computed(() => /\p{L}/u.test(street.value ?? '') && !streetNumber.value?.trim())
const asksForNumber = computed(() => numberMissing.value && Boolean(errorOf(props.numberName)))
const asking = computed(() => asked.value || asksForNumber.value)
const holdsDigit = computed(() => /\d/.test(line.value))
// The number carries what follows it where there is no second line, so its limit is about that text.
const restTooLong = computed(() => (streetNumber.value?.length ?? 0) > STREET_NUMBER_MAX_LENGTH && Boolean(errorOf(props.numberName)))
const error = computed(() => {
  const ofStreet = errorOf(props.name)
  if (ofStreet) return ofStreet
  if (asksForNumber.value) return t(holdsDigit.value ? 'number_unclear' : 'number_missing')
  return restTooLong.value
    ? t('validation.street_number.too_long_with_rest', { max: STREET_NUMBER_MAX_LENGTH })
    : errorOf(props.numberName)
})

// Never compared with the models first: they still read the values of the last
// render, so a line cleared and filled again in one task would look unchanged.
function write(next: { street: string, streetNumber: string }) {
  written = next
  street.value = next.street
  streetNumber.value = next.streetNumber
}

/**
 * Takes the line apart. The pair is written before this returns: a form
 * filler dispatches `input` and `change` in one task, and the form validates
 * on `change`.
 */
function take(value: string) {
  const text = value.trim()
  line.value = value
  if (!text) {
    guessedFor = ''
    putRest('')
  }
  if (!text || (answerFromLine && !holdsNumber(text, answered.value))) setAnswer('')
  const parts = splitKnownStreetNumber(text, known)
  asked.value = Boolean(text) && !parts && (asking.value || answered.value !== '')
  if (parts) return write(parts)
  const taken = takeNumberOut(text, answered.value)
  write({ street: taken?.street ?? text, streetNumber: taken?.numberAndRest ?? answered.value })
}

function setAnswer(value: string) {
  answer.value = value
  answerFromLine = answered.value !== '' && holdsNumber(line.value, answered.value)
}

watch([street, streetNumber], () => {
  const outside = { street: street.value ?? '', streetNumber: streetNumber.value ?? '' }
  if (outside.street === written.street && outside.streetNumber === written.streetNumber) return
  written = outside
  // The courier's spelling of the same address: what was moved is still its own.
  if (moved && isSameAddress(joinStreetNumber(outside.street, outside.streetNumber), moved.from)) remember({ ...moved, from: outside })
  const none = outside.streetNumber === NO_STREET_NUMBER
  known = none ? '' : outside.streetNumber.trim()
  line.value = joinStreetNumber(outside.street, outside.streetNumber)
  setAnswer(none ? NO_STREET_NUMBER : '')
  asked.value = none
  // A line stored whole, with no number beside it.
  if (!outside.streetNumber.trim()) take(line.value)
}, { immediate: true })

/** Validated with the street: an error on either is this field's. */
const errorPattern = computed(() => new RegExp(`^${props.numberName}$`))

// The form resolves an error to an input by its name (to show Django's, to
// scroll to the first): the number's is this one.
watch(() => formInputs?.value[props.name], (input) => {
  if (formInputs && input) formInputs.value[props.numberName] = { id: input.id }
}, { immediate: true })

/** The `inputType`s that put a text in whole. An autofill and a script have none. */
const WHOLE_VALUE_INPUTS: ReadonlySet<string> = new Set(['insertFromPaste', 'insertFromDrop', 'insertReplacementText'])

function onInput(event: Event) {
  const { value } = event.target as HTMLInputElement
  const inputType = event instanceof InputEvent ? event.inputType : ''
  // Another line, not a correction of this one: what was answered was about the other.
  typing = inputType !== '' && !WHOLE_VALUE_INPUTS.has(inputType)
  const replaced = value !== line.value
    && (!typing || (inputType === 'insertText' && value.charAt(0) !== line.value.charAt(0)))
  if (replaced) {
    setAnswer('')
    asked.value = false
    guessedFor = ''
    // An autofill, or a script: another address. What the shopper types or
    // pastes can be a correction, and is judged when the line is left.
    if (!inputType) putRest('')
  }
  take(value)
}

/** The shopper is done with the line: a number found in it settles the question. */
function onChange() {
  typing = false
  if (asked.value) moveRest()
  else setAnswer('')
  if (asksForNumber.value) offerGuess()
  if (!moved) return
  if (isSameAddress(line.value, moved.from)) remember({ ...moved, from: written })
  else putRest('')
}

function answerWith(value: string) {
  setAnswer(value)
  take(line.value)
  formBus?.emit({ type: 'change', name: props.name })
}

/** What follows the answered number in the line goes to the second address line, if the form has one. */
function moveRest() {
  const taken = takeNumberOut(line.value, answered.value)
  if (!props.addressLine2Name || !taken?.rest) return
  putRest(taken.rest, { street: taken.street, streetNumber: answered.value })
  take(`${taken.street} ${answered.value}`)
  if (tabbed) requestAnimationFrame(focusSecondLine)
}

/** Puts `rest` on the second address line in place of what this field put there before. */
function putRest(rest: string, from = { street: '', streetNumber: '' }) {
  if (!props.addressLine2Name) return
  const held = addressLine2.value ?? ''
  const own = withoutRest(moved?.rest ?? '', held)
  // There already, as it was put: it keeps its place among the shopper's own words.
  if (rest && rest === moved?.rest && own !== held) return remember({ rest, from })
  const next = rest ? withRest(rest, own) : own
  remember(next === own ? null : { rest, from })
  if (next === held) return
  addressLine2.value = next
  formBus?.emit({ type: 'change', name: props.addressLine2Name })
}

// Tab can be on its way to the question, which goes once it is answered: the
// focus would be nowhere, so it goes on to the field that was just filled.
let tabbed = false
function onKeydown(event: KeyboardEvent) {
  tabbed = event.key === 'Tab' && !event.shiftKey
}
function focusSecondLine() {
  const id = formInputs?.value[props.addressLine2Name ?? '']?.id
  if (id && document.activeElement === document.body) document.getElementById(id)?.focus()
}

function offerGuess() {
  if (guessedFor === line.value) return
  guessedFor = line.value
  const number = houseNumberIn(line.value)
  if (!number) return
  answerWith(number)
  moveRest()
}
watch(asksForNumber, (asks) => {
  if (asks && !typing) offerGuess()
})
</script>

<template>
  <div class="flex flex-col gap-2" @keydown="onKeydown">
    <UFormField
      :label="label"
      :name="name"
      :required="required"
      :error="error"
      :error-pattern="errorPattern"
    >
      <UInput
        :model-value="line"
        :size="size"
        :icon="icon"
        autocomplete="address-line1"
        maxlength="255"
        :placeholder="t('placeholder')"
        class="w-full"
        @input="onInput"
        @change="onChange"
      />
    </UFormField>
    <UFormField
      v-if="asking && holdsDigit && !withoutNumber"
      :label="t('number')"
      :help="answered ? t('number_help') : undefined"
    >
      <UInput
        :model-value="answer"
        :size="size"
        autocomplete="off"
        class="w-32"
        @update:model-value="(value) => answerWith(String(value ?? ''))"
        @change="moveRest"
      />
    </UFormField>
    <UCheckbox
      v-if="asking"
      :model-value="withoutNumber"
      :label="t('no_number')"
      color="neutral"
      @update:model-value="(value) => answerWith(value === true ? NO_STREET_NUMBER : '')"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  placeholder: π.χ. Ερμού 12
  number_missing: Δεν βρίσκουμε τον αριθμό. Γράψε τον μετά την οδό, π.χ. Ερμού 12.
  number_unclear: Δεν ξεχωρίζουμε τον αριθμό της οδού. Γράψε τον από κάτω.
  number: Αριθμός οδού
  number_help: Έλεγξε ότι είναι ο σωστός.
  no_number: Δεν έχει αριθμό. Κράτησε την οδό όπως την έγραψα.
en:
  placeholder: e.g. Ermou 12
  number_missing: We can't find the number. Write it after the street, e.g. Ermou 12.
  number_unclear: We can't tell the street number apart. Write it below.
  number: Street number
  number_help: Check that it is right.
  no_number: It has no number. Keep the street as I wrote it.
</i18n>
