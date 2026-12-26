<script lang="ts" setup>
/**
 * The product page's purchase assurances under the buy button: the rows
 * `useProductAssurances` built (delivery, payment, returns), one line each
 * with, where the row has them, the estimated date, a note and the ways to pay
 * under it. The rows and their wording are the composable's, so both designs
 * say the same things.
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
      flex list-none flex-col divide-y divide-default rounded-[1rem] border
      border-default bg-muted px-4 py-1 text-sm
    "
  >
    <li
      v-for="row in rows"
      :key="row.kind"
      class="flex items-start gap-3 py-3"
    >
      <UIcon
        :name="row.icon"
        class="mt-0.5 size-5 shrink-0 text-toned"
      />
      <span class="flex min-w-0 flex-col">
        <ULink
          v-if="row.to"
          :to="row.to"
          class="
            font-medium text-highlighted
            hover:underline
          "
        >{{ row.text }}</ULink>
        <ProductAssuranceLine
          v-else
          :text="row.text"
          :room="row.note ? undefined : row.room"
          class="font-medium text-highlighted"
        />
        <span
          v-if="row.estimate"
          class="text-default"
        >{{ row.estimate }}</span>
        <ProductAssuranceLine
          v-if="row.note"
          :text="row.note"
          :room="row.room"
          class="text-xs text-muted"
        />
        <ul
          v-if="row.marks"
          class="mt-1.5 flex list-none flex-wrap gap-x-3 gap-y-1.5"
        >
          <li
            v-for="mark in row.marks"
            :key="mark.key"
            class="flex items-center gap-1.5 text-xs text-muted"
          >
            <ImgWithFallback
              v-if="mark.image"
              class="size-4 shrink-0 object-contain"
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
