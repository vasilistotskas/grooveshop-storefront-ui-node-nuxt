import type { DOMWrapper, VueWrapper } from '@vue/test-utils'

/** The checkbox whose label holds `text`, or `undefined` when the page has none. */
export function checkboxLabelled(wrapper: VueWrapper, text: string): DOMWrapper<Element> | undefined {
  const label = wrapper.findAll('label').find(candidate => candidate.text().replace(/\s+/g, ' ').includes(text))
  return label && wrapper.findAll('button[role="checkbox"]').find(box => box.attributes('id') === label.attributes('for'))
}
