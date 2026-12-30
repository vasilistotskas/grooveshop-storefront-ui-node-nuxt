<script lang="ts" setup>
import type { DropdownMenuItem } from '@nuxt/ui'

const props = defineProps<{
  session: BuilderSessionInfo
}>()

const emit = defineEmits<{
  signOut: []
  openOutline: []
  openSettings: []
}>()

const { t } = useStoreI18n('components/Builder/TopBar')
const localePath = useLocalePath()
const tenantStore = useTenantStore()
const store = useBuilderEditorStore()
const assistant = useBuilderAssistantStore()
const { documentKey } = useBuilderEditorView()
const { windowLabel } = useBuilderLabels()

/**
 * Below Tailwind's `sm` the bar holds what changes the page and says how it
 * stands; the rest is behind one button. In rem, as `sm` is (`Editor.vue`).
 */
const narrow = useMediaQuery('(width < 40rem)')

const newPageOpen = ref(false)
const shareOpen = ref(false)
const historyOpen = ref(false)
// These two are about the page and stand only while there is one: opened over
// the next page by themselves, they would show, and put back, what is not its.
watch(() => store.status === 'ready', (ready) => {
  if (ready) return
  shareOpen.value = false
  historyOpen.value = false
})
/** A page that is somebody's own is not one to send. */
const shares = computed(() => store.status === 'ready' && store.canEdit && !builderDocumentPrivate(documentKey.value))

/**
 * What was picked in the menu opens once the menu has closed and its button
 * has the focus: a window gives the focus back to what had it as it opened.
 * The menu itself gives it to the button too late for that, a task later.
 */
const more = useTemplateRef('more')
let picked: (() => void) | undefined
function onMenuClosed(event: Event): void {
  if (!picked) return
  event.preventDefault()
  more.value?.$el.focus()
  picked()
  picked = undefined
}
function entry(label: string, icon: string, open: () => void): DropdownMenuItem {
  return {
    label,
    icon,
    onSelect: () => {
      picked = open
    },
  }
}
/** The assistant's entry, which also says while a plan of its own waits for the person's answer. */
const assistantName = computed(() => assistant.review ? t('assistantPlan') : t('assistant'))

/** What the bar has no room for on a phone. */
const tools = computed(() => [
  ...(store.canEdit
    ? [
        entry(assistantName.value, 'i-lucide-sparkles', () => assistant.show()),
        entry(windowLabel('newPage'), 'i-lucide-file-plus', () => {
          newPageOpen.value = true
        }),
      ]
    : []),
  ...(shares.value
    ? [entry(windowLabel('share'), 'i-lucide-share-2', () => {
        shareOpen.value = true
      })]
    : []),
  ...(store.status === 'ready'
    ? [entry(windowLabel('history'), 'i-lucide-history', () => {
        historyOpen.value = true
      })]
    : []),
])
const menu = computed<DropdownMenuItem[][]>(() => [
  ...(narrow.value && tools.value.length ? [tools.value] : []),
  // The bar lets go of the name where it has no room for it, so the menu always says it.
  [{ type: 'label' as const, label: `${props.session.staff.name}, ${t(`role.${props.session.staff.role}`)}` }],
  [{ label: t('signOut'), icon: 'i-lucide-log-out', onSelect: () => emit('signOut') }],
])
</script>

