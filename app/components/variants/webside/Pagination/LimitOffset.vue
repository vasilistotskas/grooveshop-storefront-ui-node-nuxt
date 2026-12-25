<script lang="ts" setup>
const props = defineProps({
  totalPages: {
    type: Number,
    required: false,
    default: 1,
  },
  pageTotalResults: {
    type: Number,
    required: false,
    default: 0,
  },
  page: {
    type: Number,
    required: false,
    default: 1,
  },
  offset: {
    type: Number,
    required: true,
  },
  limit: {
    type: Number,
    required: false,
    default: 10,
  },
})

const route = useRoute()
const { isMobileOrTablet } = useDevice()
const localePath = useLocalePath()
const { t } = useStoreI18n('components/variants/webside/Pagination/LimitOffset')

const maxVisibleButtons = computed(() => (isMobileOrTablet.value ? 2 : 3))

const firstPageNumber = computed(() => 1)
const lastPageNumber = computed(() => props.totalPages)
const startPage = computed(() => {
  if (props.page === 1) {
    return 1
  }
  if (props.page === props.totalPages) {
    if (props.totalPages - maxVisibleButtons.value + 1 === 0) {
      return 1
    }
    return props.totalPages - maxVisibleButtons.value + 1
  }
  return props.page - 1
})

const isInFirstPage = computed(() => props.page === 1)
const isInLastPage = computed(() => props.page === props.totalPages)

const shouldDisplayFirstPage = computed(() => {
  return !isInFirstPage.value && props.page > firstPageNumber.value + 1
})
const shouldDisplayLastPage = computed(() => {
  return !isInLastPage.value && props.page < lastPageNumber.value - 1
})
const shouldDisplayPreviousTripleDots = computed(() => {
  return props.page > maxVisibleButtons.value
})
const shouldDisplayNextTripleDots = computed(() => {
  return props.page < props.totalPages - maxVisibleButtons.value + 1
})

const pages = computed(() => {
  const range: number[] = []
  let lastPageNumber: number
  if (!props.totalPages) {
    return range
  }
  if (props.totalPages < maxVisibleButtons.value) {
    lastPageNumber = props.totalPages
  }
  else {
    lastPageNumber = Math.min(
      startPage.value + maxVisibleButtons.value - 1,
      props.totalPages,
    )
  }
  const startPageNumber = isInLastPage.value
    ? startPage.value - 1
    : startPage.value
  for (let i = startPageNumber; i <= lastPageNumber; i += 1) {
    range.push(i)
  }

  if (maxVisibleButtons.value === range.length) {
    if (isInFirstPage.value) {
      range.pop()
    }
    if (isInLastPage.value) {
      range.shift()
    }
  }

  return range
})

const link = computed(() => {
  return route.path
})
</script>

