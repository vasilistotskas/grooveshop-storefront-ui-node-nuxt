<script lang="ts" setup>
const props = defineProps<{
  /** The icon chosen, as a setting stores it, or none. */
  value: string | undefined
  /** The setting's name, for the controls' accessible names. */
  label: string
  /** Whether the icon may be cleared: a setting that may be left empty. */
  clearable: boolean
  disabled: boolean
}>()

const emit = defineEmits<{
  /** The icon chosen, or `undefined` once it is cleared. */
  update: [icon: string | undefined]
}>()

/** How many icons are drawn at first, and how many more each time the end of the list comes near. */
const STEP = 180
/** How near the end is, in pixels. */
const NEAR_END = 600

const { t } = useStoreI18n('components/Builder/IconPicker')
const { iconLabel, iconNames } = useBuilderLabels()
const appConfig = useAppConfig()
// On a phone the picker takes the whole screen, as the library does.
const { isMobile } = useDevice()

const open = ref(false)
const icons = shallowRef<readonly BuilderIconChoice[]>()
const failed = ref(false)
const query = ref('')

const chosen = computed(() => props.value === undefined ? undefined : iconLabel(props.value))

/** The icon of the set that is chosen, also where the setting holds a name it had before. */
const picked = computed(() => icons.value?.find(({ icon, older }) => icon === props.value || older.includes(props.value ?? ''))?.icon)

const found = computed(() => searchBuilderIcons(icons.value ?? [], query.value))
const limit = ref(STEP)
const drawn = computed(() => found.value.slice(0, limit.value).map((choice, index) => ({ ...choice, ...iconLabel(choice.icon), place: index + 1 })))
/** The usual ones apart from the rest while nothing is searched for; what a search finds is one list, the best first. */
const groups = computed(() => query.value.trim() !== ''
  ? [{ name: 'found' as const, choices: drawn.value }]
  : [
      { name: 'usual' as const, choices: drawn.value.filter(({ usual }) => usual) },
      { name: 'all' as const, choices: drawn.value.filter(({ usual }) => !usual) },
    ].filter(({ choices }) => choices.length > 0))

const list = useTemplateRef<HTMLElement>('list')
/** Draws more as the end comes near. By hand: VueUse's `useInfiniteScroll` would go into the script every page of a store loads. */
function drawMore(): void {
  const { scrollTop, clientHeight, scrollHeight } = list.value!
  if (limit.value < found.value.length && scrollHeight - scrollTop - clientHeight < NEAR_END) limit.value += STEP
}

/** The one icon the Tab key stops at: the last one the keyboard was on, else the chosen one, else the first. */
const current = ref<string>()
const stop = computed(() => [current.value, picked.value].find(icon => drawn.value.some(choice => choice.icon === icon)) ?? drawn.value[0]?.icon)

watch(query, () => {
  limit.value = STEP
  current.value = undefined
  if (list.value) list.value.scrollTop = 0
})

/** Opens on the icon chosen, wherever in the set it is: draws up to it and brings it into view. */
watch(list, async (opened) => {
  const at = query.value === '' ? found.value.findIndex(({ icon }) => icon === picked.value) : -1
  if (!opened || at < 0) return
  limit.value = Math.max(limit.value, at + 1)
  await nextTick()
  opened.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' })
})

async function load(): Promise<void> {
  failed.value = false
  try {
    icons.value = await loadBuilderIcons(BUILDER_USUAL_ICONS, iconNames)
  }
  catch {
    failed.value = true
  }
}

function show(): void {
  query.value = ''
  limit.value = STEP
  current.value = undefined
  open.value = true
  if (!icons.value) void load()
}

function choose(icon: string | undefined): void {
  emit('update', icon)
  open.value = false
}

const options = () => [...list.value?.querySelectorAll<HTMLElement>('[role="option"]') ?? []]

function moveFocus(event: KeyboardEvent): void {
  const next = gridCellFor(event.key, options(), document.activeElement)
  if (!next) return
  event.preventDefault()
  next.focus()
}

/** From the search field the down arrow goes to the icons. */
function enterList(): void {
  options().find(option => option.tabIndex === 0)?.focus()
}
</script>

