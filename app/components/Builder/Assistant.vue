<script lang="ts" setup>
import type { ButtonProps } from '@nuxt/ui'
import { DEFAULT_LOCALE } from '~~/i18n/locales'

/**
 * The editor's AI assistant, in the settings pane beside the settings (and
 * in the same drawer on a narrow screen): what it can be asked about the
 * selection, the conversation, and the changes it proposes field by field,
 * each kept or undone by the person. The page shows what keeping would make
 * (`Builder/Canvas.vue`); nothing is written until Keep.
 */
const { t, locale } = useStoreI18n('components/Builder/Assistant')
const assistant = useBuilderAssistantStore()
const brandGuide = useBuilderBrandGuideStore()
const editor = useBuilderEditorStore()
const tenantStore = useTenantStore()
const { selection } = useBuilderSelection()
const { documentKey, openDocument, openPanel } = useBuilderEditorView()
const { documentLabel, nodeLabel, settingLabel, documentSettingLabel, designAsk } = useBuilderLabels()

onMounted(() => {
  void brandGuide.ensureLoaded()
})

function openBrandVoice(): void {
  assistant.open = false
  void openPanel('brand-voice')
}

const root = useTemplateRef<HTMLElement>('root')
const input = ref('')

const aboutPage = computed(() => assistant.wholePage || !selection.value)

/** What an ask is about: the selected node, or the open page (`nodeId: null`) when none is or the person chose the page. */
const scope = computed<BuilderAssistantScope>(() => selection.value && !aboutPage.value
  ? { documentKey: selection.value.documentKey, nodeId: selection.value.nodeId }
  : { documentKey: documentKey.value, nodeId: null })
const pageLabel = computed(() => documentLabel(documentKey.value))
const scopeItems = computed(() => [
  { label: selection.value?.label ?? '', value: 'section', icon: 'i-lucide-crosshair' },
  { label: t('scope.page'), value: 'page', icon: 'i-lucide-file-text' },
])
const scopeValue = computed({
  get: () => aboutPage.value ? 'page' : 'section',
  set: (value: string) => { assistant.wholePage = value === 'page' },
})

const asks = computed(() => {
  if (aboutPage.value) return builderAssistantPageAsks(tenantStore.isMultilingual)
  const current = selection.value
  const document = current && editor.opened[current.documentKey]
  const node = current && document ? findBuilderNode(document.copy.draft, current.nodeId) : undefined
  const definition = node && builderEditorBlocks.get(builderBlockType(node))
  const part = current && document ? builderStaticPart(document.copy, current.nodeId, builderEditorBlocks) : undefined
  return definition ? builderAssistantAsks(definition, tenantStore.schemaName, part) : []
})

const state = computed(() => assistant.state)
const blocked = computed(() => assistant.blocked)
const renewsOn = computed(() => state.value ? builderAssistantRenewalDate(state.value.budget.resetsAt, locale.value) : '')

const working = computed(() => assistant.status === 'working')
const status = computed(() => working.value ? 'streaming' : assistant.failure ? 'error' : 'ready')
const reviewing = computed(() => !working.value && assistant.changes.length > 0)
const stale = computed(() => assistant.stale && assistant.changes.length > 0)
/**
 * Whether the document the changes are for is one the editor shows now: the
 * open page and the section groups and theme around it. Keep writes THAT
 * document, so it is offered only while the person looks at it.
 */
const inView = computed(() => !assistant.asked || editor.documentsWith(documentKey.value).includes(assistant.asked.documentKey))
const elsewhere = computed(() => assistant.asked && !inView.value ? documentLabel(assistant.asked.documentKey) : undefined)
const ideas = computed(() => assistant.ideas)

function send(text: string, mode: BuilderAssistantMode = 'change'): void {
  const message = text.trim()
  if (!message || blocked.value || working.value) return
  input.value = ''
  void assistant.ask(message, scope.value, mode)
}

/** A design to plan the open page from, while the person puts it together. */
const reference = assistant.given
const choosing = computed(() => assistant.giving && assistant.readsDesigns)
const planReview = useTemplateRef('planReview')
/** Whether the plan is for the page the editor shows: it is built only while the person looks at it. */
const planInView = computed(() => assistant.review?.documentKey === documentKey.value)
/** Whether a design can be given now: not while something waits for the person's answer. */
const canGiveDesign = computed(() => assistant.readsDesigns && !working.value && !reviewing.value && !assistant.review)

/** Puts the keyboard in the prompt, or on the plan that stands in its place. */
async function focusPrompt(): Promise<void> {
  await nextTick()
  const prompt = root.value?.querySelector('textarea')
  if (prompt) prompt.focus()
  else planReview.value?.focus()
}

async function openDesign(): Promise<void> {
  assistant.giving = true
  await nextTick()
  root.value?.querySelector<HTMLElement>('[data-design] [role="button"]')?.focus()
}

function closeDesign(): void {
  assistant.dropGiven()
  void focusPrompt()
}

async function sendDesign(): Promise<void> {
  const page = documentKey.value
  const prepared = await reference.prepare()
  // The files stay where another turn, a plan or proposed changes arrived meanwhile.
  if (!prepared || !canGiveDesign.value) return
  closeDesign()
  await assistant.readDesign(page, prepared, designAsk('read'))
}

function buildPlan(): void {
  void assistant.buildPlan(designAsk('build'))
  void focusPrompt()
}

function cancelPlan(): void {
  assistant.cancelPlan()
  void focusPrompt()
}

