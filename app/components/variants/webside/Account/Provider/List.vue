<script lang="ts" setup>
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

const { t } = useStoreI18n('components/variants/webside/Account/Provider/List')
const localePath = useLocalePath()
const { providers, hasProviders, signIn } = useSocialProviders()

function loginWithProvider(provider: AllAuthProvider) {
  emit('leave')
  signIn(provider)
}

const providerColor = (provider: string) => {
  switch (provider) {
    case 'facebook':
      return 'info'
    default:
      return 'neutral'
  }
}
</script>

<template>
  <div
    v-if="hasProviders"
    class="flex flex-col items-center gap-3"
  >
    <ul class="flex gap-4">
      <li
        v-for="provider in providers"
        :key="provider.id"
      >
        <!-- Google's colour "G" may sit only on Google's light or dark fill
             with its own stroke (--google-signin-*), so its button is the
             guideline's icon-only one instead of a solid brand colour. -->
        <UButton
          :aria-busy="loading"
          :aria-label="provider.name"
          :disabled="loading"
          :loading="loading"
          :class="provider.id === 'google'
            ? `
              bg-(--google-signin-fill) ring-(--google-signin-stroke)
              hover:bg-(--google-signin-fill)
              active:bg-(--google-signin-fill)
            `
            : 'capitalize'"
          :color="providerColor(provider.id)"
          size="xl"
          type="button"
          :variant="provider.id === 'google' ? 'outline' : 'solid'"
          @click="loginWithProvider(provider)"
        >
          <template #leading>
            <AccountProviderIcon
              :provider-id="provider.id"
              :class="provider.id === 'google' ? 'text-xl' : `
                text-xl text-primary-50
              `"
            />
          </template>
        </UButton>
      </li>
    </ul>
    <p class="text-center text-sm font-medium">
      {{ t('terms.before') }}<ULink
        :to="localePath('terms-of-use')"
        target="_blank"
        class="font-medium text-secondary"
      >{{ t('terms.terms') }}</ULink>{{ t('terms.middle') }}<ULink
        :to="localePath('privacy-policy')"
        target="_blank"
        class="font-medium text-secondary"
      >{{ t('terms.privacy') }}</ULink>{{ t('terms.after') }}
    </p>
  </div>
</template>

<i18n lang="yaml">
el:
  terms:
    before: "Συνεχίζοντας αποδέχεσαι τους "
    terms: όρους χρήσης
    middle: " και την "
    privacy: πολιτική απορρήτου
    after: .
en:
  terms:
    before: "By continuing you accept the "
    terms: terms of use
    middle: " and the "
    privacy: privacy policy
    after: .
</i18n>
