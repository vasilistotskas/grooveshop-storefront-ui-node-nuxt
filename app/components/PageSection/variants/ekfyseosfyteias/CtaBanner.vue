<script lang="ts" setup>
import '~/assets/css/tenants/ekfyseosfyteias.css'

/**
 * One ask in a dashed box: the question on the left, the apricot
 * button on the right. The operator's `backgroundColor` and `surface`
 * are not read: this store's colour roles are fixed, and an arbitrary
 * hex would escape them (and their dark mode).
 *
 * The box sits on the paper ground. After another paper band, whose own
 * bottom padding already spaces it, the band adds none above the box;
 * after a band of another surface (the cellar's raised gift band) the
 * box would touch that band's edge, so the band opens with its own.
 * Each paper band says so with `data-fy-surface="ground"`.
 *
 * The button is the `primaryButton` part (`useButtonElement`): the tenant's
 * apricot pill with its arrow while the merchant chooses none of its colour,
 * style, size and icon; a choice draws it as that button.
 */
// The section row hands over every prop its type admits. The ones this
// band does not read must not fall through onto it as DOM attributes.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  heading?: string
  description?: string
  primaryButton?: ButtonElementProps
  /** The `element_group` part: the elements a merchant added, under the copy. */
  extras?: ElementGroupProps
}>()

const buttonElement = useButtonElement()
const groupElements = useElementGroup()

/** Whether the slot holds an element that draws something: the box is for it alone otherwise. */
const hasExtras = computed(() => groupElements(props.extras).length > 0)

const button = computed(() => buttonElement(props.primaryButton, { color: 'secondary', variant: 'solid', size: 'xl' }))

/** The tenant's own pill: the merchant chose neither colour, style, size nor icon. */
const pill = computed(() => !!button.value?.ownLook && button.value.ownSize && !button.value.icon)

const promotion = usePromotionTracking(() => props.heading || props.description)
</script>

<template>
  <section
    v-if="heading || description || button || hasExtras"
    v-bind="promotion()"
    class="
      bg-(--fy-ground) pt-[clamp(64px,8vw,112px)]
      [[data-fy-surface=ground]+&]:pt-0
    "
    data-fy-surface="ground"
  >
    <div
      class="mx-auto w-full max-w-[1280px] px-6 pb-[clamp(64px,8vw,112px)]"
    >
      <div
        class="
          grid items-center gap-x-14 gap-y-7 rounded-[32px] border-2
          border-dashed border-(--fy-text) p-[clamp(28px,4vw,56px)]
        "
        :class="button
          ? 'grid-cols-[repeat(auto-fit,minmax(min(360px,100%),1fr))]'
          : 'grid-cols-1'"
      >
        <div class="flex flex-col gap-3">
          <h2
            v-if="heading"
            class="
              font-display text-[clamp(30px,3vw,44px)] leading-[1.08]
              font-extrabold text-balance text-(--fy-text)
            "
          >
            {{ heading }}
          </h2>
          <p
            v-if="description"
            class="
              text-[18px] leading-[1.65] text-pretty text-(--fy-text-muted)
            "
          >
            {{ description }}
          </p>
          <PageSectionElementGroup :group="extras" />
        </div>

        <PageSectionVariantsEkfyseosfyteiasLink
          v-if="button && pill"
          v-bind="button.mark"
          :to="button.to"
          look="apricot"
          class="justify-self-start"
          arrow
        >
          {{ button.label }}
        </PageSectionVariantsEkfyseosfyteiasLink>
        <UButton
          v-else-if="button"
          v-bind="button.mark"
          :to="button.to"
          :label="button.label"
          :color="button.color"
          :variant="button.variant"
          :size="button.size"
          :icon="button.icon"
          class="justify-self-start"
        />
      </div>
    </div>
  </section>
</template>
