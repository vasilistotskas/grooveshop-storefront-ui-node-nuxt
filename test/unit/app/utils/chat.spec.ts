import { describe, expect, it } from 'vitest'
import { chatSegments, retryWhen } from '~/utils/chat'

const list = (at: number, ids: number[] = [1]) => ({ tool: 'search_products', ids, at })

describe('chatSegments', () => {
  it('is just the text when nothing was surfaced', () => {
    expect(chatSegments('Γεια σου')).toEqual([{ type: 'text', key: 'text-0', text: 'Γεια σου' }])
  })

  it('keeps the words before a list and puts it after the paragraph it arrived in', () => {
    const event = list(8)

    expect(chatSegments('Ψάχνω.\n\nΒρήκα δύο.\n\nΤι άλλο;', [event])).toEqual([
      { type: 'text', key: 'text-0', text: 'Ψάχνω.\n\nΒρήκα δύο.' },
      { type: 'products', key: 'products-0', event },
      { type: 'text', key: 'text-18', text: '\n\nΤι άλλο;' },
    ])
  })

  it('puts a list that arrived before any text after the words that introduce it', () => {
    const event = list(0)

    expect(chatSegments('Βρήκα δύο.\n\nΤι άλλο;', [event])).toEqual([
      { type: 'text', key: 'text-0', text: 'Βρήκα δύο.' },
      { type: 'products', key: 'products-0', event },
      { type: 'text', key: 'text-10', text: '\n\nΤι άλλο;' },
    ])
  })

  it('puts a list that arrived before any text at the end while its words still stream', () => {
    const event = list(0)

    expect(chatSegments('Βρήκα', [event])).toEqual([
      { type: 'text', key: 'text-0', text: 'Βρήκα' },
      { type: 'products', key: 'products-0', event },
    ])
  })

  it('shows the cards alone when no text ever follows them', () => {
    const event = list(0)

    expect(chatSegments('', [event])).toEqual([{ type: 'products', key: 'products-0', event }])
  })

  it('keeps several lists in arrival order and drops blank runs between them', () => {
    const first = list(0, [1])
    const second = list(0, [2])

    expect(chatSegments('', [second, first])).toEqual([
      { type: 'products', key: 'products-0', event: second },
      { type: 'products', key: 'products-1', event: first },
    ])
  })

  it('clamps an offset past the end of the text', () => {
    const event = list(99)

    expect(chatSegments('ok', [event])).toEqual([
      { type: 'text', key: 'text-0', text: 'ok' },
      { type: 'products', key: 'products-0', event },
    ])
  })

  it('assigns unique keys across every text and product segment in a message', () => {
    const first = list(0, [1])
    const second = list(12, [2])
    const segments = chatSegments('Πρώτη.\n\nΔεύτερη.\n\nΤρίτη.', [first, second])
    const keys = segments.map(segment => segment.key)

    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toEqual(['text-0', 'products-0', 'text-6', 'products-1', 'text-16'])
  })

  it('keeps a list key unchanged before and after text arrives in front of it', () => {
    const first = list(0, [])
    const second = list(0, [5, 6])

    const beforeText = chatSegments('', [first, second])
    const afterText = chatSegments('Δεν βρήκα το πρώτο, αλλά βρήκα αυτά.', [first, second])

    expect(beforeText.map(segment => segment.key)).toEqual(['products-0', 'products-1'])
    expect(afterText.map(segment => segment.key)).toEqual(['text-0', 'products-0', 'products-1'])
  })

  it('keys lists by arrival position in products, not by sorted position', () => {
    const laterOffset = list(10, [1])
    const earlierOffset = list(0, [2])

    const segments = chatSegments('Πρώτη.\n\nΔεύτερη.', [laterOffset, earlierOffset])

    expect(segments).toEqual([
      { type: 'text', key: 'text-0', text: 'Πρώτη.' },
      { type: 'products', key: 'products-1', event: earlierOffset },
      { type: 'text', key: 'text-6', text: '\n\nΔεύτερη.' },
      { type: 'products', key: 'products-0', event: laterOffset },
    ])
  })

  it('keeps two lists at the same offset in arrival order with their own keys as text streams', () => {
    const first = list(0, [1])
    const second = list(0, [2])

    const before = chatSegments('', [first, second])
    const streaming = chatSegments('Βρήκα αυτά.', [first, second])
    const complete = chatSegments('Βρήκα αυτά.\n\nΘέλεις άλλο;', [first, second])

    expect(before.filter(s => s.type === 'products').map(s => [s.key, s.event])).toEqual([
      ['products-0', first],
      ['products-1', second],
    ])
    expect(streaming.filter(s => s.type === 'products').map(s => [s.key, s.event])).toEqual([
      ['products-0', first],
      ['products-1', second],
    ])
    expect(complete.filter(s => s.type === 'products').map(s => [s.key, s.event])).toEqual([
      ['products-0', first],
      ['products-1', second],
    ])
  })

  it('keeps a text run key stable as the text grows', () => {
    const event = list(0, [1])

    expect(chatSegments('Βρ', [event])[0]?.key).toBe('text-0')
    expect(chatSegments('Βρήκα δύο.', [event])[0]?.key).toBe('text-0')
    expect(chatSegments('Βρήκα δύο.\n\nΘέλ', [event]).map(s => s.key)).toEqual(['text-0', 'products-0', 'text-10'])
    expect(chatSegments('Βρήκα δύο.\n\nΘέλεις να δεις κι άλλα;', [event]).map(s => s.key)).toEqual(['text-0', 'products-0', 'text-10'])
  })
})

describe('retryWhen', () => {
  it.each([
    [1, 'en', 'in 1 second'],
    [42, 'en', 'in 42 seconds'],
    [61, 'en', 'in 2 minutes'],
    [3599, 'en', 'in 60 minutes'],
    [3601, 'en', 'in 2 hours'],
    [300, 'el', 'σε 5 λεπτά'],
    [7200, 'el', 'σε 2 ώρες'],
  ])('says %i seconds as the %s page does', (seconds, locale, expected) => {
    expect(retryWhen(seconds, locale)).toBe(expected)
  })
})
