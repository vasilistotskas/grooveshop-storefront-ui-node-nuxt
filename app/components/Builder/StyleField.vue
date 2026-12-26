<script lang="ts" setup>
import type { ElementStyle, PartStyle, StyleScale } from '~~/shared/builder/nuxt-ui/style'

/**
 * How an element looks, part by part: the merchant picks a part (the whole of
 * it, its title) and a step of each scale on it, never a class or a value of
 * their own. The grounds and the text colours are the ones that read on each
 * other in every design, in light and dark (`STYLE_CLASSES`).
 */
const props = defineProps<{
  label: string
  field: Extract<BuilderSettingField, { kind: 'style' }>
  value: ElementStyle | undefined
  disabled: boolean
}>()
const emit = defineEmits<{ update: [value: ElementStyle | undefined] }>()

const { t } = useStoreI18n('components/Builder/StyleField')
const { stylePartLabel, styleScaleLabel, styleStepLabel } = useBuilderLabels()

const UNSET = '@unset'
const part = ref(props.field.parts[0]!)
const parts = computed(() => props.field.parts.map(name => ({
  label: props.value?.[name] ? t('changed', { part: stylePartLabel(name) }) : stylePartLabel(name),
  value: name,
})))
const scales = computed(() => Object.entries(props.field.scales).map(([name, steps]) => ({
  name: name as StyleScale,
  label: styleScaleLabel(name),
  items: [{ label: t('default'), value: UNSET }, ...steps.map(step => ({ label: styleStepLabel(name, step), value: step }))],
})))

/** `values` with `name` set to `value`, or without it. */
function replaced<T>(values: Readonly<Record<string, T>> | undefined, name: string, value: T | undefined): Record<string, T> {
  const others = Object.entries(values ?? {}).filter(([key]) => key !== name)
  return Object.fromEntries(value === undefined ? others : [...others, [name, value]])
}

/** The style with a step set on the part, or taken off it: a part with none left is taken out, and so is the style. */
function set(scale: StyleScale, step: string): void {
  const steps: PartStyle = replaced(props.value?.[part.value], scale, step === UNSET ? undefined : step)
  const next: ElementStyle = replaced(props.value, part.value, Object.keys(steps).length > 0 ? steps : undefined)
  emit('update', Object.keys(next).length > 0 ? next : undefined)
}
</script>

<template>
  <fieldset class="flex flex-col gap-3 rounded-md border border-default p-3">
    <legend class="px-1 text-sm font-medium">
      {{ label }}
    </legend>
    <UFormField
      v-if="field.parts.length > 1"
      :label="t('part')"
    >
      <USelect
        v-model="part"
        :items="parts"
        class="w-full"
      />
    </UFormField>
    <div class="grid grid-cols-2 gap-3">
      <UFormField
        v-for="scale in scales"
        :key="scale.name"
        :label="scale.label"
        size="sm"
      >
        <USelect
          :model-value="value?.[part]?.[scale.name] ?? UNSET"
          :items="scale.items"
          :disabled="disabled"
          class="w-full"
          @update:model-value="(step: string) => set(scale.name, step)"
        />
      </UFormField>
    </div>
  </fieldset>
</template>

<i18n lang="yaml">
el:
  part: Σε ποιο σημείο
  changed: "{part} (αλλαγμένο)"
  default: Προεπιλογή
en:
  part: Which part
  changed: "{part} (changed)"
  default: Default
</i18n>
