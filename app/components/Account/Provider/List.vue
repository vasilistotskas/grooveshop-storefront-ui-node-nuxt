<script lang="ts" setup>
/**
 * The store's usable social sign-in providers as a two-column grid of
 * labelled buttons.
 * Renders nothing on a store without one (`useSocialProviders`).
 *
 * Google's own rules for its button: its colour "G" sits only on Google's
 * light or dark fill with its stroke (`--google-signin-*`), and the label
 * names the action ("Continue with Google"), never "Google" alone. Every
 * other provider keeps the neutral outline and its name.
 */
defineProps({
  loading: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits<{
  /** A provider was chosen: the page is about to leave for it. */
  leave: []
}>()

const { t } = useStoreI18n('components/Account/Provider/List')
const localePath = useLocalePath()
const { providers, hasProviders, signIn } = useSocialProviders()

function loginWithProvider(provider: AllAuthProvider) {
  emit('leave')
  signIn(provider)
}
</script>

<template>
  <div
    v-if="hasProviders"
    class="grid gap-3"
  >
    <ul class="grid list-none grid-cols-2 gap-2.5 p-0">
      <li
        v-for="provider in providers"
        :key="provider.id"
      >
        <UButton
          :label="provider.id === 'google' ? t('continue_with', { name: provider.name }) : provider.name"
          :disabled="loading"
          :loading="loading"
          :class="provider.id === 'google'
            ? `
              bg-(--google-signin-fill) ring-(--google-signin-stroke)
              hover:bg-(--google-signin-fill)
              active:bg-(--google-signin-fill)
            `
            : undefined"
          color="neutral"
          variant="outline"
          block
          type="button"
          @click="loginWithProvider(provider)"
        >
          <template #leading>
            <AccountProviderIcon
              :provider-id="provider.id"
              class="size-5 shrink-0"
            />
          </template>
        </UButton>
      </li>
    </ul>
    <p class="text-center text-sm text-muted">
      {{ t('terms.before') }}<ULink
        :to="localePath('terms-of-use')"
        target="_blank"
        class="font-semibold text-accent"
      >{{ t('terms.terms') }}</ULink>{{ t('terms.middle') }}<ULink
        :to="localePath('privacy-policy')"
        target="_blank"
        class="font-semibold text-accent"
      >{{ t('terms.privacy') }}</ULink>{{ t('terms.after') }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  continue_with: Συνέχεια με {name}
  terms:
    before: "Συνεχίζοντας αποδέχεσαι τους "
    terms: όρους χρήσης
    middle: " και την "
    privacy: πολιτική απορρήτου
    after: .
en:
  continue_with: Continue with {name}
  terms:
    before: "By continuing you accept the "
    terms: terms of use
    middle: " and the "
    privacy: privacy policy
    after: .
</i18n>
