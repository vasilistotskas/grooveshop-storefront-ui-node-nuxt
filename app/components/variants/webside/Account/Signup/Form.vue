<script lang="ts" setup>
import * as z from 'zod'

/**
 * `email` starts the form with an address (the order's, on the thank-you
 * page). `embedded` draws it inside another page: without the phone's
 * hero picture and the store's logo, which belong to the sign-up page.
 */
const props = defineProps<{
  email?: string
  embedded?: boolean
}>()

const { status } = storeToRefs(useAuthStore())
const { hasProviders } = useSocialProviders()

const { t } = useStoreI18n('components/variants/webside/Account/Signup/Form')
const localePath = useLocalePath()
// Links between auth pages keep the destination the shopper came with.
const { authLink } = useAuthLinks()
const { isMobileOrTablet } = useDevice()
const tenantStore = useTenantStore()
const isPlatform = useIsPlatformTenant()
const config = useRuntimeConfig()

const selected = ref(false)

const newsletter = await useNewsletterOptIn({ source: 'signup', failureTitle: () => t('newsletter_failed') })

const { email: emailSchema, password, marketingOptOut, keepForProvider, isSubmitting, signup } = useSignup({
  messages: {
    email: () => t('email.validation.email'),
    minimum: min => t('password1.validation.min', { min }),
  },
  onCreated: newsletter.subscribeIfAsked,
})

const schema = z.object({
  email: emailSchema,
  password,
  password2: z.string({
    error: issue => issue.input === undefined
      ? t('validation.required')
      : undefined,
  }),
}).refine(data => data.password === data.password2, {
  error: t('password2.validation.match'),
  path: ['password2'],
})

type Schema = z.output<typeof schema>

const state = reactive<Partial<Schema>>({
  email: props.email,
  password: undefined,
  password2: undefined,
})

const onSubmit = (event: { data: Schema }) => signup(event.data)
</script>

<template>
  <section class="relative grid">
    <!-- The phone's hero is an <img>, not a CSS background set from a
         computed URL: the browser finds it in the server's HTML, so it can
         be the LCP at high priority (it was undiscoverable until JS ran). -->
    <div
      v-if="isMobileOrTablet && !embedded"
      class="absolute -top-px z-0 h-64 w-full overflow-hidden"
    >
      <NuxtImg
        src="/img/login-background.png"
        alt=""
        :width="400"
        :height="256"
        fit="contain"
        loading="eager"
        fetchpriority="high"
        :preload="{ fetchPriority: 'high' }"
        class="size-full object-cover object-center"
      />
    </div>
    <UForm
      id="SignupForm"
      :schema="schema"
      :state="state"
      class="
        z-10 container mx-auto px-4 pt-12! pb-6!
        md:p-0!
      "
      @error="scrollToFirstFormError"
      @submit="onSubmit"
    >
      <div
        class="h-full flex-wrap items-center justify-center rounded-lg p-0"
      >
        <div class="relative grid w-full gap-4">
          <div
            class="
              grid gap-6 rounded-lg bg-primary-100 px-4 py-8 shadow-lg
              md:bg-transparent md:p-0! md:shadow-none
              dark:bg-primary-900
              dark:md:bg-transparent
            "
          >
            <div
              v-if="!embedded"
              class="grid content-evenly items-center justify-center gap-1"
            >
              <!-- The platform's auth mark is SQUARE (1000x1000).
                   Feeding it through TenantLogo, whose default asset is
                   the 580x120 wordmark, letterboxed a wide image inside
                   a square box (objectFit: contain) — so keep the square
                   asset for the platform and give tenants their own
                   logo at its natural wordmark aspect. -->
              <NuxtImg
                v-if="isPlatform"
                :src="'/img/logo-border.png'"
                :width="isMobileOrTablet ? 100 : 140"
                :height="isMobileOrTablet ? 100 : 140"
                :alt="''"
                quality="90"
              />
              <TenantLogo
                v-else
                :width="isMobileOrTablet ? 160 : 220"
                :height="isMobileOrTablet ? 88 : 110"
                img-class="object-center"
              />
              <span class="sr-only">
                {{ t('logo_alt', { appTitle: tenantStore.storeName || config.public.appTitle }) }}
              </span>
            </div>
            <UFormField
              :label="t('email.label')"
              name="email"
              :required="true"
              size="xl"
            >
              <UInput
                v-model="state.email"
                type="email"
                autocomplete="email"
                icon="i-heroicons-envelope"
                size="xl"
                class="w-full"
              />
            </UFormField>

            <MarketingOptOut
              v-model="marketingOptOut"
              icon="i-heroicons-check"
              color="info"
              :ui="{
                label: 'text-sm font-medium',
              }"
            />

            <UFormField
              :label="t('password1.label')"
              name="password"
              :required="true"
              size="xl"
            >
              <WebsideFormPasswordInput
                v-model="state.password"
                autocomplete="new-password"
                icon="i-heroicons-key"
                size="xl"
              />
              <WebsideFormPasswordStrengthMeter :password="state.password ?? ''" />
            </UFormField>

            <UFormField
              :label="t('password2.label')"
              name="password2"
              :required="true"
              size="xl"
            >
              <WebsideFormPasswordInput
                v-model="state.password2"
                autocomplete="new-password"
                icon="i-heroicons-check-badge"
                size="xl"
              />
            </UFormField>

            <div class="flex items-center gap-2">
              <UCheckbox
                v-model="selected"
                name="consent"
                icon="i-heroicons-check"
                :color="'info'"
                :ui="{
                  label: 'text-sm font-medium',
                }"
              >
                <template #label>
                  <div class="flex gap-1">
                    <span>{{ t('i_approve') }}</span>
                    <UButton
                      :label="t('terms')"
                      :to="localePath('terms-of-use')"
                      color="secondary"
                      type="button"
                      variant="link"
                      target="_blank"
                      :ui="{
                        base: 'p-0',
                      }"
                    />
                  </div>
                </template>
              </UCheckbox>
            </div>

            <!-- Optional and unticked, separate from the terms: the store's
                 consent sentence, which Django keeps as the proof. -->
            <div
              v-if="newsletter.available.value"
              class="flex items-center gap-2"
            >
              <UCheckbox
                v-model="newsletter.wants.value"
                name="newsletter"
                icon="i-heroicons-check"
                :color="'info'"
                :ui="{
                  label: 'text-sm font-medium',
                }"
              >
                <template #label>
                  <span>
                    {{ newsletter.consent.value.before }}<UButton
                      :label="newsletter.consent.value.privacy"
                      :to="localePath('privacy-policy')"
                      color="secondary"
                      type="button"
                      variant="link"
                      target="_blank"
                      :ui="{
                        base: 'p-0',
                      }"
                    />{{ newsletter.consent.value.after }}
                    <span class="text-muted">{{ t('optional') }}</span>
                  </span>
                </template>
              </UCheckbox>
            </div>

            <UButton
              :disabled="!selected"
              :loading="isSubmitting"
              :label="t('submit')"
              block
              size="xl"
              type="submit"
              variant="solid"
              color="secondary"
            />

            <div
              class="
                flex flex-col items-center gap-2
                sm:flex-row sm:items-center
                md:justify-between
              "
            >
              <UButton
                :label="t('passkey_login')"
                :to="localePath(authLink('account-signup-passkey'))"
                class="p-0 font-semibold"
                color="secondary"
                size="md"
                type="button"
                variant="link"
              />
              <div class="flex items-center gap-2">
                <span
                  class="text-sm font-semibold"
                >{{
                  t('already_have_account')
                }}</span>
                <UButton
                  class="p-0 font-semibold underline"
                  :label="t('login')"
                  :to="localePath(authLink('account-login'))"
                  size="lg"
                  color="secondary"
                  type="button"
                  variant="link"
                />
              </div>
            </div>
          </div>
          <div class="grid gap-4">
            <div
              v-if="hasProviders && status.config === 'success'"
              class="grid gap-4"
            >
              <div
                class="
                  my-2 flex items-center
                  before:mt-0.5 before:flex-1 before:border-t
                  before:border-neutral-300
                  after:mt-0.5 after:flex-1 after:border-t
                  after:border-neutral-300
                "
              >
                <p
                  class="mx-4 text-center font-semibold"
                >
                  {{ t('or') }}
                </p>
              </div>
              <div
                class="grid items-center justify-center gap-4"
              >
                <p
                  class="
                    text-sm font-semibold text-primary-950
                    dark:text-primary-50
                  "
                >
                  {{ t('social.title') }}
                </p>
                <div class="flex items-center justify-center gap-4">
                  <WebsideAccountProviderList @leave="keepForProvider" />
                </div>
              </div>
            </div>
            <div
              v-else-if="status.config === 'pending'"
              class="grid gap-4"
            >
              <USkeleton
                class="my-2 h-6 w-full"
              />
              <USkeleton
                class="h-20 w-full"
              />
            </div>
          </div>
        </div>
      </div>
    </UForm>
  </section>
