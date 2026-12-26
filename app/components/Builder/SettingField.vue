<script lang="ts" setup>
import type { SelectItem } from '@nuxt/ui'
import type { ElementStyle } from '~~/shared/builder/nuxt-ui/style'

const props = defineProps<{
  /** The block whose setting this is: a setting's name and help may be the block's own (`builderSettingTextKey`). */
  blockType: string
  field: BuilderSettingField
  /** The node's settings, the field's value read from them by its path. */
  settings: Readonly<Record<string, unknown>>
  /** What is wrong, by field path. */
  errors: ReadonlyMap<string, string>
  disabled: boolean
  /**
   * Set while a language other than the draft's is edited: `settings` then
   * holds the node's translations, and `fallback` the draft's settings.
   */
  translation?: BuilderSettingsTranslation
}>()

const emit = defineEmits<{
  /** A new value for the setting at `path`; `undefined` takes it out (the component's own default). */
  update: [path: string, value: unknown]
}>()

const { t } = useStoreI18n('components/Builder/SettingField')
const { settingLabel, settingHelp, optionLabel } = useBuilderLabels()

/** The value a choice offers for "leave it to the section": never one of a setting's own values. */
const UNSET = '@unset'

/** Whether the field is edited in the language being edited: always in the draft's, a translatable one in another. */
const translatable = computed(() => !props.translation || props.translation.translatable.has(props.field.pointer))
/** The draft's value of a translatable field while it is translated: what the page shows until it is. */
const fallback = computed(() => props.translation && translatable.value ? settingAt(props.translation.fallback, props.field.path) : undefined)
const fallbackText = computed(() => typeof fallback.value === 'string' && fallback.value !== '' ? fallback.value : undefined)
const value = computed(() => props.translation && !translatable.value
  ? settingAt(props.translation.fallback, props.field.path)
  : settingAt(props.settings, props.field.path))
/** A field the language being edited cannot change: the same in every language. */
const locked = computed(() => props.disabled || !translatable.value)
/** A translatable field with text in the draft and none in the language being edited. */
const untranslated = computed(() => props.translation !== undefined && translatable.value && fallback.value !== undefined && fallback.value !== '' && (value.value === undefined || value.value === ''))
const label = computed(() => settingLabel(props.blockType, props.field.path))
const help = computed(() => settingHelp(props.blockType, props.field.path))
/** The link an action field holds in place of an action, part of the same control. */
const link = computed(() => props.field.kind === 'action' ? props.field.link : undefined)
const linkValue = computed(() => link.value === undefined ? undefined : settingAt(props.translation?.fallback ?? props.settings, link.value))
const error = computed(() => props.errors.get(props.field.path) ?? (link.value === undefined ? undefined : props.errors.get(link.value)))

const text = computed(() => typeof value.value === 'string' ? value.value : '')
const number = computed(() => typeof value.value === 'number' ? value.value : undefined)
const list = computed(() => Array.isArray(value.value) ? value.value.map(String) : [])
/** Whether a list may take one more entry: the schema's own `maxItems`. */
const hasRoom = computed(() => {
  const field = props.field
  return field.kind !== 'list' || field.maxItems === undefined || list.value.length < field.maxItems
})

/**
 * The kind of record a record setting names (`refs`): always one the record
 * picker finds, a link's kinds and a newsletter topic (a media id is a
 * `media` field).
 */
const recordKind = computed(() => {
  const field = props.field
  return field.kind === 'record' ? PICKER_REF_KINDS.find(kind => kind === field.refKind) : undefined
})
const record = computed(() => {
  const kind = recordKind.value
  const stored = value.value
  return kind && (typeof stored === 'number' || typeof stored === 'string') ? builderRecordRefOf(kind, stored) : undefined
})

/**
 * A choice's items: its values, and "the section's own default" first when
 * the setting may be left out.
 */
const choiceItems = computed(() => {
  const field = props.field
  if (field.kind !== 'choice') return []
  const items = field.options.map(option => ({
    label: optionLabel(props.blockType, field.path, option),
    value: option,
  }))
  return field.required ? items : [{ label: t('default'), value: UNSET }, ...items]
})
const segmented = computed(() => props.field.kind === 'choice' && choiceItems.value.length <= BUILDER_SEGMENTED_CHOICE_MAX)
const choice = computed(() => typeof value.value === 'string' ? value.value : UNSET)

/** An optional switch has three states: on, off, and the section's own default. */
const toggleItems = computed(() => [
  { label: t('default'), value: UNSET },
  { label: t('on'), value: 'on' },
  { label: t('off'), value: 'off' },
])
const toggle = computed(() => value.value === true ? 'on' : value.value === false ? 'off' : UNSET)

