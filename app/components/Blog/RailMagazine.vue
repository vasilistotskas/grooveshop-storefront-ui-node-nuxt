<script lang="ts" setup>
/**
 * A few posts in the magazine look of their band (`look: 'magazine'`, every
 * design): `Blog/Rail`'s teaser as season cards. Each names the season its post
 * was published in with the month and year beside it, then the title, the
 * subtitle and the level when the post has them, and a "read" link that carries
 * the title for a screen reader.
 *
 * The season and the month are read in UTC, so the server and the browser agree
 * on both. A grid that fills its row from `md` up; on a phone a row to swipe,
 * or one under the other (`phoneLayout: 'list'`, and a `stacked` rail, whose
 * added posts would land out of sight to the right).
 */
const props = defineProps<{
  posts: BlogPost[]
  stacked?: boolean
  phoneLayout?: 'list'
  phoneLimit?: number
}>()

const SEASON_BY_MONTH = [
  'winter',
  'winter',
  'spring',
  'spring',
  'spring',
  'summer',
  'summer',
  'summer',
  'autumn',
  'autumn',
  'autumn',
  'winter',
] as const

const { t, locale } = useStoreI18n('components/Blog/RailMagazine')
const { blogPostUrl } = useUrls()
const localePath = useLocalePath()
const coverPosition = useBlogCoverPosition()

const swiped = computed(() => !props.stacked && props.phoneLayout !== 'list')

const cards = computed(() => props.posts.map(post => ({
  id: post.id,
  image: post.mainImagePath,
  title: extractTranslated(post, 'title', locale.value) ?? '',
  subtitle: extractTranslated(post, 'subtitle', locale.value),
  level: post.level,
  publishedAt: post.publishedAt,
  season: post.publishedAt
    ? t(`seasons.${SEASON_BY_MONTH[new Date(post.publishedAt).getUTCMonth()]}`)
    : undefined,
  url: localePath({ path: blogPostUrl(post.id, post.slug) }),
})))
</script>

<template>
  <!-- `relative` makes the row the containing block of the links' absolute
       screen-reader text: its overflow would not clip that text otherwise, and
       the cards off to the right would widen a phone's page. Every card holds a
       link, so the row needs no tab stop of its own. -->
  <ul
    v-if="cards.length"
    :class="swiped
      ? `
        relative -mx-(--band-gutter,1rem) flex snap-x snap-mandatory
        scroll-px-(--band-gutter,1rem) scrollbar-none gap-5 overflow-x-auto
        px-(--band-gutter,1rem)
        md:mx-0 md:grid
        md:grid-cols-[repeat(auto-fit,minmax(min(270px,100%),1fr))]
        md:overflow-visible md:px-0
      `
      : `grid grid-cols-[repeat(auto-fit,minmax(min(270px,100%),1fr))] gap-5`"
  >
    <li
      v-for="(card, index) in cards"
      :key="card.id"
      class="flex flex-col overflow-hidden rounded-3xl border border-default"
      :class="[BAND_CARD, swiped && `
        w-[min(300px,80vw)] shrink-0 snap-start
        md:w-auto
      `]"
      :data-phone-hidden="phoneHidden(phoneLimit, index)"
    >
      <ImgWithFallback
        :src="card.image"
        alt=""
        :width="640"
        :height="480"
        sizes="xs:300px md:50vw lg:33vw xl:320px"
        class="block aspect-4/3 w-full object-cover"
        fit="cover"
        :modifiers="{ position: coverPosition }"
        densities="x1 x2"
        loading="lazy"
      />
      <div class="flex flex-1 flex-col gap-2.5 p-6">
        <p
          v-if="card.publishedAt"
          class="flex items-baseline justify-between gap-2"
        >
          <span
            class="
              font-display text-[26px] font-semibold text-highlighted italic
            "
          >{{ card.season }}</span>
          <NuxtTime
            :datetime="card.publishedAt"
            :locale="locale"
            time-zone="UTC"
            month="long"
            year="numeric"
            class="text-[13px] font-semibold text-accent"
          />
        </p>
        <h3 class="text-lg/snug font-bold text-highlighted">
          {{ card.title }}
        </h3>
        <p
          v-if="card.subtitle"
          class="text-[15px]/relaxed text-muted"
        >
          {{ card.subtitle }}
        </p>
        <p v-if="card.level">
          <BlogLevel
            :level="card.level"
            class="
              inline-block rounded-full border border-current px-2.5 py-0.5
              text-[12.5px] font-semibold
            "
          />
        </p>
        <NuxtLink
          :to="card.url"
          class="
            mt-auto inline-flex min-h-11 items-center self-start font-bold
            text-highlighted underline underline-offset-4
            hover:decoration-2
            focus-visible:outline-3 focus-visible:outline-offset-3
          "
        >
          {{ t('read') }}<span class="sr-only">: {{ card.title }}</span>
        </NuxtLink>
      </div>
    </li>
  </ul>
</template>

<i18n lang="yaml">
el:
  read: Διαβάστε
  seasons:
    spring: Άνοιξη
    summer: Καλοκαίρι
    autumn: Φθινόπωρο
    winter: Χειμώνας
en:
  read: Read
  seasons:
    spring: Spring
    summer: Summer
    autumn: Autumn
    winter: Winter
</i18n>