<template>
  <div class="relative">
    <ol
      v-if="totalPages > 1"
      class="
        flex w-full items-center gap-1
        md:grid md:gap-4
      "
    >
      <li>
        <Anchor
          :to="{
            path: link,
            query: {
              limit,
              offset: isInFirstPage ? offset : offset - limit,
              ordering: route.query?.ordering,
              category: route.query?.category,
            },
          }"
          :text="t('previous_page')"
          :title="t('previous_page')"
          :disabled="isInFirstPage"
          :aria-disabled="isInFirstPage"
          @click="
            async () =>
              await navigateTo(localePath({
                path: route.path,
                query: {
                  limit,
                  offset: isInFirstPage ? offset : offset - limit,
                  ordering: route.query?.ordering,
                  category: route.query?.category,
                },
              }))
          "
        >
          <span
            class="
              text-primary-950
              dark:text-primary-50
            "
          >
            <UIcon name="i-fa-solid-angle-left" />
          </span>
        </Anchor>
      </li>

      <li
        v-if="shouldDisplayFirstPage"
      >
        <Anchor
          :to="{
            path: link,
            query: {
              limit,
              offset: 0,
              ordering: route.query?.ordering,
              category: route.query?.category,
            },
          }"
          :class="{
            'grid grid-cols-2 gap-1': shouldDisplayPreviousTripleDots,
          }"
          :text="t('first_page')"
          :title="t('first_page')"
          :disabled="isInFirstPage"
          :aria-disabled="isInFirstPage"
          @click="
            async () =>
              await navigateTo(localePath({
                path: route.path,
                query: {
                  limit,
                  offset: 0,
                  ordering: route.query?.ordering,
                  category: route.query?.category,
                },
              }))
          "
        >
          <span
            class="
              grid w-full items-center justify-center rounded-[0.25rem]
              bg-primary-100 px-2 py-1 text-primary-950
              dark:bg-primary-900 dark:text-primary-50
            "
          >{{ firstPageNumber }}</span>
          <span
            v-if="shouldDisplayPreviousTripleDots"
            class="
              grid self-end justify-self-start text-sm text-primary-950
              dark:text-primary-50
            "
          >...</span>
        </Anchor>
      </li>

      <li
        v-for="pageEntry in pages"
        :key="pageEntry"
      >
        <Anchor
          :to="{
            path: link,
            query: {
              limit,
              offset: (pageEntry - 1) * limit,
              ordering: route.query?.ordering,
              category: route.query?.category,
            },
          }"
          :class="[
            `
              grid w-full items-center justify-center rounded-[0.25rem] px-2
              py-1
            `,
            pageEntry === page ? 'bg-primary text-(--ui-on-primary)' : `
              bg-primary-100 text-primary-950
              dark:bg-primary-900 dark:text-primary-50
            `,
          ]"
          :aria-current="pageEntry === page ? 'page' : undefined"
          :text="String(pageEntry)"
          :title="t('go_to_page', { page: pageEntry })"
          @click="
            async () =>
              await navigateTo(localePath({ path: link, query: { limit, offset: (pageEntry - 1) * limit, ordering: route.query?.ordering, category: route.query?.category } }))
          "
        >
          {{ pageEntry }}
        </Anchor>
      </li>

      <li
        v-if="shouldDisplayLastPage"
      >
        <Anchor
          :to="{
            path: link,
            query: {
              limit,
              offset: (totalPages - 1) * limit,
              ordering: route.query?.ordering,
              category: route.query?.category,
            },
          }"
          :class="{
            'grid grid-cols-2 gap-1': shouldDisplayNextTripleDots,
          }"
          :text="String(lastPageNumber)"
          :disabled="isInLastPage"
          :aria-disabled="isInLastPage"
          :title="
            t('go_to_page', { page: lastPageNumber })
          "
          @click="
            async () =>
              await navigateTo(localePath({ path: link, query: { limit, offset: (totalPages - 1) * limit, ordering: route.query?.ordering, category: route.query?.category } }))
          "
        >
          <span
            v-if="shouldDisplayNextTripleDots"
            class="
              grid self-end justify-self-end text-sm text-primary-950
              dark:text-primary-50
            "
          >...</span>
          <span
            class="
              grid w-full items-center justify-center rounded-[0.25rem]
              bg-primary-100 px-2 py-1 text-primary-950
              dark:bg-primary-900 dark:text-primary-50
            "
          >{{ lastPageNumber }}</span>
        </Anchor>
      </li>

      <li>
        <Anchor
          :to="{
            path: link,
            query: {
              limit,
              offset: offset + limit,
              ordering: route.query?.ordering,
              category: route.query?.category,
            },
          }"
          :text="t('next_page')"
          :disabled="isInLastPage"
          :aria-disabled="isInLastPage"
          :title="
            isInLastPage
              ? t('you_are_on_last_page')
              : t('next_page')
          "
          @click="
            async () =>
              await navigateTo(localePath({ path: link, query: { limit, offset: offset + limit, ordering: route.query?.ordering, category: route.query?.category } }))
          "
        >
          <span
            class="
              text-primary-950
              dark:text-primary-50
            "
          ><UIcon name="i-fa-solid-angle-right" /></span>
        </Anchor>
      </li>
    </ol>
  </div>
</template>

<i18n lang="yaml">
el:
  previous_page: Προηγούμενη σελίδα
  next_page: Επόμενη σελίδα
  first_page: Πρώτη σελίδα
  last_page: Τελευταία σελίδα
  go_to_page: Μετάβαση στη σελίδα {page}
  you_are_on_last_page: Είστε στην τελευταία σελίδα
en:
  previous_page: Previous page
  next_page: Next page
  first_page: First page
  last_page: Last page
  go_to_page: Go to page {page}
  you_are_on_last_page: You are on the last page
</i18n>
