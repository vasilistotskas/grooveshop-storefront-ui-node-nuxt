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

/** A design being read into a plan, or to be read again: the page it is for, and what it was sent as. */
interface BuilderAssistantDesign {
  documentKey: string
  reference: BuilderReference
  message: string
}

/** The plan of a page. */
interface BuilderAssistantPlanFor {
  documentKey: string
  plan: BuilderAssistantPlan
}

/** What a refusal of our own server says, by its status: it has no code. */
const ROUTE_REFUSALS: Readonly<Record<number, BuilderAssistantErrorCode>> = { 401: 'session_expired', 413: 'turn_too_large' }

/** A section of a plan under review, told apart from another of its type by its id. */
export type BuilderAssistantPlanSection = BuilderAssistantPlan['sections'][number] & { id: string }

/** A plan the person looks at before anything is built: they take sections out and move them. */
export interface BuilderAssistantPlanReview extends Omit<BuilderAssistantPlan, 'sections'> {
  documentKey: string
  sections: BuilderAssistantPlanSection[]
  /** How many messages the conversation had when the plan came: what follows them are builds that came to nothing. */
  after: number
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
 * A page can also be planned from a design the person gives (`readDesign`):
 * the assistant answers a plan, the person reviews it (`review`), and
 * `buildPlan` asks for the changes that make it, which are kept or undone as
 * any other. The design is let go once it is read; the plan the person
 * confirmed goes with every later ask about that page.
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
  /** The design the person puts together for the open page, and whether the panel shows it: here, so that closing the panel loses none of it. */
  const given = markRaw(useBuilderReference())
  const giving = ref(false)
  /** The design the last turn read, while it has given no plan: what a retry sends again. */
  const design = shallowRef<BuilderAssistantDesign>()
  const review = shallowRef<BuilderAssistantPlanReview>()
  const confirmed = shallowRef<BuilderAssistantPlanFor>()
  /** The ids of the changes the person kept or undid: they are not offered again. */
  const settled = ref<ReadonlySet<string>>(new Set())
  const keeping = ref(false)
  /** The last Keep did nothing because the person's own earlier edits were not saved. */
  const keepRefused = ref(false)
  let controller: AbortController | undefined

  /** Why nothing can be asked, when so: the store has no AI profile, or this month's budget is used up. */
  const blocked = computed<'noProfile' | 'budget' | undefined>(() => {
    if (!state.value) return undefined
    if (!state.value.available) return 'noProfile'
    return state.value.budget.exhausted ? 'budget' : undefined
  })
  /** Whether a page can be planned from a design now: not without an AI profile, nor once the month's budget is used up. */
  const readsDesigns = computed(() => editor.canEdit && state.value !== undefined && !blocked.value)
  /** The one rule every turn passes, whatever it asks for: an ask, a design to read, a plan to build, any of them again. */
  const canAsk = computed(() => readsDesigns.value && status.value !== 'working')

