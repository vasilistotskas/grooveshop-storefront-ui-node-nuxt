<script lang="ts" setup>
import BlogBreadcrumb from '~/components/variants/ekfyseosfyteias/Blog/Breadcrumb.vue'
import '~/assets/css/tenants/ekfyseosfyteias.css'

/**
 * One activity, as an article: the title large beside the photograph,
 * the post's subtitle as its lead, the body in a 700px column under a
 * dashed rule, and a sage band at the foot with the way back and a
 * related activity.
 *
 * The data and the head are the platform post's, unchanged
 * (`useBlogPostPage`); only the drawing differs. There are no comments
 * and no likes. The related activity is the first of the post's related
 * posts, which the platform serves after the page has rendered.
 */
/** The post drawn (`useBlogPostPage`'s `postId`). */
const props = defineProps<{ postId: number }>()

const { t, locale } = useStoreI18n('components/variants/ekfyseosfyteias/Storefront/BlogPost')
const localePath = useLocalePath()
const { blogPostUrl } = useUrls()
const coverPosition = useBlogCoverPosition()
const articleEnd = useTemplateRef<HTMLElement>('articleEnd')
const articleTitle = useTemplateRef<HTMLElement>('articleTitle')
const articleBody = useTemplateRef<HTMLElement>('articleBody')
const readingAids = useStorePreference('blogReadingAids')
const listen = useStorePreference('blogListen')
/** The sign-in a guest may open from the finished quiz. */
const quizSignInOpen = ref(false)

const {
  canonicalUrl,
  blogPost,
  refresh,
  blogPostCategoryName,
  blogPostTitle,
  blogPostSubtitle,
  blogPostBody,
  blogPostLanguage,
  blogPostSeries,
  blogPostQuiz,
  relatedPosts,
} = await useBlogPostPage({ postId: props.postId, articleMaxWidth: ARTICLE_COLUMN_MAX_WIDTH, articleEnd })

const { sections, trail } = await useBuilderSections('blog-post')
const { above, anchor, below } = useSectionsAroundAnchor(() => sections.value, 'blog-post')
const { sections: middleSections } = await useBuilderSections('blog-post-middle')
const split = computed(() => middleSections.value.length ? splitBlogArticle(blogPostBody.value) : null)
// What `page_contents` lists, in page order; the middle ones stand only where the article is split for them.
provideHeadingSections(() => [...above.value, ...(split.value ? middleSections.value : []), ...below.value])

onReactivated(async () => {
  await refresh()
})

const breadcrumb = computed(() => [
  { label: t('breadcrumb.home'), to: 'index' as const },
  { label: t('breadcrumb.activities'), to: 'blog' as const },
  { label: blogPostTitle.value },
])
// It stands inside the article, which a section above it is drawn before.
trail.crumbs.value = () => h(BlogBreadcrumb, { items: breadcrumb.value })

// Where the page stands, for search engines: said whether the store shows the trail or not.
useSchemaOrg([
  defineBreadcrumb(computed(() => ({
    itemListElement: breadcrumb.value.map(crumb => ({
      name: crumb.label,
      item: crumb.to ? localePath(crumb.to) : canonicalUrl.value,
    })),
  }))),
])

const related = computed(() => {
  const post = relatedPosts.value?.[0]
  return post
    ? {
        url: localePath({ path: blogPostUrl(post.id, post.slug) }),
        title: extractTranslated(post, 'title', locale.value) ?? '',
        image: post.mainImagePath,
      }
    : undefined
})

const shareOptions = computed(() => ({
  title: blogPostTitle.value,
  text: blogPostSubtitle.value || '',
  url: import.meta.client ? window.location.href : '',
}))

const { share, isSupported } = useShare(shareOptions)

const startShare = async () => {
  try {
    await share()
  }
  catch (error) {
    log.error({ action: 'share:failed', error })
  }
}

const CARD_FOCUS = `
  focus-visible:outline-3 focus-visible:outline-offset-3
  focus-visible:outline-(color:--fy-focus)
`
</script>

