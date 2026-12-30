<script lang="ts" setup>
/**
 * A design for the assistant to plan a page from, as both places that take
 * one draw it (the assistant's panel, "New page"): the files, by button, drop
 * or paste, with what will not be sent said before anything is; whose texts
 * they are; and where they go. It draws nothing of a file, only its name.
 */
const { reference, disabled } = defineProps<{
  reference: ReturnType<typeof useBuilderReference>
  disabled?: boolean
}>()

const { t, n } = useStoreI18n('components/Builder/ReferenceField')
const { items, problems, busy, textsAreMine } = reference

const off = computed(() => disabled || busy.value)

function add(files: readonly unknown[] | null | undefined): void {
  void reference.add((files ?? []).filter(file => file instanceof File))
}

const root = useTemplateRef<HTMLElement>('root')

/** Whether the person can get to this field: not under an open dialog (`aria-hidden`), nor in the pane a phone hides and draws again in its drawer. */
const reachable = () => Boolean(root.value?.checkVisibility() && !root.value.closest('[aria-hidden="true"]'))

// Wherever on the page it is pasted; in a text field only when the clipboard holds no text of its own.
useEventListener('paste', (event: ClipboardEvent) => {
  const files = [...event.clipboardData?.files ?? []]
  if (off.value || files.length === 0 || !reachable()) return
  if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable]') && event.clipboardData?.getData('text/plain')) return
  event.preventDefault()
  add(files)
})

/** Takes a file out, the keyboard going to the next one, or to where files are added. */
async function remove(id: string): Promise<void> {
  const next = items.value[items.value.findIndex(item => item.id === id) + 1]
  reference.remove(id)
  await nextTick()
  root.value?.querySelector<HTMLElement>(next ? `[data-file="${next.id}"] button` : '[role="button"]')?.focus()
}

const percent = (share: number) => n(share, { style: 'percent' })
/** At most 99%, so that a sliver left out never reads as all of it sent. */
const sent = (shown: number) => Math.min(Math.floor(shown * 100), 99) / 100

/** What each problem's sentence names. */
const LIMITS = {
  images: BUILDER_REFERENCE_CAPS.images,
  kilobytes: BUILDER_REFERENCE_CAPS.htmlBytes / 1024,
}
</script>

