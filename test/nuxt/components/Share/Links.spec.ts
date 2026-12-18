import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it } from 'vitest'
import Links from '~/components/Share/Links.vue'
import source from '~/components/Share/Links.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

it('links to WhatsApp and Viber with the encoded title and complete URL', async () => {
  const wrapper = await mountSuspended(Links, {
    route: false,
    props: { title: 'Α & Β', url: 'https://shop.test/p?a=1&b=2', size: 'sm', variant: 'ghost' },
  })
  const { t } = componentTexts(source, 'Links.vue')
  const text = '%CE%91%20%26%20%CE%92%20https%3A%2F%2Fshop.test%2Fp%3Fa%3D1%26b%3D2'
  expect(wrapper.findAll('a').map(link => [
    link.attributes('href'), link.attributes('aria-label'), link.attributes('target'), link.attributes('rel'),
  ])).toEqual([
    [`https://wa.me/?text=${text}`, t('whatsapp'), '_blank', 'noopener noreferrer'],
    [`viber://forward?text=${text}`, t('viber'), '_blank', 'noopener noreferrer'],
  ])
})