// The plan takes the prompt's place: whoever was in the panel goes on from its title (`Builder/Editor.vue` tells anybody else).
watch(() => assistant.review !== undefined, async (arrived) => {
  if (!arrived || !root.value?.contains(document.activeElement)) return
  await nextTick()
  planReview.value?.focus()
})

/** An ask's own words are what the assistant receives, as the shopping chat's suggestions are. */
const ask = (key: string, mode: BuilderAssistantMode) => send(t(`asks.${key}.message`), mode)

// The shortcut and the buttons that open the assistant put the cursor in its prompt. The panel may
// mount after them, and after the plan of a new page came.
watch(() => assistant.focusRequests, () => {
  void focusPrompt()
})
onMounted(focusPrompt)

const TOOLS: Record<string, { icon: string, key: string }> = {
  get_page: { icon: 'i-lucide-file-search', key: 'read' },
  list_blocks: { icon: 'i-lucide-layout-grid', key: 'catalogue' },
  get_block: { icon: 'i-lucide-layout-grid', key: 'catalogue' },
  find_link_targets: { icon: 'i-lucide-link', key: 'links' },
  find_media: { icon: 'i-lucide-images', key: 'media' },
  add_section: { icon: 'i-lucide-plus', key: 'add' },
  update_section: { icon: 'i-lucide-pencil-line', key: 'update' },
  move_section: { icon: 'i-lucide-arrow-down-up', key: 'move' },
  remove_section: { icon: 'i-lucide-trash-2', key: 'remove' },
  set_texts: { icon: 'i-lucide-languages', key: 'texts' },
  propose_page_plan: { icon: 'i-lucide-images', key: 'design' },
  offer_ideas: { icon: 'i-lucide-lightbulb', key: 'ideas' },
}
const toolMeta = (name: string) => TOOLS[name] ?? { icon: 'i-lucide-cog', key: 'generic' }

/** The last assistant message is empty while the model thinks: until a step or a word arrives the panel says it is working. */
const thinking = computed(() => {
  const last = assistant.messages.at(-1)
  return working.value && last?.role === 'assistant' && last.text === '' && last.tools.length === 0
})

/** A node of the document the ask was about, from the copy it was sent as or the one the assistant answered. */
function nodeOf(nodeId: string): BuilderNode | undefined {
  const turn = assistant.asked
  return turn && (findBuilderNode(turn.base.draft, nodeId) ?? (assistant.preview ? findBuilderNode(assistant.preview.copy.draft, nodeId) : undefined))
}

/** What it is called. */
function nodeName(nodeId: string): string {
  const node = nodeOf(nodeId)
  return node ? nodeLabel(node) : nodeId
}

/** Its block's type, whose own names its settings go by. */
function nodeType(nodeId: string): string {
  const node = nodeOf(nodeId)
  return node ? builderBlockType(node) : ''
}

interface ReviewLine {
  /** The language the text is in; none for a setting that is the same in every language. */
  locale?: string
  text: string
}

interface ReviewRow {
  id: string
  title: string
  /** What the setting held before, in the store's default language; shown struck out. */
  before?: string
  /** What it holds after, in every language the assistant wrote it in. */
  lines: ReviewLine[]
  /** The name of the addition this change waits for, while that one is not kept. */
  needs?: string
}

const rows = computed<ReviewRow[]>(() => assistant.changes.map((change) => {
  const needed = builderAssistantNeeds(change, assistant.changes)
  return { ...rowOf(change), ...(needed && { needs: nodeName(needed.nodeId) }) }
}))

function rowOf(change: BuilderAssistantChange): ReviewRow {
  const own = change.kind === 'setting' ? change.nodeId === assistant.asked?.nodeId : true
  switch (change.kind) {
    case 'setting': {
      const label = change.nodeId === BUILDER_DOCUMENT_NODE_ID ? documentSettingLabel(change.name) : settingLabel(nodeType(change.nodeId), change.name)
      const after = builderAssistantDisplay(change.after)
      const lines: ReviewLine[] = [
        ...(after ? [{ locale: change.translatable ? DEFAULT_LOCALE : undefined, text: after }] : []),
        ...change.translations.flatMap(({ locale: language, after: slice }) => {
          const text = builderAssistantSliceDisplay(slice, change.name)
          return text ? [{ locale: language, text }] : []
        }),
      ]
      return {
        id: change.id,
        title: own || change.nodeId === BUILDER_DOCUMENT_NODE_ID ? label : `${nodeName(change.nodeId)} · ${label}`,
        before: builderAssistantDisplay(change.before),
        lines: lines.length > 0 ? lines : [{ locale: change.translatable ? DEFAULT_LOCALE : undefined, text: t('review.cleared') }],
      }
    }
    case 'visibility':
      return { id: change.id, title: t(change.hidden ? 'review.hidden' : 'review.shown', { name: nodeName(change.nodeId) }), lines: [] }
    case 'moved':
      return { id: change.id, title: t('review.moved', { name: nodeName(change.nodeId) }), lines: [] }
    case 'added':
      return { id: change.id, title: t('review.added', { name: nodeName(change.nodeId) }), lines: [] }
    case 'removed':
      return { id: change.id, title: t('review.removed', { name: nodeName(change.nodeId) }), lines: [] }
    case 'order':
      return {
        id: change.id,
        title: t('review.order', { name: change.parentId ? nodeName(change.parentId) : t('review.page') }),
        before: change.before.map(nodeName).join(' → '),
        lines: [{ text: change.after.map(nodeName).join(' → ') }],
      }
  }
}

