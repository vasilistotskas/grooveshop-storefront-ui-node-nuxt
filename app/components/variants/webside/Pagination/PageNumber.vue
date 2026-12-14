<script lang="ts" setup>
import type { PropType } from 'vue'
import type { ButtonProps } from '#ui/types'

const props = defineProps({
  count: {
    type: Number,
    required: false,
    default: 0,
  },
  pageSize: {
    type: Number,
    required: false,
    default: 10,
  },
  page: {
    type: Number,
    required: false,
    default: 1,
  },
  loading: {
    type: Boolean,
    required: false,
    default: false,
  },
  size: {
    type: String as PropType<ButtonProps['size']>,
    default: 'md',
  },
})

const route = useRoute()
const { isMobileOrTablet } = useDevice()
const localePath = useLocalePath()

const maxVisibleButtons = computed(() => (isMobileOrTablet.value ? 2 : 3))

const totalPages = computed(() => Math.ceil(props.count / props.pageSize))

/** Every page a real link (`pageLocation`), so a crawler can walk the list. */
const to = (target: number) => pageLocation(route, target)

const prevPageUrl = computed(() => {
  if (props.page <= 1) return null
  return localePath(pageLocation(route, props.page - 1))
})

const nextPageUrl = computed(() => {
  if (props.page >= totalPages.value) return null
  return localePath(pageLocation(route, props.page + 1))
})

useHead({
  // Inline array (not an accumulator) so ``rel`` keeps its literal type —
  // unhead v3 types ``Link`` as a union discriminated by ``rel``. Falsy
  // entries are dropped by unhead.
  link: () => [
    prevPageUrl.value ? { rel: 'prev', href: prevPageUrl.value } : undefined,
    nextPageUrl.value ? { rel: 'next', href: nextPageUrl.value } : undefined,
  ],
})
</script>

<template>
  <UPagination
    v-if="totalPages > 1"
    :page="page"
    :total="count"
    :items-per-page="pageSize"
    :to="to"
    :max="maxVisibleButtons"
    :disabled="loading"
    :size="size"
    :show-edges="isMobileOrTablet ? false : true"
    color="neutral"
  />
</template>
