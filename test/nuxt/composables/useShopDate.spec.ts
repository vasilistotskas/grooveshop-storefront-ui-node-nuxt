import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import ShopTime from '~/components/ShopTime.vue'

/** Half past midnight on 2 December in the shop; the tests run in UTC, where it is still the 1st. */
const LATE = '2026-12-01T22:30:00Z'

describe('useShopDate', () => {
  afterEach(() => {
    useNuxtApp().$i18n.locale.value = 'el'
  })

  it('writes the shop\'s day and hour, from a date in any shape', () => {
    const { formatDate } = useShopDate()

    expect([LATE, Date.parse(LATE), new Date(LATE)].map(date => formatDate(date, { day: 'numeric', month: 'long', year: 'numeric' })))
      .toEqual(Array.from({ length: 3 }, () => '2 Δεκεμβρίου 2026'))
    expect(formatDate(LATE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })).toBe('00:30')
  })

  it('follows the page\'s language', () => {
    const { dateFormat } = useShopDate()
    const written = computed(() => dateFormat({ day: 'numeric', month: 'long' }).format(new Date(LATE)))
    expect(written.value).toBe('2 Δεκεμβρίου')

    useNuxtApp().$i18n.locale.value = 'en'

    expect(written.value).toBe('December 2')
  })
})

describe('ShopTime', () => {
  it('is a time element with the shop\'s day, and passes on what it is given', async () => {
    const wrapper = await mountSuspended(defineComponent({ render: () => h('p', [h(ShopTime, { datetime: LATE, locale: 'el', dateStyle: 'long', class: 'text-muted' })]) }))

    const time = wrapper.get('time')
    expect(time.text()).toBe('2 Δεκεμβρίου 2026')
    expect(time.attributes()).toEqual({ datetime: '2026-12-01T22:30:00.000Z', class: 'text-muted' })
  })
})
