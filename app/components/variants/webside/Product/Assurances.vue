<script lang="ts" setup>
/**
 * Webside's purchase assurances under the buy button: the rows
 * `useProductAssurances` built, in a dark-blue rounded box with a divider
 * between rows; a row's estimated date and its ways to pay sit under its text.
 */
defineProps<{
  rows: ProductAssuranceRow[]
  label: string
}>()
</script>

<template>
  <ul
    v-if="rows.length"
    :aria-label="label"
    class="
      flex list-none flex-col divide-y divide-info-200 rounded-xl bg-info-50
      px-4 py-1 text-sm text-info-800
      dark:divide-info-900 dark:bg-info-950 dark:text-info-300
    "
  >
    <li
      v-for="row in rows"
      :key="row.kind"
      class="flex items-start gap-3 py-3"
    >
      <UIcon
        :name="row.icon"
        class="mt-0.5 size-5 shrink-0"
      />
      <span class="flex min-w-0 flex-col">
        <ULink
          v-if="row.to"
          :to="row.to"
          class="hover:underline"
        >{{ row.text }}</ULink>
        <ProductAssuranceLine
          v-else
          :text="row.text"
          :room="row.note ? undefined : row.room"
        />
        <span v-if="row.estimate">{{ row.estimate }}</span>
        <ProductAssuranceLine
          v-if="row.note"
          :text="row.note"
          :room="row.room"
          class="text-xs"
        />
        <ul
          v-if="row.marks"
          class="mt-1.5 flex list-none flex-wrap gap-x-3 gap-y-1.5"
        >
          <li
            v-for="mark in row.marks"
            :key="mark.key"
            class="flex items-center gap-1.5 text-xs"
          >
            <ImgWithFallback
              v-if="mark.image"
              class="
                size-4 shrink-0 object-contain
                dark:invert
              "
              :src="mark.image"
              :width="16"
              :height="16"
              fit="contain"
              format="svg"
              background="transparent"
              alt=""
              densities="x1 x2"
            />
            <UIcon
              v-else
              :name="mark.icon"
              class="size-4 shrink-0"
            />
            <span>{{ mark.name }}</span>
          </li>
        </ul>
      </span>
    </li>
  </ul>
</template>
