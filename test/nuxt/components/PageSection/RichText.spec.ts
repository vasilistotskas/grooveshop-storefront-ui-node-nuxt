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
})
