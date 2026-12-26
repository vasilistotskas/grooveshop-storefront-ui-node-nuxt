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
 * rule refuses it under `numberName`. That is this field's to say, and sooner
 * than the form says what is wrong (`UForm`: at the press of its button): once
 * the line is left, so that a number it finds itself needs no second press. It asks for
 * the number, in an input of its own when the line holds a digit (filled in
 * when the line can mean only one: `houseNumberIn`), and offers to say that the
 * street has none (`NO_STREET_NUMBER`), which keeps the line as it is.
 *
 * A number found inside the line leaves the street, or an address would say it
 * twice. What follows it ("ορ. 3") moves to the form's second address line,
 * and off this one, once the shopper is done with the number; it is taken back
 * when the line is about another address, or has another such text. A form without a
 * second line keeps it with the number ("12 ορ. 3"), so it is printed as it
 * was typed, and the number's input holds all of it. Once done, a number
 * corrected there takes the old one's place in the line and keeps what follows
 * it. Nothing is rewritten while it is typed.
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
const answered = computed(() => singleSpaced(answer.value))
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
// The courier's suggestion moves such a text too.
watch(movedRest, (outside) => {
  moved = outside ?? null
})
// The line around the number the shopper was done with: what a correction in
// the number's input keeps.
let settled: { street: string, tail: string } | null = null
// The number that came with the address (a saved one, the courier's
// suggestion): it stays the number while the line still ends in it.
let known = ''
// The last pair this field wrote. The models changing to it is our own output
// coming back; anything else is an address written from outside.
let written = { street: '', streetNumber: '' }

const errorOf = (name: string) => formErrors?.value.find(error => error.name === name)?.message

/** The street is there and its number is not: what the form refuses is ours to ask. */
const numberMissing = computed(() => /\p{L}/u.test(street.value ?? '') && !streetNumber.value?.trim())
/** The shopper has been done with the line once: from then on a missing number is asked for. */
const left = ref(false)
const asksForNumber = computed(() => numberMissing.value && (left.value || Boolean(errorOf(props.numberName))))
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
  const text = singleSpaced(value)
  line.value = value
  if (!text) {
    guessedFor = ''
    putRest(null)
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
  settled = null
  // The courier's spelling of the same address: what was moved is still its own.
  if (moved && isSameAddress(joinStreetNumber(outside.street, outside.streetNumber), moved.from)) remember({ ...moved, from: outside })
  const none = outside.streetNumber === NO_STREET_NUMBER
  known = none ? '' : singleSpaced(outside.streetNumber)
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
  leftFor = null
  const { value } = event.target as HTMLInputElement
  const inputType = event instanceof InputEvent ? event.inputType : ''
  // Another line, not a correction of this one: what was answered was about the other.
  typing = inputType !== '' && !WHOLE_VALUE_INPUTS.has(inputType)
  settled = null
  const replaced = value !== line.value
    && (!typing || (inputType === 'insertText' && value.charAt(0) !== line.value.charAt(0)))
  if (replaced) {
    setAnswer('')
    asked.value = false
    guessedFor = ''
    // An autofill, or a script: another address. What the shopper types or
    // pastes can be a correction, and is judged when the line is left.
    if (!inputType) putRest(null)
  }
  take(value)
}

/** The shopper is done with the line: a number found in it settles the question. */
function onChange() {
  typing = false
  if (asked.value) moveRest()
  else setAnswer('')
  if (asksForNumber.value) offerGuess()
  if (moved) {
    if (isSameAddress(line.value, moved.from)) remember({ ...moved, from: written })
    else putRest(null)
  }
  // A question drawn now would move what is being pressed away from under the
  // press. Asked once it is let go of, before its click: a number found in the
  // line is in the form when the click sends it.
  if (pressing) leftByPress = true
  else left.value = true
}

function answerWith(value: string) {
  setAnswer(value)
  take(line.value)
  formBus?.emit({ type: 'change', name: props.name })
}

/**
 * The number taken away, or said not to exist, after one was settled: the line
 * is not split again, or one a correction made splittable ("Ερμού 12") would
 * answer for the shopper.
 */
function answerSettled(value: string) {
  if (!settled) return answerWith(value)
  setAnswer(value)
  asked.value = true
  write({ street: singleSpaced(line.value), streetNumber: answered.value })
  formBus?.emit({ type: 'change', name: props.name })
}

function answerNoNumber(none: boolean) {
  answerSettled(none ? NO_STREET_NUMBER : '')
}

// A correction of a settled number replaces it: the street never holds it.
function onNumberInput(value: string) {
  if (!settled || !singleSpaced(value)) return answerSettled(value)
  setAnswer(value)
  asked.value = true
  write({ street: settled.street, streetNumber: answered.value })
  formBus?.emit({ type: 'change', name: props.name })
}

