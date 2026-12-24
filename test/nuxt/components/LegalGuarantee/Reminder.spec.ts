import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Reminder from '~/components/LegalGuarantee/Reminder.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

const LINE = 'Η νόμιμη εγγύησή σου: τουλάχιστον 2 χρόνια'
const dialog = () => document.body.querySelector('[role="dialog"]')

describe('LegalGuarantee/Reminder', () => {
  beforeEach(() => {
    setTenant()
  })

  it('states the guarantee in one line, without opening anything', async () => {
    setTenantFeatures({ cart: true })
    const wrapper = await mountSuspended(Reminder, { route: false })

    const line = wrapper.get('button')
    expect(line.text()).toBe(LINE)
    expect(line.attributes('aria-haspopup')).toBe('dialog')
    expect(dialog()).toBeNull()
  })

  it('opens the notice on a click', async () => {
    setTenantFeatures({ cart: true })
    const wrapper = await mountSuspended(Reminder, { route: false })
    await wrapper.get('button').trigger('click')

    await vi.waitFor(() => {
      expect(dialog()?.querySelector('img')?.getAttribute('src')).toBe(LEGAL_GUARANTEE_NOTICES.el.file)
    })
    wrapper.unmount()
  })

  it('shows nothing on a store that takes no orders', async () => {
    setTenantFeatures({ cart: false })
    const wrapper = await mountSuspended(Reminder, { route: false })
    await flushPromises()

    expect(wrapper.text()).toBe('')
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
