// Written by `node scripts/builder/nuxt-ui/generate.ts`, never by hand.
import type { Component } from 'vue'
import { defineAsyncComponent } from 'vue'

/** One list of a component: the prop that takes it, what an item needs to be drawn, and the slot its own elements go in. */
export interface UiListBinding {
  prop: string
  needs: readonly string[] | 'always'
  requires?: readonly string[]
  main?: string
  /** The prop of an item that takes items of its own kind. */
  inner?: string
}

/** How a page fills a Nuxt UI component: what the block's settings do not say. */
export interface UiBinding {
  /** The settings without which it draws nothing, or `always`. */
  needs: readonly string[] | 'always'
  /** The settings it cannot be drawn without, every one of them. */
  requires?: readonly string[]
  /** The lists it is drawn from, each item by the same rule as an element: one that draws in every list. */
  lists?: readonly UiListBinding[]
  /** The slot its own elements go in. */
  main?: string
  /** Its other slots that take elements: the block's part to the component's slot. */
  slots?: Readonly<Record<string, string>>
  /** It places what it holds itself. */
  holds?: 'cells' | 'list' | 'copies' | 'slides'
  /** It takes the whole width of its place. */
  wide?: true
  /** Its button (the part `trigger`) opens it: over the page, or where it stands. */
  opens?: 'window' | 'place'
  /** Its title is a heading. */
  heading?: true
}

type Load = () => Promise<{ default: unknown }>

/** Asks for the script of each element's component. */
export const UI_LOADERS: Readonly<Record<string, Load>> = {
  alert: () => import('@nuxt/ui/components/Alert.vue'),
  avatar: () => import('@nuxt/ui/components/Avatar.vue'),
  avatar_group: () => import('@nuxt/ui/components/AvatarGroup.vue'),
  badge: () => import('@nuxt/ui/components/Badge.vue'),
  button: () => import('@nuxt/ui/components/Button.vue'),
  card: () => import('@nuxt/ui/components/Card.vue'),
  chat_message: () => import('@nuxt/ui/components/ChatMessage.vue'),
  chat_shimmer: () => import('@nuxt/ui/components/ChatShimmer.vue'),
  chip: () => import('@nuxt/ui/components/Chip.vue'),
  container: () => import('@nuxt/ui/components/Container.vue'),
  empty: () => import('@nuxt/ui/components/Empty.vue'),
  field_group: () => import('@nuxt/ui/components/FieldGroup.vue'),
  icon: () => import('@nuxt/ui/components/Icon.vue'),
  kbd: () => import('@nuxt/ui/components/Kbd.vue'),
  link: () => import('@nuxt/ui/components/Link.vue'),
  page_columns: () => import('@nuxt/ui/components/PageColumns.vue'),
  page_grid: () => import('@nuxt/ui/components/PageGrid.vue'),
  page_list: () => import('@nuxt/ui/components/PageList.vue'),
  page_logos: () => import('@nuxt/ui/components/PageLogos.vue'),
  page_section: () => import('@nuxt/ui/components/PageSection.vue'),
  page_feature: () => import('@nuxt/ui/components/PageFeature.vue'),
  pricing_plans: () => import('@nuxt/ui/components/PricingPlans.vue'),
  separator: () => import('@nuxt/ui/components/Separator.vue'),
  user: () => import('@nuxt/ui/components/User.vue'),
  color_mode_avatar: () => import('@nuxt/ui/components/color-mode/ColorModeAvatar.vue'),
  color_mode_image: () => import('@nuxt/ui/components/color-mode/ColorModeImage.vue'),
  accordion: () => import('@nuxt/ui/components/Accordion.vue'),
  carousel: () => import('@nuxt/ui/components/Carousel.vue'),
  chart: () => import('@nuxt/ui/components/Chart.vue'),
  marquee: () => import('@nuxt/ui/components/Marquee.vue'),
  progress: () => import('@nuxt/ui/components/Progress.vue'),
  progress_group: () => import('@nuxt/ui/components/ProgressGroup.vue'),
  stepper: () => import('@nuxt/ui/components/Stepper.vue'),
  table: () => import('@nuxt/ui/components/Table.vue'),
  tabs: () => import('@nuxt/ui/components/Tabs.vue'),
  tree: () => import('@nuxt/ui/components/Tree.vue'),
  timeline: () => import('@nuxt/ui/components/Timeline.vue'),
  modal: () => import('@nuxt/ui/components/Modal.vue'),
  slideover: () => import('@nuxt/ui/components/Slideover.vue'),
  popover: () => import('@nuxt/ui/components/Popover.vue'),
  dropdown_menu: () => import('@nuxt/ui/components/DropdownMenu.vue'),
  collapsible: () => import('@nuxt/ui/components/Collapsible.vue'),
}

