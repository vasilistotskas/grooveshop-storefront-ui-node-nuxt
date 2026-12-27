/** One step the assistant ran for a turn, as the stream reported it. */
export interface BuilderAssistantTool {
  name: string
  status: 'running' | 'done' | 'error'
  nodeId?: string
}

export interface BuilderAssistantMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  tools: BuilderAssistantTool[]
}

/** Where an ask is aimed: a document, and the node in it (none for the whole document). */
export interface BuilderAssistantScope {
  documentKey: string
  nodeId: string | null
}

/** What the person asked, as the editor held it: kept so the ask can be made again on the current version. */
interface BuilderAssistantAsked extends BuilderAssistantScope {
  message: string
  mode: BuilderAssistantMode
  /** The document as it was sent: what the assistant's changes are measured against, whatever the person edits meanwhile. */
  base: BuilderWorkingCopy
  /** The node (or the document) as the assistant read it; the result is out of date once it differs from what the editor holds. */
  snapshot: string
}

/** Why the last turn did not give a result. */
export interface BuilderAssistantFailure {
  code: string
  /** The gateway's own words, in the editor's language, for a code the editor has none for. */
  message?: string
  /** Seconds to wait, for `rate_limited`. */
  retryAfter?: number
}

/**
 * The page editor's AI assistant: the conversation (held here, sent back
 * with every ask), the stream of the turn being answered, and what it
 * answered, until the person keeps it or lets it go.
 *
 * The assistant proposes and the person's Keep writes: it answers whole
 * copies (`proposal`, or up to three `ideas`), the changes against the copy
 * the editor holds are what the panel lists, and Keep applies the chosen ones
 * through the editor's `change` (so undo works) and saves the document at
 * once, marked as kept from the assistant (`useBuilderAutosaveStore().keepFromAssistant`).
 * Nothing is locked while it works. A result is out of date once the node it
 * was asked about (with its translations), or the whole document when none was
 * selected, differs from what the assistant read: an edit elsewhere on the
 * page does not matter.
 *
 * Browser only, like the editor's other stores.
 */
