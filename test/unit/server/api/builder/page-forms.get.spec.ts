import { expect, it, vi } from 'vitest'
import handler from '~~/server/api/builder/pages/[pageKey].get'
import { backend, callRoute } from '~~/test/helpers/nitro'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'

// The store's real blocks: the form is one of them.
vi.mock('#builder-blocks', async () => ({ default: (await import('~~/test/helpers/realBlocks')).realBlocks }))

/** An answer names the document and the version its form was drawn from; a page may be drawn from its template. */
it('says which published document a form is drawn from, on the section that holds one alone, however deep', async () => {
  const node = (type: string, settings: Record<string, unknown> = {}, blocks: Record<string, unknown> = {}) => ({ type: `${type}@1`, settings, blocks, blockOrder: Object.keys(blocks) })
  const form = node('form', { purpose: 'Για να απαντήσουμε' }, { name: node('input', { label: 'Όνομα' }) })
  const sections = {
    plain: node('free_section', { heading: 'Χωρίς' }, { text: node('text', { content: '<p>Κείμενο</p>' }) }),
    asks: node('free_section', {}, { box: node('container', {}, { form }) }),
  }
  backend.reply({ release: 3, embeddedVideos: [], locale: 'el', theme: null, groups: {}, page: { key: 'template:contact', version: 7, sections, order: Object.keys(sections) } })

  const { body } = await callRoute(handler, { route: '/api/builder/pages/:pageKey', url: '/api/builder/pages/contact', context: { locale: 'el', tenant: validTenantConfig('shop.test') } })

  expect((body as BuilderPageResponse).page!.sections.map(({ id, formSource }) => [id, formSource])).toEqual([['plain', undefined], ['asks', { document: 'template:contact', version: 7 }]])
})
