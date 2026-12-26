<script lang="ts" setup>
const { t } = useStoreI18n('components/Storefront/BlogIndex')
const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()

const breadcrumb = computed(() => [{ label: t('breadcrumb.items.blog.label') }])

useSeoMeta({
  description: t('description'),
  ogDescription: t('description'),
})
useHead({
  // seo.title, not title: `title` is also the page's h1, where the bare
  // word reads correctly. Only the document title needs the qualifier.
  title: t('seo.title'),
})

// The search lives in the URL like the filters do, so a result page can
// be shared and the back button undoes it.
const term = ref(String(route.query.search ?? ''))
useKeepTypedBeforeHydration(reactive({ term }))

const { page, sections } = await useBuilderPage('blog')

watch(() => route.query.search, (value) => {
  term.value = String(value ?? '')
})

const onSearch = async () => {
  const value = term.value.trim()
  await router.push(localePath({
    path: route.path,
    query: { ...route.query, search: value || undefined, page: undefined },
  }))
}
</script>

<template>
  <StorefrontAnchoredPage
    page-type="blog"
    :page="page"
    :sections="sections"
  >
    <template #trail>
      <PageTrail
        contained
        class="pt-6"
      >
        <PageBreadcrumb :items="breadcrumb" />
      </PageTrail>
    </template>

    <template #default="{ heading }">
      <UContainer
        class="
          flex flex-col gap-6 pt-6 pb-14
          lg:gap-8 lg:pt-8 lg:pb-22
        "
      >
        <header class="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div class="flex min-w-0 flex-col gap-2">
            <component
              :is="heading"
              v-if="heading"
              class="
                font-display text-[1.875rem]/[1.1] font-bold tracking-[-0.02em]
                text-highlighted
                lg:text-[2.25rem]/[1.1]
              "
            >
              {{ t('title') }}
            </component>
            <p class="max-w-prose text-toned">
              {{ t('lead') }}
            </p>
          </div>

          <form
            role="search"
            class="
              w-full
              sm:w-72
            "
            @submit.prevent="onSearch"
          >
            <UInput
              v-model="term"
              name="term"
              type="search"
              icon="i-lucide-search"
              :placeholder="t('search.placeholder')"
              :aria-label="t('search.label')"
              size="lg"
              class="w-full"
            />
          </form>
        </header>

        <BlogPostsList />
      </UContainer>
    </template>
  </StorefrontAnchoredPage>
</template>

<i18n lang="yaml">
el:
  title: Blog
  lead: Άρθρα και οδηγοί από την ομάδα μας — πρακτικές συμβουλές, αναλύσεις και απαντήσεις στις πιο συχνές απορίες.
  search:
    label: Αναζήτηση στα άρθρα
    placeholder: Αναζήτηση άρθρων
  seo:
    # Tenant-NEUTRAL: this string ships to every storefront. "τεχνολογίας"
    # would advertise tenant #1's subject matter on a natural-products
    # shop (same class of leak as the old brand links in useFooterLinks).
    title: "Blog: Άρθρα, νέα και οδηγοί"
  # Tenant-NEUTRAL, like seo.title above: no product domain named.
  description: Άρθρα, οδηγοί και νέα από την ομάδα μας — πρακτικές συμβουλές, αναλύσεις και απαντήσεις στις πιο συχνές απορίες.
  breadcrumb:
    items:
      blog:
        label: Blog
en:
  title: Blog
  lead: Articles and guides from our team — practical advice, analysis and answers to the questions we are asked most.
  search:
    label: Search the articles
    placeholder: Search articles
  seo:
    title: "Blog: articles, news and guides"
  description: Articles, guides and news from our team — practical advice, analysis and answers to the questions we are asked most.
  breadcrumb:
    items:
      blog:
        label: Blog
</i18n>
