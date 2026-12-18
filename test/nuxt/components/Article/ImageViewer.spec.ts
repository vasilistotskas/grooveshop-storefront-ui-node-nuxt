import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import ImageViewer from '~/components/Article/ImageViewer.vue'

it.each(['image', 'backdrop', 'Escape', 'close button'])('dismisses the viewer via %s', async (action) => {
  const open = ref(true)
  const Host = defineComponent({
    setup: () => () => h(ImageViewer, {
      'src': 'https://assets.store.test/chart.png',
      'alt': 'αβ',
      'open': open.value,
      'onUpdate:open': (value: boolean) => { open.value = value },
    }),
  })
  await mountSuspended(Host, { route: false, attachTo: document.body })
  await flushPromises()
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!
  const image = dialog.querySelector('img')!
  expect(image.alt).toBe('αβ')
  if (action === 'Escape') {
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  }
  else if (action === 'close button') dialog.querySelector('button')!.click()
  else if (action === 'image') image.click()
  else image.parentElement!.click()
  await flushPromises()
  expect(open.value).toBe(false)
  expect(document.querySelector('[role="dialog"]')).toBeNull()
})
