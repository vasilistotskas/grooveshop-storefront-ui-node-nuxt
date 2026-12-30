<script lang="ts" setup>
/**
 * The day's reading on the loyalty page, of every design: where the run stands,
 * what it gives, and whether the badge shows beside the shopper's comments.
 * Nothing while the store has the reward off (`streak` is null).
 *
 * It reads the summary the page's balance loads (`fetchSummary`: one key, one
 * request) and puts Django's answer to the switch back into it, unless the
 * page's language changed meanwhile: then it asks for the summary again.
 */
const { t, n } = useStoreI18n('components/Loyalty/ReadingStreak')
const localePath = useLocalePath()
const { fetchSummary, setReadingBadge } = useLoyalty()
const { data: summary, refresh } = fetchSummary()
const { $i18n } = useNuxtApp()
const userStore = useUserStore()
const { notify } = useApiError()

const headingId = useId()
const noteId = useId()

const streak = computed(() => summary.value?.streak)

const dayCount = (count: number) => t('day_count', { value: n(count) }, count)
const pointCount = (count: number) => t('point_count', { value: n(count) }, count)

const progress = computed(() => streak.value
  ? t('progress', { days: n(streak.value.days), target: n(streak.value.target) }, streak.value.target)
  : '')

const saving = ref(false)

/** The switch stays where it is until Django answers. */
async function toggleBadge(showBadge: boolean) {
  if (saving.value) return
  saving.value = true
  const askedIn = userStore.accountSession()
  // The app's own locale: a switch remounts the page, and this card with it.
  const askedLocale = $i18n.locale.value
  try {
    const answer = await setReadingBadge(showBadge)
    // Signed out, or another account, meanwhile: the summary is not theirs.
    if (userStore.accountSession() !== askedIn || !answer) return
    // The answer names the badge in the language it was asked in. `cancel`: a
    // summary already on its way may have been read before the choice was saved.
    if ($i18n.locale.value !== askedLocale) return await refresh({ dedupe: 'cancel' })
    if (summary.value) summary.value = { ...summary.value, streak: answer }
  }
  catch (error) {
    if (userStore.accountSession() !== askedIn) return
    log.error({ action: 'loyalty:readingBadge', error })
    notify('loyalty:readingBadge', error, { title: t('badge.error') })
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <UCard
    v-if="streak"
    as="section"
    :aria-labelledby="headingId"
  >
    <div class="flex flex-col gap-4">
      <h2
        :id="headingId"
        class="font-semibold text-highlighted"
      >
        {{ t('title') }}
      </h2>

      <div class="flex flex-col gap-2">
        <p class="text-sm font-semibold text-highlighted">
          {{ progress }}
        </p>
        <!-- A run can be longer than a target the store has since lowered. -->
        <UProgress
          :model-value="Math.min(streak.days, streak.target)"
          :max="streak.target"
          :get-value-label="() => progress"
          color="secondary"
        />
        <p
          v-if="streak.longest > streak.days"
          class="text-xs text-muted"
        >
          {{ t('longest', { days: dayCount(streak.longest) }) }}
        </p>
      </div>

      <div class="flex flex-col gap-1 text-sm text-toned">
        <p>{{ t('reward', { days: dayCount(streak.target), points: pointCount(streak.points) }) }}</p>
        <p v-if="streak.graceDays > 0">
          {{ t('grace', { days: dayCount(streak.graceDays) }) }}
        </p>
      </div>

      <p
        v-if="streak.completed || streak.readToday"
        class="flex items-start gap-2 text-sm text-default"
      >
        <UIcon
          name="i-lucide-circle-check"
          class="mt-0.5 size-4 shrink-0 text-success"
          aria-hidden="true"
        />
        {{ t(streak.completed ? 'completed' : 'read_today') }}
      </p>
      <UButton
        v-else
        :to="localePath('blog')"
        :label="t('read')"
        icon="i-lucide-book-open"
        color="neutral"
        variant="outline"
        class="self-start"
      />

      <div
        v-if="streak.badge !== null"
        class="border-t border-default pt-4"
      >
        <!-- `aria-disabled`, never `disabled` or `loading`: those drop the focus. -->
        <USwitch
          :model-value="streak.showBadge"
          :aria-disabled="saving || undefined"
          :label="t('badge.label', { badge: streak.badge })"
          :aria-describedby="noteId"
          color="secondary"
          :ui="{
            base: 'aria-disabled:cursor-progress aria-disabled:opacity-75',
            wrapper: 'min-w-0',
            label: 'wrap-anywhere',
          }"
          @update:model-value="(value: boolean) => toggleBadge(value)"
        >
          <template #description>
            <span :id="noteId">{{ t('badge.note') }}</span>
          </template>
        </USwitch>
      </div>
    </div>
  </UCard>
</template>

<i18n lang="yaml">
el:
  title: Καθημερινή ανάγνωση
  progress: "{days} από {target} ημέρα | {days} από {target} ημέρες"
  day_count: "{value} ημέρα | {value} ημέρες"
  point_count: "{value} πόντο | {value} πόντους"
  longest: "Η μεγαλύτερη σειρά σου: {days}."
  reward: Διάβαζε ένα άρθρο την ημέρα για {days} και κερδίζεις {points}.
  grace: Σε κάθε σειρά μπορείς να χάσεις έως {days} χωρίς να ξεκινήσεις από την αρχή.
  completed: Ολοκλήρωσες τη σειρά και οι πόντοι δόθηκαν. Νέα σειρά ξεκινά αύριο.
  read_today: Η σημερινή σου ανάγνωση μέτρησε.
  read: Διάβασε ένα άρθρο σήμερα
  badge:
    label: Να φαίνεται το σήμα «{badge}» δίπλα στα σχόλιά μου
    note: Το βλέπουν όλοι όσοι διαβάζουν τα σχόλια, και μαζί ότι διαβάζεις συχνά εδώ.
    error: Η επιλογή σου για το σήμα δεν αποθηκεύτηκε
en:
  title: Daily reading
  progress: "{days} of {target} day | {days} of {target} days"
  day_count: "{value} day | {value} days"
  point_count: "{value} point | {value} points"
  longest: "Your longest streak: {days}."
  reward: Read one article a day for {days} and you get {points}.
  grace: In each streak you can miss up to {days} without starting again.
  completed: You finished the streak and the points were given. A new one starts tomorrow.
  read_today: Today's reading is counted.
  read: Read an article today
  badge:
    label: Show the badge “{badge}” beside my comments
    note: Everyone who reads the comments sees it, and can tell that you read here often.
    error: Your choice about the badge was not saved
</i18n>
