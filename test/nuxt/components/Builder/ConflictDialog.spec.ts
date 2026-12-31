import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import type { Pinia } from 'pinia'
import BuilderConflictDialog from '~/components/Builder/ConflictDialog.vue'
import { useBuilderAutosaveStore } from '~/stores/builderAutosave'
import { useBuilderEditorStore } from '~/stores/builderEditor'
import conflictSource from '~/components/Builder/ConflictDialog.vue?raw'
import elLabels from '~/builder/labels/el.json'
import enLabels from '~/builder/labels/en.json'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const HOME = 'template:home'
const DETAIL = `/api/builder/documents/${encodeURIComponent(HOME)}`
const DRAFT = { sections: {}, order: [] }

const editorStore = () => useBuilderEditorStore(useNuxtApp().$pinia as Pinia)
const autosaveStore = () => useBuilderAutosaveStore(useNuxtApp().$pinia as Pinia)

async function openConflict(conflict: { updatedBy: { id: number, name: string } | null, agent: string | null }) {
  api.routes({
    [DETAIL]: {
      ...makeBuilderDocumentRow({ key: HOME, draftRevision: 6, updatedBy: conflict.updatedBy, agent: conflict.agent }),
      draft: DRAFT,
      i18n: {},
      draftCatalogueHash: 'h',
    },
  })
  const editor = editorStore()
  editor.staffId = 7
  editor.opened = {
    [HOME]: {
      meta: { draftRevision: 3, publishedVersion: 1, hasUnpublishedChanges: true },
      copy: { draft: DRAFT, i18n: {} },
      saved: { draft: DRAFT, i18n: {} },
    },
  }
  autosaveStore().reportConflict(HOME, {
    code: 'revision_conflict',
    detail: 'Conflict',
    currentRevision: 6,
    updatedBy: conflict.updatedBy,
    updatedAt: '2026-12-30T10:00:00+02:00',
    agent: conflict.agent,
  })
  const wrapper = await mountSuspended(BuilderConflictDialog, { route: false })
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  await useNuxtApp().$i18n.setLocale('el')
})

afterEach(async () => {
  autosaveStore().settled(HOME)
  editorStore().staffId = undefined
  editorStore().opened = {}
  await useNuxtApp().$i18n.setLocale('el')
})

describe('BuilderConflictDialog', () => {
  it('names a person who saved the document in Greek', async () => {
    const texts = componentTexts(conflictSource, 'ConflictDialog.vue')
    await openConflict({ updatedBy: { id: 9, name: 'Nikos' }, agent: null })

    expect(document.body.textContent).toContain(texts.t('title', { name: 'Nikos', document: elLabels.templates.home }))
  })

  it('names the signed-in person\'s own AI app in Greek without blaming them', async () => {
    const texts = componentTexts(conflictSource, 'ConflictDialog.vue')
    await openConflict({ updatedBy: { id: 7, name: 'Maria' }, agent: 'Claude' })

    const body = document.body.textContent ?? ''
    expect(body).toContain(texts.t('titleOwnApp', { app: 'Claude', document: elLabels.templates.home }))
    expect(body).not.toContain('Maria')
  })

  it('names another person\'s AI app and whose it is in Greek', async () => {
    const texts = componentTexts(conflictSource, 'ConflictDialog.vue')
    await openConflict({ updatedBy: { id: 9, name: 'Nikos' }, agent: 'Codex' })

    expect(document.body.textContent).toContain(texts.t('titleOtherApp', { app: 'Codex', name: 'Nikos', document: elLabels.templates.home }))
  })

  it('falls back to "someone else" when there is no saver', async () => {
    const texts = componentTexts(conflictSource, 'ConflictDialog.vue')
    await openConflict({ updatedBy: null, agent: null })

    expect(document.body.textContent).toContain(texts.t('title', { name: texts.t('someone'), document: elLabels.templates.home }))
  })

  it('uses English word order for own app and another person\'s app', async () => {
    await useNuxtApp().$i18n.setLocale('en')
    const texts = componentTexts(conflictSource, 'ConflictDialog.vue')
    texts.locale.value = 'en'

    await openConflict({ updatedBy: { id: 7, name: 'Maria' }, agent: 'Claude' })
    expect(document.body.textContent).toContain(texts.t('titleOwnApp', { app: 'Claude', document: enLabels.templates.home }))

    autosaveStore().settled(HOME)
    await openConflict({ updatedBy: { id: 9, name: 'Nikos' }, agent: 'Codex' })
    expect(document.body.textContent).toContain(texts.t('titleOtherApp', { app: 'Codex', name: 'Nikos', document: enLabels.templates.home }))
  })

  it('renders an untrusted app name as text with CSS truncation and full title', async () => {
    const malicious = '<b>Very long AI app name that must stay text</b>'
    await openConflict({ updatedBy: { id: 7, name: 'Maria' }, agent: malicious })

    const appSpan = document.body.querySelector(`[title="${malicious}"]`)
    expect(appSpan).not.toBeNull()
    expect(appSpan!.textContent).toBe(malicious)
    expect(appSpan!.querySelector('b')).toBeNull()
    expect(appSpan!.classList.contains('truncate')).toBe(true)
  })
})
