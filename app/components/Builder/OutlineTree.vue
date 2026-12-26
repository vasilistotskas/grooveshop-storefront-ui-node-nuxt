<script lang="ts" setup>
import { insertNodeAt, removeNode, useSortable } from '@vueuse/integrations/useSortable'
import type { SortableEvent } from 'sortablejs'

const props = defineProps<{
  documentKey: string
  /** What the tree is called: its section's heading. */
  label: string
}>()

const { t } = useStoreI18n('components/Builder/OutlineTree')
const { blockLabel, partLabel } = useBuilderLabels()
const store = useBuilderEditorStore()
const autosave = useBuilderAutosaveStore()
const { selected, select } = useBuilderEditorView()
const assistant = useBuilderAssistantStore()
const tenantStore = useTenantStore()

/** One row of the outline, as `UTree` takes it. */
interface OutlineItem {
  id: string
  label: string
  icon: string
  /** The block's own name, when the row is named by the node's title instead. */
  blockName?: string
  /** A static part of its section: it has no drag handle. */
  part: boolean
  /** The page's working part: it can only be moved. */
  anchor: boolean
  staysFirst: boolean
  hidden: boolean
  /** Django refused the last save because of this node. */
  problem: boolean
  /** The assistant is working on this node. */
  assistant: boolean
  children?: OutlineItem[]
  /** Folded away while a sibling is dragged, and how far a deep row stands in. */
  ui?: { item?: string, link?: string }
}

/**
 * How far in a row stands from the sixth level on: half a step more than the
 * one above it, over the whole step (24 px) the tree takes itself, which would
 * leave a name 47 px at the eighth. The levels above keep the tree's own.
 */
const DEEP_ROWS: Readonly<Record<number, string>> = { 5: 'ps-28.5!', 6: 'ps-30.5!', 7: 'ps-32.5!' }

/** A section of the page, and a block inside one. */
const SECTION_ICON = 'i-lucide-panel-top'
const BLOCK_ICON = 'i-lucide-square-dot'
/** A static part: a fixed piece of its section. */
const PART_ICON = 'i-lucide-pin'

/** The attribute of a row's drag handle, which names the row's node (`builderNodeRef`). */
const HANDLE = 'data-builder-drag'

const nodes = computed(() => {
  const document = store.opened[props.documentKey]
  return document ? builderOutline(props.documentKey, document.copy.draft, builderEditorBlocks, tenantStore.schemaName) : []
})

/** What the row being dragged may do, while one is. */
const drag = shallowRef<BuilderOutlineDrag & { ref: string }>()

function toItem(node: BuilderOutlineNode, problems: ReadonlySet<string>, depth = 0): OutlineItem {
  return {
    id: node.ref,
    label: node.slot !== undefined ? partLabel(node.slot) : node.title ?? blockLabel(node.blockType),
    icon: node.slot !== undefined ? PART_ICON : depth === 0 ? SECTION_ICON : BLOCK_ICON,
    ...(node.slot === undefined && node.title !== undefined && { blockName: blockLabel(node.blockType) }),
    part: node.slot !== undefined,
    anchor: node.anchor === true,
    staysFirst: node.staysFirst === true,
    hidden: node.hidden,
    problem: problems.has(node.nodeId),
    assistant: node.nodeId === assistantNode.value,
    ...(node.children.length > 0 && { children: node.children.map(child => toItem(child, problems, depth + 1)) }),
    ui: { ...(drag.value?.folded.has(node.ref) && { item: 'hidden' }), ...(DEEP_ROWS[depth] && { link: DEEP_ROWS[depth] }) },
  }
}

/** The phone's menu, which has no working part: without one of the store's own a phone lists the header's links, or the design's (`phoneMenuFollowsHeader`). */
const PHONE_MENU = builderDocumentKey('group', 'mobile')
/** What a document without a section says. */
const emptyLine = computed(() => {
  if (props.documentKey !== PHONE_MENU) return 'empty'
  return phoneMenuFollowsHeader(tenantStore.schemaName) ? 'phoneFollows' : 'phoneOwn'
})
/** Whether the document is a section group, whose working part is every page's. */
const everyPage = computed(() => parseBuilderDocumentKey(props.documentKey).kind === 'group')
/** The node the assistant is working on in this document, while it does. */
const assistantNode = computed(() => assistant.working?.documentKey === props.documentKey ? assistant.working.nodeId : null)