/** A step of the arrows that suits the range: a twentieth of a range up to one, else one. What is typed is kept as typed. */
const step = computed(() => {
  const field = props.field
  if (field.kind !== 'number' || field.integer) return 1
  return field.min !== undefined && field.max !== undefined ? Math.min((field.max - field.min) / 20, 1) : undefined
})

function set(next: unknown): void {
  emit('update', props.field.path, next)
}

/** A date or a time with a part missing is empty to a script (`badInput`): the saved one stays, and is shown again once the field is left. */
function setMoment(event: Event): void {
  const { value: next, validity } = event.target as HTMLInputElement
  if (!validity.badInput) set(next || undefined)
}
function showMoment(event: Event): void {
  const input = event.target as HTMLInputElement
  if (input.validity.badInput) input.value = text.value
}

function setChoice(next: unknown): void {
  set(next === UNSET ? undefined : next)
}

function setToggle(next: unknown): void {
  set(next === 'on' ? true : next === 'off' ? false : undefined)
}

function setListItem(index: number, item: string): void {
  set(list.value.map((current, at) => at === index ? item : current))
}

/** `items` with the entry at `index` moved by `delta`. */
function moved<T>(items: readonly T[], index: number, delta: -1 | 1): T[] {
  const next = [...items]
  const [item] = next.splice(index, 1)
  next.splice(index + delta, 0, item!)
  return next
}

function moveListItem(index: number, delta: -1 | 1): void {
  set(moved(list.value, index, delta))
}
</script>

