<script lang="ts" setup>
import { UI_BINDINGS, UI_COMPONENTS } from '~/utils/uiComponents'

/**
 * Draws any generated Nuxt UI element (`shared/builder/nuxt-ui`): its settings
 * as the component's props, its parts as the component's slots, its children
 * in the slot that holds them, each drawn by this same component. No element
 * has a file of its own: what differs is data (`UI_BINDINGS`).
 */
const props = defineProps<{ type: string, part: UiPart }>()

const linkTo = useLinkTo()
const mark = useBuilderMark()

const component = computed(() => UI_COMPONENTS[props.type])
const binding = computed(() => UI_BINDINGS[props.type] ?? {})

/** The slots with elements in them, by the component's own name for each: one it is not given falls back to the component's own. */
const filled = computed(() => {
  const { main = 'default', repeat, slots = {} } = binding.value
  const parts = Object.entries(slots).map(([part, slot]) => ({ slot, elements: (props.part[part] as UiPart | undefined)?.elements }))
  if (!repeat) parts.push({ slot: main, elements: props.part.elements })
  return parts.filter((part): part is { slot: string, elements: UiItem[] } => !!part.elements?.length)
})

const bound = computed(() => uiElementProps(props.type, props.part, linkTo, new Set(Object.keys(binding.value.slots ?? {}))))
const items = computed(() => props.part.items as UiPart[] | undefined)
/** The items' own elements, for the slot that draws one item. */
const itemSlot = computed(() => binding.value.itemSlot && items.value?.some(item => item.elements?.length) ? binding.value.itemSlot : undefined)
const trigger = computed(() => binding.value.trigger ? props.part.trigger as (UiPart & UiTrigger) | undefined : undefined)

/** A field's own words go to the `UFormField` around it, which ties them to it for a screen reader. */
const FIELD_WORDS = ['label', 'description', 'hint', 'help', 'required'] as const
const wrapped = computed(() => binding.value.field && !['checkbox', 'switch'].includes(props.type))
const fieldWords = computed(() => Object.fromEntries(FIELD_WORDS.map(name => [name, props.part[name]])))
const fieldProps = computed(() => Object.fromEntries(Object.entries(bound.value).filter(([name]) => !(FIELD_WORDS as readonly string[]).includes(name))))
</script>

<template>
  <UFormField
    v-if="component && wrapped"
    v-bind="{ ...mark(part), ...fieldWords }"
    :name="part.nodeId"
  >
    <component
      :is="component"
      v-bind="fieldProps"
      class="w-full"
    />
  </UFormField>
  <component
    :is="component"
    v-else-if="component"
    v-bind="{ ...mark(part), ...bound, ...(binding.repeat && { items: part.elements ?? [] }) }"
  >
    <template
      v-if="trigger"
      #default
    >
      <UButton
        v-bind="mark(trigger)"
        :label="trigger.label"
        :icon="trigger.icon"
        :color="trigger.color"
        :variant="trigger.variant"
        :size="trigger.size"
      />
    </template>
    <template
      v-else-if="binding.repeat"
      #default="{ item }"
    >
      <PageSectionUiElement v-bind="(item as UiItem)" />
    </template>
    <template
      v-if="itemSlot"
      #[itemSlot]="{ item }"
    >
      <PageSectionUiElement
        v-for="element in (item as UiPart).elements"
        :key="element.part.nodeId"
        v-bind="element"
      />
      <template v-if="!(item as UiPart).elements?.length">
        {{ (item as UiPart).content }}
      </template>
    </template>
    <template
      v-for="{ slot, elements } in filled"
      :key="slot"
      #[slot]
    >
      <PageSectionUiElement
        v-for="element in elements"
        :key="element.part.nodeId"
        v-bind="element"
      />
    </template>
  </component>
</template>
