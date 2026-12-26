/** The id of the element a field of a form is drawn in. */
export const storeFormFieldId = (field: string): string => `form-field-${field}`

/** What a visitor gave to a field: an option by its id, several by theirs; nothing while it is empty. */
export type StoreFormValue = string | number | boolean | string[] | undefined | null

/** The fields whose answer is one or several of the options below them (`docs/builder/forms.md` in Django). */
const CHOICES: ReadonlySet<string> = new Set(['radio_group', 'select', 'checkbox_group'])
const FIELDS: ReadonlySet<string> = new Set(['input', 'textarea', ...CHOICES, 'checkbox', 'input_number', 'input_date', 'input_time', 'input_rating'])

export const isStoreFormField = (type: string): boolean => FIELDS.has(type)

/** What Django takes of a field that names no limit, or a higher one: a text of a line, and of several. */
const LONGEST: Readonly<Record<string, number>> = { input: 500, textarea: 5000 }
export const longestAnswer = ({ type, part }: ElementItem): number => Math.min((part.maxlength as number | undefined) ?? Infinity, LONGEST[type] ?? Infinity)

/** The options of a choice a visitor can read. */
export const storeFormOptions = ({ items }: UiPart): UiPart[] => ((items ?? []) as UiPart[]).filter(({ label }) => hasContent(label))

/** Whether a field asks something: it has words, and a choice something to choose. A publish without them is refused. */
export const storeFormAsks = ({ type, part }: ElementItem): boolean =>
  isStoreFormField(type) && hasContent(part.label) && (!CHOICES.has(type) || storeFormOptions(part).length > 0)

/** The fields a visitor can answer, in the form's order. */
export const storeFormQuestions = (elements: readonly ElementItem[] | undefined): ElementItem[] =>
  (elements ?? []).filter(item => storeFormAsks(item) && item.part.disabled !== true)

/** The options of a choice that can be picked, Django's `field.choices`: none the store closed. */
const offeredOptions = ({ items }: UiPart): ReadonlySet<string> => new Set(((items ?? []) as UiPart[]).filter(({ disabled }) => disabled !== true).map(({ nodeId }) => nodeId!))

/** `value` without the options the store took away or closed since it was given: Django refuses them, and none has a box left to untick. */
export function storeFormOffered({ type, part }: ElementItem, value: StoreFormValue): StoreFormValue {
  if (!CHOICES.has(type)) return value
  const offered = offeredOptions(part)
  if (Array.isArray(value)) return value.every(option => offered.has(option)) ? value : value.filter(option => offered.has(option))
  return typeof value === 'string' && offered.has(value) ? value : undefined
}

const isEmpty = (value: StoreFormValue): boolean =>
  value === undefined || value === null || value === false || value === 0 || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0)

/** A field left as it was. A number of zero is an answer; no stars, and a box with no tick, are none. */
const leftEmpty = (type: string, value: StoreFormValue): boolean => type === 'input_number' ? value === undefined || value === null : isEmpty(value)

/** Whether a visitor gave anything to any of the fields. */
export const storeFormFilled = (questions: readonly ElementItem[], values: Readonly<Record<string, StoreFormValue>>): boolean =>
  questions.some(({ type, part }) => !leftEmpty(type, values[part.nodeId!]))

