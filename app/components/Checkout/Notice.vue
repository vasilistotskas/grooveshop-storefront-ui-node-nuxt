<script lang="ts" setup>
/**
 * What the checkout, or a page of an order, shows in place of itself: an icon,
 * what is so, what it means, and in its slot the ways on. The words are the
 * caller's. Every design draws it.
 */
withDefaults(defineProps<{
  icon: string
  title: string
  lead: string
  /** `h2` under a page that keeps its own title. */
  heading?: 'h1' | 'h2'
}>(), { heading: 'h1' })

const titleId = useId()
</script>

<template>
  <section
    :aria-labelledby="titleId"
    class="
      mx-auto flex max-w-xl flex-col items-start gap-4 rounded-[1.25rem]
      bg-default p-6 ring ring-default
      sm:p-8
    "
  >
    <UIcon
      :name="icon"
      class="size-8 text-highlighted"
    />
    <component
      :is="heading"
      :id="titleId"
      class="text-2xl font-bold text-balance text-highlighted"
    >
      {{ title }}
    </component>
    <p class="text-toned">
      {{ lead }}
    </p>
    <slot />
  </section>
</template>
