<script lang="ts" setup>
const props = defineProps({
  blogPostId: {
    type: String,
    required: true,
  },
  commentsCount: {
    type: Number,
    required: false,
    default: 0,
  },
  displayImageOf: {
    type: String as PropType<'user' | 'blogPost'>,
    required: true,
    validator: (value: string) => ['user', 'blogPost'].includes(value),
  },
  paginationType: {
    type: String as PropType<PaginationType>,
    required: false,
    default: PaginationTypeEnum.CURSOR,
    validator: (value: string) =>
      Object.values(PaginationTypeEnum).includes(value as PaginationTypeEnum),
  },
  pageSize: {
    type: Number,
    required: false,
    default: 3,
  },
})

const emit = defineEmits<{
  (e: 'reply-add', data: BlogComment): void
}>()

const { blogPostId, paginationType, pageSize }
  = toRefs(props)

const { t } = useStoreI18n('components/Blog/Post/Comments/index')

const writingFirstComment = ref(false)

const {
  blogCommentsEnabled,
  loggedIn,
  isOpen,
  allComments,
  isLoading,
  isLoadingMore,
  pagination,
  showCommentsList,
  showEmptyState,
  showLoadMoreButton,
  loadMoreComments,
  onReplyAdd,
  addCommentFormSchema,
  onAddCommentSubmit,
} = await useBlogPostComments({
  blogPostId,
  paginationType,
  pageSize,
  t,
  onReplyAdd: comment => emit('reply-add', comment),
})
</script>

<template>
  <div
    v-if="blogCommentsEnabled"
    :id="BLOG_POST_COMMENTS_ID"
    class="flex flex-col items-start justify-center gap-4"
  >
    <div class="grid w-full">
      <h2
        class="
          flex items-baseline gap-2 font-display text-2xl font-bold
          text-highlighted
        "
      >
        <BlogPostCommentsSummary
          :comments-count="commentsCount"
        />
      </h2>
    </div>

    <div v-if="isLoading" class="flex w-full justify-center py-8">
      <UIcon name="i-lucide-refresh-cw" class="size-6 animate-spin" />
    </div>

    <LazyBlogPostCommentsList
      v-if="showCommentsList"
      :blog-post-id="blogPostId"
      :comments="allComments"
      :comments-count="commentsCount"
      :display-image-of="displayImageOf"
      @reply-add="onReplyAdd"
    />

    <div v-if="showLoadMoreButton" class="flex w-full justify-center">
      <UButton
        :label="t('load.more')"
        :loading="isLoadingMore"
        size="md"
        color="neutral"
        variant="outline"
        trailing-icon="i-lucide-chevron-down"
        @click="loadMoreComments"
      />
    </div>

    <!-- The server sends the guest button. Keep the two branches separate
         so useSessionAfterHydration creates the member button after mount,
         even when this section hydrates after the session arrives. -->
    <template v-if="showEmptyState && !loggedIn">
      <UButton
        :label="t('write')"
        size="sm"
        color="neutral"
        @click="() => { isOpen = true }"
      />
      <LazyAccountLoginFormModal
        v-if="isOpen"
        v-model="isOpen"
      />
    </template>
    <template v-else-if="showEmptyState">
      <UButton
        v-if="!writingFirstComment"
        :label="t('write')"
        size="sm"
        color="neutral"
        @click="() => { writingFirstComment = true }"
      />
      <LazyDynamicForm
        v-else
        id="add-comment-form"
        :button-label="t('submit')"
        :schema="addCommentFormSchema"
        class="container mx-auto w-full"
        @submit="onAddCommentSubmit"
      />
    </template>

    <div v-if="showCommentsList && loggedIn" class="w-full">
      <LazyDynamicForm
        id="add-comment-form-with-comments"
        :button-label="t('submit')"
        :schema="addCommentFormSchema"
        class="container mx-auto"
        :submit-button-ui="{
          color: 'neutral',
          size: 'md',
          type: 'submit',
          variant: 'solid',
          ui: {
            rounded: 'rounded-full',
          },
        }"
        @submit="onAddCommentSubmit"
      />
    </div>

    <div v-if="showCommentsList && !loggedIn" class="flex w-full justify-center">
      <UButton
        :label="t('reply.login')"
        size="md"
        color="neutral"
        variant="outline"
        @click="() => { isOpen = true }"
      />
      <LazyAccountLoginFormModal
        v-if="isOpen"
        v-model="isOpen"
      />
    </div>

    <Pagination
      v-if="pagination && !isLoading && paginationType !== 'cursor'"
      :count="pagination.count"
      :cursor-key="PaginationCursorStateEnum.BLOG_POST_COMMENTS"
      :links="pagination.links"
      :loading="false"
      :page="pagination.page"
      :page-size="pagination.pageSize"
      :page-total-results="pagination.pageTotalResults"
      :pagination-type="paginationType"
      :total-pages="pagination.totalPages"
    />
  </div>
</template>

<i18n lang="yaml">
el:
  write: Γράψε σχόλιο
  add:
    error: Σφάλμα δημιουργίας σχολίου
    success: Το σχόλιό σου δημοσιεύτηκε
    pending: Το σχόλιό σου θα εμφανιστεί μόλις εγκριθεί
  reply:
    login: Συνδέσου για να απαντήσεις
    placeholder: Γράψε κάτι...
  load:
    more: Φόρτωσε περισσότερα
    error: Σφάλμα φόρτωσης σχολίων
  submit: Υποβολή
en:
  write: Write a comment
  add:
    error: The comment could not be created
    success: Your comment was published
    pending: Your comment will appear once approved
  reply:
    login: Sign in to reply
    placeholder: Write something...
  load:
    more: Load more
    error: The comments could not be loaded
  submit: Submit
</i18n>