<template>
  <div
    ref="root"
    class="flex flex-col gap-3"
  >
    <UFileUpload
      multiple
      :accept="BUILDER_REFERENCE_ACCEPT"
      icon="i-lucide-images"
      :label="t('add')"
      :description="t('addHelp', LIMITS)"
      :model-value="[]"
      :preview="false"
      :disabled="off"
      reset
      @update:model-value="add"
      @reject="add"
    />

    <ul
      v-if="items.length > 0"
      class="flex flex-col gap-1"
      :aria-label="t('files')"
    >
      <li
        v-for="item in items"
        :key="item.id"
        :data-file="item.id"
        class="flex items-start gap-2"
      >
        <UIcon
          :name="item.kind === 'image' ? 'i-lucide-image' : 'i-lucide-file-text'"
          class="mt-1.5 size-4 shrink-0 text-muted"
        />
        <div class="min-w-0 flex-1 py-1 text-sm">
          <p class="truncate">
            {{ item.name }}
          </p>
          <p
            v-if="item.kind === 'image' && item.shown < 1"
            class="flex items-start gap-1.5 text-xs"
          >
            <UIcon
              name="i-lucide-triangle-alert"
              class="mt-0.5 size-3.5 shrink-0 text-warning"
            />
            {{ t('leftOut', { sent: percent(sent(item.shown)), left: percent(1 - sent(item.shown)) }) }}
          </p>
          <p
            v-else
            class="text-xs text-muted"
          >
            {{ item.kind === 'html' ? t('html') : t('whole') }}
          </p>
        </div>
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          size="sm"
          :aria-label="t('remove', { name: item.name })"
          :disabled="off"
          @click="() => remove(item.id)"
        />
      </li>
    </ul>

    <div role="alert">
      <UAlert
        v-if="problems.length > 0"
        icon="i-lucide-triangle-alert"
        color="error"
        variant="subtle"
        :title="t('notTaken')"
      >
        <template #description>
          <p
            v-for="({ name, problem }, index) in problems"
            :key="index"
            class="wrap-break-word"
          >
            {{ name }}: {{ t(`problems.${problem}`, LIMITS) }}
          </p>
        </template>
      </UAlert>
    </div>

    <UCheckbox
      v-model="textsAreMine"
      :label="t('mine')"
      :description="t('mineHelp')"
      :disabled="off"
    />

    <p class="flex items-start gap-2 text-xs text-muted">
      <UIcon
        name="i-lucide-shield"
        class="mt-0.5 size-4 shrink-0"
      />
      {{ t('goesTo') }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  add: Προσθέστε εικόνες της σελίδας ή ένα αρχείο HTML
  addHelp: "Πατήστε, σύρετε ή επικολλήστε. Έως {images} εικόνες, από πάνω προς τα κάτω, και ένα αρχείο HTML."
  files: Αρχεία του σχεδίου
  html: Στέλνονται τα κείμενά του
  whole: Στέλνεται ολόκληρη
  leftOut: "Στέλνεται το πάνω {sent}. Το κάτω {left} δεν χωράει και μένει έξω. Για να διαβαστεί, κόψτε την εικόνα στο μέρος που σας ενδιαφέρει."
  remove: "Αφαίρεση: {name}"
  notTaken: Κάτι δεν μπορεί να σταλεί
  problems:
    kind: Δεκτά είναι μόνο εικόνες PNG, JPEG ή WebP και αρχεία HTML.
    tooManyImages: "Χωράνε έως {images} εικόνες. Αφαιρέστε μία για να βάλετε άλλη."
    oneHtml: Χωράει ένα αρχείο HTML. Αφαιρέστε το για να βάλετε άλλο.
    imageTooLarge: Η εικόνα είναι πολύ μεγάλη για να ανοίξει εδώ. Κόψτε την σε μικρότερες.
    imageBroken: Η εικόνα δεν ανοίγει. Αποθηκεύστε την ξανά ως PNG.
    htmlTooLarge: "Το αρχείο HTML ξεπερνά τα {kilobytes} KB. Δώστε εικόνες της σελίδας αντί για αυτό."
    htmlEncoding: Το αρχείο HTML δεν είναι σε κωδικοποίηση UTF-8. Αποθηκεύστε το ξανά ως UTF-8.
    htmlEmpty: Το αρχείο HTML είναι κενό.
  mine: Αυτά τα κείμενα είναι δικά μου
  mineHelp: Αν το επιλέξετε, τα κείμενα αντιγράφονται όπως είναι· αν όχι, ο βοηθός γράφει νέα, στο ύφος του καταστήματος.
  goesTo: Το σχέδιο στέλνεται στον πάροχο AI του καταστήματός σας. Δώστε ένα που δεν δείχνει προσωπικά στοιχεία κανενός.
en:
  add: Add pictures of the page or an HTML file
  addHelp: "Press, drop or paste. Up to {images} pictures, top to bottom, and one HTML file."
  files: The design's files
  html: Its texts are sent
  whole: Sent whole
  leftOut: "The top {sent} is sent. The bottom {left} does not fit and is left out. To have it read, crop the picture to the part you want."
  remove: "Remove {name}"
  notTaken: Something can't be sent
  problems:
    kind: Only PNG, JPEG or WebP pictures and HTML files are accepted.
    tooManyImages: "Up to {images} pictures fit. Remove one to add another."
    oneHtml: One HTML file fits. Remove it to add another.
    imageTooLarge: The picture is too large to open here. Cut it into smaller ones.
    imageBroken: The picture can't be opened. Save it again as PNG.
    htmlTooLarge: "The HTML file is over {kilobytes} KB. Give pictures of the page instead."
    htmlEncoding: The HTML file is not in UTF-8. Save it again as UTF-8.
    htmlEmpty: The HTML file is empty.
  mine: These texts are mine
  mineHelp: If you tick it, the texts are copied as they are; if not, the assistant writes new ones in your store's voice.
  goesTo: The design is sent to your store's AI provider. Give one that shows nobody's personal data.
</i18n>
