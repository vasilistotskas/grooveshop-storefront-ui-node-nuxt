/**
 * `/checkout/checking`: where a shopper back from paying lands when the server
 * got no answer about the payment.
 */
import { describe, it, expect, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Checking from '~/pages/checkout/checking.vue'
import source from '~/components/Checkout/StillChecking.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

const { route } = vi.hoisted(() => ({ route: { query: {} as Record<string, string | string[]> } }))
mockNuxtImport('useRoute', () => () => route)

describe('the page of a payment still being checked', () => {
  const texts = componentTexts(source, 'StillChecking.vue')

  it.each([
    ['both keys', { s: '731', t: 'a&b' }, '/checkout/viva-return?s=731&t=a%26b'],
    ['the order code alone', { s: '731', other: 'x' }, '/checkout/viva-return?s=731'],
  ])('says so, and asks again about the payment of %s', async (_label, query, again) => {
    route.query = query

    const wrapper = await mountSuspended(Checking, { route: false })

    expect(wrapper.get('h1').text()).toBe(texts.t('title'))
    expect(wrapper.get('p').text()).toBe(texts.t('lead'))
    const link = wrapper.get('a')
    expect([link.text(), link.attributes('href')]).toEqual([texts.t('again'), again])
    await vi.waitFor(() => expect(document.title).toContain(texts.t('title')))
  })

  it('has no button when its address names no payment', async () => {
    route.query = {}

    const wrapper = await mountSuspended(Checking, { route: false })

    expect(wrapper.get('h1').text()).toBe(texts.t('title'))
    expect(wrapper.find('a').exists()).toBe(false)
  })
})