<template>
  <template v-if="blogPost">
    <div
      v-if="above.length"
      class="bg-(--fy-ground) py-[clamp(48px,6vw,80px)] text-(--fy-text)"
    >
      <PageSectionStack
        :sections="above"
        placement="top"
        class="mx-auto max-w-[1280px] px-6"
      />
    </div>
    <PageSectionAnchorMark :section="anchor">
      <article class="bg-(--fy-ground) text-(--fy-text)">
        <header
          class="
            mx-auto grid w-full max-w-[1280px]
            grid-cols-[repeat(auto-fit,minmax(min(460px,100%),1fr))]
            items-center gap-x-18 gap-y-10 px-6 pt-[clamp(40px,5vw,72px)]
            pb-[clamp(40px,5vw,64px)]
          "
        >
          <div class="flex min-w-0 flex-col items-start gap-[22px]">
            <PageTrail>
              <BlogBreadcrumb :items="breadcrumb" />
            </PageTrail>
            <p class="flex flex-wrap items-center gap-2.5">
              <span
                v-if="blogPostCategoryName"
                class="
                  rounded-full bg-(--fy-raised) px-3 py-[5px] text-[13px]
                  font-semibold text-(--fy-eyebrow)
                "
              >{{ blogPostCategoryName }}</span>
              <!-- A real space: the page's Markdown copy reads text, not the
                   flex gap, and glued the category to the date. -->
              {{ ' ' }}<ShopTime
                v-if="blogPost.publishedAt"
                :datetime="blogPost.publishedAt"
                :locale="locale"
                day="numeric"
                month="long"
                year="numeric"
                class="text-sm font-semibold text-(--fy-accent-text)"
              />
              <template v-if="blogPost.level">
                {{ ' ' }}<BlogLevel
                  :level="blogPost.level"
                  class="
                    rounded-full border border-(--fy-text-muted) px-3 py-1
                    text-[13px] font-semibold text-(--fy-text)
                  "
                />
              </template>
            </p>
            <!-- min-w-0 + wrap-anywhere: a long Greek word may break rather than run under the photograph. -->
            <h1
              ref="articleTitle"
              :tabindex="readingAids ? -1 : undefined"
              class="
                min-w-0 font-display text-[clamp(40px,4.4vw,64px)]
                leading-[0.98] font-extrabold tracking-tight text-balance
                wrap-anywhere hyphens-auto
              "
            >
              {{ blogPostTitle }}
            </h1>
            <p
              v-if="blogPostSubtitle"
              class="
                max-w-[30em] text-[clamp(19px,1.6vw,22px)] leading-[1.6]
                text-pretty
              "
            >
              {{ blogPostSubtitle }}
            </p>
            <BlogSeriesPlace
              v-if="blogPostSeries"
              :series="blogPostSeries"
            />
            <ClientOnly>
              <UButton
                v-if="isSupported"
                :title="t('share')"
                :aria-label="t('share')"
                size="md"
                icon="i-lucide-share-2"
                square
                color="neutral"
                variant="outline"
                @click="startShare"
              />
              <ShareLinks
                v-else
                :title="shareOptions.title"
                :url="shareOptions.url"
                size="md"
                variant="outline"
              />

              <template #fallback>
                <USkeleton class="size-9 rounded-md" />
              </template>
            </ClientOnly>
            <LazyBlogListen
              v-if="listen"
              :title="articleTitle"
              :body="articleBody"
              :language="blogPostLanguage"
            />
          </div>

          <ImgWithFallback
            v-if="blogPost.mainImagePath"
            :src="blogPost.mainImagePath"
            :alt="blogPostTitle"
            :width="800"
            :height="1000"
            sizes="xs:100vw sm:100vw md:100vw lg:640px"
            fit="cover"
            :modifiers="{ position: coverPosition }"
            densities="x1 x2"
            loading="eager"
            fetchpriority="high"
            preload
            class="
              block aspect-4/5 max-h-[640px] w-full rounded-[28px] object-cover
            "
          />
        </header>

        <div class="mx-auto w-full max-w-[1280px] px-6">
          <div
            ref="articleBody"
            :data-reading-body="readingAids ? '' : undefined"
            class="
              mx-auto max-w-[700px] border-t-[1.5px] border-dashed
              border-(--fy-rule) py-[clamp(32px,4vw,48px)]
            "
          >
            <!-- Static HTML: hydrated never. -->
            <LazyVariantsEkfyseosfyteiasBlogProse
              hydrate-never
              :html="split?.before ?? blogPostBody"
              :embedded-videos="blogPost.embeddedVideos"
              open-first-faq
            />
            <template v-if="split">
              <PageSectionStack
                :data-listen-skip="listen ? '' : undefined"
                :sections="middleSections"
                placement="below-content"
              />
              <LazyVariantsEkfyseosfyteiasBlogProse
                hydrate-never
                :html="split.after"
                :embedded-videos="blogPost.embeddedVideos"
                :open-first-faq="!hasFaqAccordion(split.before)"
              />
            </template>
            <div
              ref="articleEnd"
              aria-hidden="true"
            />
            <!-- After the text, so Tab from its last link reaches the button. -->
            <LazyBlogReadingAids
              v-if="readingAids"
              :title="articleTitle"
            />
          </div>
          <!-- Live a screen before it is reached: a press on it before that is lost. -->
          <LazyBlogQuiz
            v-if="blogPostQuiz.length"
            v-model:sign-in-open="quizSignInOpen"
            :hydrate-on-visible="{ rootMargin: '600px' }"
            :post-id="blogPost.id"
            :questions="blogPostQuiz"
            class="
              mx-auto mb-[clamp(32px,4vw,48px)] max-w-[700px] rounded-[28px]
              bg-(--fy-surface) p-6
            "
          />
          <LazyAccountLoginFormModal
            v-if="quizSignInOpen"
            v-model="quizSignInOpen"
          />
          <BlogSeriesNext
            v-if="blogPostSeries?.next"
            :series="blogPostSeries"
            :next="blogPostSeries.next"
            class="
              mx-auto mb-[clamp(32px,4vw,48px)] max-w-[700px] rounded-[28px]
              bg-(--fy-raised)
            "
          />
        </div>

        <nav
          :aria-label="t('more_label')"
          class="bg-(--fy-raised)"
        >
          <div
            class="
              mx-auto grid w-full max-w-[1280px]
              grid-cols-[repeat(auto-fit,minmax(min(360px,100%),1fr))]
              items-stretch gap-5 px-6 py-[clamp(48px,6vw,80px)]
            "
          >
            <NuxtLinkLocale
              to="blog"
              class="
                flex flex-col justify-center gap-2 rounded-3xl border-2
                border-dashed border-(--fy-text) p-7 text-(--fy-text)
                hover:bg-(--fy-surface)
              "
              :class="CARD_FOCUS"
            >
              <span
                class="
                  text-[13px] font-bold tracking-[0.14em] text-(--fy-eyebrow)
                  uppercase
                "
              >{{ t('back') }}</span>
              <span class="font-display text-[28px] leading-[1.1] font-bold">{{ t('all_activities') }}</span>
            </NuxtLinkLocale>

            <NuxtLink
              v-if="related"
              :to="related.url"
              class="
                flex items-center gap-5 rounded-3xl bg-(--fy-surface) p-4
                text-(--fy-text)
              "
              :class="CARD_FOCUS"
            >
              <ImgWithFallback
                v-if="related.image"
                :src="related.image"
                alt=""
                :width="240"
                :height="240"
                sizes="120px"
                fit="cover"
                :modifiers="{ position: coverPosition }"
                densities="x1 x2"
                loading="lazy"
                class="block size-[120px] shrink-0 rounded-2xl object-cover"
              />
              <span class="flex min-w-0 flex-col gap-1.5">
                <span
                  class="
                    text-[13px] font-bold tracking-[0.14em] text-(--fy-eyebrow)
                    uppercase
                  "
                >{{ t('related') }}</span>
                <span
                  class="
                    font-display text-[22px] leading-[1.15] font-bold
                    wrap-anywhere
                  "
                >{{ related.title }}</span>
              </span>
            </NuxtLink>
          </div>
        </nav>
      </article>
    </PageSectionAnchorMark>
    <div
      v-if="below.length"
      class="bg-(--fy-ground) py-[clamp(48px,6vw,80px)] text-(--fy-text)"
    >
      <PageSectionStack
        :sections="below"
        placement="below-content"
        class="mx-auto max-w-[1280px] px-6"
      />
    </div>
  </template>
</template>

<i18n lang="yaml">
el:
  breadcrumb:
    home: Αρχική
    activities: Δράσεις
  more_label: Περισσότερες δράσεις
  back: Πίσω
  all_activities: Όλες οι δράσεις
  related: Σχετική δράση
en:
  breadcrumb:
    home: Home
    activities: Activities
  more_label: More activities
  back: Back
  all_activities: All activities
  related: Related activity
</i18n>
