<script lang="ts" setup>
import type * as z from 'zod'
import type { TableColumn, DropdownMenuItem } from '#ui/types'

const { t } = useI18n()

const { rows: data, canMakePrimary, busy, schema: emailFormZodSchema, add: addEmail, resend: emailVerificationRequest, enterCode, makePrimary: markAsPrimaryEmail, remove: removeEmail } = await useEmailAddresses({
  messages: () => ({
    added: t('email.added'),
    resent: t('email.verification_requested'),
    resendRefused: t('email.resend_refused'),
    madePrimary: t('email.marked_as_primary'),
    removed: t('email.removed'),
  }),
})

const loading = computed(() => busy.value !== null)

const formSchema = computed(() => ({
  fields: [
    {
      label: t('email.title'),
      name: 'email',
      as: 'input',
      rules: emailFormZodSchema.shape.email,
      ui: {
        root: 'w-full',
      },
      autocomplete: 'email',
      readonly: false,
      required: true,
      placeholder: t('email.title'),
      condition: () => true,
      disabledCondition: () => false,
      type: 'email',
    },
  ],
} as const satisfies DynamicFormSchema))

async function onAddEmail(values: z.infer<typeof emailFormZodSchema>) {
  await addEmail(values.email)
}

const columns: TableColumn<AllAuthEmailAddress>[] = [
  {
    accessorKey: 'email',
    header: t('email.title'),
  },
  {
    accessorKey: 'verified',
    header: t('verified'),
  },
  {
    accessorKey: 'primary',
    header: t('primary'),
  },
  {
    id: 'actions',
    header: screenReaderHeader(t('actions')),
  },
]

const actionItems = (row: { email: string, verified: boolean, primary: boolean }): DropdownMenuItem[][] => {
  const items: DropdownMenuItem[] = []
  if (!row.primary) {
    items.push({
      label: t('email.mark_as_primary'),
      icon: 'i-heroicons-star-20-solid',
      onSelect: () => markAsPrimaryEmail(row.email),
    })
    items.push({
      label: t('email.remove'),
      icon: 'i-heroicons-trash-20-solid',
      onSelect: () => removeEmail(row.email),
    })
  }
  if (!row.verified) {
    items.push({
      label: t('email.enter_code'),
      icon: 'i-heroicons-key-20-solid',
      onSelect: () => enterCode(row.email),
    })
    items.push({
      label: t('email.request_verification'),
      icon: 'i-heroicons-envelope-20-solid',
      onSelect: () => emailVerificationRequest(row.email),
    })
  }
  return items.length ? [items] : []
}
</script>

<template>
  <WebsideAccountAreaSection
    :title="t('email.title')"
    icon="i-heroicons-envelope"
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
        :columns="columns"
        :data="data"
        main="email"
        :under="['verified', 'primary']"
        stack-below="lg"
      >
        <template #actions-cell="{ row }">
          <!-- `UDropdownMenu`, not `UDropdownMenu`. Reka's
                     `useForwardExpose` reads `t.value.$el.nodeName` after
                     checking only that `$el` EXISTS as a key, and a Lazy
                     component's `$el` is null until it loads — so every
                     row threw "Cannot read properties of null (reading
                     'nodeName')" and the page hydrated with mismatches.
                     The lazy wrapper bought nothing either: the navbar
                     renders UDropdownMenu eagerly on every page. -->
          <UDropdownMenu
            v-if="actionItems(row.original).length > 0"
            :items="actionItems(row.original)"
          >
            <UButton
              :aria-label="t('email.actions', { email: row.original.email })"
              color="neutral"
              icon="i-heroicons-ellipsis-horizontal-20-solid"
              variant="ghost"
            />
          </UDropdownMenu>
        </template>
        <!-- Under the address there is no column header: the state is named. -->
        <template #verified-cell="{ row, stacked }">
          <span class="inline-flex items-center gap-1">
            <UIcon
              :class="[stacked ? 'size-4' : 'size-6', row.original.verified ? `
                text-green-500
                dark:text-green-400
              ` : `
                text-red-500
                dark:text-red-400
              `]"
              :name="row.original.verified ? 'i-heroicons-check-20-solid' : 'i-heroicons-x-mark'"
            />
            <template v-if="stacked">{{ row.original.verified ? t('verified') : t('unverified') }}</template>
          </span>
        </template>
        <template #primary-cell="{ row, stacked }">
          <span
            v-if="!stacked || row.original.primary"
            class="inline-flex items-center gap-1"
          >
            <UIcon
              :class="[stacked ? 'size-4' : 'size-6', row.original.primary ? `
                text-green-500
                dark:text-green-400
              ` : `
                text-red-500
                dark:text-red-400
              `]"
              :name="row.original.primary ? 'i-heroicons-check-20-solid' : 'i-heroicons-x-mark'"
            />
            <template v-if="stacked">{{ t('primary') }}</template>
          </span>
        </template>
      </WebsideAccountAreaTable>
      <p
        v-if="canMakePrimary"
        class="text-sm text-muted"
      >
        {{ t('email.primary_signs_out') }}
      </p>
    </ClientOnly>

    <div class="grid">
      <h3
        class="
          font-medium text-primary-950
          dark:text-primary-50
        "
      >
        {{ t('email.add') }}
      </h3>
      <p class="text-sm text-muted">
        {{ t('email.replaces') }}
      </p>
      <div
        class="
          container mx-auto p-0
          md:px-6
        "
      >
        <section class="grid items-center">
          <DynamicForm
            :button-label="t('submit')"
            :loading="loading"
            :reset-on-submit="true"
            :schema="formSchema"
            @submit="onAddEmail"
          />
        </section>
      </div>
    </div>
  </WebsideAccountAreaSection>
</template>
