<script lang="ts" setup>
import type { FormSubmitEvent } from '@nuxt/ui'

/**
 * The footer's newsletter band: the heading and pitch on the left half, the
 * form on the right, so on a desktop it sits on the same two-column split as
 * the footer's link columns. The same double opt-in as every other
 * newsletter form (`useNewsletterSignup`), drawn in the webside footer's own
 * palette.
 *
 * It carries an unticked consent box with the platform's consent sentence:
 * the subscription is stored with that sentence as its proof, so a form
 * without the box could not subscribe anyone lawfully. It renders nothing
 * when the store has the newsletter off or no default newsletter topic.
 */
const { t } = useStoreI18n('components/variants/webside/Footer/Newsletter')
const localePath = useLocalePath()
const pitchId = useId()

const { available, consent, schema, state, submitting, outcome, failure, subscribe }
  = await useNewsletterSignup({ source: 'footer', consentRequired: () => t('consent_required') })

const errorMessage = computed(() => {
  const value = failure.value
  if (!value) return ''
  if (value.kind === 'rate_limited') return t('error.rate_limited')
  if (value.kind === 'fields') return formatFieldErrors(value.errors, t)
  return t('failed')
})

async function onSubmit(event: FormSubmitEvent<Parameters<typeof subscribe>[0]>) {
  await subscribe(event.data)
}
</script>

<template>
  <!-- `data-footer-newsletter`: not drawn on a page whose newsletter band
       already offers the form (`main.css`, "One newsletter form a page"). -->
  <div
    v-if="available"
    data-footer-newsletter
    class="
      grid gap-x-8 gap-y-4
      md:grid-cols-2 md:items-start
    "
  >
    <div class="flex flex-col gap-2">
      <h2 class="text-sm font-semibold">
        {{ t('heading') }}
      </h2>
      <p
        :id="pitchId"
        class="text-sm text-muted"
      >
        {{ t('description') }}
      </p>
    </div>

    <div
      v-if="outcome === 'pending_confirmation'"
      role="status"
      class="flex flex-col gap-1"
    >
      <p class="text-sm font-semibold">
        {{ t('sent.title') }}
      </p>
      <p class="text-sm text-muted">
        {{ t('sent.description') }}
      </p>
    </div>

    <div
      v-else-if="outcome === 'already_subscribed'"
      role="status"
      class="flex flex-col items-start gap-1"
    >
      <p class="text-sm font-semibold">
        {{ t('already.title') }}
      </p>
      <p class="text-sm text-muted">
        {{ t('already.description') }}
      </p>
      <UButton
        :label="t('already.manage')"
        :to="localePath('account-subscriptions')"
        color="secondary"
        variant="link"
        size="xs"
        :ui="{ base: 'p-0' }"
      />
    </div>

    <UForm
      v-else
      :schema="schema"
      :state="state"
      class="flex flex-col gap-3"
      @submit="onSubmit"
    >
      <UFormField
        name="email"
        :label="t('email_label')"
        :ui="HIDDEN_LABEL_FIELD_UI"
      >
        <div class="flex gap-2">
          <UInput
            v-model="state.email"
            type="email"
            autocomplete="email"
            :aria-describedby="pitchId"
            :placeholder="t('placeholder')"
            size="lg"
            class="flex-1"
          />
          <UButton
            type="submit"
            :label="t('submit')"
            :loading="submitting"
            color="secondary"
            size="lg"
            class="shrink-0"
          />
        </div>
      </UFormField>

      <UFormField name="consent">
        <UCheckbox
          v-model="state.consent"
          icon="i-heroicons-check"
          color="info"
          :ui="{ label: 'text-xs/relaxed font-medium text-muted' }"
        >
          <template #label>
            {{ consent.before }}<UButton
              :label="consent.privacy"
              :to="localePath('privacy-policy')"
              color="secondary"
              type="button"
              variant="link"
              target="_blank"
              size="xs"
              :ui="{ base: 'p-0' }"
            />{{ consent.after }}
          </template>
        </UCheckbox>
      </UFormField>

      <p
        v-if="errorMessage"
        role="alert"
        class="text-sm whitespace-pre-line text-error"
      >
        {{ errorMessage }}
      </p>
    </UForm>
  </div>
</template>

<i18n lang="yaml">
el:
  heading: Μείνε ενημερωμένος
  description: Νέα προϊόντα και προσφορές, κατευθείαν στο email σου.
  email_label: Διεύθυνση email
  placeholder: Το email σου
  submit: Εγγραφή
  consent_required: Τσέκαρε το πλαίσιο για να εγγραφείς.
  failed: Η εγγραφή δεν ολοκληρώθηκε. Δοκίμασε ξανά.
  sent:
    title: Έλεγξε τα εισερχόμενά σου
    description: Σου στείλαμε ένα email για την εγγραφή σου.
  already:
    title: Είσαι ήδη εγγεγραμμένος
    description: Ο λογαριασμός σου είναι ήδη εγγεγραμμένος στο ενημερωτικό δελτίο. Δεν χρειάζεται να κάνεις κάτι.
    manage: Διαχείριση εγγραφών
en:
  heading: Stay in the loop
  description: New products and offers, straight to your inbox.
  email_label: Email address
  placeholder: "you{'@'}email.com"
  submit: Subscribe
  consent_required: Tick the box to subscribe.
  failed: The subscription did not go through. Please try again.
  sent:
    title: Check your inbox
    description: We sent you an email about your subscription.
  already:
    title: You are already subscribed
    description: Your account is already subscribed to the newsletter. There is nothing more to do.
    manage: Manage your subscriptions
</i18n>
