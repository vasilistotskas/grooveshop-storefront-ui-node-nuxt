<script lang="ts" setup>
import type { ButtonProps } from '#ui/types'

const props = defineProps({
  blogPostId: {
    type: Number as PropType<number>,
    required: true,
  },
  size: {
    type: String as PropType<ButtonProps['size']>,
    default: 'xl',
  },
  color: {
    type: String as PropType<ButtonProps['color']>,
    default: 'neutral',
  },
  variant: {
    type: String as PropType<ButtonProps['variant']>,
    default: 'ghost',
  },
  showLabel: {
    type: Boolean,
    default: false,
  },
  likesCount: {
    type: Number,
    default: 0,
  },
  ui: {
    type: Object as PropType<ButtonProps['ui']>,
    default: () => ({}),
  },
})

const { ui } = toRefs(props)

const emit = defineEmits<{
  (e: 'update', payload: { blogPostId: number, liked: boolean, likesCount: number }): void
}>()

const attrs = useAttrs()
const { t } = useStoreI18n('components/variants/webside/Button/Blog/Post/Like')
const { blogPostId } = toRefs(props)

const { offered, liked, toggle: toggleFavourite, signInOpen } = useBlogPostLike({
  blogPostId,
  t,
  onToggled: payload => emit('update', payload),
})

const defaultUI = computed(() => {
  return {
    base: `flex flex-col items-center gap-1 hover:bg-transparent cursor-pointer p-0 ${liked.value ? '!text-[var(--ui-liked)]' : 'text-white md:text-black dark:text-white dark:md:text-white'}`,
  }
})

const mergedUI = computed(() => ({
  base: `${defaultUI.value.base} ${(ui.value as Record<string, string>)?.base || ''}`.trim(),
}))

/**
 * The name carries the visible count (WCAG 2.5.3 "Label in Name"). The count
 * is added around the editable wording, never inside it: a store's own text
 * for `like` / `liked` keeps working without a placeholder.
 */
const buttonLabel = computed(() => {
  const text = t(liked.value ? 'liked' : 'like')
  return blogPostCount(props.likesCount, text, t('with_count', { text, count: props.likesCount }))
})

const getColor = computed(() => {
  if (liked.value) {
    return undefined
  }
  return props.color
})
</script>

<template>
  <UButton
    v-if="offered"
    v-bind="{ ...attrs, ...buttonLabel }"
    :icon="liked ? 'i-heroicons-hand-thumb-up-solid' : 'i-heroicons-hand-thumb-up'"
    :size="size"
    :color="getColor"
    :variant="variant"
    square
    :ui="mergedUI"
    @click="toggleFavourite"
  />
  <LazyWebsideAccountLoginFormModal
    v-if="signInOpen"
    v-model="signInOpen"
  />
</template>

<i18n lang="yaml">
el:
  liked: Άρεσε
  like: Like
  with_count: '{text} ({count})'
  added: Προστέθηκε στα αγαπημένα
  removed: Αφαιρέθηκε από τα αγαπημένα
en:
  liked: Liked
  like: Like
  with_count: '{text} ({count})'
  added: Added to your favourites
  removed: Removed from your favourites
</i18n>
