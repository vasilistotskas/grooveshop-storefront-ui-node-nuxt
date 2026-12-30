<script lang="ts" setup>
import type { ButtonProps } from '@nuxt/ui'

/**
 * A section's button as it is drawn, in every section and design: the one
 * place that binds a `button` element (`useButtonElement`) to `UButton`. What
 * a section passes besides (a class, an arrow, a `ui`) goes on top of it, and
 * what the merchant set of the button's own on top of both (`more`).
 *
 * It is never wider than its place, and a label with no room for one line takes
 * more, where Nuxt UI would cut it: a shopper has to read what a button does,
 * and one as wide as its words makes a phone's page scroll sideways. It breaks a
 * word with no place to break too, so a row or a grid never measures it by one.
 *
 * A link is a link. A button with an action (`BUILDER_ACTION_TARGETS`) is a
 * `<button>` with the section's look, and the action's own component, which
 * draws nothing itself, says what it is called, what a click does and what
 * state it is in. Each loads only on a page that has one.
 */
const props = defineProps<{ button: ButtonElement }>()

defineOptions({ inheritAttrs: false })

defineSlots<{
  /** The section's own markup for the label, a wrapping one for instance. */
  default?(props: { label: string | undefined }): unknown
}>()

const ACTIONS = {
  addToCart: resolveComponent('LazyPageSectionActionAddToCart'),
  addToFavourites: resolveComponent('LazyPageSectionActionAddToFavourites'),
  copyCode: resolveComponent('LazyPageSectionActionCopyCode'),
  openWindow: resolveComponent('LazyPageSectionActionOpenWindow'),
}

const attrs = useAttrs()
const linkTo = useLinkTo()
const mark = useBuilderMark()
const avatarPicture = { img: resolveComponent('ImgWithFallback') }
const NO_SLOTS: ReadonlySet<string> = new Set()

/** What every button has, by its part: it keeps to its place, and its words take the lines they need. */
const FITS: Readonly<Record<string, string>> = {
  base: 'max-w-full wrap-anywhere',
  label: 'overflow-visible text-center whitespace-normal',
}

/** The section's own, then what else the merchant set: a style joins the section's part by part, over what every button has, and the merchant's step is the one that shows. */
const dressed = computed(() => {
  const { ui, ...more } = settingProps('button', props.button.more ?? {}, { linkTo, avatarPicture, slots: NO_SLOTS, avatarText: () => ({ [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/avatar/text') }) })
  const layers = [FITS, attrs.ui, ui] as (Record<string, unknown> | undefined)[]
  const parts = new Set(layers.flatMap(layer => Object.keys(layer ?? {})))
  return { ...attrs, ...more, ui: Object.fromEntries([...parts].map(part => [part, layers.map(layer => layer?.[part])])) }
})

/** Off by the merchant's word, whatever its action would allow. */
const off = computed(() => props.button.more?.disabled === true && { disabled: true })

/** What the section and the merchant dress the label with, for one drawn here and not by `UButton`. */
const labelClass = computed(() => (dressed.value as Pick<ButtonProps, 'ui'>).ui?.label)

/** The words of a button that leads somewhere: on the canvas they are drawn here, to be marked. */
const words = computed(() => (dressed.value as Pick<ButtonProps, 'label'>).label ?? props.button.label)

const drawn = computed(() => {
  const { mark, to, label, color, variant, size, icon } = props.button
  return { ...mark, to, label, color, variant, size, icon }
})
</script>

<template>
  <component
    :is="ACTIONS[button.action.kind]"
    v-if="button.action"
    v-slot="{ label, code, control }: ButtonActionDrawing"
    :action="button.action"
    :label="button.label"
  >
    <UButton
      v-bind="{ ...drawn, ...dressed, ...control, ...off }"
      type="button"
    >
      <template #default="{ ui }">
        <slot :label="label">
          <span
            :data-builder-text="mark.text('/label')"
            data-slot="label"
            :class="ui.label({ class: labelClass })"
          >{{ label }}</span>
        </slot>
        <!-- To read, not only to copy: never in two pieces, whatever room its label leaves. -->
        <span
          v-if="code"
          class="
            shrink-0 rounded-sm border border-dashed border-current px-1.5
            font-mono font-bold whitespace-nowrap
          "
        >{{ code }}</span>
      </template>
    </UButton>
  </component>
  <UButton
    v-else
    v-bind="{ ...drawn, ...dressed }"
  >
    <template
      v-if="$slots.default || (mark.onCanvas && words)"
      #default="{ ui }"
    >
      <slot :label="button.label">
        <span
          :data-builder-text="mark.text('/label')"
          data-slot="label"
          :class="ui.label({ class: labelClass })"
        >{{ words }}</span>
      </slot>
    </template>
  </UButton>
</template>
