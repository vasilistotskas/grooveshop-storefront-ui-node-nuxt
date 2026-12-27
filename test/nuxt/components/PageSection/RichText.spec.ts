import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import RichText from '~/components/PageSection/RichText.vue'

describe('rich_text', () => {
  it.each([['narrow', true], [undefined, false]] as const)('with the width %s has its title and its text in a narrow column: %s', async (width, narrow) => {
    const wrapper = await mountSuspended(RichText, { route: false, props: { title: 'Η ιστορία μας', content: '<p>Ξεκινήσαμε το 2019.</p>', width } })
    const column = wrapper.get('section').element.firstElementChild!

    // The class is the contract: the column's measure is this class alone, and nothing is laid out here to measure.
    expect(column.classList.contains('max-w-3xl')).toBe(narrow)
    expect([column.querySelector('h2')!.textContent!.trim(), column.querySelector('.article')!.textContent]).toEqual(['Η ιστορία μας', 'Ξεκινήσαμε το 2019.'])
  })

  it('draws a table inside the scrolling .rich-table box', async () => {
    const table = '<table><tbody><tr><th><p>Μέγεθος</p></th><th><p>Μήκος</p></th></tr><tr><td><p>S</p></td><td><p>40</p></td></tr></tbody></table>'
    const wrapper = await mountSuspended(RichText, { route: false, props: { title: 'Μεγέθη', content: table } })
    const box = wrapper.get('.article .rich-table')

    expect(box.attributes('tabindex')).toBe('0')
    expect(box.attributes('role')).toBe('group')
    expect(box.findAll('th').map(el => el.text())).toEqual(['Μέγεθος', 'Μήκος'])
    expect(box.findAll('td').map(el => el.text())).toEqual(['S', '40'])
  })
})
