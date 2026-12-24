import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import { createError, readBody, setResponseStatus } from 'h3'
import Business from '~/components/Storefront/Account/Business.vue'
import WebsideBusiness from '~/components/variants/webside/Storefront/Account/Business.vue'
import streetSource from '~/components/Form/StreetInput.vue?raw'
import type { BusinessProfile } from '~~/shared/openapi/types.gen'
import { makeBusinessProfile } from '~~/test/fixtures/business'
import { inlineCopy } from '~~/test/helpers/inlineCopy'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { autofill } from '~~/test/helpers/textEntry'
import { fillBeforeHydration } from '~~/test/helpers/hydration'
import { trees } from '~~/test/helpers/trees'

/**
 * The wholesale profile: where the application stands, then the company
 * details. No profile yet (404) is an invitation to apply with a blank
 * form; any other failure says so. The VAT number shows its VIES check
 * while it is the number checked. A suspended profile gets no form.
 */
const { toastAdd } = vi.hoisted(() => ({ toastAdd: vi.fn() }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

const messages = inlineCopy('app/components/Storefront/Account/Business.vue')
const websideMessages = inlineCopy('app/components/variants/webside/Storefront/Account/Business.vue')

const answer = vi.hoisted(() => ({ profile: null as BusinessProfile | null, status: 200, saved: [] as unknown[], reads: 0, saveFailure: null as Record<string, unknown> | null }))

beforeEach(() => {
  answer.profile = makeBusinessProfile({ vatId: '123456783' })
  answer.status = 200
  answer.saved = []
  answer.reads = 0
  answer.saveFailure = null
  clearNuxtData('account:b2b-profile')
  registerEndpoint('/api/b2b/profile', {
    method: 'GET',
    handler: () => {
      answer.reads++
      if (answer.status !== 200) throw createError({ status: answer.status })
      return answer.profile
    },
  })
  registerEndpoint('/api/b2b/profile', {
    method: 'PUT',
    handler: async (event) => {
      answer.saved.push(await readBody(event))
      if (answer.saveFailure) {
        setResponseStatus(event, 400)
        return answer.saveFailure
      }
      return answer.profile
    },
  })
})

async function mountPage(C: Component = Business) {
  const wrapper = await mountSuspended(C, { route: false })
  await flushPromises()
  return wrapper
}

const alert = (wrapper: VueWrapper) => wrapper.findComponent({ name: 'UAlert' })

describe.each(trees(Business, WebsideBusiness))('$tree Storefront/Account/Business', ({ tree, C }) => {
  const words = tree === 'default' ? messages : websideMessages

  // storefront #771: the server's form is live HTML until its scripts have run.
  it('keeps what was filled in before the page hydrated', async () => {
    // The saved number belongs to the saved line, not to the one typed over it.
    const values = { companyName: 'Νέα Επωνυμία ΑΕ', taxOffice: 'Α΄ Πατρών', billingStreet: 'Ερμού 12', billingCity: 'Πάτρα' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
    await vi.waitFor(() => expect(answer.saved).toEqual([expect.objectContaining({ ...values, billingStreet: 'Ερμού', billingStreetNumber: '12' })]))
  })

  it.runIf(tree === 'default')('says the approved profile is active, with its group, and that edits go back for review', async () => {
    const wrapper = await mountPage(C)

    expect(alert(wrapper).props('title')).toBe('Εγκεκριμένος · Χονδρική')
    expect(alert(wrapper).props('description')).toBe(messages.status.APPROVED.description)
    expect(alert(wrapper).props('color')).toBe('success')
  })

  it.runIf(tree === 'default').each([
    ['PENDING', 'warning'],
    ['SUSPENDED', 'error'],
  ] as const)('says where a %s application stands', async (status, color) => {
    answer.profile = makeBusinessProfile({ status, customerGroupName: null })

    const wrapper = await mountPage(C)

    expect(alert(wrapper).props('title')).toBe(messages.status[status].title)
    expect(alert(wrapper).props('color')).toBe(color)
  })

  // storefront #767: one field on the page, the two the API keeps in the request.
  describe('the street and its number', () => {
    async function saveWith(line: string) {
      const wrapper = await mountPage(C)
      await autofill(wrapper.get('input[name="billingStreet"]'), line)
      await wrapper.get('form').trigger('submit')
      await flushPromises()
      return wrapper
    }

    it('are typed in one field and saved apart', async () => {
      const wrapper = await saveWith('Ερμού 12Α')

      expect(wrapper.find('input[name="billingStreetNumber"]').exists()).toBe(false)
      await vi.waitFor(() => expect(answer.saved).toEqual([expect.objectContaining({ billingStreet: 'Ερμού', billingStreetNumber: '12Α' })]))
    })

    // The profile has no second line: what follows the number is saved, and printed, after it.
    it('keep what follows the number beside it', async () => {
      const wrapper = await saveWith('Ερμού 12, 2ος όροφος')
      await wrapper.get('form').trigger('submit')

      await vi.waitFor(() => expect(answer.saved).toEqual([expect.objectContaining({ billingStreet: 'Ερμού', billingStreetNumber: '12, 2ος όροφος' })]))
    })

    it('say in words when what follows the number is too long to be kept with it', async () => {
      const wrapper = await saveWith('Τσιμισκή 43, 8ος όροφος, γραφείο 12, κτίριο Αλκαζάρ, είσοδος από την πίσω πλευρά')
      await wrapper.get('form').trigger('submit')
      await flushPromises()

      expect(answer.saved).toEqual([])
      expect(wrapper.text()).toContain(componentTexts(streetSource, 'StreetInput.vue').t('rest_too_long', { max: 50 }))
    })

    it('ask for a number that cannot be found', async () => {
      const wrapper = await saveWith('Πλατεία Χωριού')

      expect(answer.saved).toEqual([])
      expect(wrapper.text()).toContain(componentTexts(streetSource, 'StreetInput.vue').t('number_missing'))
    })

    it('are optional together', async () => {
      await saveWith('')

      await vi.waitFor(() => expect(answer.saved).toEqual([expect.objectContaining({ billingStreet: '', billingStreetNumber: '' })]))
    })
  })

  it('gives the store\'s reason for a rejection', async () => {
    answer.profile = makeBusinessProfile({ status: 'REJECTED', rejectionReason: 'Ο ΑΦΜ δεν αντιστοιχεί στην επωνυμία.' })

    const wrapper = await mountPage(C)

    expect(alert(wrapper).props('description')).toBe('Ο ΑΦΜ δεν αντιστοιχεί στην επωνυμία.')
  })

  it('offers no form to a suspended profile', async () => {
    answer.profile = makeBusinessProfile({ status: 'SUSPENDED' })

    const wrapper = await mountPage(C)

    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('invites a shopper with no profile to apply, with a blank form', async () => {
    answer.status = 404

    const wrapper = await mountPage(C)

    expect(alert(wrapper).props('title')).toBe(words.intro.title)
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.get('button[type="submit"]').text()).toBe(words.form.submit)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.findAll<HTMLInputElement>('input').every(input => input.element.value === '')).toBe(true)
  })

  it.runIf(tree === 'default')('says the details could not be loaded on any other failure, instead of inviting an application', async () => {
    answer.status = 502

    const wrapper = await mountPage(C)

    expect(wrapper.get('[role="alert"]').text()).toContain(messages.load_error)
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it.runIf(tree === 'default')('reads the profile again when asked to retry', async () => {
    answer.status = 502
    const wrapper = await mountPage(C)
    answer.status = 200
    const readsBefore = answer.reads

    await wrapper.get('[role="alert"] button').trigger('click')

    await vi.waitFor(() => expect(wrapper.find('form').exists()).toBe(true))
    expect(answer.reads).toBe(readsBefore + 1)
  })

  it.runIf(tree === 'default')('shows the VIES check while the VAT number is the one checked', async () => {
    const wrapper = await mountPage(C)

    expect(wrapper.text()).toContain('Έγκυρος · ελέγχθηκε στο VIES στις')

    await wrapper.findAll('input')[2]!.setValue('123456791')

    expect(wrapper.text()).not.toContain('ελέγχθηκε στο VIES')
    expect(wrapper.text()).toContain(messages.form.vat_help)
  })

  it('fills the form from the saved profile', async () => {
    const wrapper = await mountPage(C)

    expect(wrapper.findAll<HTMLInputElement>('input').map(input => input.element.value)).toContain('Groove Office ΙΚΕ')
  })

  it('saves the details and reads the profile again', async () => {
    const wrapper = await mountPage(C)
    expect(answer.reads).toBe(1)

    await wrapper.find<HTMLInputElement>('input[name="companyName"]').setValue('Groove Office ΑΕ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(answer.saved).toEqual([expect.objectContaining({ companyName: 'Groove Office ΑΕ', vatId: '123456783' })])
    // The answer travels through the test server; waited on, not assumed.
    await vi.waitFor(() => expect(toastAdd).toHaveBeenCalledExactlyOnceWith({ title: words.submit.success, color: 'success' }))
    expect(answer.reads).toBe(2)
  })

  it('puts a refusal of the VAT number under its field, with no toast', async () => {
    answer.saveFailure = { fields: { vatId: [{ message: 'Ο ΑΦΜ ανήκει σε άλλη επιχείρηση.', code: 'duplicate' }] } }
    const wrapper = await mountPage(C)

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text()).toContain('Ο ΑΦΜ ανήκει σε άλλη επιχείρηση.'))
    expect(toastAdd).not.toHaveBeenCalled()
    expect(answer.reads).toBe(1)
  })

  it('refuses a VAT number that fails the ΑΦΜ checksum, without asking the server', async () => {
    const wrapper = await mountPage(C)

    await wrapper.find<HTMLInputElement>('input[name="vatId"]').setValue('123456789')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(answer.saved).toEqual([])
    expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('validation.billing_vat.checksum'))
  })

  it.runIf(tree === 'default')('locks cancel while a save is in flight, so it cannot undo the edits being saved', async () => {
    registerEndpoint('/api/b2b/profile', { method: 'PUT', handler: () => new Promise(() => {}) })
    const wrapper = await mountPage(C)

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.findAll('button').find(button => button.text() === messages.form.cancel)!.attributes('disabled')).toBeDefined()
  })

  it.runIf(tree === 'default')('puts the saved details back on cancel', async () => {
    const wrapper = await mountPage(C)

    await wrapper.findAll('input')[0]!.setValue('Κάτι άλλο')
    await wrapper.findAll('button').find(button => button.text() === messages.form.cancel)!.trigger('click')

    expect(wrapper.findAll<HTMLInputElement>('input')[0]!.element.value).toBe('Groove Office ΙΚΕ')
  })
})
