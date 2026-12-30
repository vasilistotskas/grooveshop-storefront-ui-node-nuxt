<script lang="ts" setup>
/**
 * The plan the assistant read off a design, before anything is built: every
 * section by the name the library gives its block, with all that will be
 * built from (what it is for, how it is laid out, the texts seen), to move
 * and take out, and what no block can show. All of it is a model's reading of
 * a stranger's file, so it is drawn as text and nothing else.
 */
const { review, disabled } = defineProps<{
  review: BuilderAssistantPlanReview
  disabled?: boolean
}>()

const emit = defineEmits<{
  /** The sections as the person left them. */
  change: [sections: BuilderAssistantPlanSection[]]
}>()

const { t } = useStoreI18n('components/Builder/PlanReview')
const { blockLabel } = useBuilderLabels()
const announcer = useAnnouncer()

const root = useTemplateRef<HTMLElement>('root')
const rows = computed(() => review.sections.map(section => ({ ...section, name: blockLabel(section.type) })))

/** Puts the keyboard on the first of these buttons of a section that can be pressed; on the title when there is none. */
async function focusOn(id: string | undefined, ...actions: string[]): Promise<void> {
  await nextTick()
  const buttons = actions.map(action => root.value?.querySelector<HTMLButtonElement>(`[data-section="${id}"] [data-action="${action}"]`))
  const next = buttons.find(button => button && !button.disabled) ?? root.value?.querySelector<HTMLElement>('h3')
  next?.focus()
}

function move(index: number, delta: -1 | 1): void {
  const next = [...review.sections]
  const [section] = next.splice(index, 1)
  if (!section) return
  next.splice(index + delta, 0, section)
  emit('change', next)
  announcer.polite(t('moved', { name: blockLabel(section.type), position: index + delta + 1, count: next.length }))
  void focusOn(section.id, ...(delta < 0 ? ['up', 'down'] : ['down', 'up']))
}

function remove(index: number): void {
  const removed = review.sections[index]
  if (!removed) return
  const next = review.sections.filter(({ id }) => id !== removed.id)
  emit('change', next)
  announcer.polite(t('removed', { name: blockLabel(removed.type), count: next.length }, next.length))
  void focusOn((next[index] ?? next.at(-1))?.id, 'remove')
}

defineExpose({
  /** Takes the keyboard to the plan's title. */
  focus: () => focusOn(undefined),
})
</script>

<template>
  <section
    ref="root"
    class="flex flex-col gap-3"
    :aria-label="t('title')"
  >
    <div class="flex flex-col gap-1">
      <h3
        tabindex="-1"
        class="text-sm font-medium"
      >
        {{ t('title') }}
      </h3>
      <p class="text-xs text-muted">
        {{ rows.length > 0 ? t('hint') : t('none') }}
      </p>
      <p
        v-if="rows.length > 0"
        class="text-xs text-muted"
      >
        {{ review.textsAreMine ? t('mine') : t('new') }}
      </p>
    </div>

    <ol
      v-if="rows.length > 0"
      class="flex flex-col gap-2"
    >
      <li
        v-for="(row, index) in rows"
        :key="row.id"
        :data-section="row.id"
        class="flex flex-col gap-2 rounded-md p-3 ring ring-default"
      >
        <div class="flex items-center gap-2">
          <UBadge
            :label="String(index + 1)"
            size="sm"
            class="size-5 justify-center rounded-full"
          />
          <h4 class="min-w-0 flex-1 text-sm font-medium wrap-break-word">
            {{ row.name }}
          </h4>
          <UButton
            icon="i-lucide-arrow-up"
            color="neutral"
            variant="ghost"
            size="sm"
            data-action="up"
            :aria-label="t('up', { name: row.name })"
            :disabled="disabled || index === 0"
            @click="() => move(index, -1)"
          />
          <UButton
            icon="i-lucide-arrow-down"
            color="neutral"
            variant="ghost"
            size="sm"
            data-action="down"
            :aria-label="t('down', { name: row.name })"
            :disabled="disabled || index === rows.length - 1"
            @click="() => move(index, 1)"
          />
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="sm"
            data-action="remove"
            :aria-label="t('remove', { name: row.name })"
            :disabled="disabled"
            @click="() => remove(index)"
          />
        </div>
        <p class="text-sm wrap-break-word">
          {{ row.intent }}
        </p>
        <p
          v-if="row.layoutNotes"
          class="text-xs wrap-break-word text-muted"
        >
          {{ row.layoutNotes }}
        </p>
        <UCollapsible
          v-if="row.textsSeen.length > 0"
          class="flex flex-col gap-2"
        >
          <UButton
            :label="t('texts', row.textsSeen.length)"
            trailing-icon="i-lucide-chevron-down"
            color="neutral"
            variant="link"
            size="xs"
            class="self-start p-0"
          />
          <template #content>
            <ul class="flex flex-col gap-1 text-xs text-muted">
              <li
                v-for="(text, position) in row.textsSeen"
                :key="position"
                class="wrap-break-word"
              >
                {{ text }}
              </li>
            </ul>
          </template>
        </UCollapsible>
      </li>
    </ol>

    <UAlert
      v-if="review.unmatched.length > 0"
      icon="i-lucide-triangle-alert"
      color="warning"
      variant="subtle"
      :title="t('unmatched')"
    >
      <template #description>
        <ul class="flex flex-col gap-1">
          <li
            v-for="({ what, why }, index) in review.unmatched"
            :key="index"
            class="wrap-break-word"
          >
            {{ what }}: {{ why }}
          </li>
        </ul>
      </template>
    </UAlert>
  </section>
</template>

<i18n lang="yaml">
el:
  title: Το πλάνο της σελίδας
  hint: Αφαιρέστε ή μετακινήστε ό,τι θέλετε. Δεν έχει φτιαχτεί ακόμη τίποτα.
  none: Δεν έμεινε καμία ενότητα για να φτιαχτεί.
  mine: Τα κείμενα θα αντιγραφούν όπως είναι στο σχέδιο.
  new: Ο βοηθός θα γράψει νέα κείμενα, στο ύφος του καταστήματος.
  up: "Μετακίνηση πάνω: {name}"
  down: "Μετακίνηση κάτω: {name}"
  remove: "Αφαίρεση: {name}"
  moved: "{name}: θέση {position} από {count}"
  removed: "Αφαιρέθηκε: {name}. Μένει {count} ενότητα. | Αφαιρέθηκε: {name}. Μένουν {count} ενότητες."
  texts: "{count} κείμενο του σχεδίου | {count} κείμενα του σχεδίου"
  unmatched: Αυτά δεν τα δείχνει καμία ενότητα και δεν θα φτιαχτούν
en:
  title: The page's plan
  hint: Remove or move what you like. Nothing has been built yet.
  none: No section is left to build.
  mine: The texts will be copied as they are in the design.
  new: The assistant will write new texts, in your store's voice.
  up: "Move {name} up"
  down: "Move {name} down"
  remove: "Remove {name}"
  moved: "{name}: position {position} of {count}"
  removed: "Removed {name}. {count} section is left. | Removed {name}. {count} sections are left."
  texts: "{count} text of the design | {count} texts of the design"
  unmatched: No section can show these, and they will not be built
</i18n>