/** An address on the web as a visitor writes it: `shop.gr` is one, and Django takes it whole. */
const wholeAddress = (text: string): string => /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`

/** What is sent of a field: nothing for one left empty, and yes or no for a box. */
function answerOf({ type, part }: ElementItem, value: StoreFormValue): StoreFormValue {
  if (type === 'checkbox') return value === true
  if (leftEmpty(type, value)) return undefined
  return type === 'input' && part.type === 'url' ? wholeAddress((value as string).trim()) : value
}

/** What a form sends: the answers by the id of their field. */
export function storeFormAnswers(questions: readonly ElementItem[], values: Readonly<Record<string, StoreFormValue>>): Record<string, Exclude<StoreFormValue, undefined>> {
  return Object.fromEntries(questions.flatMap((item) => {
    const answer = answerOf(item, values[item.part.nodeId!])
    return answer === undefined || answer === null ? [] : [[item.part.nodeId!, answer]]
  }))
}

/** The answers as one text, the same whatever order the form asks in or the visitor ticked in. */
export const storeFormSaid = (answers: Readonly<Record<string, StoreFormValue>>): string => JSON.stringify(Object.entries(answers)
  .map(([field, answer]) => [field, Array.isArray(answer) ? answer.toSorted() : answer])
  .toSorted(([a], [b]) => String(a) < String(b) ? -1 : 1))

/** Why an answer would be refused, with the limit it passes: Django's own codes, and `tick` for a box that must be ticked. */
export interface StoreFormProblem {
  code: 'required' | 'tick' | 'email' | 'phone' | 'url' | 'min_length' | 'max_length' | 'min_value' | 'max_value' | 'too_early' | 'too_late' | 'too_many' | 'year'
  limit?: string | number
}

/** The first and the last a date or a time may be; `today` is the shop's day, for one that takes none before it. */
export function storeFormBounds(part: UiPart, today: string | undefined): { min?: string, max?: string } {
  const { minValue, maxValue, fromToday } = part as { minValue?: string, maxValue?: string, fromToday?: boolean }
  const min = [minValue, fromToday ? today : undefined].filter(day => day !== undefined).toSorted().at(-1)
  return { ...(min && { min }), ...(maxValue && { max: maxValue }) }
}

const SHAPES: Readonly<Record<string, [code: 'email' | 'phone' | 'url', shape: RegExp]>> = {
  email: ['email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
  // As Django reads one (`core.utils.phone`): any country's, and no second message.
  tel: ['phone', /^[\d+()\-.\s]{5,30}$/],
  url: ['url', /^https?:\/\/[^\s/.]+(?:\.[^\s/.]+)+/i],
}

/**
 * What is wrong with an answer, told before it is sent, by the rules Django
 * holds it to (`forms.values`). One is stricter: a browser reads a year of two
 * digits (`27`) as the year 27, which Django takes and nobody means. What only
 * Django can tell comes back from it under the same field.
 */
export function storeFormProblem(item: ElementItem, value: StoreFormValue, today?: string): StoreFormProblem | undefined {
  const { type, part } = item
  if (leftEmpty(type, value)) return part.required === true ? { code: type === 'checkbox' ? 'tick' : 'required' } : undefined
  switch (type) {
    case 'input':
    case 'textarea': {
      const text = (value as string).trim()
      const least = (part.minlength as number | undefined) ?? 0
      const most = longestAnswer(item)
      if (text.length > most) return { code: 'max_length', limit: most }
      if (text.length < least) return { code: 'min_length', limit: least }
      const shape = type === 'input' ? SHAPES[part.type as string] : undefined
      return shape && !shape[1].test(answerOf(item, value) as string) ? { code: shape[0] } : undefined
    }
    case 'input_number': {
      const { min, max } = part as { min?: number, max?: number }
      if (min !== undefined && (value as number) < min) return { code: 'min_value', limit: min }
      return max !== undefined && (value as number) > max ? { code: 'max_value', limit: max } : undefined
    }
    case 'input_date':
    case 'input_time': {
      if (type === 'input_date' && !/^[1-9]\d{3}-/.test(value as string)) return { code: 'year' }
      const { min, max } = storeFormBounds(part, today)
      if (min !== undefined && (value as string) < min) return { code: 'too_early', limit: min }
      return max !== undefined && (value as string) > max ? { code: 'too_late', limit: max } : undefined
    }
    case 'checkbox_group': {
      const most = part.max as number | undefined
      return most !== undefined && (value as string[]).length > most ? { code: 'too_many', limit: most } : undefined
    }
    default: return undefined
  }
}
