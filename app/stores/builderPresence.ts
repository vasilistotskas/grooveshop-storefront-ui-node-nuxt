/** Key that uniquely identifies a presence entry within a document (by id and agent together). */
export function presenceEntryKey(entry: Pick<PresenceEntry, 'id' | 'agent'>): string {
  return `${entry.id}:${entry.agent ?? ''}`
}

/** Whether two presence entries describe the same actor (person or AI app) and state. */
export function samePresenceEntry(a: PresenceEntry, b: PresenceEntry): boolean {
  return a.id === b.id && a.agent === b.agent && a.name === b.name && a.since === b.since
}

/** Whether two presence maps hold the exact same documents and entries in order. */
export function samePresence(
  a: Readonly<Record<string, readonly PresenceEntry[]>>,
  b: Readonly<Record<string, readonly PresenceEntry[]>>,
): boolean {
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  return keysA.every((key) => {
    const listA = a[key]
    const listB = b[key]
    if (!listA || !listB || listA.length !== listB.length) return false
    return listA.every((entry, index) => samePresenceEntry(entry, listB[index]!))
  })
}

/**
 * Who else has the documents of the editor open: the answer of the last
 * heartbeat (`POST /api/builder/presence`). A hint, never a lock: a save is
 * still decided by the draft's revision (`useBuilderAutosaveStore`), so a
 * heartbeat that fails changes nothing but what the notice shows.
 *
 * Browser only, like the editor's other stores.
 */
export const useBuilderPresenceStore = defineStore('builderPresence', () => {
  const others = shallowRef<Readonly<Record<string, readonly PresenceEntry[]>>>({})
  /** Whether the last heartbeat failed, so a streak of failures is logged once. */
  let failing = false

  /** Says which documents are open, and takes in who else has them. */
  async function beat(documents: readonly string[]): Promise<void> {
    try {
      const answer = await $api<Presence>('/api/builder/presence', { method: 'POST', body: { documents } })
      if (!samePresence(others.value, answer.documents)) others.value = answer.documents
      failing = false
    }
    catch (error) {
      // Nobody is known to be here while Django cannot say; the editor works on.
      if (Object.keys(others.value).length > 0) others.value = {}
      if (!failing) log.warn({ tag: 'builder', message: 'presence heartbeat failed', error })
      failing = true
    }
  }

  /** The editor is left: lets go of every document. The request outlives the page. */
  async function leave(): Promise<void> {
    others.value = {}
    try {
      await $api('/api/builder/presence', { method: 'DELETE', keepalive: true })
    }
    catch {
      // Signed out or offline: the beats stopped, and the person lapses on their own.
    }
  }

  return { others, beat, leave }
})