<template>
  <div class="flex items-center gap-1">
    <UButton
      :icon="value ?? 'i-lucide-search'"
      color="neutral"
      variant="outline"
      block
      class="min-w-0 justify-start"
      :aria-label="chosen ? t('changeOf', { name: label, icon: chosen.label }) : t('chooseOf', { name: label })"
      :disabled="disabled"
      @click="show"
    >
      <span
        class="truncate"
        :lang="chosen?.lang"
      >{{ chosen?.label ?? t('choose') }}</span>
    </UButton>
    <UTooltip
      v-if="clearable && !disabled && value !== undefined"
      :text="t('clearOf', { name: label })"
    >
      <UButton
        :icon="appConfig.ui.icons.close"
        color="neutral"
        variant="ghost"
        :aria-label="t('clearOf', { name: label })"
        @click="() => choose(undefined)"
      />
    </UTooltip>
    <UModal
      v-model:open="open"
      :fullscreen="isMobile"
      :title="t('title')"
      :description="t('description')"
      :ui="{
        content: isMobile ? '' : `
          h-[80dvh]
          sm:max-w-3xl
        `,
        header: 'pe-12',
        body: 'flex min-h-0 flex-1 flex-col gap-3 overflow-hidden',
      }"
    >
      <template #body>
        <UInput
          v-model="query"
          icon="i-lucide-search"
          :placeholder="t('search')"
          :aria-label="t('search')"
          autofocus
          class="w-full"
          @keydown.down.prevent="enterList"
        />
        <p
          role="status"
          class="text-xs text-muted"
        >
          <template v-if="failed">
            {{ t('failed') }}
          </template>
          <template v-else>
            {{ icons ? t('count', { count: found.length }) : t('loading') }}
          </template>
        </p>
        <UButton
          v-if="failed"
          color="neutral"
          variant="outline"
          size="sm"
          class="self-start"
          :label="t('retry')"
          @click="load"
        />
        <div
          v-if="drawn.length > 0"
          ref="list"
          role="listbox"
          :aria-label="t('list')"
          class="min-h-0 flex-1 overflow-y-auto p-1"
          @keydown="moveFocus"
          @scroll.passive="drawMore"
        >
          <div
            v-for="group in groups"
            :key="group.name"
            role="group"
            :aria-label="t(`groups.${group.name}`)"
            class="pb-4"
          >
            <p
              v-if="group.name !== 'found'"
              aria-hidden="true"
              class="pb-2 text-sm font-medium"
            >
              {{ t(`groups.${group.name}`) }}
            </p>
            <div
              class="
                grid grid-cols-3 gap-1
                sm:grid-cols-6
              "
              role="presentation"
            >
              <button
                v-for="choice in group.choices"
                :key="choice.icon"
                type="button"
                role="option"
                :aria-selected="choice.icon === picked"
                :aria-setsize="found.length"
                :aria-posinset="choice.place"
                :tabindex="choice.icon === stop ? 0 : -1"
                class="
                  flex flex-col items-center gap-1 rounded-md px-1 py-3 text-xs
                  hover:bg-elevated
                  focus-visible:ring-2 focus-visible:ring-primary
                  focus-visible:outline-none
                "
                :class="choice.icon === picked && `
                  bg-elevated ring ring-accented
                `"
                @focus="() => { current = choice.icon }"
                @click="() => choose(choice.icon)"
              >
                <svg
                  v-if="choice.body"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  class="size-6"
                  v-html="choice.body"
                />
                <UIcon
                  v-else
                  :name="choice.icon"
                  class="size-6"
                />
                <span
                  class="line-clamp-2 max-w-full text-center wrap-anywhere"
                  :lang="choice.lang"
                >{{ choice.label }}</span>
              </button>
            </div>
          </div>
        </div>
        <UEmpty
          v-else-if="icons"
          icon="i-lucide-search-x"
          variant="naked"
          :title="t('none.title')"
          :description="t('none.description')"
        />
      </template>
    </UModal>
  </div>
</template>

<i18n lang="yaml">
el:
  choose: Επιλογή εικονιδίου
  chooseOf: "Επιλογή εικονιδίου: {name}"
  changeOf: "Αλλαγή εικονιδίου: {name}, {icon}"
  clearOf: "Αφαίρεση εικονιδίου: {name}"
  title: Εικονίδια
  description: Διαλέξτε ένα εικονίδιο ή ψάξτε το με μια λέξη, στα ελληνικά ή στα αγγλικά.
  search: Αναζήτηση, π.χ. καλάθι ή cart
  list: Εικονίδια
  count: "Εικονίδια: {count}"
  loading: Φόρτωση εικονιδίων…
  failed: Τα εικονίδια δεν φορτώθηκαν.
  retry: Δοκιμάστε ξανά
  groups:
    usual: Συνηθισμένα
    all: Όλα τα άλλα
    found: Αποτελέσματα
  none:
    title: Δεν βρέθηκε εικονίδιο
    description: Δοκιμάστε μια πιο απλή λέξη ή την ίδια στα αγγλικά.
en:
  choose: Choose an icon
  chooseOf: "Choose an icon: {name}"
  changeOf: "Change the icon: {name}, {icon}"
  clearOf: "Remove the icon: {name}"
  title: Icons
  description: Pick an icon, or find one by a word, in Greek or in English.
  search: Search, for example cart
  list: Icons
  count: "Icons: {count}"
  loading: Loading the icons…
  failed: The icons did not load.
  retry: Try again
  groups:
    usual: Usual
    all: All the others
    found: Results
  none:
    title: No icon found
    description: Try a simpler word.
</i18n>
