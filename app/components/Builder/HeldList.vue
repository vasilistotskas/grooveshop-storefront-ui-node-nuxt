<script lang="ts" setup>
/**
 * What a node holds, inside its own form: a card's elements, the logos of a
 * row, in order, to open, move and add. They are the nodes the outline shows,
 * so this list stores nothing of its own, and a text keeps its translations
 * wherever its node is moved. The parts a node always has are in it too, to be
 * opened.
 */
const props = defineProps<{ documentKey: string, nodeId: string }>()

const { t } = useStoreI18n('components/Builder/HeldList')
const store = useBuilderEditorStore()
const library = useBuilderLibraryStore()
const tenantStore = useTenantStore()
const { select } = useBuilderEditorView()
const { nodeLabel, blockLabel, partLabel } = useBuilderLabels()

const copy = computed(() => store.opened[props.documentKey]?.copy)
const node = computed(() => copy.value && findBuilderNode(copy.value.draft, props.nodeId))
const definition = computed(() => node.value && builderEditorBlocks.get(builderBlockType(node.value)))

const held = computed(() => (node.value?.blockOrder ?? []).map((id) => {
  const slot = staticSlotOf(definition.value!, props.nodeId, id)
  const child = node.value!.blocks![id]!
  return { id, fixed: slot !== undefined, label: slot === undefined ? nodeLabel(child) : partLabel(slot) }
}))
const moving = computed(() => held.value.filter(({ fixed }) => !fixed))
const fixed = computed(() => held.value.filter(({ fixed }) => fixed))

/** What may be added here now, by the library's own rule. */
const offers = computed(() => copy.value
  ? builderLibraryOffers(copy.value, props.documentKey, { parentId: props.nodeId }, builderEditorBlocks, feature => storeFeatureOn(tenantStore.config, feature), tenantStore.schemaName)
  : [])
const full = computed(() => offers.value.every(({ refusal }) => refusal !== undefined))
/** The one type a list of items takes: added at once, with nothing to choose. */
const only = computed(() => offers.value.length === 1 ? offers.value[0]!.definition : undefined)
const end = computed(() => ({ parentId: props.nodeId, index: node.value?.blockOrder?.length ?? 0 }))

function add(): void {
  if (!copy.value || !store.canEdit) return
  if (!only.value) return library.open(props.documentKey, end.value)
  const id = crypto.randomUUID()
  store.change(props.documentKey, insertNode(copy.value, end.value, id, builderPresetNode(only.value, BUILDER_DEFAULT_PRESET, builderEditorBlocks, builderPresetText, id, () => crypto.randomUUID())))
}

function move(id: string, delta: -1 | 1): void {
  const order = copy.value && builderNodeSiblings(copy.value, id)
  const neighbour = moving.value[moving.value.findIndex(child => child.id === id) + delta]
  if (copy.value && order && neighbour) store.change(props.documentKey, moveNode(copy.value, id, order.indexOf(neighbour.id)))
}

const open = (id: string) => select(builderNodeRef(props.documentKey, id))
</script>

<template>
  <section
    v-if="definition && (held.length || offers.length)"
    class="flex flex-col gap-2"
    :aria-label="t('title')"
  >
    <h3 class="text-sm font-medium">
      {{ t('title') }}
    </h3>
    <ul
      v-if="held.length"
      class="flex flex-col gap-1"
    >
      <li
        v-for="(child, index) in moving"
        :key="child.id"
        class="flex items-center gap-1"
      >
        <UButton
          type="button"
          color="neutral"
          variant="soft"
          class="min-w-0 flex-1"
          :label="child.label"
          @click="() => open(child.id)"
        />
        <UButton
          type="button"
          icon="i-lucide-arrow-up"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('up', { name: child.label })"
          :disabled="!store.canEdit || index === 0"
          @click="() => move(child.id, -1)"
        />
        <UButton
          type="button"
          icon="i-lucide-arrow-down"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('down', { name: child.label })"
          :disabled="!store.canEdit || index === moving.length - 1"
          @click="() => move(child.id, 1)"
        />
      </li>
      <li
        v-for="child in fixed"
        :key="child.id"
      >
        <UButton
          type="button"
          color="neutral"
          variant="soft"
          block
          class="justify-start"
          :label="child.label"
          @click="() => open(child.id)"
        />
      </li>
    </ul>
    <UButton
      v-if="offers.length"
      type="button"
      icon="i-lucide-plus"
      color="neutral"
      variant="outline"
      size="sm"
      class="self-start"
      :label="only ? t('addOne', { name: blockLabel(only.type) }) : t('add')"
      :disabled="!store.canEdit || full"
      @click="add"
    />
  </section>
</template>

<i18n lang="yaml">
el:
  title: Τι περιέχει
  add: Προσθήκη στοιχείου
  addOne: "Προσθήκη: {name}"
  up: "Μετακίνηση πάνω: {name}"
  down: "Μετακίνηση κάτω: {name}"
en:
  title: What it holds
  add: Add an element
  addOne: "Add: {name}"
  up: "Move {name} up"
  down: "Move {name} down"
</i18n>
