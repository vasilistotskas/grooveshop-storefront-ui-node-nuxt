import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import Dialog from '~/components/LegalGuarantee/Dialog.vue'
import source from '~/components/LegalGuarantee/Dialog.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

describe('LegalGuarantee/Dialog', () => {
  afterEach(() => {
    useNuxtApp().$i18n.locale.value = 'el'
  })

  it.each([
    ['el', 'https://europa.eu/youreurope/citizens/consumers/shopping/guarantees-returns/index_el.htm'],
    ['en', 'https://europa.eu/youreurope/guarantees'],
  ] as const)('shows the %s notice, the address of its QR code and its words', async (locale, url) => {
    useNuxtApp().$i18n.locale.value = locale
    const texts = componentTexts(source, 'Dialog.vue')
    texts.locale.value = locale

    const wrapper = await mountSuspended(Dialog, { route: false, props: { open: true } })
    await flushPromises()

    const dialog = document.body.querySelector('[role="dialog"]')!
    const picture = dialog.querySelector('img')!
    expect(picture.getAttribute('src')).toBe(LEGAL_GUARANTEE_NOTICES[locale].file)
    expect(picture.getAttribute('src')).toContain(`legal-guarantee/${locale}`)
    expect(picture.getAttribute('alt')).toBe(texts.t('image_alt'))

    const link = dialog.querySelector('a')!
    expect(link.getAttribute('href')).toBe(url)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.textContent?.replace(/\s+/g, ' ').trim()).toBe(`${texts.t('address')} (${texts.t('new_tab')})`)

    expect([...dialog.querySelectorAll('li')].map(item => item.textContent?.trim())).toEqual(
      ['not_as_described', 'not_working', 'remedy_repair', 'remedy_reduction', 'step_contact', 'step_proof'].map(key => texts.t(key)),
    )
    wrapper.unmount()
  })
})