function onNumberChange() {
  if (!settled) return moveRest()
  let number = answered.value
  // Emptied: the old number is still the one a new one takes the place of.
  if (!number) return
  // A number typed alone keeps what followed the old one.
  const typed = numberAndTail(number)
  if (!number.includes(' ') || typed.number === number) number += settled.tail
  line.value = `${settled.street} ${number}`
  // As for any line that has had its guess: what the shopper wrote stays.
  guessedFor = line.value
  // With a second line, what follows the number stays in the line, to move.
  setAnswer(props.addressLine2Name && typed.number ? typed.number : number)
  write({ street: settled.street, streetNumber: answered.value })
  // The same address, corrected: what was moved stays with it.
  if (moved) remember({ ...moved, from: written })
  formBus?.emit({ type: 'change', name: props.name })
  moveRest()
}

/**
 * The shopper is done with the number: what follows it in the line goes to the
 * second address line, if the form has one. Without one it is sent with the
 * number, and the number's input holds both.
 */
function moveRest() {
  const taken = takeNumberOut(line.value, answered.value)
  if (!taken) {
    settled = null
    return
  }
  if (!props.addressLine2Name) {
    // What follows the answered number in the line, or, for an answer that
    // holds it already, what follows its own number.
    const tail = taken.rest ? taken.numberAndRest.slice(answered.value.length) : numberAndTail(taken.numberAndRest).tail
    setAnswer(taken.numberAndRest)
    settled = { street: taken.street, tail }
    return
  }
  settled = { street: taken.street, tail: '' }
  if (!taken.rest) return
  putRest({ rest: taken.rest, from: { street: taken.street, streetNumber: answered.value } })
  take(`${taken.street} ${answered.value}`)
  // The line without that text has had its guess too: emptied, it stays so.
  guessedFor = line.value
  if (tabbed) requestAnimationFrame(focusSecondLine)
}

/** Puts a text on the second address line in place of what this field put there before; null only takes that back. */
function putRest(next: MovedRest | null) {
  if (!props.addressLine2Name) return
  const held = addressLine2.value ?? ''
  const put = replaceRest(next, moved, held)
  remember(put.moved)
  if (put.addressLine2 === held) return
  addressLine2.value = put.addressLine2
  formBus?.emit({ type: 'change', name: props.addressLine2Name })
}

// The question comes only after the line is judged, when Tab (or a phone's
// "next", which sends no key) has already taken the focus past the place it
// appears in. The number's input takes it back, unless the shopper has since
// done anything else: pressed somewhere, typed, or had the line filled.
let leftFor: Element | null = null
// A press moves the focus before it is let go of. A release or a key ends it,
// not a timer: a busy page runs the input waiting for it first.
let pressing = false
let leftByPress = false
useEventListener('mousedown', () => {
  leftFor = null
  pressing = true
}, { capture: true })
useEventListener('mouseup', () => {
  pressing = false
  if (leftByPress) left.value = true
  leftByPress = false
}, { capture: true })
useEventListener('keydown', () => {
  leftFor = null
  pressing = false
}, { capture: true })

/** Remembers where the focus went when it left the line for a control after it. */
function onBlur(event: FocusEvent) {
  const to = event.relatedTarget
  leftFor = !pressing
    && to instanceof Element
    && (event.target as Element).compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING
    ? to
    : null
  // The question can be drawn between `change` and `blur`, before this is
  // known, and the focus lands only after this handler.
  if (leftFor) {
    setTimeout(() => {
      const input = numberInput.value?.inputRef
      if (input && leftFor && document.activeElement === leftFor) input.focus()
    })
  }
}

const numberInput = useTemplateRef('numberInput')
watch(() => numberInput.value?.inputRef, (input) => {
  if (!input) return
  if (leftFor && document.activeElement === leftFor) input.focus()
  leftFor = null
}, { flush: 'post' })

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
        :maxlength="STREET_LINE_MAX_LENGTH"
        :placeholder="t('placeholder')"
        class="w-full"
        @input="onInput"
        @change="onChange"
        @blur="onBlur"
      />
    </UFormField>
    <UFormField
      v-if="asking && holdsDigit && !withoutNumber"
      :label="t('number')"
      :help="answered ? t('number_help') : undefined"
    >
      <UInput
        ref="numberInput"
        :model-value="answer"
        :size="size"
        autocomplete="off"
        :class="addressLine2Name ? 'w-32' : 'w-64 max-w-full'"
        @update:model-value="(value) => onNumberInput(String(value ?? ''))"
        @change="onNumberChange"
      />
    </UFormField>
    <UCheckbox
      v-if="asking"
      :model-value="withoutNumber"
      :label="t('no_number')"
      color="neutral"
      @update:model-value="(value) => answerNoNumber(value === true)"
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