</template>

<i18n lang="yaml">
el:
  logo_alt: "Λογότυπο {appTitle}"
  login: Σύνδεση
  or: ή
  passkey_login: Εγγραφή με κωδικό μιας χρήσης
  i_approve: Αποδέχομαι τους
  terms: όρους χρήσης
  optional: Προαιρετικό.
  newsletter_failed: Ο λογαριασμός σου είναι έτοιμος, αλλά η εγγραφή στο email δεν ολοκληρώθηκε. Μπορείς να εγγραφείς από τον λογαριασμό σου.
  email:
    label: Email
    validation:
      email: Το email πρέπει να είναι έγκυρη διεύθυνση email
  password1:
    label: Κωδικός πρόσβασης
    show: Δείξε τον κωδικό
    validation:
      min: Ο κωδικός πρόσβασης πρέπει να αποτελείται από τουλάχιστον {min}
        χαρακτήρες
  password2:
    label: Επιβεβαίωση κωδικού πρόσβασης
    show: Δείξε τον κωδικό
    validation:
      min: Η επιβεβαίωση κωδικού πρόσβασης πρέπει να αποτελείται από τουλάχιστον
        {min} χαρακτήρες
      match: Η επιβεβαίωση κωδικού πρόσβασης πρέπει να ταιριάζει με τον κωδικό
        πρόσβασης
  submit: Εγγραφή
  already_have_account: Έχεις ήδη λογαριασμό?
  social:
    title: Ή εγγράψου μέσω ενός τρίτου παρόχου
en:
  logo_alt: "{appTitle} logo"
  login: Sign in
  or: or
  passkey_login: Sign up with a one-time code
  i_approve: I accept the
  terms: terms of use
  optional: Optional.
  newsletter_failed: Your account is ready, but the email sign-up did not go through. You can subscribe from your account.
  email:
    label: Email
    validation:
      email: The email must be a valid email address
  password1:
    label: Password
    show: Show the password
    validation:
      min: The password must be at least {min} characters
  password2:
    label: Confirm password
    show: Show the password
    validation:
      min: The password confirmation must be at least {min} characters
      match: The password confirmation must match the password
  submit: Sign up
  already_have_account: Already have an account?
  social:
    title: Or sign up with a third-party provider
</i18n>
