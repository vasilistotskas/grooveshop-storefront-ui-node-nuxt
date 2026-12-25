<script lang="ts" setup>
/**
 * What a button does: it follows a link, or it does something on the page to
 * a product or an offer the merchant picks (`builderField.action`). One control
 * for both, because a button holds one of them: choosing a kind changes
 * nothing until its target is picked, so what is saved always works.
 */
const props = defineProps<{
  /** The setting's name, for the controls' accessible names. */
  label: string
  /** The stored action. */
  value: unknown
  /** The stored link. */
  link: unknown
  /** What the link it may hold instead is called; none where it may hold no link. */
  linkLabel?: string
  disabled: boolean
}>()

const emit = defineEmits<{
  /** The new action, or `undefined` for none. */
  'update': [value: { kind: BuilderActionKind } & Record<string, unknown> | undefined]
  'update-link': [value: BuilderLink | undefined]
}>()

const { t } = useStoreI18n('components/Builder/ActionField')
const tenantStore = useTenantStore()

const KINDS = Object.keys(BUILDER_ACTION_TARGETS) as BuilderActionKind[]
const stored = computed(() => {
  const value = typeof props.value === 'object' && props.value !== null ? props.value as Record<string, unknown> : undefined
  const kind = KINDS.find(known => known === value?.kind)
  return kind ? { kind, id: value?.[BUILDER_ACTION_TARGETS[kind]] } : undefined
})

type Mode = 'link' | BuilderActionKind
const mode = ref<Mode>(stored.value?.kind ?? 'link')
// An undo, or another person's edit, moves the control with what is stored.
watch(() => stored.value?.kind, (kind) => {
  mode.value = kind ?? 'link'
})

/** What the store can do, and what is stored though it no longer can. */
const modes = computed(() => [
  ...props.linkLabel !== undefined ? [{ label: t('mode.link'), value: 'link' as const }] : [],
  ...KINDS
    .filter(kind => kind === stored.value?.kind || actionAvailable(kind, feature => storeFeatureOn(tenantStore.config, feature)))
    .map(kind => ({ label: t(`mode.${kind}`), value: kind })),
])

/** The id the kind on screen holds: none while its target is still to be picked. */
const target = computed(() => stored.value?.kind === mode.value && typeof stored.value.id === 'number' ? stored.value.id : undefined)

function setMode(next: unknown): void {
  const chosen = modes.value.find(({ value }) => value === next)?.value
  if (!chosen || chosen === mode.value) return
  const held = stored.value
  mode.value = chosen
  // Two kinds on one kind of record: the record chosen stays.
  if (chosen !== 'link' && held && BUILDER_ACTION_TARGETS[chosen] === BUILDER_ACTION_TARGETS[held.kind] && typeof held.id === 'number') setTarget(held.id)
  else if (chosen === 'link' && held) emit('update', undefined)
}

function setTarget(id: number): void {
  if (mode.value !== 'link') emit('update', { kind: mode.value, [BUILDER_ACTION_TARGETS[mode.value]]: id })
}

function setProduct(ref: BuilderRecordRef | undefined): void {
  if (ref?.kind === 'product') setTarget(ref.id)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <USelect
      :model-value="mode"
      :items="modes"
      :aria-label="label"
      :disabled="disabled"
      class="w-full"
      @update:model-value="setMode"
    />
    <BuilderLinkField
      v-if="mode === 'link'"
      :label="linkLabel ?? ''"
      :value="link"
      :required="false"
      :disabled="disabled"
      @update="next => emit('update-link', next)"
    />
    <BuilderOfferPicker
      v-else-if="mode === 'copyCode'"
      :value="target"
      :disabled="disabled"
      @update="setTarget"
    />
    <BuilderRecordPicker
      v-else
      :kinds="['product']"
      :value="target === undefined ? undefined : { kind: 'product', id: target }"
      :label="t('pickProduct')"
      :clearable="false"
      :disabled="disabled"
      @update="setProduct"
    />
    <p
      v-if="mode !== 'link' && target === undefined"
      class="text-xs text-muted"
    >
      {{ t(mode === 'copyCode' ? 'untilOffer' : 'untilProduct') }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  mode:
    link: Ανοίγει έναν σύνδεσμο
    addToCart: Προσθέτει ένα προϊόν στο καλάθι
    addToFavourites: Προσθέτει ένα προϊόν στα αγαπημένα
    copyCode: Αντιγράφει τον κωδικό μιας προσφοράς
  pickProduct: Ποιο προϊόν
  untilProduct: Το κουμπί αλλάζει μόλις διαλέξετε προϊόν.
  untilOffer: Το κουμπί αλλάζει μόλις διαλέξετε προσφορά.
en:
  mode:
    link: Opens a link
    addToCart: Adds a product to the cart
    addToFavourites: Adds a product to the favourites
    copyCode: Copies the code of an offer
  pickProduct: Which product
  untilProduct: The button changes once you pick a product.
  untilOffer: The button changes once you pick an offer.
</i18n>
