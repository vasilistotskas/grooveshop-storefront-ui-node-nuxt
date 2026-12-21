import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Assurances from '~/components/Product/Assurances.vue'
import WebsideAssurances from '~/components/variants/webside/Product/Assurances.vue'
import { trees } from '~~/test/helpers/trees'

/**
 * The rows `useProductAssurances` built, drawn: one line each, the estimated
 * date, an optional note and the payment marks under it, a link only where the
 * row has a target. Nothing for no rows.
 */
const ROWS: ProductAssuranceRow[] = [
  {
    kind: 'delivery',
    icon: 'i-lucide-truck',
    text: 'Παράδοση σε 1–3 εργάσιμες ημέρες από την αποστολή',
    estimate: 'Εκτιμώμενη παράδοση έως Πέμ 17/12',
    note: 'Δωρεάν μεταφορικά άνω των 40,00 €',
  },
  {
    kind: 'payment',
    icon: 'i-lucide-credit-card',
    text: 'Ασφαλής πληρωμή',
    marks: [
      { key: 'CREDIT_CARD', name: 'Πληρωμή με Κάρτα', image: '/media/uploads/pay_way/card.svg', icon: 'i-lucide-credit-card' },
      { key: 'PAY_ON_DELIVERY', name: 'Αντικαταβολή', image: null, icon: 'i-lucide-banknote' },
    ],
  },
  { kind: 'returns', icon: 'i-lucide-undo-2', text: 'Επιστροφή εντός 14 ημερών', to: '/return-policy' },
]

describe.each(trees(Assurances, WebsideAssurances))('$tree Product/Assurances', ({ tree, C }) => {
  const mountRows = (rows: ProductAssuranceRow[]) =>
    mountSuspended(C, { props: { rows, label: 'Παράδοση, πληρωμή και επιστροφές' }, route: false })

  it('draws a row for each assurance, with its estimated date and note', async () => {
    const wrapper = await mountRows(ROWS)

    const items = wrapper.findAll(':scope > li')
    expect(items).toHaveLength(3)
    // Each line is its own block, so the note is not run into the text.
    expect(items[0]!.findAll('span > span').map(line => line.text())).toEqual([
      'Παράδοση σε 1–3 εργάσιμες ημέρες από την αποστολή',
      'Εκτιμώμενη παράδοση έως Πέμ 17/12',
      'Δωρεάν μεταφορικά άνω των 40,00 €',
    ])
    expect(items[2]!.text()).toBe('Επιστροφή εντός 14 ημερών')
    expect(wrapper.find('ul').attributes('aria-label')).toBe('Παράδοση, πληρωμή και επιστροφές')
  })

  it('names each way to pay, with its picture or its icon', async () => {
    const wrapper = await mountRows(ROWS)

    const payment = wrapper.findAll(':scope > li')[1]!
    expect(payment.find(':scope > span > span').text()).toBe('Ασφαλής πληρωμή')
    const marks = payment.findAll('ul > li')
    expect(marks.map(mark => mark.text())).toEqual(['Πληρωμή με Κάρτα', 'Αντικαταβολή'])
    // A picture is decoration beside the name; the icon stands in without one.
    expect(marks[0]!.find('img').exists()).toBe(true)
    expect(marks[0]!.find('img').attributes('alt')).toBe('')
    // The class is the contract: the stores' pictures are black, and webside's box is dark in the dark scheme, as its checkout has it.
    expect(marks[0]!.find('img').classes('dark:invert')).toBe(tree === 'webside')
    expect(marks[1]!.find('img').exists()).toBe(false)
    expect(marks[1]!.find('.i-lucide\\:banknote').exists()).toBe(true)
  })

  it('links only the row that has a target', async () => {
    const wrapper = await mountRows(ROWS)

    const links = wrapper.findAll('a')
    expect(links).toHaveLength(1)
    expect(links[0]!.attributes('href')).toBe('/return-policy')
    expect(links[0]!.text()).toBe('Επιστροφή εντός 14 ημερών')
  })

  it('draws nothing for no rows', async () => {
    const wrapper = await mountRows([])

    expect(wrapper.find('ul').exists()).toBe(false)
  })
})