const items = computed(() => {
  const problems = new Set((autosave.saves[props.documentKey]?.problems ?? []).flatMap(({ path }) => builderProblemNodeId(path) ?? []))
  return nodes.value.map(node => toItem(node, problems))
})

function find(list: readonly OutlineItem[], id: string): OutlineItem | undefined {
  for (const item of list) {
    const found = item.id === id ? item : find(item.children ?? [], id)
    if (found) return found
  }
  return undefined
}

/** The rows that hold the selected one, opened so it is in view. */
function ancestorsOf(list: readonly OutlineItem[], id: string): string[] {
  for (const item of list) {
    if (item.id === id) return []
    const below = ancestorsOf(item.children ?? [], id)
    if (below.length > 0 || item.children?.some(child => child.id === id)) return [item.id, ...below]
  }
  return []
}

/** A press on the row that is selected takes it out for the tree: here it is the same one, picked once more. */
function onSelect(item: OutlineItem | undefined) {
  const id = item?.id ?? selected.value
  if (id) void select(id)
}

// Dragging a row by its handle moves the node among its siblings: the drop
// is a move like the toolbar's, recorded for undo, saved and announced
// (`useBuilderEditorStore().move`). The tree is drawn flat (`nested: false`)
// so every row is a child of one list, which Sortable.js reorders.
const container = useTemplateRef<HTMLElement>('container')
const list = () => container.value?.querySelector<HTMLElement>('[role="tree"]') ?? null

const refOf = (row: Element | null | undefined) => row?.querySelector(`[${HANDLE}]`)?.getAttribute(HANDLE) ?? undefined

const reducedMotion = usePreferredReducedMotion()
const animation = () => reducedMotion.value === 'reduce' ? 0 : BUILDER_OUTLINE_DRAG_ANIMATION_MS

const { option } = useSortable(list, [], {
  watchElement: true,
  handle: `[${HANDLE}]`,
  draggable: 'li',
  // The pointer's own drag, not the browser's: the same on every browser and
  // on touch, and the dragged row's image is drawn above the drawer it is in.
  forceFallback: true,
  fallbackOnBody: true,
  // The row's image is a list item on its own in <body>: no list marker.
  fallbackClass: 'list-none',
  animation: animation(),
  // Where the row will land: an empty slot in the list (one class name: Sortable adds it as is).
  ghostClass: 'builder-drag-slot',
  onStart: (event: SortableEvent) => {
    const ref = refOf(event.item)
    const found = ref ? builderOutlineDrag(nodes.value, ref) : undefined
    drag.value = ref && found ? { ...found, ref } : undefined
  },
  onMove: (event: { related: Element }) => {
    const beside = refOf(event.related)
    return Boolean(beside && drag.value?.siblings.includes(beside))
  },
  onUpdate: (event: SortableEvent) => {
    const current = drag.value
    const order = [...event.from.children].map(refOf)
    // Sortable moved the row in the page; it goes back, and the outline is
    // drawn again from the document once the move changes it.
    removeNode(event.item)
    insertNodeAt(event.from, event.item, event.oldIndex!)
    const parsed = current && parseBuilderNodeRef(current.ref)
    if (current && parsed) store.move(parsed.documentKey, parsed.nodeId, builderOutlineDropIndex(current, current.ref, order.filter(ref => ref !== undefined)))
  },
  onEnd: () => {
    drag.value = undefined
  },
})

watch(reducedMotion, () => option('animation', animation()))
</script>

