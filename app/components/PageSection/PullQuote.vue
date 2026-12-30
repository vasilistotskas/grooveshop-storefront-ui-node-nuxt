<script lang="ts" setup>
/**
 * A stated principle in large type: three dots, the lead-in text, the quote in
 * italic display type between the page language's quotation marks, and who
 * said it. It is not a customer's testimonial (`PageSection/Testimonials`).
 *
 * The dots are an ornament and carry no meaning, so they are hidden from
 * assistive technology. The section row's `title` is an admin label, not
 * copy, so it is not allowed to fall through onto the band as a tooltip.
 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  quote?: string
  text?: string
  attribution?: string
  /** Left out, the ink band. */
  surface?: 'default' | 'muted' | 'primary'
}>()

const mark = useBuilderMark()
const ground = computed(() => bandGroundClass(props.surface ?? 'ink'))
</script>

<template>
  <section
    v-if="quote"
    :class="ground"
  >
    <figure
      class="
        mx-auto flex w-full max-w-7xl flex-col items-center gap-6 px-6
        py-[clamp(64px,8vw,112px)] text-center
      "
    >
      <div
        aria-hidden="true"
        class="flex gap-2.5"
      >
        <span
          v-for="dot in 3"
          :key="dot"
          class="block size-3 rounded-full"
          :class="BAND_ACCENT"
        />
      </div>

      <p
        v-if="text"
        :data-builder-text="mark.text('/text')"
        class="max-w-[40em] text-lg/relaxed text-pretty"
      >
        {{ text }}
      </p>

      <blockquote
        class="
          max-w-[22em] font-display text-[clamp(28px,3.4vw,50px)] leading-[1.22]
          font-medium text-balance text-highlighted italic [quotes:auto]
        "
      >
        <p
          :data-builder-text="mark.text('/quote')"
          class="
            before:content-[open-quote]
            after:content-[close-quote]
          "
        >
          {{ quote }}
        </p>
      </blockquote>

      <figcaption
        v-if="attribution"
        :data-builder-text="mark.text('/attribution')"
        class="text-[15px]"
      >
        {{ attribution }}
      </figcaption>
    </figure>
  </section>
</template>
