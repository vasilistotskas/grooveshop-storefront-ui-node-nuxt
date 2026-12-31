import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { errorRepeating, warnRepeating } from '~~/server/utils/repeatedLog'
import { log } from '~~/test/helpers/nitro'

/** A failure as the Redis client raises it: what Redis refused is a `ReplyError`, a connection's carries a `code`. */
const refused = (message: string) => Object.assign(new Error(message), { name: 'ReplyError' })
const unreachable = (code: string) => Object.assign(new Error(`connect ${code} 10.0.0.1:6379`), { code })

/** Each test starts an hour after the last: what was logged of a minute ago is not said again. */
let clock = Date.parse('2026-12-31T00:00:00Z')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(clock += 3_600_000)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('warnRepeating and errorRepeating', () => {
  it('write a kind once a minute, and each other kind on its own', () => {
    const fault = new Error('Command timed out')
    const say = (kind: string) => warnRepeating(kind, fault, { tag: kind })

    say('epoch')
    say('epoch')
    say('cache')
    vi.advanceTimersByTime(59_999)
    say('epoch')
    expect(log.warn.mock.calls).toEqual([[{ tag: 'epoch' }], [{ tag: 'cache' }]])

    vi.advanceTimersByTime(1)
    say('epoch')
    expect(log.warn.mock.calls).toEqual([[{ tag: 'epoch' }], [{ tag: 'cache' }], [{ tag: 'epoch' }]])
  })

  it.each([
    ['what Redis refused, by the first word', refused('LOADING Redis is loading the dataset in memory'), refused('OOM command not allowed')],
    ['a connection\'s fault, by its code', unreachable('ECONNREFUSED'), unreachable('ETIMEDOUT')],
    ['anything else, by its class', new Error('Command timed out'), new TypeError('Command timed out')],
  ])('tell %s', (_case, one, other) => {
    for (const fault of [one, other, one, other]) warnRepeating('told', fault, { error: fault.message })

    expect(log.warn.mock.calls).toEqual([[{ error: one.message }], [{ error: other.message }]])
  })

  it.each([
    ['what Redis refused', refused('OOM command not allowed'), refused('OOM used memory is over maxmemory')],
    ['a connection\'s fault', unreachable('ECONNREFUSED'), Object.assign(new Error('another message'), { code: 'ECONNREFUSED' })],
    ['anything else', new Error('Command timed out'), new Error('Connection is closed.')],
  ])('take two messages of %s for one fault', (_case, one, other) => {
    warnRepeating('same', one, { error: one.message })
    warnRepeating('same', other, { error: other.message })

    expect(log.warn.mock.calls).toEqual([[{ error: one.message }]])
  })

  it('write an error line as one', () => {
    errorRepeating('note', new Error('Command timed out'), { tag: 'note' })
    errorRepeating('note', new Error('Command timed out'), { tag: 'note' })

    expect(log.error.mock.calls).toEqual([[{ tag: 'note' }]])
    expect(log.warn).not.toHaveBeenCalled()
  })
})