const ideaItems = computed(() => (ideas.value ?? []).map((idea, index) => ({
  value: String(index),
  label: idea.title,
  description: idea.summary,
})))

const isErrorCode = (code: string): code is BuilderAssistantErrorCode => BUILDER_ASSISTANT_ERROR_CODES.some(known => known === code)

/** Why the last turn gave nothing, in the editor's words for a code it knows and in the gateway's for the rest. */
const failureText = computed(() => {
  const failure = assistant.failure
  if (!failure) return undefined
  if (!isErrorCode(failure.code)) return failure.message ?? t('error.codes.turn_failed')
  if (failure.code === 'rate_limited') {
    return failure.retryAfter ? t('error.rateLimited', { when: retryWhen(failure.retryAfter, locale.value) }) : t('error.rateLimitedSoon')
  }
  // Who may choose the store's model is given the way to it (`failureActions`); anyone else, whom to ask.
  if (failure.code === 'reference_unreadable') return t(state.value?.settingsUrl ? 'error.unreadable.manage' : 'error.unreadable.ask')
  // The gateway names the file and the limit; what to do about it is the editor's.
  if (failure.code === 'reference_rejected') return `${failure.message ?? ''} ${t('error.codes.reference_rejected')}`.trim()
  return t(`error.codes.${failure.code}`)
})
/** Refusals that asking the same again cannot change. */
const FINAL_CODES: readonly string[] = ['session_expired', 'cannot_edit', 'assistant_unavailable', 'budget_exhausted', 'bad_request', 'turn_too_large', 'reference_rejected', 'reference_unreadable'] satisfies BuilderAssistantErrorCode[]

/** What the person can do about it from here. */
const failureActions = computed<ButtonProps[]>(() => {
  const code = assistant.failure?.code ?? ''
  // The budget came back since: what it stopped can be asked again.
  const final = FINAL_CODES.includes(code) && !(code === 'budget_exhausted' && assistant.canAsk)
  const look = { color: 'error', variant: 'outline', size: 'xs' } as const
  return [
    // A plan that did not get built is back under review, with its own button to build it.
    ...(final || assistant.review ? [] : [{ ...look, label: t('error.retry'), icon: 'i-lucide-rotate-ccw', onClick: assistant.retryOnCurrent }]),
    ...(code === 'turn_too_large' ? [{ ...look, label: t('new'), icon: 'i-lucide-square-pen', onClick: assistant.reset }] : []),
    ...(code === 'reference_unreadable' && state.value?.settingsUrl ? [{ ...look, label: t('noProfile.action'), icon: 'i-lucide-external-link', to: state.value.settingsUrl, target: '_blank' as const }] : []),
    ...(assistant.design && canGiveDesign.value ? [{ ...look, label: t('design.another'), icon: 'i-lucide-images', onClick: openDesign }] : []),
  ]
})
</script>