<template>
  <div
    v-if="items.length > 0"
    ref="container"
  >
    <UTree
      :items="items"
      :nested="false"
      :model-value="selected ? find(items, selected) : undefined"
      :get-key="(item: OutlineItem) => item.id"
      :default-expanded="selected ? ancestorsOf(items, selected) : []"
      :aria-label="label"
      size="sm"
      @update:model-value="onSelect"
    >
      <!-- The grip shows where a row is held: on hover, and always on a touch screen. -->
      <template #item-leading="{ item }">
        <span
          v-if="store.canEdit && !item.part"
          :[HANDLE]="item.id"
          aria-hidden="true"
          class="
            relative size-4 shrink-0 cursor-grab touch-none
            active:cursor-grabbing
          "
        >
          <UIcon
            :name="item.icon"
            class="
              size-4
              group-hover:invisible
              pointer-coarse:invisible
            "
          />
          <UIcon
            name="i-lucide-grip-vertical"
            class="
              invisible absolute inset-0 size-4
              group-hover:visible
              pointer-coarse:visible
            "
          />
        </span>
        <UIcon
          v-else
          :name="item.icon"
          class="size-4 shrink-0"
        />
      </template>
      <template #item-trailing="{ item }">
        <UBadge
          v-if="item.assistant"
          icon="i-lucide-sparkles"
          :label="t('assistant')"
          size="sm"
          variant="subtle"
        />
      </template>
      <template #item-label="{ item }">
        <span
          class="truncate"
          :title="item.label"
          :class="item.hidden ? 'text-dimmed' : ''"
        >
          {{ item.label }}
        </span>
        <span
          v-if="item.blockName"
          class="sr-only"
        >, {{ item.blockName }}</span>
        <template v-if="item.anchor">
          <UIcon
            name="i-lucide-lock"
            class="ms-1 size-3.5 shrink-0 align-middle text-dimmed"
          />
          <span class="sr-only">, {{ t(everyPage ? 'lockedGroup' : item.staysFirst ? 'lockedFirst' : 'locked') }}</span>
        </template>
        <template v-if="item.problem">
          <UIcon
            name="i-lucide-circle-alert"
            class="ms-1 size-3.5 shrink-0 align-middle text-error"
          />
          <span class="sr-only">, {{ t('problem') }}</span>
        </template>
        <template v-if="item.hidden">
          <UIcon
            name="i-lucide-eye-off"
            class="ms-1 size-3.5 shrink-0 align-middle text-dimmed"
          />
          <span class="sr-only">, {{ t('hidden') }}</span>
        </template>
      </template>
    </UTree>
  </div>
  <p
    v-else
    class="px-2 text-sm text-muted"
  >
    {{ t(emptyLine) }}
  </p>
</template>

<style scoped>
:deep(.builder-drag-slot) {
  border-radius: var(--ui-radius);
  background-color: var(--ui-bg-accented);
}

:deep(.builder-drag-slot > *) {
  visibility: hidden;
}
</style>

<i18n lang="yaml">
el:
  hidden: Κρυφό
  locked: "κλειδωμένη: η σελίδα τη χρειάζεται, γι' αυτό μόνο μετακινείται"
  lockedFirst: "κλειδωμένη: η σελίδα τη χρειάζεται, γι' αυτό μένει πάντα πρώτη"
  lockedGroup: "κλειδωμένη: τη χρειάζεται κάθε σελίδα, γι' αυτό μόνο μετακινείται"
  problem: δεν αποθηκεύτηκε
  assistant: Βοηθός
  empty: Δεν έχει ενότητες ακόμη.
  phoneFollows: Το μενού του κινητού δείχνει τους συνδέσμους της κεφαλίδας, μέχρι να του φτιάξετε δικό του.
  phoneOwn: Το μενού του κινητού έχει δικούς του συνδέσμους, όπως την Αρχική και την Αναζήτηση, και δεν αλλάζει με την κεφαλίδα, μέχρι να του βάλετε τους δικούς σας.
en:
  hidden: Hidden
  locked: "locked: the page needs it, so it can only be moved"
  lockedFirst: "locked: the page needs it, so it always stays first"
  lockedGroup: "locked: every page needs it, so it can only be moved"
  problem: not saved
  assistant: Assistant
  empty: No sections yet.
  phoneFollows: The phone menu shows the header's links until you make it one of its own.
  phoneOwn: The phone menu has links of its own, such as Home and Search, and does not change with the header, until you give it yours.
</i18n>
