import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Answer from '~/components/Product/Reviews/Answer.vue'
import { makeReviewAnswer } from '~~/test/fixtures/product'

const mountAnswer = (overrides: Parameters<typeof makeReviewAnswer>[0] = {}) =>
  mountSuspended(Answer, { route: false, props: { answer: makeReviewAnswer(overrides) } })

describe('Product/Reviews/Answer', () => {
  it('is a group of its own, named as the store\'s answer', async () => {
    const wrapper = await mountAnswer({ storeName: 'Volt' })

    const group = wrapper.get('[role="group"]')
    expect(wrapper.get(`[id="${group.attributes('aria-labelledby')}"]`).text()).toBe('Απάντηση από Volt')
  })

  it('is dated by when it was written, and says so only when its text changed since', async () => {
    const written = await mountAnswer({ createdAt: '2026-12-25T10:00:00Z' })
    const edited = await mountAnswer({ createdAt: '2026-12-25T10:00:00Z', editedAt: '2026-12-26T10:00:00Z' })

    for (const wrapper of [written, edited]) {
      expect(wrapper.findAll('time').map(time => time.attributes('datetime'))).toEqual(['2026-12-25T10:00:00.000Z'])
      expect(wrapper.get('time').text()).toBe('25 Δεκ 2026')
    }
    expect(written.text()).not.toContain('τροποποιήθηκε')
    expect(edited.text()).toContain('(τροποποιήθηκε)')
  })

  it('shows the text as it was typed: no markup, its lines kept', async () => {
    const text = 'Ευχαριστούμε <b>πολύ</b>.\nΤο είπαμε στον κατασκευαστή.'
    const wrapper = await mountAnswer({ text })

    expect(wrapper.get('p').element.textContent.trim()).toBe(text)
    expect(wrapper.find('b').exists()).toBe(false)
    // The class is the contract: without it a browser joins the lines.
    expect(wrapper.get('p').classes()).toContain('whitespace-pre-line')
  })

  it('marks its language only when it is not the page\'s', async () => {
    expect((await mountAnswer({ language: 'el' })).get('p').attributes('lang')).toBeUndefined()
    expect((await mountAnswer({ language: 'en' })).get('p').attributes('lang')).toBe('en')
  })

  it.each([
    ['a long one', 'Ευχαριστούμε πολύ. '.repeat(30)],
    ['one of many short lines', 'Ναι.\n'.repeat(5).trim()],
  ])('cuts %s with a Read more, as a long comment is', async (_what, text) => {
    const wrapper = await mountAnswer({ text })
    const toggle = wrapper.get('button[aria-controls]')
    expect(toggle.attributes('aria-controls')).toBe(wrapper.get('p').attributes('id'))
    expect(wrapper.get('p').classes()).toContain('line-clamp-4')

    await toggle.trigger('click')

    expect(wrapper.get('p').classes()).not.toContain('line-clamp-4')
    expect(toggle.attributes('aria-expanded')).toBe('true')
  })

  it('leaves one of four short lines whole', async () => {
    const wrapper = await mountAnswer({ text: 'Ναι.\n'.repeat(4).trim() })

    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('p').classes()).not.toContain('line-clamp-4')
  })
})
