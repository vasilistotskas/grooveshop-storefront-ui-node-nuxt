<script lang="ts" setup>
/**
 * How hard a post is to follow, in words, on the post and on its cards in
 * every design. Text alone: the place that draws it gives it its look, and
 * draws nothing for a post without a level.
 */
defineProps<{
  level: BlogPostLevelEnum
}>()

const { t } = useStoreI18n('components/Blog/Level')
</script>

<template>
  <span>{{ t(`level.${level}`) }}</span>
</template>

<i18n lang="yaml">
el:
  level:
    1: Επίπεδο 1 · Εύκολο
    2: Επίπεδο 2 · Μέτριο
    3: Επίπεδο 3 · Προχωρημένο
en:
  level:
    1: Level 1 · Easy
    2: Level 2 · Medium
    3: Level 3 · Advanced
</i18n>
