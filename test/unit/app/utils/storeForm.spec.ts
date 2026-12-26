import { describe, expect, it } from 'vitest'
import { longestAnswer, storeFormAnswers, storeFormAsks, storeFormBounds, storeFormFilled, storeFormOffered, storeFormProblem, storeFormQuestions, storeFormSaid } from '~/utils/storeForm'
import type { StoreFormValue } from '~/utils/storeForm'

/** What a form asks, sends and refuses by itself, by the rules Django holds an answer to (`forms.values`, `builder.forms`). */
const field = (type: string, part: Partial<UiPart> = {}): ElementItem => ({ type, part: { nodeId: type, label: 'Ερώτηση', ...part } })
const OPTIONS = { items: [{ nodeId: 'a', label: 'Α' }, { nodeId: 'b', label: 'Β' }] }
const TODAY = '2026-12-26'
const problem = (item: ElementItem, value: StoreFormValue) => storeFormProblem(item, value, TODAY)

describe('what a form asks', () => {
  it('is each field with words, and with something to choose where it is a choice', () => {
    expect([field('input'), field('select', OPTIONS), field('checkbox')].map(storeFormAsks)).toEqual([true, true, true])
    expect([field('input', { label: ' ' }), field('select'), field('radio_group', { items: [{ nodeId: 'a' }] }), field('badge')].map(storeFormAsks)).toEqual([false, false, false, false])
  })

  it('leaves out the field the store closed', () => {
    expect(storeFormQuestions([field('input'), field('textarea', { disabled: true }), field('text')]).map(({ type }) => type)).toEqual(['input'])
    expect(storeFormQuestions(undefined)).toEqual([])
  })
})

describe('what a form sends', () => {
  const answers = (type: string, value: StoreFormValue, part: Partial<UiPart> = {}) => storeFormAnswers([field(type, part)], { [type]: value })

  it.each([
    ['input', undefined], ['input', ''], ['input', '  '], ['textarea', ''], ['select', undefined], ['checkbox_group', []], ['input_number', null], ['input_number', undefined], ['input_rating', 0], ['input_date', ''],
  ] as const)('leaves out %s left as it was (%j)', (type, value) => {
    expect(answers(type, value as StoreFormValue)).toEqual({})
  })

  it('sends a box that is not ticked as no, and a number of zero as zero', () => {
    expect(answers('checkbox', undefined)).toEqual({ checkbox: false })
    expect(answers('checkbox', true)).toEqual({ checkbox: true })
    expect(answers('input_number', 0)).toEqual({ input_number: 0 })
  })

  it('sends a choice by the id of its option, and an address on the web whole', () => {
    expect(answers('checkbox_group', ['b', 'a'], OPTIONS)).toEqual({ checkbox_group: ['b', 'a'] })
    expect(answers('input', ' example.com ', { type: 'url' })).toEqual({ input: 'https://example.com' })
    expect(answers('input', 'http://example.com/a', { type: 'url' })).toEqual({ input: 'http://example.com/a' })
    expect(answers('input', 'example.com')).toEqual({ input: 'example.com' })
  })
})

describe('what a form holds', () => {
  it('is no option the store took away or closed', () => {
    const closed = { items: [...OPTIONS.items, { nodeId: 'c', label: 'Γ', disabled: true }] }
    expect(storeFormOffered(field('checkbox_group', closed), ['b', 'c', 'gone'])).toEqual(['b'])
    expect(['a', 'c', 'gone', undefined].map(value => storeFormOffered(field('radio_group', closed), value))).toEqual(['a', undefined, undefined, undefined])
    expect(storeFormOffered(field('input'), 'gone')).toBe('gone')
  })

  it('is something once one field is filled in', () => {
    const asked = [field('input'), field('checkbox'), field('input_number')]
    expect([{}, { input: ' ', checkbox: false }, { checkbox: true }, { input_number: 0 }].map(values => storeFormFilled(asked, values))).toEqual([false, false, true, true])
  })
})

describe('what two sends of a form have in common', () => {
  it('is the same answers, in whatever order they were asked and ticked', () => {
    const said = storeFormSaid({ name: 'Μαρία', extras: ['b', 'a'], news: false })
    expect(storeFormSaid({ news: false, extras: ['a', 'b'], name: 'Μαρία' })).toBe(said)
    expect([{ name: 'Μαρία', extras: ['b'], news: false }, { name: 'Μαρία', extras: ['b', 'a'], news: true }].map(storeFormSaid)).not.toContain(said)
  })
})

