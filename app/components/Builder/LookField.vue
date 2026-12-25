<script lang="ts" setup>
import type { PartLook, UiLook } from '~~/shared/builder/nuxt-ui/look'

/**
 * How a component looks, part by part: the merchant picks a part (its frame,
 * its title) and sets design tokens on it, each a step of a scale. Never a
 * class or a free colour, so what is saved reads in every design.
 */
const props = defineProps<{
  field: Extract<BuilderSettingField, { kind: 'look' }>
  value: UiLook | undefined
  disabled: boolean
}>()
const emit = defineEmits<{ update: [value: UiLook | undefined] }>()

const { t } = useStoreI18n('components/Builder/LookField')
const { settingLabel, optionLabel } = useBuilderLabels()

const UNSET = '@unset'
const part = ref(props.field.parts.includes('root') ? 'root' : props.field.parts[0]!)
/** A dot by each part that has a look already. */
const parts = computed(() => props.field.parts.map(name => ({ label: `${settingLabel(name)}${props.value?.[name] ? ' •' : ''}`, value: name })))
const tokens = computed(() => Object.entries(props.field.tokens).map(([name, steps]) => ({
  name,
  items: [{ label: t('default'), value: UNSET }, ...steps.map(step => ({ label: optionLabel(name, step), value: step }))],
})))

function set(token: string, step: string): void {
  const { [token as keyof PartLook]: _, ...rest } = props.value?.[part.value] ?? {}
  const look: PartLook = step === UNSET ? rest : { ...rest, [token]: step }
  const { [part.value]: __, ...others } = props.value ?? {}
  const next = Object.keys(look).length > 0 ? { ...others, [part.value]: look } : others
  emit('update', Object.keys(next).length > 0 ? next : undefined)
}
</script>

<template>
  <fieldset class="flex flex-col gap-3 rounded-md border border-default p-3">
    <legend class="px-1 text-sm font-medium">
      {{ settingLabel(field.path) }}
    </legend>
    <UFormField :label="t('part')">
      <USelect
        v-model="part"
        :items="parts"
        class="w-full"
      />
    </UFormField>
    <div class="grid grid-cols-2 gap-3">
      <UFormField
        v-for="token in tokens"
        :key="token.name"
        :label="settingLabel(token.name)"
        size="sm"
      >
        <USelect
          :model-value="value?.[part]?.[token.name as keyof PartLook] ?? UNSET"
          :items="token.items"
          :disabled="disabled"
          class="w-full"
          @update:model-value="(step: string) => set(token.name, step)"
        />
      </UFormField>
    </div>
  </fieldset>
</template>

<i18n lang="yaml">
el:
  part: Μέρος
  default: Προεπιλογή
en:
  part: Part
  default: Default
</i18n>
