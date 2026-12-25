/**
 * `useStoreSettings` exposes the withdrawal period and whether a gift card
 * purchase may be withdrawn from off the ONE `store-settings` payload, as
 * Django computed them (the period: the legal minimum, lengthened by the
 * store's return window): never worked out in the app, and `null`, never a
 * default, when the payload cannot be read.
 */
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import { makePublicValues } from '~~/test/fixtures/publicValues'

let fail = false
let served = 30
registerEndpoint('/api/settings/public', () => {
  if (fail) throw createError({ status: 503 })
  // The window differs from the period on purpose: the period is Django's.
  return { settings: {}, values: makePublicValues({ returnWindowDays: 7 }), withdrawalPeriodDays: served, withdrawalTakesGiftCards: false }
})

async function read() {
  let result!: ReturnType<typeof useStoreSettings>
  await mountSuspended(defineComponent({
    setup() {
      result = useStoreSettings()
      return () => null
    },
  }), { route: false })
  await flushPromises()
  return result
}

describe('useStoreSettings withdrawal', () => {
  beforeEach(() => {
    clearNuxtData(STORE_SETTINGS_KEY)
    fail = false
    served = 30
  })

  it('is the period Django served, not one worked out from the return window', async () => {
    const settings = await read()

    expect(settings.withdrawalPeriodDays.value).toBe(30)
    expect(settings.values.value?.returnWindowDays).toBe(7)
  })

  it('says a store takes no gift card purchase when Django says so', async () => {
    const settings = await read()

    expect(settings.withdrawalTakesGiftCards.value).toBe(false)
  })

  it('is null when the settings cannot be read', async () => {
    fail = true

    const settings = await read()

    expect(settings.withdrawalPeriodDays.value).toBeNull()
    expect(settings.withdrawalTakesGiftCards.value).toBeNull()
  })
})
