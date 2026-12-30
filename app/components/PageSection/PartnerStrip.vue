<script lang="ts" setup>
/**
 * The partners and brands a store works with: a small label and the names in
 * italic display type, with a dot BETWEEN names (never after the last).
 *
 * The dot belongs to the item that precedes it and is dropped from the last,
 * so a wrapped line can end on a dot but the list never does.
 */
const props = defineProps<{
  /** The operator's section title; names the band when it has no label. */
  title?: string
  label?: string
  items?: { name: string, href?: string, nodeId?: string }[]
  /** Left out, the ink band. */
  surface?: 'default' | 'muted' | 'primary'
}>()

const mark = useBuilderMark()
const linkTo = useLinkTo()

const ground = computed(() => bandGroundClass(props.surface ?? 'ink'))
/** The accent reads on the page's surfaces and on ink, not on the primary tint. */
const labelColour = computed(() => props.surface === 'primary' ? '' : 'text-(--ui-secondary-text)')
</script>

<template>
  <section
    v-if="items?.length"
    :aria-label="label || title"
    :class="ground"
  >
    <div
      class="
        mx-auto flex w-full max-w-7xl flex-wrap items-center justify-center
        gap-x-5 gap-y-2.5 px-6 py-7.5
      "
    >
      <p
        v-if="label"
        :data-builder-text="mark.text('/label')"
        class="text-[13px] font-bold tracking-[0.16em] uppercase"
        :class="labelColour"
      >
        {{ label }}
      </p>
      <ul
        class="
          flex flex-wrap items-center justify-center gap-x-5 gap-y-2
          font-display text-[clamp(20px,1.9vw,26px)] font-medium
          text-highlighted italic
        "
      >
        <li
          v-for="(item, index) in items"
          :key="item.name"
          v-bind="mark(item)"
          :data-builder-text="item.href ? undefined : mark.text('/name')"
          class="flex items-center gap-5"
        >
          <NuxtLink
            v-if="item.href"
            :data-builder-text="mark.text('/name')"
            :to="linkTo(item.href)"
            class="
              inline-flex min-h-11 items-center underline-offset-4
              hover:underline
              focus-visible:outline-3 focus-visible:outline-offset-3
            "
          >
            {{ item.name }}
          </NuxtLink>
          <template v-else>
            {{ item.name }}
          </template>
          <span
            v-if="index < items.length - 1"
            aria-hidden="true"
            class="block size-2 shrink-0 rounded-full"
            :class="BAND_ACCENT"
          />
        </li>
      </ul>
    </div>
  </section>
</template>