describe('what a form refuses before it is sent', () => {
  it('is a year that is not of four digits, though a limit of the field would let it by', () => {
    expect(['0027-04-03', '12027-04-03', '2027-04-03'].map(day => problem(field('input_date'), day))).toEqual([{ code: 'year' }, { code: 'year' }, undefined])
    expect(problem(field('input_date', { fromToday: true }), '0027-04-03')).toEqual({ code: 'year' })
  })

  it.each(['input', 'textarea', 'select', 'radio_group', 'checkbox_group', 'input_number', 'input_date', 'input_time', 'input_rating'])('is a required %s left empty, and an optional one is fine', (type) => {
    expect(problem(field(type, { required: true }), undefined)).toEqual({ code: 'required' })
    expect(problem(field(type), undefined)).toBeUndefined()
  })

  it('is a box that must be ticked', () => {
    expect(problem(field('checkbox', { required: true }), false)).toEqual({ code: 'tick' })
    expect(problem(field('checkbox', { required: true }), true)).toBeUndefined()
    expect(problem(field('checkbox'), false)).toBeUndefined()
  })

  it.each([
    ['email', 'maria@example.com', ['maria', 'maria@example', 'ma ria@example.com']],
    ['tel', '+30 2310 924-440', ['12', 'τηλέφωνο', '2310 924440 εσωτ. 12']],
    ['url', 'example.com/a?b=c', ['example', 'ftp://example.com', 'δύο λέξεις.gr']],
  ] as const)('is an answer that is no %s', (type, good, bad) => {
    const code = type === 'tel' ? 'phone' : type
    expect(problem(field('input', { type }), good)).toBeUndefined()
    expect(bad.map(value => problem(field('input', { type }), value))).toEqual(bad.map(() => ({ code })))
  })

  it('is a text outside its lengths, counted as the browser counts it', () => {
    const item = field('input', { minlength: 3, maxlength: 5 })
    expect(problem(item, 'ab')).toEqual({ code: 'min_length', limit: 3 })
    expect(problem(item, 'abc')).toBeUndefined()
    // Two for an emoji, as Django counts too.
    expect(problem(item, '😀😀😀')).toEqual({ code: 'max_length', limit: 5 })
  })

  it('takes no more than Django does, whatever the store wrote', () => {
    expect([field('input'), field('input', { maxlength: 40 }), field('textarea'), field('textarea', { maxlength: 9000 })].map(longestAnswer)).toEqual([500, 40, 5000, 5000])
  })

  it('is a number, a day, a time or a number of choices outside its limits, which are in', () => {
    const number = field('input_number', { min: 0, max: 10 })
    expect([-1, 0, 10, 11].map(value => problem(number, value))).toEqual([{ code: 'min_value', limit: 0 }, undefined, undefined, { code: 'max_value', limit: 10 }])
    const time = field('input_time', { minValue: '09:00', maxValue: '17:00' })
    expect(['08:59', '09:00', '17:00', '17:01'].map(value => problem(time, value))).toEqual([{ code: 'too_early', limit: '09:00' }, undefined, undefined, { code: 'too_late', limit: '17:00' }])
    expect(problem(field('checkbox_group', { ...OPTIONS, max: 1 }), ['a', 'b'])).toEqual({ code: 'too_many', limit: 1 })
  })

  it('is a day before today where the store takes none, or before its own first day, whichever is later', () => {
    const from = (part: Partial<UiPart>) => problem(field('input_date', part), '2026-12-25')
    expect(from({ fromToday: true })).toEqual({ code: 'too_early', limit: TODAY })
    expect(from({ fromToday: true, minValue: '2027-01-10' })).toEqual({ code: 'too_early', limit: '2027-01-10' })
    expect(from({ fromToday: true, minValue: '2020-01-01' })).toEqual({ code: 'too_early', limit: TODAY })
    expect(from({})).toBeUndefined()
    // The page is cached for everybody: before it is live nobody knows what day it is.
    expect(storeFormBounds({ fromToday: true, maxValue: '2027-01-01' }, undefined)).toEqual({ max: '2027-01-01' })
  })
})
