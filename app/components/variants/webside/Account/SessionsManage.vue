<script lang="ts" setup>
import type { TableColumn, DropdownMenuItem } from '#ui/types'

const emit = defineEmits(['deleteSession'])

const { locale, t } = useStoreI18n('components/variants/webside/Account/SessionsManage')
const { contentShorten } = useText()

const { sessions, otherSessions, busy, signOut } = useSessionsManage({
  // Worded for what was ended: one session, or every other one.
  signedOut: count => ({ title: t('session.logged_out', count), color: 'success' }),
})

const loading = computed(() => busy.value !== null)

const logout = async (fromSessions: AllAuthSession[], key: number | 'others') => {
  if (await signOut(fromSessions, key)) {
    emit('deleteSession')
  }
}

// One icon per device class, from the same UA rules the SSR render uses.
const DEVICE_ICON: Readonly<Record<DeviceClass, string>> = {
  mobile: 'i-heroicons-device-phone-mobile',
  tablet: 'i-heroicons-device-tablet',
  desktop: 'i-heroicons-computer-desktop',
}

const deviceIcon = (userAgent: string) => DEVICE_ICON[deviceClassFromUserAgent(userAgent)]
const browserName = (userAgent: string) => browserOf(userAgent) ?? t('unknown')
const systemName = (userAgent: string) => operatingSystemOf(userAgent) ?? t('unknown')

const columns: TableColumn<AllAuthSession>[] = [
  {
    accessorKey: 'is_current',
    header: screenReaderHeader(t('is_current')),
  },
  {
    accessorKey: 'device',
    header: t('device'),
  },
  {
    accessorKey: 'ip',
    header: t('ip_address'),
  },
  {
    accessorKey: 'created_at',
    header: t('activity'),
  },
  {
    id: 'actions',
    header: screenReaderHeader(t('actions')),
  },
]

const data = computed(() => {
  return sessions.value?.map(session => ({
    is_current: session.is_current,
    ip: session.ip,
    user_agent: session.user_agent,
    created_at: session.created_at,
    last_seen_at: session.last_seen_at,
    id: session.id,
  })) || []
})

const getActionItems = (session: AllAuthSession): DropdownMenuItem[][] => {
  return [[
    {
      label: t('logout'),
      icon: 'i-heroicons-arrow-right-start-on-rectangle',
      class: session.is_current ? '' : 'cursor-pointer',
      ui: {
        itemLeadingIcon: 'text-red-500 dark:text-red-500 hover:text-red-500 hover:dark:text-red-500',
      },
      disabled: session.is_current,
      onSelect: () => {
        if (!session.is_current) {
          logout([session], session.id)
        }
      },
    },
  ]]
}
</script>

