import { describe, expect, it, vi } from 'vitest'
import { warnRepeating } from '~~/server/utils/repeatedWarning'
import { log } from '~~/test/helpers/nitro'

describe('warnRepeating', () => {
  it('writes a kind once a minute, and each other kind on its own', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const say = (kind: string) => warnRepeating(kind, { tag: kind })

    say('epoch')
    say('epoch')
    say('cache')
    vi.advanceTimersByTime(59_999)
    say('epoch')
    expect(log.warn.mock.calls).toEqual([[{ tag: 'epoch' }], [{ tag: 'cache' }]])

    vi.advanceTimersByTime(1)
    say('epoch')
    expect(log.warn.mock.calls).toEqual([[{ tag: 'epoch' }], [{ tag: 'cache' }], [{ tag: 'epoch' }]])
    vi.useRealTimers()
  })
})