  /** The copy the editor holds of the document the last ask was about. */
  const current = computed(() => asked.value && editor.opened[asked.value.documentKey]?.copy)
  /** What the assistant offers now: the idea being previewed, or its latest proposal. */
  const offered = computed(() => ideas.value ? ideas.value[chosen.value] : proposal.value)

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
    const copy = applyBuilderAssistantChanges(ask.documentKey, current.value, offered.value, changes.value)
    const touched = new Set(builderAssistantChangedNodes(changes.value))
    const sections = copy.draft.order.filter(id => builderSubtreeIds(copy.draft, id).some(node => touched.has(node)))
    return { documentKey: ask.documentKey, copy, sections }
  })

  /** The page whose turn, plan or changes a new conversation would take with it, while there is one. */
  const unfinished = computed(() => {
    if (working.value) return working.value.documentKey
    if (review.value) return review.value.documentKey
    return changes.value.length > 0 || ideas.value ? asked.value?.documentKey : undefined
  })

  /** The node the assistant is working on, or the page it reads a design for, while it does. */
  const working = computed<BuilderAssistantScope | undefined>(() => {
    if (status.value !== 'working') return undefined
    return design.value ? { documentKey: design.value.documentKey, nodeId: null } : asked.value
  })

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
    giving.value = false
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
    dropDesign()
    dropResult()
  }

  /** Lets go of the design being put together. */
  function dropGiven(): void {
    giving.value = false
    given.clear()
  }

  /** Lets go of a design and of the plan read off it, whatever the person made of it. */
  function dropDesign(): void {
    design.value = undefined
    review.value = undefined
    confirmed.value = undefined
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

  async function refusal(response: Response, signal: AbortSignal): Promise<void> {
    const body = ZodBuilderAssistantRefusal.safeParse(await response.json().catch(() => undefined))
    // The turn was let go while its answer was read: another may have started.
    if (signal.aborted) return
    const code = body.success ? body.data.code : ROUTE_REFUSALS[response.status] ?? 'turn_failed'
    const retryAfter = Number(response.headers.get('Retry-After')) || undefined
    fail({ code, message: body.success ? body.data.error : undefined, retryAfter }, body.success ? body.data.resetsAt : undefined)
  }

  /**
   * One turn: `text` said in the person's name, sent to `url` with `body`,
   * and the answer's stream read to its end into this store. Answers the
   * plan of a design that was read.
   */
  async function converse(text: string, url: string, body: BuilderAssistantRequest | BuilderAssistantPlanRequest): Promise<BuilderAssistantPlan | undefined> {
    const assistantId = crypto.randomUUID()
    failure.value = undefined
    keepRefused.value = false
    dropResult()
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
    let planned: BuilderAssistantPlan | undefined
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
        case 'plan':
          planned = message.data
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
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: run.signal,
      })
      if (!response.ok || !response.body) {
        await refusal(response, run.signal)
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
      else if (!done || malformed || (body.mode === 'plan' && !planned)) {
        // A stream that ended without `done` was cut off, one whose events did not parse cannot be trusted, and a design read without a plan was not read.
        fail({ code: 'turn_failed' })
      }
      else if (planned && !planned.sections.every(({ type }) => builderEditorBlocks.has(type))) {
        // A section this editor cannot name is one the person cannot agree to.
        fail({ code: 'plan_invalid' })
      }
      else {
        return planned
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

  /**
   * Asks the assistant. The document and the node are read now, so the
   * answer is judged against what the editor held at this moment.
   */
  async function ask(message: string, scope: BuilderAssistantScope, mode: BuilderAssistantMode = 'change'): Promise<void> {
    const text = message.trim()
    const document = editor.opened[scope.documentKey]
    if (!text || !document || review.value || !canAsk.value) return
    const turns = history()
    design.value = undefined
    asked.value = { ...scope, message: text, mode, base: document.copy, snapshot: builderAssistantSnapshot(document.copy, scope.nodeId) }
    await converse(text, '/api/builder/assistant', {
      documentKey: scope.documentKey,
      document: { draft: document.copy.draft, i18n: document.copy.i18n },
      nodeId: scope.nodeId,
      mode,
      message: text,
      history: turns,
      locale: $i18n.locale.value,
      ...(mode === 'change' && confirmed.value?.documentKey === scope.documentKey && { plan: confirmed.value.plan }),
    })
  }

  /**
   * Has the assistant read a design into a plan for `documentKey`, which
   * `review` then holds. Nothing is written, and whatever happens the page is
   * as it was: a failure keeps the design, so `retryOnCurrent` reads it again
   * for the same page. So does a store that can ask nothing now: whoever hands
   * a design over between turns may let go of it, and the panel says why it
   * was not read.
   */
  async function readDesign(documentKey: string, reference: BuilderReference, message: string): Promise<void> {
    if (status.value === 'working') return
    dropDesign()
    asked.value = undefined
    const reading = { documentKey, reference, message }
    design.value = reading
    if (!canAsk.value) {
      fail({ code: blocked.value === 'budget' ? 'budget_exhausted' : 'assistant_unavailable' })
      return
    }
    const plan = await converse(message, '/api/builder/assistant/plan', { documentKey, mode: 'plan', message, references: reference, locale: $i18n.locale.value })
    // Another conversation started meanwhile.
    if (design.value !== reading) return
    if (plan) review.value = { documentKey, after: messages.value.length, ...plan, sections: plan.sections.map(section => ({ ...section, id: crypto.randomUUID() })) }
    // Read, or stopped by the person: the pictures are let go.
    if (!failure.value) design.value = undefined
  }

  /** Changes the plan under review: its sections as the person left them. */
  function planSections(sections: BuilderAssistantPlanSection[]): void {
    if (review.value) review.value = { ...review.value, sections }
  }

  /** Lets go of the plan under review, with the builds of it that came to nothing: nothing of it is asked again. */
  function cancelPlan(): void {
    if (!review.value) return
    messages.value = messages.value.slice(0, review.value.after)
    failure.value = undefined
    asked.value = undefined
    dropDesign()
  }

  /**
   * Asks for the changes that build the reviewed plan. The plan comes back to
   * be reviewed when nothing came of it, so it can be cut down and built again.
   */
  async function buildPlan(message: string): Promise<void> {
    const reviewed = review.value
    if (!reviewed || reviewed.sections.length === 0 || !canAsk.value || !editor.opened[reviewed.documentKey]) return
    const { documentKey, sections, after, ...rest } = reviewed
    const plan = { documentKey, plan: { ...rest, sections: sections.map(({ id: _, ...section }) => section) } }
    review.value = undefined
    confirmed.value = plan
    messages.value = messages.value.slice(0, after)
    await ask(message, { documentKey, nodeId: null })
    if (confirmed.value === plan && !proposal.value) review.value = reviewed
  }

  /** Asks again, on the copy the editor holds now, in place of a result that went out of date; or reads again the design that gave no plan. */
  async function retryOnCurrent(): Promise<void> {
    const unread = design.value
    const last = asked.value
    if (!canAsk.value || review.value || (!unread && !last)) return
    const lastUser = messages.value.findLastIndex(message => message.role === 'user')
    messages.value = messages.value.slice(0, Math.max(lastUser, 0))
    if (unread) await readDesign(unread.documentKey, unread.reference, unread.message)
    else if (last) await ask(last.message, last, last.mode)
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
        const next = applyBuilderAssistantChanges(turn.documentKey, copy, target, kept)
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
    blocked,
    readsDesigns,
    canAsk,
    open,
    focusRequests,
    wholePage,
    messages,
    status,
    failure,
    asked,
    given,
    giving,
    design,
    review,
    ideas,
    chosen,
    changes,
    preview,
    stale,
    working,
    unfinished,
    keeping,
    keepRefused,
    load,
    show,
    ask,
    dropGiven,
    readDesign,
    planSections,
    cancelPlan,
    buildPlan,
    stop,
    reset,
    retryOnCurrent,
    choose,
    keep,
    undo,
    discard,
  }
})
