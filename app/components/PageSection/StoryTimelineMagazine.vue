<script lang="ts" setup>
/**
 * `story_timeline` in its magazine look (`look: 'magazine'`), every design: the
 * heading and its line on the left, and on the right a row per entry between
 * dashed rules, the date in italic display type in the accent, then the title
 * and its text.
 */
defineProps<{
  heading?: string
  subheading?: string
  items: Array<{
    title: string
    date?: string
    text?: string
    icon?: string
    nodeId?: string
  }>
  surface?: BandGround
}>()

const mark = useBuilderMark()
</script>

<template>
  <PageSectionBandMagazine :surface="surface">
    <div
      class="
        grid grid-cols-[repeat(auto-fit,minmax(min(440px,100%),1fr))]
        items-center gap-x-18 gap-y-12
      "
    >
      <div
        v-if="heading || subheading"
        class="flex flex-col gap-4"
      >
        <PageSectionHeadline
          v-if="heading"
          :data-builder-text="mark.text('/heading')"
          :text="heading"
        />
        <p
          v-if="subheading"
          :data-builder-text="mark.text('/subheading')"
          class="text-lg/relaxed text-pretty text-muted"
        >
          {{ subheading }}
        </p>
      </div>

      <ol
        class="flex flex-col border-b-[1.5px] border-dashed border-current/30"
      >
        <li
          v-for="(item, index) in items"
          :key="index"
          v-bind="mark(item)"
          class="
            grid gap-x-6 gap-y-1 border-t-[1.5px] border-dashed
            border-current/30 py-5
            sm:grid-cols-[minmax(110px,1fr)_3fr]
          "
        >
          <span
            v-if="item.date || item.icon"
            :data-builder-text="item.date ? mark.text('/date') : undefined"
            class="
              flex items-center gap-2 self-start font-display text-[19px]
              text-accent italic lining-nums
            "
          >
            <UIcon
              v-if="item.icon"
              :name="item.icon"
              class="size-5 shrink-0"
            />
            {{ item.date }}
          </span>
          <span
            class="flex flex-col gap-1"
            :class="!item.date && !item.icon && 'sm:col-span-2'"
          >
            <strong
              :data-builder-text="mark.text('/title')"
              class="text-[17px] font-bold text-highlighted"
            >{{ item.title }}</strong>
            <span
              v-if="item.text"
              :data-builder-text="mark.text('/text')"
              class="text-[15px]/relaxed text-muted"
            >{{ item.text }}</span>
          </span>
        </li>
      </ol>
    </div>
  </PageSectionBandMagazine>
</template>
