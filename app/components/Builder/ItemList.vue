<script lang="ts" setup>
/**
 * What a node holds, inside its own form: a tab control's tabs, a table's
 * rows, a card's elements, in order, to open, move and add. They are the same
 * nodes the outline shows (their texts keep their translations when they
 * move), so this list stores nothing of its own.
 */
const props = defineProps<{ documentKey: string, nodeId: string }>()

const { t } = useStoreI18n('components/Builder/ItemList')
const store = useBuilderEditorStore()
const library = useBuilderLibraryStore()
const { select } = useBuilderEditorView()
const { nodeLabel, blockLabel } = useBuilderLabels()

const node = computed(() => {
  const document = store.opened[props.documentKey]
  return document ? findBuilderNode(document.copy.draft, props.nodeId) : undefined
})
const definition = computed(() => node.value ? builderEditorBlocks.get(builderBlockType(node.value)) : undefined)
/** The items' own types, when the block takes a few of its own (a table's columns and rows): each has its button. */
const itemTypes = computed(() => Object.keys(definition.value?.childList ?? {}))
const takesElements = computed(() => itemTypes.value.length === 0 && (definition.value?.children.allowed.length ?? 0) > 0)
const children = computed(() => {
  const parts = new Set(Object.keys(definition.value?.static ?? {}).map(slot => staticChildId(props.nodeId, slot)))
  return (node.value?.blockOrder ?? []).filter(id => !parts.has(id)).map(id => ({ id, node: node.value!.blocks![id]! }))
})
const full = computed(() => (node.value?.blockOrder?.length ?? 0) >= (definition.value?.limits.maxBlocks ?? Infinity))

function addItem(type: string): void {
  const document = store.opened[props.documentKey]
  const item = builderEditorBlocks.get(type)
  if (!document || !item) return
  const id = crypto.randomUUID()
  store.change(props.documentKey, insertNode(document.copy, { parentId: props.nodeId, index: node.value?.blockOrder?.length ?? 0 }, id, builderPresetNode(item, BUILDER_DEFAULT_PRESET, builderEditorBlocks, builderPresetText, id, () => crypto.randomUUID())))
}

function move(id: string, delta: -1 | 1): void {
  const document = store.opened[props.documentKey]
  const siblings = document && builderNodeSiblings(document.copy, id)
  if (document && siblings) store.change(props.documentKey, moveNode(document.copy, id, siblings.indexOf(id) + delta))
}
</script>

<template>
  <section
    v-if="definition && (itemTypes.length || takesElements)"
    class="flex flex-col gap-2"
    :aria-label="t('items')"
  >
    <h3 class="text-sm font-medium">
      {{ t('items') }}
    </h3>
    <ul
      v-if="children.length"
      class="flex flex-col gap-1"
    >
      <li
        v-for="(child, index) in children"
        :key="child.id"
        class="flex items-center gap-1"
      >
        <UButton
          color="neutral"
          variant="soft"
          class="min-w-0 flex-1"
          :label="nodeLabel(child.node)"
          @click="() => select(builderNodeRef(documentKey, child.id))"
        />
        <UButton
          icon="i-lucide-arrow-up"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('up', { name: nodeLabel(child.node) })"
          :disabled="!store.canEdit || index === 0"
          @click="() => move(child.id, -1)"
        />
        <UButton
          icon="i-lucide-arrow-down"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('down', { name: nodeLabel(child.node) })"
          :disabled="!store.canEdit || index === children.length - 1"
          @click="() => move(child.id, 1)"
        />
      </li>
    </ul>
    <div class="flex flex-wrap gap-2">
      <UButton
        v-for="type in itemTypes"
        :key="type"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        :label="t('add', { name: blockLabel(type) })"
        :disabled="!store.canEdit || full"
        @click="() => addItem(type)"
      />
      <UButton
        v-if="takesElements"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        :label="t('addElement')"
        :disabled="!store.canEdit || full"
        @click="() => library.open(documentKey, { parentId: nodeId, index: node?.blockOrder?.length ?? 0 })"
      />
    </div>
  </section>
</template>

<i18n lang="yaml">
el:
  items: Τι περιέχει
  add: "Προσθήκη: {name}"
  addElement: Προσθήκη στοιχείου
  up: "Μετακίνηση πάνω: {name}"
  down: "Μετακίνηση κάτω: {name}"
en:
  items: What it holds
  add: "Add: {name}"
  addElement: Add an element
  up: "Move {name} up"
  down: "Move {name} down"
</i18n>