/** The component of each element, a script of its own, loaded by the pages that have one. */
export const UI_COMPONENTS: Readonly<Record<string, Component>> = Object.fromEntries(
  Object.entries(UI_LOADERS).map(([type, load]) => [type, defineAsyncComponent(load as () => Promise<{ default: Component }>)]),
)

export const UI_BINDINGS: Readonly<Record<string, UiBinding>> = {
  alert: { needs: ['title', 'description'], main: 'actions', wide: true },
  avatar: { needs: ['alt', 'icon', 'src', 'text'] },
  avatar_group: { needs: [], main: 'default', holds: 'cells' },
  badge: { needs: ['label', 'icon', 'trailingIcon', 'avatar'] },
  button: { needs: ['avatar', 'icon', 'label', 'trailingIcon'] },
  card: { needs: ['description', 'title'], main: 'default', slots: { footer: 'footer' }, wide: true, heading: true },
  chat_message: { needs: ['parts'], main: 'actions', wide: true },
  chat_shimmer: { needs: ['text'] },
  chip: { needs: [], main: 'default', holds: 'cells' },
  container: { needs: [], main: 'default', wide: true },
  empty: { needs: ['title', 'description', 'icon', 'avatar'], main: 'actions', slots: { footer: 'footer' }, wide: true, heading: true },
  field_group: { needs: [], main: 'default', holds: 'cells' },
  icon: { needs: ['name'] },
  kbd: { needs: ['value'] },
  link: { needs: ['label'], requires: ['label', 'to'], main: 'default' },
  page_columns: { needs: [], main: 'default', holds: 'cells', wide: true },
  page_grid: { needs: [], main: 'default', holds: 'cells', wide: true },
  page_list: { needs: [], main: 'default', holds: 'list', wide: true },
  page_logos: { needs: [], lists: [{ prop: 'items', needs: ['src', 'icon'] }], wide: true, heading: true },
  page_section: { needs: ['title', 'description', 'headline'], main: 'default', slots: { body: 'body' }, wide: true, heading: true },
  page_feature: { needs: ['title'], requires: ['title'], wide: true, heading: true },
  pricing_plans: { needs: [], lists: [{ prop: 'plans', needs: ['price', 'description', 'features'], requires: ['title'], main: 'button' }], wide: true },
  separator: { needs: 'always' },
  user: { needs: ['name', 'description', 'avatar'] },
  color_mode_avatar: { needs: ['light', 'dark'] },
  color_mode_image: { needs: ['light', 'dark'] },
  accordion: { needs: [], lists: [{ prop: 'items', needs: ['content'], requires: ['label'], main: 'body' }], wide: true },
  carousel: { needs: [], main: 'default', holds: 'slides', wide: true },
  chart: { needs: [], lists: [{ prop: 'categories', needs: ['label'], requires: ['label'] }, { prop: 'data', needs: ['values'], requires: ['label'] }], wide: true },
  marquee: { needs: [], main: 'default', holds: 'copies', wide: true },
  progress: { needs: ['label'], requires: ['label', 'modelValue'], wide: true },
  progress_group: { needs: [], lists: [{ prop: 'items', needs: ['label'], requires: ['label', 'value'] }], wide: true },
  stepper: { needs: [], lists: [{ prop: 'items', needs: ['title'], requires: ['title'], main: 'content' }], wide: true },
  table: { needs: [], lists: [{ prop: 'columns', needs: ['label'], requires: ['label'] }, { prop: 'data', needs: ['cells'] }], wide: true },
  tabs: { needs: [], lists: [{ prop: 'items', needs: ['content'], requires: ['label'], main: 'content' }], wide: true },
  tree: { needs: [], lists: [{ prop: 'items', needs: ['label'], requires: ['label'], inner: 'children' }], wide: true },
  timeline: { needs: [], lists: [{ prop: 'items', needs: ['date', 'title', 'description'], main: 'description' }], wide: true },
  modal: { needs: ['description'], requires: ['title'], main: 'body', slots: { footer: 'footer' }, opens: 'window' },
  slideover: { needs: ['description'], requires: ['title'], main: 'body', slots: { footer: 'footer' }, opens: 'window' },
  popover: { needs: [], main: 'content', opens: 'place' },
  dropdown_menu: { needs: [], lists: [{ prop: 'items', needs: ['label'], requires: ['label', 'to'] }], opens: 'place' },
  collapsible: { needs: [], main: 'content', wide: true, opens: 'place' },
}
