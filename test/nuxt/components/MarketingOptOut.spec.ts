import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import MarketingOptOut from '~/components/MarketingOptOut.vue'

/**
 * The refusal opens the label, because the boxes beside it ask for the
 * opposite, and what still arrives is said under it: a description of the
 * box, not a part of its name.
 */
describe('MarketingOptOut', () => {
  it.each([
    ['el', 'Δεν θέλω email για τις αγορές μου και παρόμοια προϊόντα.', 'Τα email για την πορεία μιας παραγγελίας, και όσα ζητήσω ξεχωριστά, συνεχίζουν να έρχονται.'],
    ['en', 'I do not want emails about my purchases and similar products.', 'Emails about an order\'s progress, and emails I ask for separately, still arrive.'],
  ] as const)('is named by the refusal and described by what still arrives (%s)', async (locale, name, description) => {
    const { $i18n } = useNuxtApp()
    const before = $i18n.locale.value
    await $i18n.setLocale(locale)
    try {
      const wrapper = await mountSuspended(MarketingOptOut, { props: { modelValue: false }, route: false })
      const box = wrapper.get('button[role="checkbox"]')

      expect(wrapper.get(`label[for="${box.attributes('id')}"]`).text()).toBe(name)
      const described = wrapper.get(`[id="${box.attributes('aria-describedby')}"]`)
      expect(described.text()).toBe(description)
      expect(described.element.closest('label')).toBeNull()
    }
    finally {
      await $i18n.setLocale(before)
    }
  })
})