export const useBuilderAssistantStore = defineStore('builderAssistant', () => {
  const editor = useBuilderEditorStore()
  const autosave = useBuilderAutosaveStore()
  const { $i18n } = useNuxtApp()
  const tenant = useTenantStore()

  /** What the store has set up (`GET /api/builder/assistant`); `undefined` until read or when it could not be. */
  const state = shallowRef<AssistantState>()
  const stateFailed = ref(false)
  /** Whether the settings pane shows the assistant in place of the settings. */
  const open = ref(false)
  /** Asked for by the shortcut and the buttons: the panel focuses its prompt when it changes. */
  const focusRequests = ref(0)
  /**
   * Whether an ask is about the whole page although a section is selected:
   * the person's choice in the panel. It outlives the panel closing; picking
   * another section, or a section's own "Ask the assistant", gives the ask
   * back to the section (`Builder/Editor.vue`, `show('section')`).
   */
  const wholePage = ref(false)

  const messages = ref<BuilderAssistantMessage[]>([])
  const status = ref<'idle' | 'working'>('idle')
  const failure = shallowRef<BuilderAssistantFailure>()
  const asked = shallowRef<BuilderAssistantAsked>()
  const proposal = shallowRef<BuilderWorkingCopy>()
  const ideas = shallowRef<readonly BuilderAssistantIdea[]>()
  const chosen = ref(0)
  /** The ids of the changes the person kept or undid: they are not offered again. */
  const settled = ref<ReadonlySet<string>>(new Set())
  const keeping = ref(false)
  /** The last Keep did nothing because the person's own earlier edits were not saved. */
  const keepRefused = ref(false)
  let controller: AbortController | undefined

  const available = computed(() => editor.canEdit && state.value?.available === true)

  /** The copy the editor holds of the document the last ask was about. */
  const current = computed(() => asked.value && editor.opened[asked.value.documentKey]?.copy)
  /** What the assistant offers now: the idea being previewed, or its latest proposal, its page's working part where it stays (`withProposedAnchor`). */
  const offered = computed(() => {
    const ask = asked.value
    const answered = ideas.value ? ideas.value[chosen.value] : proposal.value
    return ask && answered && withProposedAnchor(ask.documentKey, ask.base, answered)
  })

  /** Whether the node asked about changed since the assistant read it. */
  const stale = computed(() => {
    const ask = asked.value
    return Boolean(ask && current.value && builderAssistantSnapshot(current.value, ask.nodeId) !== ask.snapshot)
  })

  /**
   * What the assistant changed and the person has not yet kept or undone.
   * Measured against the document as it was sent, so an edit the person makes
   * elsewhere never shows as the assistant's change (nor is undone by a Keep).
   */
  const changes = computed(() => {
    const ask = asked.value
    if (!ask || !offered.value) return []
    const root = builderDocumentRootsFor(tenant.schemaName)[parseBuilderDocumentKey(ask.documentKey).kind]
    const all = builderAssistantChanges(ask.documentKey, ask.base, offered.value, { documentTranslatable: root?.translatable })
    return builderAssistantChangesWithin(all, ask.base, offered.value, ask.nodeId).filter(change => !settled.value.has(change.id))
  })

  /**
   * The document as it would be with the changes left to keep applied, for
   * the preview to draw in place of the editor's copy; none when there is
   * nothing to show or the result is out of date.
   */
  const preview = computed<{ documentKey: string, copy: BuilderWorkingCopy, sections: string[] } | undefined>(() => {
    const ask = asked.value
    if (!ask || stale.value || !current.value || !offered.value || changes.value.length === 0) return undefined
    const copy = applyBuilderAssistantChanges(current.value, offered.value, changes.value)
    const touched = new Set(builderAssistantChangedNodes(changes.value))
    const sections = copy.draft.order.filter(id => builderSubtreeIds(copy.draft, id).some(node => touched.has(node)))
    return { documentKey: ask.documentKey, copy, sections }
  })

  /** The node the assistant is working on, while it does. */
  const working = computed(() => status.value === 'working' ? asked.value : undefined)

  async function load(): Promise<void> {
    try {
      state.value = await $api<AssistantState>('/api/builder/assistant')
      stateFailed.value = false
    }
    catch (error) {
      log.error({ action: 'builder:assistant_state', error })
      stateFailed.value = true
    }
  }

  /**
   * Shows the assistant in the settings pane and puts the cursor in its
   * prompt; `section`, from a section's own button, asks about that section.
   */
  function show(about?: 'section'): void {
    if (about === 'section') wholePage.value = false
    open.value = true
    focusRequests.value++
  }

  function dropResult(): void {
    proposal.value = undefined
    ideas.value = undefined
    chosen.value = 0
    settled.value = new Set()
  }

  /** Ends the turn being answered, if any. */
  function stop(): void {
    controller?.abort()
  }

  /** A new conversation: the turn being answered ends, nothing of the old one is kept. */
  function reset(): void {
    stop()
    messages.value = []
    failure.value = undefined
    asked.value = undefined
    status.value = 'idle'
    dropResult()
  }

  const toolsOf = (id: string, update: (tools: BuilderAssistantTool[]) => BuilderAssistantTool[]) => {
    messages.value = messages.value.map(message => message.id === id ? { ...message, tools: update(message.tools) } : message)
  }

  /** The earlier turns of the conversation, as the gateway takes them: text only, the most recent ones. */
  function history(): BuilderAssistantTurn[] {
    return messages.value
      .filter(message => message.text.trim() !== '')
      .map(({ role, text }) => ({ role, text: text.slice(0, BUILDER_ASSISTANT_TURN_MAX_LENGTH) }))
      .slice(-BUILDER_ASSISTANT_HISTORY_MAX)
  }

  /** A refusal before the stream, or the stream's own `error` event, as what the panel says. */
  function fail(next: BuilderAssistantFailure, resetsAt?: string): void {
    failure.value = next
    dropResult()
    if (next.code === 'budget_exhausted' && state.value && resetsAt) {
      state.value = { ...state.value, budget: { exhausted: true, resetsAt } }
    }
    else if (next.code === 'assistant_unavailable' && state.value) {
      state.value = { ...state.value, available: false }
    }
  }

  async function refusal(response: Response): Promise<void> {
    const body = ZodBuilderAssistantRefusal.safeParse(await response.json().catch(() => undefined))
    const code = body.success ? body.data.code : response.status === 401 ? 'session_expired' : 'turn_failed'
    const retryAfter = Number(response.headers.get('Retry-After')) || undefined
    fail({ code, message: body.success ? body.data.error : undefined, retryAfter }, body.success ? body.data.resetsAt : undefined)
  }

  /**
   * Asks the assistant. The document and the node are read now, so the
   * answer is judged against what the editor held at this moment.
   */
  async function ask(message: string, scope: BuilderAssistantScope, mode: BuilderAssistantMode = 'change'): Promise<void> {
    const text = message.trim()
    const document = editor.opened[scope.documentKey]
    if (!text || !document || status.value === 'working' || !available.value) return
    const turns = history()
    const assistantId = crypto.randomUUID()
    failure.value = undefined
    keepRefused.value = false
    dropResult()
    asked.value = { ...scope, message: text, mode, base: document.copy, snapshot: builderAssistantSnapshot(document.copy, scope.nodeId) }
    messages.value = [
      ...messages.value,
      { id: crypto.randomUUID(), role: 'user', text, tools: [] },
      { id: assistantId, role: 'assistant', text: '', tools: [] },
    ]
    status.value = 'working'
    const run = new AbortController()
    controller = run
    let done = false
    let streamError: BuilderAssistantStreamError | undefined
    let malformed = false
    const handle = (event: string, data: string) => {
      // An event this build does not know is not for it.
      if (!Object.hasOwn(ZodBuilderAssistantPayloads, event)) return
      let json: unknown
      try {
        json = JSON.parse(data)
      }
      catch {
        malformed = true
        return
      }
      const parsed = ZodBuilderAssistantEvent.safeParse({ event, data: json })
      if (!parsed.success) {
        malformed = true
        log.error({ action: 'builder:assistant_event', event, issues: parsed.error.issues.length })
        return
      }
      const message = parsed.data
      switch (message.event) {
        case 'delta':
          messages.value = messages.value.map(entry => entry.id === assistantId ? { ...entry, text: entry.text + message.data.text } : entry)
          break
        case 'tool':
          toolsOf(assistantId, tools => message.data.status === 'running'
            ? [...tools, message.data]
            // The step a call ends is the latest one still running under that name.
            : tools.map((entry, index) => index === tools.findLastIndex(({ name, status: running }) => name === message.data.name && running === 'running') ? message.data : entry))
          break
        case 'proposal':
          proposal.value = message.data
          break
        case 'ideas':
          ideas.value = message.data.options
          chosen.value = 0
          break
        case 'error':
          streamError = message.data
          break
        case 'done':
          done = true
          break
      }
    }
    try {
      const response = await fetch('/api/builder/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentKey: scope.documentKey,
          document: { draft: document.copy.draft, i18n: document.copy.i18n },
          nodeId: scope.nodeId,
          mode,
          message: text,
          history: turns,
          locale: $i18n.locale.value,
        } satisfies BuilderAssistantRequest),
        signal: run.signal,
      })
      if (!response.ok || !response.body) {
        await refusal(response)
        return
      }
      const parser = createSSEParser(({ event, data }) => handle(event, data))
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      for (;;) {
        const { done: finished, value } = await reader.read()
        if (finished) break
        parser.feed(decoder.decode(value, { stream: true }))
      }
      if (streamError) {
        const { code, message: reason, retryAfter, resetsAt } = streamError
        fail({ code, message: reason, retryAfter }, resetsAt)
      }
      else if (!done || malformed) {
        // A stream that ended without `done` was cut off, and one whose events did not parse cannot be trusted.
        fail({ code: 'turn_failed' })
      }
    }
    catch (error) {
      if (run.signal.aborted) {
        dropResult()
        return
      }
      log.error({ action: 'builder:assistant', error })
      fail({ code: 'turn_failed' })
    }
    finally {
      if (controller === run) {
        controller = undefined
        status.value = 'idle'
        // A step still running when the turn died never finished.
        toolsOf(assistantId, tools => tools.map(tool => tool.status === 'running' ? { ...tool, status: 'error' } : tool))
      }
    }
  }

  /** Asks again, on the copy the editor holds now, in place of a result that went out of date. */
  async function retryOnCurrent(): Promise<void> {
    const last = asked.value
    if (!last) return
    const lastUser = messages.value.findLastIndex(message => message.role === 'user')
    messages.value = messages.value.slice(0, Math.max(lastUser, 0))
    await ask(last.message, last, last.mode)
  }

  /** Previews another of the ideas. */
  function choose(index: number): void {
    if (!keeping.value && ideas.value?.[index]) chosen.value = index
  }

  /**
   * Keeps the changes `ids` names (every one left when none are named): they
   * are applied to the editor's copy as one change, then saved at once as kept
   * from the assistant. The changes and the idea they come from are fixed when
   * Keep is pressed, whatever is chosen while an earlier save is awaited. A
   * result that went out of date meanwhile keeps nothing, and neither does a
   * person whose own earlier edits could not be saved (`keepRefused`): their
   * retry stays in place, and Keep can be pressed again once it succeeds.
   */
  async function keep(ids?: readonly string[]): Promise<void> {
    const turn = asked.value
    const target = offered.value
    if (!turn || !target || keeping.value || status.value === 'working') return
    // A change that waits for an addition is kept with it, never alone.
    const requested = changes.value.filter(change => ids === undefined || ids.includes(change.id))
    const kept = requested.filter((change) => {
      const needed = builderAssistantNeeds(change, changes.value)
      return !needed || requested.some(other => other.id === needed.id)
    })
    if (kept.length === 0) return
    keeping.value = true
    keepRefused.value = false
    try {
      const saved = await autosave.keepFromAssistant(turn.documentKey, () => {
        const copy = editor.opened[turn.documentKey]?.copy
        if (!copy || stale.value || asked.value !== turn) return false
        const next = applyBuilderAssistantChanges(copy, target, kept)
        // Only a change that took effect is done with: a node that cannot go where the proposal puts it (into its own subtree, say) stays on offer.
        const stuck = (change: BuilderAssistantChange) => change.kind === 'added'
          ? false
          : change.kind === 'moved' && findBuilderNode(next.draft, change.nodeId) !== undefined && builderNodePosition(next, change.nodeId)?.parentId !== change.parentId
        settled.value = new Set([...settled.value, ...kept.filter(change => !stuck(change)).map(change => change.id)])
        // A Keep that changes nothing (a move into a node's own subtree, a node already gone) must not mark the person's next save as the assistant's.
        if (sameWorkingCopy(copy, next)) return false
        editor.change(turn.documentKey, next)
        // What was kept is the person's now: it does not make the rest out of date.
        asked.value = { ...turn, snapshot: builderAssistantSnapshot(next, turn.nodeId) }
        return true
      })
      keepRefused.value = !saved
    }
    finally {
      keeping.value = false
    }
    if (changes.value.length === 0) dropResult()
  }

  /** Lets go of the changes `ids` names (every one left when none are named), and of what waits for an addition among them: they are not applied. */
  function undo(ids?: readonly string[]): void {
    const named = changes.value.filter(change => ids === undefined || ids.includes(change.id)).map(change => change.id)
    // What waits for an addition that is let go of goes with it.
    const left = builderAssistantWithDependents(named, changes.value)
    settled.value = new Set([...settled.value, ...left])
    if (changes.value.length === 0) dropResult()
  }

  /** Lets go of the ideas. */
  function discard(): void {
    dropResult()
  }

  return {
    state,
    stateFailed,
    available,
    open,
    focusRequests,
    wholePage,
    messages,
    status,
    failure,
    asked,
    ideas,
    chosen,
    changes,
    preview,
    stale,
    working,
    keeping,
    keepRefused,
    load,
    show,
    ask,
    stop,
    reset,
    retryOnCurrent,
    choose,
    keep,
    undo,
    discard,
  }
})
