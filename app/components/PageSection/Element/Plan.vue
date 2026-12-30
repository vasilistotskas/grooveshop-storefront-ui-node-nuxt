<script lang="ts" setup>
import { tv } from '@nuxt/ui/utils/tv'
import pricingPlanTheme from '#build/ui/pricing-plan'

/**
 * One package of a service (`pricing_plan`): its price is a text the merchant
 * wrote, drawn as it was written, and its points one on each line. It never
 * strikes a price through (`classify.ts`), and says no price to a search
 * engine: a product's page does that, from the product's own.
 */
const props = defineProps<{
  plan: UiPart
  /** Its words on one side and its price on the other, for plans that stand one under the other. */
  across: boolean
  /** The level of its title where the plans stand. */
  level: number
}>()

const { t } = useI18n({ useScope: 'global' })
const mark = useBuilderMark()
const draws = useElementDraws()
const onCanvas = useBuilderSurface() === 'canvas'

const said = (setting: string) => props.plan[setting] as string | undefined
const points = computed(() => (said('features') ?? '').split('\n').map(point => point.trim()).filter(point => point !== ''))
const buttons = computed(() => (props.plan.elements ?? []).filter(item => onCanvas || draws(item)))
/** One without its name, or with nothing under it, is not on the page: the editor's preview says so in it. */
const lacking = computed(() => onCanvas && !draws.item(UI_BINDINGS.pricing_plans!.lists![0]!, props.plan))

/** Every word in sight, and its layout by the room it has (`stacked-many`), not by the screen. */
const WORDS = 'whitespace-normal wrap-anywhere'
const ACROSS = {
  root: 'grid-cols-[2fr_1fr] divide-x divide-y-0 lg:grid-cols-[2fr_1fr] lg:p-6 xl:p-8 stacked-many:grid-cols-1 stacked-many:divide-x-0 stacked-many:divide-y',
  body: 'pe-6 pb-0 lg:col-span-1 lg:pe-6 stacked-many:pe-0 stacked-many:pb-6',
  footer: 'lg:mx-0 lg:max-w-none lg:p-0',
  features: 'grid grid-cols-2 lg:mt-6 stacked:grid-cols-1',
}
const UPRIGHT = { root: 'grid-rows-[1fr_auto] lg:p-6 xl:p-8', body: '', footer: '', features: '' }
const ui = computed(() => {
  const placed = props.across ? ACROSS : UPRIGHT
  return {
    ...placed,
    titleWrapper: 'flex-wrap',
    title: WORDS,
    description: `text-toned ${WORDS}`,
    priceWrapper: 'flex-wrap',
    price: WORDS,
    billing: 'max-w-full',
    billingPeriod: WORDS,
    billingCycle: `text-toned ${WORDS}`,
    feature: 'items-start',
    featureTitle: `text-toned ${WORDS}`,
    badge: 'h-auto max-w-full',
    tagline: `text-center ${WORDS}`,
    terms: `text-toned ${WORDS}`,
  }
})
const badge = computed(() => said('badge') ? { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: mark.text('/badge'), label: said('badge'), ui: { label: `overflow-visible ${WORDS}` } } : undefined)
/** The points have no slot of their own: on the editor's preview they are drawn here, dressed as the component does. */
const theme = tv({ extend: tv(pricingPlanTheme) })
const { success } = useAppConfig().ui.icons
const button = resolveComponent('PageSectionElement')
</script>

<template>
  <UPricingPlan
    v-bind="mark(plan)"
    :as="{ title: mark.tag(`h${level}`, '/title') }"
    :title="said('title') || (onCanvas ? t('builder_canvas.unnamed') : undefined)"
    :description="said('description')"
    :badge="badge"
    :price="said('price')"
    :billing-period="said('billingPeriod')"
    :billing-cycle="said('billingCycle')"
    :features="points"
    :tagline="said('tagline')"
    :terms="said('terms')"
    :variant="(plan.variant as 'soft' | 'subtle' | undefined)"
    :highlight="plan.highlight === true"
    :orientation="across ? 'horizontal' : 'vertical'"
    :ui="ui"
  >
    <template
      v-if="lacking"
      #description
    >
      <span
        v-if="said('description')"
        :data-builder-text="mark.text('/description')"
        class="mb-3 block"
      >{{ said('description') }}</span>
      <LazyPageSectionElementEmptyNote />
    </template>
    <template
      v-else-if="mark.onCanvas && said('description')"
      #description
    >
      <span :data-builder-text="mark.text('/description')">{{ said('description') }}</span>
    </template>
    <template
      v-if="mark.onCanvas && said('price')"
      #price
    >
      <span :data-builder-text="mark.text('/price')">{{ said('price') }}</span>
    </template>
    <template
      v-if="mark.onCanvas && (said('billingPeriod') || said('billingCycle'))"
      #billing="{ ui: planUi }"
    >
      <span
        :data-builder-text="said('billingPeriod') ? mark.text('/billingPeriod') : undefined"
        data-slot="billingPeriod"
        :class="planUi.billingPeriod({ class: ui.billingPeriod })"
      >{{ said('billingPeriod') || '\xA0' }}</span>
      <span
        v-if="said('billingCycle')"
        :data-builder-text="mark.text('/billingCycle')"
        data-slot="billingCycle"
        :class="planUi.billingCycle({ class: ui.billingCycle })"
      >{{ said('billingCycle') }}</span>
    </template>
    <template
      v-if="mark.onCanvas && points.length"
      #features
    >
      <li
        v-for="(point, index) in points"
        :key="index"
        :data-builder-text="mark.text('/features')"
        data-slot="feature"
        :class="theme().feature({ class: ui.feature })"
      >
        <UIcon
          :name="success"
          data-slot="featureIcon"
          :class="theme().featureIcon()"
        />
        <span
          data-slot="featureTitle"
          :class="theme().featureTitle({ class: ui.featureTitle })"
        >{{ point }}</span>
      </li>
    </template>
    <template
      v-if="mark.onCanvas && said('tagline')"
      #tagline
    >
      <span :data-builder-text="mark.text('/tagline')">{{ said('tagline') }}</span>
    </template>
    <template
      v-if="mark.onCanvas && said('terms')"
      #terms
    >
      <span :data-builder-text="mark.text('/terms')">{{ said('terms') }}</span>
    </template>
    <template
      v-if="buttons.length"
      #button
    >
      <component
        :is="button"
        v-for="item in buttons"
        :key="item.part.nodeId"
        v-bind="item"
        :look="{ ...FREE_LOOKS.button, size: 'lg' }"
        noted
        class="w-full justify-center"
      />
    </template>
  </UPricingPlan>
</template>
