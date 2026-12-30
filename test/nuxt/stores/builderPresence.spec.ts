import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { presenceEntryKey, samePresence, samePresenceEntry, useBuilderPresenceStore } from '~/stores/builderPresence'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const entry = (id: number, name: string, agent: string | null = null, since = '2026-12-30T10:00:00+02:00') =>
  ({ id, name, since, agent })

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('builderPresence comparison helpers', () => {
  it('keys entries by id and agent together', () => {
    expect(presenceEntryKey(entry(7, 'Maria', null))).not.toBe(presenceEntryKey(entry(7, 'Maria', 'Claude')))
    expect(presenceEntryKey(entry(7, 'Maria', 'Claude'))).not.toBe(presenceEntryKey(entry(7, 'Maria', 'Codex')))
    expect(presenceEntryKey(entry(7, 'Maria', 'Claude'))).toBe(presenceEntryKey(entry(7, 'Maria', 'Claude')))
  })

  it('compares entries by id, agent, name and since', () => {
    const base = entry(7, 'Maria', 'Claude')
    expect(samePresenceEntry(base, entry(7, 'Maria', 'Claude'))).toBe(true)
    expect(samePresenceEntry(base, entry(7, 'Maria', 'Codex'))).toBe(false)
    expect(samePresenceEntry(base, entry(7, 'Maria', null))).toBe(false)
    expect(samePresenceEntry(base, entry(8, 'Maria', 'Claude'))).toBe(false)
    expect(samePresenceEntry(base, entry(7, 'Nikos', 'Claude'))).toBe(false)
    expect(samePresenceEntry(base, entry(7, 'Maria', 'Claude', '2026-12-30T10:05:00+02:00'))).toBe(false)
  })

  it('compares whole presence maps', () => {
    const a = { 'template:home': [entry(7, 'Maria', 'Claude')] }
    const b = { 'template:home': [entry(7, 'Maria', 'Claude')] }
    const c = { 'template:home': [entry(7, 'Maria', 'Codex')] }
    const d = { 'template:home': [entry(7, 'Maria', 'Claude'), entry(7, 'Maria', 'Codex')] }
    expect(samePresence(a, b)).toBe(true)
    expect(samePresence(a, c)).toBe(false)
    expect(samePresence(a, d)).toBe(false)
    expect(samePresence(a, {})).toBe(false)
  })
})

describe('useBuilderPresenceStore.beat', () => {
  it('keeps the same others reference when a heartbeat repeats the same state', async () => {
    const store = useBuilderPresenceStore()
    api.routes({ '/api/builder/presence': () => ({ documents: { 'template:home': [entry(7, 'Maria', 'Claude')] } }) })

    await store.beat(['template:home'])
    const first = store.others

    await store.beat(['template:home'])
    expect(store.others).toBe(first)
  })

  it('updates when the same staff id changes agent or when an app lapses', async () => {
    const store = useBuilderPresenceStore()
    api.routes({ '/api/builder/presence': () => ({ documents: { 'template:home': [entry(7, 'Maria', 'Claude')] } }) })
    await store.beat(['template:home'])
    const first = store.others

    api.routes({ '/api/builder/presence': () => ({ documents: { 'template:home': [entry(7, 'Maria', 'Codex')] } }) })
    await store.beat(['template:home'])
    expect(store.others).not.toBe(first)
    expect(store.others['template:home']![0]!.agent).toBe('Codex')

    api.routes({ '/api/builder/presence': () => ({ documents: { 'template:home': [] } }) })
    await store.beat(['template:home'])
    expect(store.others['template:home']).toEqual([])
  })
})
