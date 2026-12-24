import { beforeEach, describe, expect, it, onTestFinished } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ProductSafety from '~/components/Product/Safety.vue'
import { makeProductSafety, makeSafetyContact } from '~~/test/fixtures/product'
import { setTenant } from '~~/test/helpers/tenant'

describe('ProductSafety', () => {
  beforeEach(() => {
    setTenant()
  })

  const mount = (safety = makeProductSafety(), embeddedVideos: EmbeddedVideo[] = []) =>
    mountSuspended(ProductSafety, { props: { safety, embeddedVideos }, route: false })

  it('names the manufacturer and the person responsible in the Union, each with its addresses', async () => {
    const wrapper = await mount()
    const [manufacturer, responsible] = wrapper.findAll('address')

    expect(wrapper.get('h2').text()).toBe('Ασφάλεια προϊόντος')
    expect(wrapper.findAll('h3').map(h => h.text())).toEqual([
      'Κατασκευαστής',
      'Υπεύθυνος στην Ευρωπαϊκή Ένωση',
      'Προειδοποιήσεις και οδηγίες ασφαλείας',
    ])
    expect(manufacturer!.text()).toContain('Volt Manufacturing Co.')
    expect(manufacturer!.get('.whitespace-pre-line').element.textContent).toBe('12 Factory Road\n10001 Shenzhen, China')
    expect(manufacturer!.get('a[href="mailto:safety@volt.example"]').text()).toBe('safety@volt.example')
    const site = manufacturer!.get('a[href="https://volt.example/safety"]')
    expect(site.attributes()).toMatchObject({ target: '_blank', rel: 'noopener noreferrer' })
    expect(site.text()).toContain('ανοίγει σε νέα καρτέλα')
    expect(responsible!.text()).toContain('Volt Europe GmbH')
    expect(responsible!.findAll('a').map(a => a.attributes('href'))).toEqual(['mailto:eu@volt.example'])
  })

  it('leaves out the parts that are not known', async () => {
    const wrapper = await mount(makeProductSafety({
      manufacturer: makeSafetyContact({ name: null, postalAddress: null, website: null }),
      responsiblePerson: null,
      translations: {},
    }))

    expect(wrapper.findAll('h3').map(h => h.text())).toEqual(['Κατασκευαστής'])
    expect(wrapper.get('address').findAll('span')).toHaveLength(0)
    expect(wrapper.findAll('a').map(a => a.attributes('href'))).toEqual(['mailto:safety@volt.example'])
    expect(wrapper.find('.article').exists()).toBe(false)
  })

  it('draws the warnings alone, with no contact heading, when nothing is known of who makes it', async () => {
    const wrapper = await mount(makeProductSafety({ manufacturer: null, responsiblePerson: null }))

    expect(wrapper.findAll('h3').map(h => h.text())).toEqual(['Προειδοποιήσεις και οδηγίες ασφαλείας'])
    expect(wrapper.find('address').exists()).toBe(false)
  })

  it('writes the warnings in the page\'s language, sanitised', async () => {
    const wrapper = await mount(makeProductSafety({
      translations: {
        el: { safetyInformation: '<p>Προσοχή</p><script>window.x = 1</script>' },
        en: { safetyInformation: '<p>Caution</p>' },
      },
    }))
    const body = wrapper.get('.article')

    expect(body.html()).toContain('<p>Προσοχή</p>')
    expect(body.html()).not.toContain('<script')
    expect(body.attributes('lang')).toBeUndefined()
  })

  it.each([
    ['not Made For Kids', false, 'button.embed-facade'],
    ['Made For Kids', true, 'a.embed-facade'],
  ])('draws a video of the warnings that is %s by the product\'s own list', async (_, madeForKids, facade) => {
    const wrapper = await mount(
      makeProductSafety({ translations: { el: { safetyInformation: '<p><iframe src="https://www.youtube.com/embed/AAAAAAAAAAA"></iframe></p>' } } }),
      [{ videoId: 'AAAAAAAAAAA', madeForKids }],
    )

    expect(wrapper.findAll('.embed-facade').map(node => node.element.matches(facade))).toEqual([true])
  })

  it('falls back to the store\'s language, and says which it is', async () => {
    setTenant({ availableLocales: ['el', 'en'] })
    const { $i18n } = useNuxtApp()
    await $i18n.setLocale('en')
    onTestFinished(() => $i18n.setLocale('el'))
    const wrapper = await mount(makeProductSafety({
      translations: { el: { safetyInformation: '<p>Προσοχή</p>' } },
    }))

    expect(wrapper.get('h2').text()).toBe('Product safety')
    expect(wrapper.get('.article').text()).toBe('Προσοχή')
    expect(wrapper.get('.article').attributes('lang')).toBe('el')
  })
})