<template>
  <WebsideAccountAreaSection
    :title="t('sessions.info.title')"
    :description="t('sessions.info.description')"
    icon="i-heroicons-signal"
  >
    <!-- ClientOnly: this table's rows come from the auth store,
         which `plugins/setup.ts` fills from its watch of who is signed
         in. That fires when nuxt-auth-utils re-fetches the session on
         `app:suspense:resolve` — the hydration boundary itself.
         The server therefore renders the empty state and the
         client renders the real rows in the same pass, which Vue
         reports as a hydration mismatch (measured: 1 row server,
         35 client). ClientOnly renders nothing on the server AND
         nothing during hydration, so the first client render
         matches by construction and the rows arrive as an
         ordinary update. These pages are authenticated and never
         cached or indexed, so there is no SSR content to lose. -->
    <ClientOnly>
      <WebsideAccountAreaTable
        :data="data"
        :columns="columns"
        main="device"
        :under="['is_current', 'ip', 'created_at']"
        stack-below="2xl"
        :loading="loading"
        :ui="{
          root: 'max-w-2xl',
        }"
      >
        <template #empty>
          <UEmpty
            icon="i-heroicons-signal-slash"
            :title="t('sessions.empty.title')"
            :description="t('sessions.empty.description')"
            variant="naked"
          />
        </template>
        <template #is_current-cell="{ row, stacked }">
          <UTooltip
            v-if="!stacked || row.original.is_current"
            :text="row.original.is_current ? t('sessions.current') : t('sessions.other')"
          >
            <UBadge
              v-if="row.original.is_current"
              color="success"
              variant="soft"
              size="sm"
              icon="i-heroicons-check-circle"
            >
              {{ t('sessions.active') }}
            </UBadge>
            <div v-else class="size-2" />
          </UTooltip>
        </template>
        <template #device-cell="{ row }">
          <div class="flex items-center gap-3">
            <UIcon
              :name="deviceIcon(row.original.user_agent)"
              class="size-5 text-muted"
            />
            <div class="flex flex-col">
              <div class="flex items-center gap-2">
                <span class="text-sm font-medium">
                  {{ browserName(row.original.user_agent) }}
                </span>
                <span class="text-xs text-muted">•</span>
                <span class="text-xs text-muted">
                  {{ systemName(row.original.user_agent) }}
                </span>
              </div>
              <UTooltip :text="row.original.user_agent">
                <span class="text-xs text-muted">
                  {{ contentShorten(row.original.user_agent, 0, 20) }}
                </span>
              </UTooltip>
            </div>
          </div>
        </template>
        <template #ip-cell="{ row }">
          <UBadge
            color="neutral"
            variant="subtle"
            size="sm"
            class="font-mono break-all whitespace-normal"
          >
            {{ row.original.ip }}
          </UBadge>
        </template>
        <template #created_at-cell="{ row }">
          <span class="text-sm text-muted">
            <i18n-t :keypath="row.original.last_seen_at === undefined ? 'sessions.signed_in' : 'sessions.last_active'">
              <template #when>
                <ShopTime
                  :datetime="new Date((row.original.last_seen_at ?? row.original.created_at) * 1000)"
                  :locale="locale"
                  relative
                  numeric="auto"
                />
              </template>
            </i18n-t>
          </span>
        </template>
        <template #actions-cell="{ row }">
          <UTooltip :text="row.original.is_current ? t('sessions.cannot_logout_current') : t('logout')">
            <!-- `UDropdownMenu`, not `UDropdownMenu`. Reka's
                 `useForwardExpose` reads `t.value.$el.nodeName` after
                 checking only that `$el` EXISTS as a key, and a Lazy
                 component's `$el` is null until it loads — so every
                 row threw "Cannot read properties of null (reading
                 'nodeName')" and the page hydrated with mismatches.
                 The lazy wrapper bought nothing either: the navbar
                 renders UDropdownMenu eagerly on every page. -->
            <UDropdownMenu
              v-if="getActionItems(row.original).length > 0"
              :items="getActionItems(row.original)"
            >
              <UButton
                :aria-label="t('sessions.menu', { browser: browserName(row.original.user_agent), system: systemName(row.original.user_agent) })"
                color="neutral"
                icon="i-heroicons-ellipsis-horizontal-20-solid"
                variant="ghost"
                size="sm"
                :disabled="row.original.is_current"
              />
            </UDropdownMenu>
          </UTooltip>
        </template>
      </WebsideAccountAreaTable>
    </ClientOnly>

    <div
      class="
        flex flex-col items-center justify-between gap-2 pt-2
        md:flex-row
      "
    >
      <span class="text-sm text-muted">
        {{ t('sessions.total', { count: data.length, other: otherSessions.length }) }}
      </span>
      <UButton
        :disabled="otherSessions.length < 1"
        :loading="loading"
        icon="i-heroicons-arrow-right-start-on-rectangle"
        color="error"
        variant="subtle"
        size="md"
        @click="logout(otherSessions, 'others')"
      >
        {{ t('logout_all_other_sessions') }}
      </UButton>
    </div>

    <UAlert
      v-if="otherSessions.length > 0"
      color="warning"
      variant="soft"
      icon="i-heroicons-exclamation-triangle"
      class="mt-6"
      :title="t('sessions.security.title')"
      :description="t('sessions.security.description')"
    />
  </WebsideAccountAreaSection>
</template>

<i18n lang="yaml">
el:
  is_current: Τρέχουσα
  unknown: Άγνωστο
  device: Συσκευή
  activity: Δραστηριότητα
  logout_all_other_sessions: Αποσύνδεση από όλες τις υπόλοιπες συσκευές
  session:
    logged_out: Η συνεδρία αποσυνδέθηκε | {count} συνεδρίες αποσυνδέθηκαν
  sessions:
    info:
      title: Ενεργές Συνεδρίες
      description: Παρακολούθησε και διαχειρίσου όλες τις ενεργές συνεδρίες σου. Μπορείς να αποσυνδεθείς από οποιαδήποτε συσκευή για επιπλέον ασφάλεια.
    active: Ενεργή
    last_active: Ενεργή {when}
    signed_in: Συνδέθηκε {when}
    current: Αυτή είναι η τρέχουσα συνεδρία σου
    other: Άλλη συσκευή
    cannot_logout_current: Δεν μπορείς να αποσυνδεθείς από την τρέχουσα συνεδρία
    menu: 'Ενέργειες για τη συνεδρία {browser} σε {system}'
    total: 'Συνεδρίες: {count} · Σε άλλες συσκευές: {other}'
    empty:
      title: Δεν υπάρχουν ενεργές συνεδρίες
      description: Θα δείς τις συνδεδεμένες συσκευές σου εδώ
    security:
      title: Ασφάλεια Λογαριασμού
      description: Αν δείς συνεδρίες που δεν αναγνωρίζεις, αποσυνδέσου αμέσως και αλλάξτε τον κωδικό σου.
en:
  is_current: Current
  unknown: Unknown
  device: Device
  activity: Activity
  logout_all_other_sessions: Sign out of every other device
  session:
    logged_out: The session was signed out | {count} sessions were signed out
  sessions:
    info:
      title: Active Sessions
      description: See and manage every session you have open. You can sign out of any device for extra peace of mind.
    active: Active
    last_active: Active {when}
    signed_in: Signed in {when}
    current: This is the session you are using now
    other: Another device
    cannot_logout_current: You cannot sign out of the session you are using
    menu: 'Actions for the {browser} on {system} session'
    total: 'Sessions: {count} · On other devices: {other}'
    empty:
      title: No active sessions
      description: The devices you are signed in on will appear here
    security:
      title: Account Security
      description: If you see a session you do not recognise, sign it out straight away and change your password.
</i18n>