<template>
  <!-- Two rows below `lg`: one row of every control is wider than a phone or a tablet. -->
  <header
    class="
      flex shrink-0 flex-wrap items-center gap-2 border-b border-default px-3
      py-2
      lg:h-14 lg:flex-nowrap lg:py-0
    "
  >
    <UTooltip :text="t('exit')">
      <!-- A full page load: the storefront gets its own palette back. -->
      <UButton
        :to="localePath('index')"
        external
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="ghost"
        :aria-label="t('exit')"
      />
    </UTooltip>
    <span
      class="
        hidden truncate font-semibold
        max-lg:max-w-48
        sm:inline
        lg:max-w-max lg:shrink-0 lg:grow-100 lg:basis-32
      "
    >
      {{ tenantStore.storeName }}
    </span>
    <USeparator
      orientation="vertical"
      class="
        hidden h-6
        sm:flex
      "
    />
    <UButton
      icon="i-lucide-list-tree"
      color="neutral"
      variant="ghost"
      class="lg:hidden"
      :aria-label="t('outline')"
      @click="() => emit('openOutline')"
    />
    <div
      class="
        flex min-w-0 flex-1 items-center gap-1
        lg:min-w-40 lg:shrink-100 lg:grow-0 lg:basis-64
      "
    >
      <BuilderDocumentSwitcher class="min-w-0" />
      <BuilderNewPage
        v-if="store.canEdit"
        v-model:open="newPageOpen"
        :in-menu="narrow"
      />
    </div>
    <BuilderLocaleSwitcher />

    <!--
      The bar is one line from `lg`. This half asks for 44rem, so that the save status is whole (offline, with
      the assistant's word and its mark, it needs 43.9rem): the page picker gives way for it, then the store's
      name down to 8rem, then the half itself, down to 28rem. It
      lets go of the rest by the room it has, and the person's name takes only what is left over. Who only
      looks has few controls, and keeps the name.

      Its thresholds, here and in `Builder/History.vue`, measured in Greek, whose texts are the longest:
      Each figure includes the 2.25rem of the assistant's mark while it works.
      33rem, the status's text: the bar with "saved" needs 32.4rem.
      48rem (`3xl`), the shortcut's keys: with them, the bar offline needs 47.9rem.
      53rem, Retry's word: after a failed save, with it and the keys, the bar needs 52.8rem.
      52rem, the person's name and role: under it, too little is left over to read them.
    -->
    <div
      class="
        ms-auto flex flex-wrap items-center justify-end gap-1
        max-lg:w-full
        lg:flex-nowrap
      "
      :class="store.canEdit ? `
        @container/actions
        lg:min-w-md lg:grow lg:basis-176
      ` : 'min-w-0'"
    >
      <UPopover v-if="!store.canEdit">
        <UButton
          icon="i-lucide-eye"
          color="neutral"
          variant="soft"
          size="sm"
          class="
            max-lg:me-auto
            lg:shrink-0
          "
          :label="t('viewOnly.label')"
        />
        <template #content>
          <p class="max-w-xs p-3 text-sm">
            {{ t('viewOnly.reason', { role: t(`role.${session.staff.role}`) }) }}
          </p>
        </template>
      </UPopover>
      <UAvatar
        v-if="assistant.working"
        icon="i-lucide-sparkles"
        size="sm"
        role="img"
        :aria-label="t('assistantWorking')"
        class="
          ring-2 ring-primary
          motion-safe:animate-pulse
        "
      />
      <BuilderHistory />
      <!-- The assistant's entry: labelled, with its shortcut, before Share so Publish stays the rightmost action. -->
      <UChip
        v-if="store.canEdit && !narrow"
        :show="Boolean(assistant.review)"
        color="warning"
        inset
      >
        <UTooltip
          :text="assistantName"
          :kbds="['meta', 'k']"
          :content="{ side: 'bottom' }"
        >
          <UButton
            icon="i-lucide-sparkles"
            color="neutral"
            variant="soft"
            aria-keyshortcuts="Meta+K Control+K"
            :aria-label="assistantName"
            @click="() => assistant.show()"
          >
            <span
              class="
                max-lg:sr-only
                @max-xl/actions:sr-only
              "
            >{{ t('assistant') }}</span>
            <span
              class="
                flex items-center gap-0.5
                max-lg:hidden
                @max-3xl/actions:hidden
              "
            >
              <UKbd value="meta" />
              <UKbd value="k" />
            </span>
          </UButton>
        </UTooltip>
      </UChip>
      <BuilderShareDialog
        v-if="shares"
        v-model:open="shareOpen"
        :in-menu="narrow"
      />
      <BuilderVersionHistory
        v-if="store.status === 'ready'"
        v-model:open="historyOpen"
        :in-menu="narrow"
      />
      <BuilderPublish />

      <UButton
        icon="i-lucide-sliders-horizontal"
        color="neutral"
        variant="ghost"
        class="lg:hidden"
        :aria-label="t('settings')"
        @click="() => emit('openSettings')"
      />

      <UChip
        :show="narrow && Boolean(assistant.review)"
        color="warning"
        inset
        :ui="narrow ? undefined : { root: store.canEdit ? `
          max-w-max min-w-12 grow basis-12
        ` : `min-w-12 shrink-100` }"
      >
        <UDropdownMenu
          :items="menu"
          :content="{ align: 'end', onCloseAutoFocus: onMenuClosed }"
        >
          <UButton
            v-if="narrow"
            ref="more"
            icon="i-lucide-ellipsis-vertical"
            color="neutral"
            variant="ghost"
            :aria-label="t('more')"
          />
          <UButton
            v-else
            color="neutral"
            variant="ghost"
            class="min-w-0"
            :aria-label="t('account', { name: session.staff.name })"
          >
            <UAvatar
              :alt="session.staff.name"
              size="sm"
            />
            <span
              class="
                hidden min-w-0 text-start
                lg:block
                @max-[52rem]/actions:hidden
              "
            >
              <span class="block truncate text-sm font-medium">{{ session.staff.name }}</span>
              <span class="block truncate text-xs text-muted">{{ t(`role.${session.staff.role}`) }}</span>
            </span>
          </UButton>
        </UDropdownMenu>
      </UChip>
    </div>
  </header>
</template>

<i18n lang="yaml">
el:
  exit: Έξοδος στο κατάστημα
  outline: Δομή σελίδας
  assistant: Βοηθός
  more: Περισσότερα
  assistantPlan: "Βοηθός: ένα πλάνο περιμένει"
  assistantWorking: Ο βοηθός δουλεύει στη σελίδα
  settings: Ρυθμίσεις
  account: "Λογαριασμός: {name}"
  signOut: Αποσύνδεση
  viewOnly:
    label: Μόνο προβολή
    reason: "Ο ρόλος σας ({role}) επιτρέπει να βλέπετε τις σελίδες του καταστήματος, όχι να τις αλλάζετε. Για αλλαγές, απευθυνθείτε σε έναν ιδιοκτήτη ή διαχειριστή."
  role:
    staff: Προσωπικό
    admin: Διαχειριστής
    owner: Ιδιοκτήτης
    superuser: Διαχειριστής πλατφόρμας
en:
  exit: Exit to the store
  outline: Page outline
  assistant: Assistant
  more: More
  assistantPlan: "Assistant: a plan waits"
  assistantWorking: The assistant is working on the page
  settings: Settings
  account: "Account: {name}"
  signOut: Sign out
  viewOnly:
    label: View only
    reason: "Your role ({role}) can look at the store's pages but not change them. Ask an owner or an admin to make changes."
  role:
    staff: Staff
    admin: Admin
    owner: Owner
    superuser: Platform admin
</i18n>
