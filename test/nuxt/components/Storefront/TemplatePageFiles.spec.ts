import { describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import TemplatePage from '~/components/Storefront/TemplatePage.vue'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The page's sections and the files that draw them are fetched together: on a
 * navigation in the browser, a slow read of the sections does not hold back
 * the form's file, nor the frame's. The read never answers here.
 */
const files = vi.hoisted(() => [] as string[])
mockNuxtImport('useBuilderPage', () => () => new Promise(() => undefined))
vi.mock('~/components/Chrome/PageFrame.vue', () => (files.push('frame'), { default: { template: '<div />' } }))
vi.mock('~/components/Storefront/Contact.vue', () => (files.push('contact'), { default: { template: '<form />' } }))
vi.mock('~/components/variants/webside/Page/Frame.vue', () => (files.push('webside frame'), { default: { template: '<div />' } }))
vi.mock('~/components/variants/webside/Storefront/Contact.vue', () => (files.push('webside contact'), { default: { template: '<form />' } }))

describe('Storefront/TemplatePage while its sections are read', () => {
  it.each([
    ['test', ['contact', 'frame']],
    ['webside', ['webside contact', 'webside frame']],
  ])('fetches the files of the frame and the form of the design %s', async (schemaName, expected) => {
    files.length = 0
    setTenant({ schemaName })

    void mountSuspended(TemplatePage, { props: { pageType: 'contact' }, route: false })

    await vi.waitFor(() => expect([...files].sort()).toEqual(expected))
  })
})