<template>
  <fieldset
    v-if="field.kind === 'group'"
    class="flex flex-col gap-4 rounded-md border border-default p-3"
  >
    <legend class="px-1 text-sm font-medium">
      {{ label }}
    </legend>
    <BuilderSettingField
      v-for="child in field.fields"
      :key="child.path"
      :block-type="blockType"
      :field="child"
      :settings="settings"
      :errors="errors"
      :disabled="disabled"
      :translation="translation"
      @update="(path, next) => emit('update', path, next)"
    />
  </fieldset>

  <BuilderStyleField
    v-else-if="field.kind === 'style'"
    :label="label"
    :field="field"
    :value="(value as ElementStyle | undefined)"
    :disabled="locked"
    @update="set"
  />

  <UFormField
    v-else
    :label="label"
    :help="help"
    :error="error"
    :required="field.required"
    :name="field.path"
  >
    <template
      v-if="translation"
      #hint
    >
      <UBadge
        v-if="untranslated"
        color="warning"
        variant="subtle"
        size="sm"
        :label="t('untranslated')"
      />
      <span
        v-else-if="!translatable"
        class="text-xs text-muted"
      >{{ t('sameEverywhere') }}</span>
    </template>
    <UInput
      v-if="field.kind === 'text' || field.kind === 'url'"
      :model-value="text"
      :type="field.kind === 'url' ? 'url' : 'text'"
      :maxlength="field.kind === 'text' ? field.maxLength : undefined"
      :placeholder="field.kind === 'url' ? t('urlPlaceholder') : fallbackText"
      :disabled="locked"
      class="w-full"
      @update:model-value="set"
    />
    <UInput
      v-else-if="field.kind === 'date' || field.kind === 'time'"
      :model-value="text"
      :type="field.kind"
      :disabled="locked"
      class="w-full"
      @input="setMoment"
      @blur="showMoment"
    />
    <UTextarea
      v-else-if="field.kind === 'textarea'"
      :model-value="text"
      :placeholder="fallbackText"
      :maxlength="field.maxLength"
      :disabled="locked"
      autoresize
      :rows="3"
      class="w-full"
      @update:model-value="set"
    />
    <URadioGroup
      v-else-if="segmented"
      :model-value="choice"
      :items="choiceItems"
      orientation="horizontal"
      variant="table"
      indicator="hidden"
      size="sm"
      :disabled="locked"
      @update:model-value="setChoice"
    />
    <USelect
      v-else-if="field.kind === 'choice'"
      :model-value="choice"
      :items="(choiceItems as SelectItem[])"
      :disabled="locked"
      class="w-full"
      @update:model-value="setChoice"
    />
    <BuilderIconPicker
      v-else-if="field.kind === 'icon'"
      :value="text || undefined"
      :label="label"
      :clearable="!field.required"
      :disabled="locked"
      @update="set"
    />
    <USwitch
      v-else-if="field.kind === 'boolean' && field.required"
      :model-value="value === true"
      :disabled="locked"
      @update:model-value="set"
    />
    <URadioGroup
      v-else-if="field.kind === 'boolean'"
      :model-value="toggle"
      :items="toggleItems"
      orientation="horizontal"
      variant="table"
      indicator="hidden"
      size="sm"
      :disabled="locked"
      @update:model-value="setToggle"
    />
    <BuilderRecordPicker
      v-else-if="recordKind"
      :kinds="[recordKind]"
      :value="record"
      :label="label"
      :clearable="!field.required"
      :disabled="locked"
      @update="(next: BuilderRecordRef | undefined) => set(next?.id)"
    />
    <BuilderMediaField
      v-else-if="field.kind === 'media'"
      :value="value"
      :label="label"
      :clearable="!field.required"
      :disabled="locked"
      @update="set"
    />
    <BuilderQueryField
      v-else-if="field.kind === 'query'"
      :field="field"
      :value="value"
      :label="label"
      :disabled="locked"
      @update="(next: BuilderQueryDescriptor) => set(next)"
    />
    <BuilderNumberInput
      v-else-if="field.kind === 'number'"
      :value="number"
      :min="field.min"
      :max="field.max"
      :step="step"
      :integer="field.integer"
      :disabled="locked"
      @update="set"
    />
    <div
      v-else-if="field.kind === 'color'"
      class="flex items-center gap-2"
    >
      <UPopover :disabled="locked">
        <UButton
          color="neutral"
          variant="outline"
          :aria-label="t('pickColour', { name: label })"
          :disabled="locked"
        >
          <span
            class="size-5 rounded-sm ring ring-default"
            :style="{ backgroundColor: text || undefined }"
          />
        </UButton>
        <template #content>
          <UColorPicker
            :model-value="text || undefined"
            format="hex"
            class="p-2"
            @update:model-value="(next?: string) => set(next?.toUpperCase())"
          />
        </template>
      </UPopover>
      <UInput
        :model-value="text"
        :placeholder="t('hexPlaceholder')"
        :disabled="locked"
        class="min-w-0 flex-1"
        @update:model-value="set"
      />
    </div>
    <BuilderLinkField
      v-else-if="field.kind === 'link'"
      :label="label"
      :value="value"
      :required="field.required"
      :disabled="locked"
      @update="set"
    />
    <BuilderActionField
      v-else-if="field.kind === 'action'"
      :label="label"
      :value="value"
      :link="linkValue"
      :link-label="link === undefined ? undefined : settingLabel(blockType, link)"
      :disabled="locked"
      @update="set"
      @update-link="(next: BuilderLink | undefined) => link !== undefined && emit('update', link, next)"
    />
    <div
      v-else-if="field.kind === 'list'"
      class="flex flex-col gap-2"
    >
      <div
        v-for="(item, index) in list"
        :key="index"
        class="flex items-center gap-1"
      >
        <UInput
          :model-value="item"
          :aria-label="t('item', { name: label, number: index + 1 })"
          :disabled="locked"
          class="min-w-0 flex-1"
          @update:model-value="(next: string) => setListItem(index, next)"
        />
        <UButton
          icon="i-lucide-arrow-up"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('itemUp', { number: index + 1 })"
          :disabled="locked || index === 0"
          @click="() => moveListItem(index, -1)"
        />
        <UButton
          icon="i-lucide-arrow-down"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('itemDown', { number: index + 1 })"
          :disabled="locked || index === list.length - 1"
          @click="() => moveListItem(index, 1)"
        />
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('itemRemove', { number: index + 1 })"
          :disabled="locked"
          @click="() => set(list.filter((_, at) => at !== index))"
        />
      </div>
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        class="self-start"
        :label="t('itemAdd')"
        :disabled="locked || !hasRoom"
        @click="() => set([...list, ''])"
      />
    </div>
    <LazyBuilderRichTextField
      v-else-if="field.kind === 'richText'"
      :value="text"
      :label="label"
      :disabled="locked"
      @update="set"
    />
  </UFormField>
</template>

<i18n lang="yaml">
el:
  default: Προεπιλογή
  "on": Ναι
  "off": Όχι
  urlPlaceholder: https://
  hexPlaceholder: "#1E4FD8"
  pickColour: "Επιλογή χρώματος: {name}"
  item: "{name}, {number}"
  itemUp: "Μετακίνηση πάνω: {number}"
  itemDown: "Μετακίνηση κάτω: {number}"
  itemRemove: "Αφαίρεση: {number}"
  itemAdd: Προσθήκη
  untranslated: Χωρίς μετάφραση
  sameEverywhere: Ίδιο σε κάθε γλώσσα
en:
  default: Default
  "on": "On"
  "off": "Off"
  urlPlaceholder: https://
  hexPlaceholder: "#1E4FD8"
  pickColour: "Pick a colour for {name}"
  item: "{name}, {number}"
  itemUp: "Move {number} up"
  itemDown: "Move {number} down"
  itemRemove: "Remove {number}"
  itemAdd: Add
  untranslated: Not translated
  sameEverywhere: Same in every language
</i18n>