<template>
  <div
    ref="root"
    data-builder-assistant
    class="flex h-full min-h-0 flex-col"
  >
    <div
      class="flex shrink-0 items-center gap-2 border-b border-default px-4 py-2"
    >
      <URadioGroup
        v-if="selection"
        v-model="scopeValue"
        :items="scopeItems"
        :legend="t('scope.label')"
        orientation="horizontal"
        variant="table"
        indicator="hidden"
        size="xs"
        color="neutral"
        class="min-w-0"
        :ui="{ legend: 'sr-only', item: 'min-w-0', label: 'truncate' }"
      />
      <UBadge
        v-else
        icon="i-lucide-file-text"
        :label="pageLabel"
        color="neutral"
        variant="subtle"
        class="min-w-0"
        :ui="{ label: 'truncate' }"
      />
      <UTooltip
        v-if="assistant.readsDesigns"
        :text="t('design.start')"
      >
        <UButton
          icon="i-lucide-images"
          color="neutral"
          variant="ghost"
          size="sm"
          class="ms-auto"
          :aria-label="t('design.start')"
          :disabled="!canGiveDesign || choosing"
          @click="openDesign"
        />
      </UTooltip>
      <UTooltip :text="t('new')">
        <UButton
          icon="i-lucide-square-pen"
          color="neutral"
          variant="ghost"
          size="sm"
          :class="assistant.readsDesigns ? '' : 'ms-auto'"
          :aria-label="t('new')"
          :disabled="assistant.messages.length === 0"
          @click="assistant.reset"
        />
      </UTooltip>
    </div>

    <div
      class="
        flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4
        *:shrink-0
      "
    >
      <UEmpty
        v-if="assistant.stateFailed && !state"
        icon="i-lucide-cloud-off"
        variant="naked"
        class="flex-1"
        :title="t('unreachable.title')"
        :description="t('unreachable.description')"
        :actions="[{ label: t('unreachable.retry'), color: 'neutral', variant: 'outline', onClick: assistant.load }]"
      />
      <UEmpty
        v-else-if="!state"
        loading
        variant="naked"
        class="flex-1"
        :title="t('loading')"
      />

      <UEmpty
        v-else-if="blocked === 'noProfile'"
        icon="i-lucide-bot"
        variant="naked"
        class="flex-1"
        :title="t('noProfile.title')"
        :description="state.settingsUrl ? t('noProfile.manage') : t('noProfile.ask')"
        :actions="state.settingsUrl ? [{ label: t('noProfile.action'), icon: 'i-lucide-external-link', color: 'neutral', variant: 'outline', to: state.settingsUrl, target: '_blank' }] : []"
      />

      <template v-else>
        <UAlert
          v-if="blocked === 'budget'"
          icon="i-lucide-calendar-clock"
          color="warning"
          variant="subtle"
          :title="t('budget.title')"
          :description="t('budget.description', { date: renewsOn })"
          :actions="[{ label: t('unreachable.retry'), color: 'warning', variant: 'outline', size: 'xs', icon: 'i-lucide-rotate-ccw', onClick: assistant.load }]"
        />

        <div
          v-if="assistant.messages.length === 0 && blocked !== 'budget' && !choosing"
          class="
            flex flex-1 flex-col items-center justify-center gap-4 text-center
          "
        >
          <UAvatar
            icon="i-lucide-sparkles"
            size="xl"
          />
          <div>
            <p class="font-semibold">
              {{ t('empty.title') }}
            </p>
            <p class="mt-1 text-sm text-muted">
              {{ aboutPage ? t('empty.page') : t('empty.description') }}
            </p>
          </div>
          <div
            v-if="asks.length > 0 || (aboutPage && canGiveDesign)"
            class="flex flex-col items-stretch gap-2 self-stretch"
          >
            <UButton
              v-if="aboutPage && canGiveDesign"
              icon="i-lucide-images"
              :label="t('design.start')"
              color="neutral"
              variant="outline"
              class="justify-start"
              @click="openDesign"
            />
            <UButton
              v-for="item in asks"
              :key="item.key"
              :icon="item.icon"
              :label="t(`asks.${item.key}.label`)"
              color="neutral"
              variant="outline"
              class="justify-start"
              @click="() => ask(item.key, item.mode)"
            />
          </div>
        </div>

        <template v-for="message in assistant.messages">
          <UChatMessage
            v-if="message.role === 'user'"
            :id="message.id"
            :key="message.id"
            role="user"
            :parts="[{ type: 'text', text: message.text }]"
            side="right"
            variant="soft"
          />
          <div
            v-else
            :key="message.id"
            class="flex flex-col gap-2"
          >
            <UChatTool
              v-for="(tool, index) in message.tools"
              :key="index"
              :text="t(`tools.${toolMeta(tool.name).key}`)"
              :icon="toolMeta(tool.name).icon"
              :loading="tool.status === 'running'"
              :streaming="tool.status === 'running'"
              :error="tool.status === 'error'"
            />
            <UChatMessage
              v-if="message.text !== ''"
              :id="message.id"
              role="assistant"
              :parts="[{ type: 'text', text: message.text }]"
              icon="i-lucide-sparkles"
              variant="naked"
            />
          </div>
        </template>

        <p
          v-if="thinking"
          role="status"
          class="text-sm"
        >
          <UChatShimmer :text="t('working')" />
        </p>

        <UAlert
          v-if="assistant.failure && failureText"
          icon="i-lucide-circle-alert"
          color="error"
          variant="subtle"
          :title="assistant.design ? t('design.failed') : t('error.title')"
          :description="failureText"
          :actions="failureActions"
        />

        <section
          v-if="choosing"
          data-design
          class="flex flex-col gap-3"
          :aria-label="t('design.start')"
        >
          <div>
            <h3 class="text-sm font-medium">
              {{ t('design.title', { page: pageLabel }) }}
            </h3>
            <p class="mt-1 text-xs text-muted">
              {{ t('design.description') }}
            </p>
          </div>
          <BuilderReferenceField :reference="reference" />
        </section>

        <template v-if="assistant.review">
          <UAlert
            v-if="!planInView"
            icon="i-lucide-file-symlink"
            color="info"
            variant="subtle"
            :title="t('plan.elsewhere', { page: documentLabel(assistant.review.documentKey) })"
            :description="t('plan.elsewhereHelp')"
            :actions="[{ label: t('elsewhere.open', { page: documentLabel(assistant.review.documentKey) }), color: 'info', variant: 'outline', size: 'xs', onClick: () => openDocument(assistant.review!.documentKey) }]"
          />
          <BuilderPlanReview
            ref="planReview"
            :review="assistant.review"
            @change="assistant.planSections"
          />
        </template>

        <UAlert
          v-if="stale"
          icon="i-lucide-history"
          color="warning"
          variant="subtle"
          :title="t('stale.title')"
          :description="t('stale.description')"
          :actions="[{ label: t('stale.retry'), color: 'warning', variant: 'solid', icon: 'i-lucide-rotate-ccw', size: 'xs', onClick: assistant.retryOnCurrent }]"
        />

        <UAlert
          v-if="elsewhere && reviewing"
          icon="i-lucide-file-symlink"
          color="info"
          variant="subtle"
          :title="t('elsewhere.title', { page: elsewhere })"
          :description="t('elsewhere.description')"
          :actions="[{ label: t('elsewhere.open', { page: elsewhere }), color: 'info', variant: 'outline', size: 'xs', onClick: () => openDocument(assistant.asked!.documentKey) }]"
        />

        <UAlert
          v-if="assistant.keepRefused"
          role="status"
          icon="i-lucide-cloud-off"
          color="warning"
          variant="subtle"
          :title="t('unsaved.title')"
          :description="t('unsaved.description')"
        />

        <URadioGroup
          v-if="ideas && ideas.length > 0"
          :model-value="String(assistant.chosen)"
          :items="ideaItems"
          :legend="t('ideas.group')"
          variant="card"
          indicator="hidden"
          :disabled="stale || assistant.keeping"
          :ui="{ legend: 'sr-only', fieldset: 'gap-3', item: 'shrink-0 p-3', wrapper: `
            min-w-0 flex-1 items-stretch text-start
          ` }"
          @update:model-value="(value: string) => assistant.choose(Number(value))"
        >
          <template #label="{ item }">
            <span class="flex items-center gap-2">
              <span class="text-sm font-medium">{{ item.label }}</span>
              <UBadge
                v-if="String(assistant.chosen) === item.value && !stale"
                icon="i-lucide-eye"
                :label="t('ideas.previewing')"
                color="warning"
                variant="subtle"
                size="sm"
                class="ms-auto"
              />
            </span>
          </template>
        </URadioGroup>

        <ul
          v-else-if="rows.length > 0"
          class="flex flex-col gap-2"
          :class="stale ? 'opacity-60' : ''"
          :aria-label="t('review.group')"
        >
          <li
            v-for="(row, index) in rows"
            :key="row.id"
            class="flex flex-col gap-2 rounded-md p-3 ring ring-default"
          >
            <div class="flex items-center gap-2">
              <UBadge
                :label="String(index + 1)"
                size="sm"
                class="size-5 justify-center rounded-full"
              />
              <span class="min-w-0 truncate text-sm font-medium">{{ row.title }}</span>
              <UBadge
                v-if="stale"
                :label="t('stale.badge')"
                color="warning"
                variant="subtle"
                size="sm"
                class="ms-auto"
              />
            </div>
            <p
              v-if="row.before"
              class="text-xs text-muted line-through"
            >
              {{ row.before }}
            </p>
            <p
              v-for="line in row.lines"
              :key="line.locale ?? 'all'"
              class="flex items-start gap-2 text-sm"
            >
              <UBadge
                v-if="line.locale"
                :label="line.locale.toUpperCase()"
                color="neutral"
                variant="subtle"
                size="sm"
              />
              {{ line.text }}
            </p>
            <p
              v-if="row.needs && !stale"
              class="text-xs text-muted"
            >
              {{ t('review.needs', { name: row.needs }) }}
            </p>
            <div
              v-if="!stale"
              class="flex justify-end gap-2"
            >
              <UButton
                :label="t('review.undo')"
                color="neutral"
                variant="outline"
                size="xs"
                :disabled="assistant.keeping"
                @click="() => assistant.undo([row.id])"
              />
              <UButton
                :label="t('review.keep')"
                size="xs"
                :loading="assistant.keeping"
                :disabled="!inView || Boolean(row.needs)"
                @click="() => assistant.keep([row.id])"
              />
            </div>
          </li>
        </ul>
      </template>
    </div>

    <div
      v-if="reviewing && !stale"
      class="
        flex shrink-0 flex-col gap-2 border-t border-default bg-elevated/50 px-4
        py-3
      "
    >
      <p class="text-xs text-muted">
        {{ ideas ? t('ideas.hint') : t('review.hint') }}
      </p>
      <div class="flex gap-2">
        <UButton
          :label="ideas ? t('ideas.discard') : t('review.undoAll')"
          color="neutral"
          variant="outline"
          size="sm"
          block
          class="flex-1"
          :disabled="assistant.keeping"
          @click="() => ideas ? assistant.discard() : assistant.undo()"
        />
        <UButton
          :label="ideas ? t('ideas.keep') : t('review.keepAll')"
          icon="i-lucide-check"
          size="sm"
          block
          class="flex-1"
          :loading="assistant.keeping"
          :disabled="!inView"
          @click="() => assistant.keep()"
        />
      </div>
    </div>

    <div
      v-if="choosing || assistant.review"
      class="
        flex shrink-0 gap-2 border-t border-default bg-elevated/50 px-4 py-3
      "
    >
      <UButton
        :label="t('design.cancel')"
        color="neutral"
        variant="outline"
        size="sm"
        block
        class="flex-1"
        @click="() => choosing ? closeDesign() : cancelPlan()"
      />
      <UButton
        v-if="choosing"
        :label="t('design.send')"
        icon="i-lucide-sparkles"
        size="sm"
        block
        class="flex-1"
        :loading="reference.busy.value"
        :disabled="reference.empty.value"
        @click="sendDesign"
      />
      <UButton
        v-else
        :label="t('plan.build')"
        icon="i-lucide-check"
        size="sm"
        block
        class="flex-1"
        :disabled="!assistant.canAsk || !planInView || editor.status !== 'ready' || assistant.review?.sections.length === 0"
        @click="buildPlan"
      />
    </div>

    <div
      v-else
      class="shrink-0 border-t border-default p-3"
    >
      <UChatPrompt
        v-model="input"
        :placeholder="blocked || !state ? t('blocked') : t('placeholder')"
        :status="status"
        :disabled="Boolean(blocked) || !state"
        :autofocus="false"
        variant="subtle"
        :rows="2"
        :maxrows="6"
        :maxlength="BUILDER_ASSISTANT_MESSAGE_MAX_LENGTH"
        @submit="() => send(input)"
      >
        <UChatPromptSubmit
          :status="status"
          :disabled="Boolean(blocked) || !state"
          @stop="assistant.stop"
          @reload="assistant.retryOnCurrent"
        />
      </UChatPrompt>
      <p
        v-if="!blocked && brandGuide.inUse"
        class="mt-2 flex items-center gap-1.5 text-xs text-muted"
      >
        <span>{{ t('brandVoice.uses') }}</span>
        <UButton
          variant="link"
          size="xs"
          color="neutral"
          class="p-0"
          :label="t('brandVoice.open')"
          @click="openBrandVoice"
        />
      </p>
      <p
        v-if="!blocked"
        class="
          mt-2 flex items-center gap-1.5 text-xs text-muted
          pointer-coarse:hidden
        "
      >
        <UKbd value="meta" />
        <UKbd value="k" />
        {{ t('shortcut') }}
      </p>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  new: Νέα συζήτηση
  loading: Φόρτωση του βοηθού…
  placeholder: Ρωτήστε ή ζητήστε μια αλλαγή…
  blocked: Ο βοηθός δεν είναι διαθέσιμος
  shortcut: για να ρωτήσετε από παντού
  brandVoice:
    uses: Χρησιμοποιεί τον οδηγό επωνυμίας σας
    open: Επεξεργασία
  working: Ο βοηθός δουλεύει…
  unreachable:
    title: Ο βοηθός δεν φορτώθηκε
    description: Δεν ήταν δυνατή η σύνδεση με το κατάστημα.
    retry: Δοκιμάστε ξανά
  empty:
    title: Τι θέλετε να αλλάξει;
    description: Ο βοηθός προτείνει αλλαγές στην ενότητα που διαλέξατε. Εσείς αποφασίζετε τι θα κρατήσετε.
    page: Ο βοηθός προτείνει αλλαγές σε όλες τις ενότητες της σελίδας. Η κεφαλίδα και το υποσέλιδο εμφανίζονται σε κάθε σελίδα· για αυτά, διαλέξτε μια ενότητά τους.
  scope:
    label: Τι αφορά η ερώτηση
    page: Όλη η σελίδα
  asks:
    pageReview:
      label: Έλεγχος της σελίδας
      message: Έλεγξε όλη τη σελίδα, ενότητα προς ενότητα, και διόρθωσε ό,τι βρεις, πρώτα τα πιο σημαντικά. Ορθογραφικά λάθη, κείμενα που δεν ταιριάζουν μεταξύ τους, κουμπιά χωρίς σύνδεσμο ή χωρίς κείμενο, εικόνες χωρίς περιγραφή.
    pageShorter:
      label: Πιο σύντομα κείμενα σε όλη τη σελίδα
      message: Κάνε τα κείμενα όλης της σελίδας πιο σύντομα και πιο εύκολα στην ανάγνωση, χωρίς να χαθεί κάτι σημαντικό.
    pageTranslate:
      label: Μεταφράσεις που λείπουν
      message: Βρες τα κείμενα της σελίδας που λείπουν σε κάποια γλώσσα του καταστήματος και γράψε τα σε αυτή.
    pageAltText:
      label: Περιγραφές για όλες τις εικόνες
      message: Γράψε περιγραφές για όλες τις εικόνες της σελίδας που δεν έχουν, σε κάθε γλώσσα του καταστήματος.
    shorter:
      label: Πιο σύντομο κείμενο
      message: Κάν' το πιο σύντομο.
    warmer:
      label: Πιο ζεστό ύφος
      message: Κάν' το πιο ζεστό στο ύφος.
    ideas:
      label: 3 ιδέες για αυτή την ενότητα
      message: Δώσε μου 3 ιδέες για αυτή την ενότητα.
    chooseImage:
      label: Επιλογή εικόνων από τη βιβλιοθήκη
      message: Διάλεξε κατάλληλες εικόνες από τη βιβλιοθήκη εικόνων για αυτή την ενότητα.
    altText:
      label: Περιγραφές εικόνων σε όλες τις γλώσσες
      message: Γράψε περιγραφές για τις εικόνες, σε κάθε γλώσσα του καταστήματος.
    link:
      label: Σύνδεσμος σε κατηγορία ή προϊόν
      message: Σύνδεσε αυτή την ενότητα με μια κατάλληλη κατηγορία ή ένα προϊόν.
    reorder:
      label: Νέα σειρά
      message: Πρότεινε μια καλύτερη σειρά για τα στοιχεία αυτής της ενότητας.
  tools:
    read: Διαβάζω τη σελίδα
    catalogue: Κοιτάζω τις διαθέσιμες ενότητες
    links: Ψάχνω προορισμούς για τον σύνδεσμο
    media: Ψάχνω στη βιβλιοθήκη εικόνων
    add: Προσθέτω ενότητα
    update: Αλλάζω την ενότητα
    move: Αλλάζω τη σειρά
    remove: Αφαιρώ ενότητα
    texts: Γράφω τα κείμενα σε όλες τις γλώσσες
    ideas: Σκέφτομαι ιδέες
    design: Διαβάζω το σχέδιο
    generic: Δουλεύω στη σελίδα
  design:
    start: Σελίδα από σχέδιο
    title: "Σχέδιο για: {page}"
    description: Ο βοηθός διαβάζει το σχέδιο και προτείνει τις ενότητες της σελίδας. Δεν φτιάχνεται τίποτα πριν εγκρίνετε το πλάνο.
    send: Διαβάστε το σχέδιο
    cancel: Ακύρωση
    failed: Το σχέδιο δεν διαβάστηκε
    another: Άλλο σχέδιο
  plan:
    build: Φτιάξτε τη σελίδα
    elsewhere: "Αυτό το πλάνο είναι για: {page}"
    elsewhereHelp: Ανοίξτε εκείνη τη σελίδα για να φτιαχτεί.
  error:
    title: Ο βοηθός δεν ολοκλήρωσε την αλλαγή
    retry: Δοκιμή ξανά
    rateLimited: "Ο βοηθός έχει πολλά αιτήματα αυτή τη στιγμή. Δοκιμάστε ξανά {when}."
    rateLimitedSoon: Ο βοηθός έχει πολλά αιτήματα αυτή τη στιγμή. Δοκιμάστε ξανά σε λίγο.
    unreadable:
      manage: Το μοντέλο AI του καταστήματος δεν διαβάζει εικόνες. Διαλέξτε ένα που διαβάζει, στις ρυθμίσεις AI της διαχείρισης, ή δώστε μόνο ένα αρχείο HTML.
      ask: Το μοντέλο AI του καταστήματος δεν διαβάζει εικόνες. Ζητήστε από τον ιδιοκτήτη ή έναν διαχειριστή του καταστήματος να διαλέξει ένα που διαβάζει, στις ρυθμίσεις AI της διαχείρισης, ή δώστε μόνο ένα αρχείο HTML.
    codes:
      session_expired: Η σύνδεσή σας έληξε. Ανοίξτε ξανά τον επεξεργαστή από τη διαχείριση του καταστήματος.
      cannot_edit: Ο ρόλος σας δεν επιτρέπει αλλαγές στις σελίδες.
      assistant_unavailable: Το κατάστημα δεν έχει ρυθμίσει AI.
      bad_request: Ο βοηθός δεν δέχτηκε το αίτημα. Η σελίδα δεν άλλαξε. Ανανεώστε τον επεξεργαστή και δοκιμάστε ξανά.
      budget_exhausted: Ο μηνιαίος προϋπολογισμός AI εξαντλήθηκε.
      turn_too_large: Η σελίδα μαζί με τη συζήτηση είναι πολύ μεγάλη για τον βοηθό. Η σελίδα δεν άλλαξε. Ξεκινήστε νέα συζήτηση· αν δεν αρκεί, μοιράστε το περιεχόμενο σε δύο σελίδες.
      reference_rejected: Δώστε το σχέδιο αλλιώς, π.χ. ως εικόνα PNG της σελίδας.
      plan_invalid: Ο βοηθός δεν έβγαλε πλάνο από αυτό το σχέδιο. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά ή δώστε πιο καθαρή εικόνα, με λιγότερα μέρη.
      provider_error: Ο πάροχος AI του καταστήματος δεν απάντησε. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά σε λίγο.
      turn_timeout: Ο βοηθός άργησε πολύ. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά με πιο μικρό αίτημα.
      shutting_down: Ο βοηθός επανεκκινείται. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά σε λίγο.
      unavailable: Ο βοηθός δεν είναι προσωρινά διαθέσιμος. Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά σε λίγο.
      turn_failed: Η σελίδα δεν άλλαξε. Δοκιμάστε ξανά σε λίγο.
  budget:
    title: Ο μηνιαίος προϋπολογισμός AI εξαντλήθηκε
    description: "Ανανεώνεται στις {date}. Μέχρι τότε συνεχίζετε τη σελίδα μόνοι σας, και ό,τι έχετε κάνει είναι ασφαλές."
  noProfile:
    title: Το κατάστημα δεν έχει ρυθμίσει AI
    manage: Διαλέξτε πάροχο και μοντέλο και προσθέστε το κλειδί του καταστήματος στη διαχείριση.
    ask: Ζητήστε από τον ιδιοκτήτη ή έναν διαχειριστή του καταστήματος να ρυθμίσει το AI στη διαχείριση.
    action: Ρύθμιση στη διαχείριση
  elsewhere:
    title: "Αυτές οι αλλαγές είναι για: {page}"
    description: Ανοίξτε εκείνη τη σελίδα για να τις κρατήσετε. Η Αναίρεση ισχύει από οπουδήποτε.
    open: "Άνοιγμα: {page}"
  unsaved:
    title: Δεν κρατήθηκε τίποτα
    description: Οι προηγούμενες αλλαγές σας δεν έχουν αποθηκευτεί ακόμη. Η αποθήκευση δοκιμάζεται ξανά· πατήστε Διατήρηση όταν ολοκληρωθεί.
  stale:
    title: Δεν ισχύει πια
    description: Αλλάξατε την ενότητα όσο δούλευε ο βοηθός. Η αλλαγή σας κρατήθηκε· αυτές οι προτάσεις δεν εφαρμόστηκαν.
    retry: Ξανά στην τρέχουσα έκδοση
    badge: Δεν ισχύει
  review:
    group: Αλλαγές του βοηθού
    keep: Διατήρηση
    undo: Αναίρεση
    keepAll: Διατήρηση όλων
    undoAll: Αναίρεση όλων
    hint: Η σελίδα δείχνει πώς θα γίνει με τις αλλαγές που απομένουν. Δεν αποθηκεύεται τίποτα πριν τη διατήρηση.
    cleared: Αφαιρέθηκε το κείμενο
    page: τη σελίδα
    hidden: "Απόκρυψη: {name}"
    shown: "Εμφάνιση: {name}"
    added: "Νέο στοιχείο: {name}"
    moved: "Μετακίνηση: {name}"
    needs: "Χρειάζεται πρώτα το: {name}"
    removed: "Αφαίρεση: {name}"
    order: "Νέα σειρά στο: {name}"
  ideas:
    group: Ιδέες του βοηθού
    previewing: Στη σελίδα
    hint: Η επιλεγμένη ιδέα φαίνεται στη σελίδα ως προεπισκόπηση.
    keep: Διατήρηση
    discard: Απόρριψη
en:
  new: New conversation
  loading: Loading the assistant…
  placeholder: Ask or request a change…
  blocked: The assistant isn't available
  shortcut: to ask from anywhere
  brandVoice:
    uses: Uses your brand voice
    open: Edit
  working: The assistant is working…
  unreachable:
    title: The assistant didn't load
    description: The store couldn't be reached.
    retry: Try again
  empty:
    title: What should change?
    description: The assistant suggests changes to the section you picked. You decide what to keep.
    page: The assistant suggests changes to every section of the page. The header and footer show on every page; for them, pick one of their sections.
  scope:
    label: What the question is about
    page: Whole page
  asks:
    pageReview:
      label: Review the page
      message: Review the whole page, section by section, and fix what you find, the most important first. Spelling mistakes, texts that do not agree with each other, buttons with no link or no text, images with no description.
    pageShorter:
      label: Shorter texts across the page
      message: Make the texts of the whole page shorter and easier to read, without losing anything important.
    pageTranslate:
      label: Missing translations
      message: Find the texts of the page that are missing in a language of the store and write them in it.
    pageAltText:
      label: Descriptions for every image
      message: Write descriptions for every image of the page that has none, in every language of the store.
    shorter:
      label: Shorter text
      message: Make it shorter.
    warmer:
      label: Warmer tone
      message: Make the tone warmer.
    ideas:
      label: 3 ideas for this section
      message: Give me 3 ideas for this section.
    chooseImage:
      label: Choose images from the library
      message: Choose fitting images from the media library for this section.
    altText:
      label: Image descriptions in every language
      message: Write descriptions for the images, in every language of the store.
    link:
      label: Link to a category or product
      message: Link this section to a fitting category or product.
    reorder:
      label: New order
      message: Suggest a better order for the items of this section.
  tools:
    read: Reading the page
    catalogue: Looking at the available sections
    links: Looking for link destinations
    media: Searching the image library
    add: Adding a section
    update: Changing the section
    move: Changing the order
    remove: Removing a section
    texts: Writing the texts in every language
    ideas: Thinking of ideas
    design: Reading the design
    generic: Working on the page
  design:
    start: A page from a design
    title: "A design for {page}"
    description: The assistant reads the design and proposes the page's sections. Nothing is built before you approve the plan.
    send: Read the design
    cancel: Cancel
    failed: The design was not read
    another: Another design
  plan:
    build: Build the page
    elsewhere: "This plan is for {page}"
    elsewhereHelp: Open that page to build it.
  error:
    title: The assistant didn't finish the change
    retry: Try again
    rateLimited: "The assistant is busy right now. Try again {when}."
    rateLimitedSoon: The assistant is busy right now. Try again in a moment.
    unreadable:
      manage: The store's AI model does not read pictures. Choose one that does in the admin's AI settings, or give only an HTML file.
      ask: The store's AI model does not read pictures. Ask the store's owner or an admin to choose one that does in the admin's AI settings, or give only an HTML file.
    codes:
      session_expired: Your session has ended. Open the editor again from your store's admin.
      cannot_edit: Your role can't change pages.
      assistant_unavailable: This store hasn't set up AI.
      bad_request: The assistant did not accept the request. The page is unchanged. Reload the editor and try again.
      budget_exhausted: This month's AI budget is used up.
      turn_too_large: The page and the conversation together are too large for the assistant. The page is unchanged. Start a new conversation; if that is not enough, split the content over two pages.
      reference_rejected: Give the design another way, for example as a PNG picture of the page.
      plan_invalid: The assistant could not make a plan of this design. The page is unchanged. Try again, or give a clearer picture with fewer parts.
      provider_error: The store's AI provider didn't answer. The page is unchanged. Try again in a moment.
      turn_timeout: The assistant took too long. The page is unchanged. Try again with a smaller request.
      shutting_down: The assistant is restarting. The page is unchanged. Try again in a moment.
      unavailable: The assistant can't be reached right now. The page is unchanged. Try again in a moment.
      turn_failed: The page is unchanged. Try again in a moment.
  budget:
    title: This month's AI budget is used up
    description: "It renews on {date}. Until then you can keep building the page by hand, and everything you made is safe."
  noProfile:
    title: This store hasn't set up AI
    manage: Choose a provider and a model and add the store's key in the admin.
    ask: Ask the store's owner or an admin to set up AI in the admin.
    action: Set up in the admin
  elsewhere:
    title: "These changes are for {page}"
    description: Open that page to keep them. Undo works from anywhere.
    open: "Open {page}"
  unsaved:
    title: Nothing was kept
    description: Your earlier changes are not saved yet. Saving is being retried; press Keep once it succeeds.
  stale:
    title: Out of date
    description: You changed this section while the assistant was working. Your edit is kept; these suggestions were not applied.
    retry: Try again on the current version
    badge: Out of date
  review:
    group: The assistant's changes
    keep: Keep
    undo: Undo
    keepAll: Keep all
    undoAll: Undo all
    hint: The page shows how it will look with the changes left. Nothing is saved before you keep it.
    cleared: The text was removed
    page: the page
    hidden: "Hide: {name}"
    shown: "Show: {name}"
    added: "New item: {name}"
    moved: "Move: {name}"
    needs: "Needs {name} first"
    removed: "Remove: {name}"
    order: "New order in: {name}"
  ideas:
    group: The assistant's ideas
    previewing: On the page
    hint: The chosen idea is shown on the page as a preview.
    keep: Keep
    discard: Discard
</i18n>
